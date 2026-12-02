// -----------------------------------------------------------------------------
// A complete test world: the SDK's fake Gladys, a fake `fetch` answering like
// the FlixBus API from the real answers of test/fixtures/flixbus (captured on
// Wednesday 2026-12-02 at 17:19 in Paris: the city searches of "Paris",
// "Toulouse", "Lyon" and of a text matching nothing; the trips Paris → Toulouse
// that day and the next, Paris → Lyon with a sold-out bus, Toulouse → Paris), a
// manual clock, a temporary /data, and the integration wired on top through
// registerHandlers. Nothing touches the network.
// -----------------------------------------------------------------------------

import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../../src/app.js';
import { Store } from '../../src/store.js';

process.env.LOG_LEVEL ??= 'silent';
process.env.TZ = 'Europe/Paris';

const fixturePath = (name) => new URL(`../fixtures/flixbus/${name}`, import.meta.url);
export const fixture = (name) => JSON.parse(readFileSync(fixturePath(name), 'utf8'));

// 2026-12-02 17:19:00 in Paris: the time the answers were read.
export const FIXTURE_TIME = Date.parse('2026-12-02T16:19:00Z');

export const CITY = {
  paris: '40de8964-8646-11e6-9066-549f350fcb0c',
  toulouse: '40dfd612-8646-11e6-9066-549f350fcb0c',
  lyon: '40df89c1-8646-11e6-9066-549f350fcb0c',
};
export const STATION = {
  bercy: 'dcc5426b-9603-11e6-9066-549f350fcb0c',
  maillot: 'dcbd8ba2-9603-11e6-9066-549f350fcb0c',
  toulouse: 'dcc0e74b-9603-11e6-9066-549f350fcb0c',
};
const NAME = Object.fromEntries(Object.entries(CITY).map(([name, id]) => [id, name]));

/**
 * A fake `fetch` answering like FlixBus. `trips` holds the answer of each
 * search, keyed "paris-lyon-02.12.2026" (change them to stage a sold-out
 * bus); a search without an answer gets no trip. `fail` makes every request
 * fail with an Error or an HTTP status. Every call is recorded in `calls`.
 */
export function createFetch() {
  const trips = {
    'paris-toulouse-02.12.2026': fixture('search-paris-toulouse-02.json'),
    'paris-toulouse-03.12.2026': fixture('search-paris-toulouse-03.json'),
    'paris-lyon-02.12.2026': fixture('search-paris-lyon-02.json'),
    'toulouse-paris-02.12.2026': fixture('search-toulouse-paris-02.json'),
  };
  const network = { trips, calls: [], fail: null };
  const json = (data) =>
    new Response(JSON.stringify(data), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  network.fetch = async (url, options = {}) => {
    network.calls.push({ url, userAgent: options.headers?.['User-Agent'] });
    if (network.fail instanceof Error) {
      throw network.fail;
    }
    if (typeof network.fail === 'number') {
      return new Response('{"message":"error"}', { status: network.fail });
    }
    const { pathname, searchParams } = new URL(url);
    if (pathname === '/search/autocomplete/cities') {
      // Like FlixBus, a station name ("Paris (Bercy Seine)") finds its city.
      const query = searchParams.get('q').toLowerCase();
      const city = ['paris', 'toulouse', 'lyon'].find((name) => query.includes(name));
      return json(city ? fixture(`ac-${city}.json`) : []);
    }
    if (pathname === '/search/service/v4/search') {
      const key = `${NAME[searchParams.get('from_city_id')]}-${NAME[searchParams.get('to_city_id')]}-${searchParams.get('departure_date')}`;
      return json(network.trips[key] ?? { trips: [], stations: {}, cities: {} });
    }
    return new Response('{"message":"Missing Authentication Token"}', { status: 403 });
  };
  network.searches = () => network.calls.filter((call) => /v4\/search/.test(call.url));
  return network;
}

/** Changes one bus (by its departure time) in a recorded trip search answer. */
export function changeBus(answer, isoDate, change) {
  const copy = structuredClone(answer);
  for (const trip of copy.trips) {
    for (const result of Object.values(trip.results)) {
      if (result.departure.date === isoDate) {
        Object.assign(result, change);
      }
    }
  }
  return copy;
}

/** A manual clock. */
export function createClock(start = FIXTURE_TIME) {
  const clock = {
    time: start,
    now: () => clock.time,
    advance(ms) {
      clock.time += ms;
    },
  };
  return clock;
}

/**
 * @param {object} [options]
 * @param {object} [options.config] raw integration config
 * @param {object} [options.network] from createFetch
 * @param {Array} [options.devices] devices already created in Gladys
 * @param {object} [options.saved] content of /data/watch.json before the start
 * @param {boolean} [options.connect]
 * @param {boolean} [options.timers]
 */
export async function createWorld({
  config = {},
  network = createFetch(),
  devices = [],
  saved,
  connect = true,
  timers = false,
  clock = createClock(),
  dataDir = mkdtempSync(join(tmpdir(), 'gladys-flixbus-')),
} = {}) {
  const gladys = createFakeGladys({ config, devices });
  const store = new Store(dataDir);
  if (saved) {
    await store.save(saved);
    await store.flush();
  }
  const app = registerHandlers(gladys, {
    store,
    fetch: network.fetch,
    timers,
    now: clock.now,
    dataDir,
  });
  const world = { gladys, fake: gladys.fake, app, service: app.service, network, clock, store };
  if (connect) {
    await gladys.connect();
    await app.ready;
    await app.service.inflight;
  }
  return world;
}

/** Run a configuration action; resolves with its message (multi-language). */
export async function action(world, key, fields = {}) {
  const ack = await world.fake.action(key, fields);
  if (!ack.success) {
    throw new Error(`action ${key} failed: ${JSON.stringify(ack.error)}`);
  }
  return ack.data.message;
}

/** The discovered device whose name contains `name`. */
export function discovered(world, name) {
  const device = world.fake.discoveredDevices.find((d) => d.name.includes(name));
  if (!device) {
    throw new Error(`no discovered device named ${name}`);
  }
  return device;
}

/** "Add to Gladys" on the discovered device named `name`; resolves with it. */
export async function create(world, name) {
  const device = discovered(world, name);
  await world.fake.deviceCreated(device);
  return device;
}

/** The last state published on a feature of a device. */
export const lastState = (world, device, key) =>
  world.fake.lastState(`${device.external_id}:${key}`);

/** Captures the log lines of the integration at `level` and above. */
export function captureLogs(t, level = 'info') {
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = level;
  const lines = [];
  const record = (...args) => {
    const text = args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');
    const match = /^\[[^\]]+\] \[(\w+)\]/.exec(text);
    lines.push({ level: match ? match[1].toLowerCase() : 'raw', text });
  };
  t.mock.method(console, 'log', record);
  t.mock.method(console, 'error', record);
  t.after(() => {
    process.env.LOG_LEVEL = previous;
  });
  return lines;
}
