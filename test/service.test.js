// -----------------------------------------------------------------------------
// The integration end to end, against the SDK's fake Gladys and the recorded
// FlixBus answers: actions, devices, states, countdowns, triggers, widget,
// scene action, failures and logs.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { USER_AGENT } from '../src/flixbus.js';
import { NO_DEPARTURE_MINUTES } from '../src/devices.js';
import {
  STATION,
  action,
  captureLogs,
  changeBus,
  create,
  createWorld,
  discovered,
  lastState,
} from './helpers/world.js';
import { stageEverything } from './helpers/scenario.js';

const widget = async (world, key, request) => {
  const ack = await world.fake.widgetGet(key, request);
  assert.equal(ack.success, true);
  return ack.data.content;
};

const BERCY = { station: 'Paris (Bercy Seine)', destination: 'Toulouse' };

async function bercy(t, options) {
  const world = await createWorld(options);
  t.after(() => world.app.stop());
  await action(world, 'add_station', BERCY);
  const device = await create(world, 'Bercy');
  return { world, device };
}

test('searching lists the bus stations of the cities found', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const message = await action(world, 'search_stations', { query: 'Paris' });
  assert.match(message.en, /^\d+ bus station\(s\) found/);
  // FlixBus has two stations of that name, told apart by their city.
  assert.match(message.en, /Paris - Aéroport CDG — Aéroport de Paris-Charles-de-Gaulle, FR/);
  assert.match(message.fr, /• Paris \(Bercy Seine\) — Paris, FR/);
});

test('every action failure is red, in the four languages', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const cases = [
    ['search_stations', { query: '' }],
    ['search_stations', { query: 'zzqqx' }],
    ['add_station', { station: 'Paris', destination: 'Lyon' }],
    ['add_station', { station: 'Paris (Bercy Seine)' }],
    ['add_station', { station: 'Paris (Bercy Seine)', destination: 'zzqqx' }],
    ['remove_station', { name: 'Nowhere' }],
  ];
  for (const [key, fields] of cases) {
    const ack = await world.fake.action(key, fields);
    assert.equal(ack.success, false, `${key} ${JSON.stringify(fields)}`);
    assert.equal(typeof ack.error.fr, 'string');
    assert.ok(ack.error.de && ack.error.es && ack.error.en);
  }
  const ambiguous = await world.fake.action('add_station', {
    station: 'Paris',
    destination: 'Lyon',
  });
  assert.match(ambiguous.error.fr, /Plusieurs gares/);
  assert.match(ambiguous.error.fr, /Paris \(Porte Maillot\)/);
  world.network.fail = 503;
  const down = await world.fake.action('search_stations', { query: 'Paris' });
  assert.equal(down.success, false);
  assert.match(
    down.error.fr,
    /FlixBus ne peut pas être lu \(global\.api\.flixbus\.com: HTTP 503\)/,
  );
});

test('a watched station is one device; a second destination joins it', async (t) => {
  const { world, device } = await bercy(t);
  assert.equal(device.name, 'FlixBus · Paris (Bercy Seine)');
  assert.equal(device.should_poll, false);
  const added = await action(world, 'add_station', {
    station: 'paris (bercy seine)',
    destination: 'Lyon',
  });
  assert.match(added.en, /Lyon added to the destinations/);
  assert.equal(world.fake.discoveredDevices.length, 1);
  const again = await action(world, 'add_station', {
    station: 'Paris (Bercy Seine)',
    destination: 'Lyon',
  });
  assert.match(again.en, /already watched/);
  const params = discovered(world, 'Bercy').params;
  assert.deepEqual(
    JSON.parse(params.find((p) => p.name === 'destinations').value).map((d) => d.name),
    ['Toulouse', 'Lyon'],
  );
  assert.equal(discovered(world, 'Bercy').external_id, device.external_id);
  const status = world.service.status();
  assert.match(status.en, /Paris \(Bercy Seine\) → Toulouse, Lyon — device created/);
});

test('the states of the next buses, the countdown every minute', async (t) => {
  const { world, device } = await bercy(t);
  await action(world, 'add_station', { station: 'Paris (Bercy Seine)', destination: 'Lyon' });
  await world.service.refresh();
  // 17:19: Lyon at 18:15, Toulouse at 23:50, Lyon at 21:15...
  assert.equal(lastState(world, device, 'next'), 56);
  assert.equal(lastState(world, device, 'following'), 236);
  assert.equal(lastState(world, device, 'departure'), '18:15 → Lyon (Gerland)');
  assert.equal(lastState(world, device, 'hour'), 1);
  assert.equal(lastState(world, device, 'seats'), 40);
  world.clock.advance(60000);
  await world.service.tick();
  assert.equal(lastState(world, device, 'next'), 55);
  // The 18:15 bus gone: the next one, without a new read.
  const reads = world.network.searches().length;
  world.clock.advance(56 * 60000);
  await world.service.tick();
  assert.equal(world.network.searches().length, reads);
  assert.equal(lastState(world, device, 'departure'), '21:15 → Lyon (Gerland)');
  assert.equal(lastState(world, device, 'seats'), 15);
});

test('the next day is read when few buses are left, never the same search twice', async (t) => {
  const { world } = await bercy(t);
  const urls = world.network.searches().map((call) => new URL(call.url).searchParams);
  assert.deepEqual(
    [...new Set(urls.map((p) => p.get('departure_date')))],
    ['02.12.2026', '03.12.2026'],
  );
  assert.ok(urls.every((p) => p.get('search_by') === 'cities'));
  assert.ok(world.network.calls.every((call) => call.userAgent === USER_AGENT));
});

test('a station without any bus says so', async (t) => {
  const { world, device } = await bercy(t);
  world.network.trips = {};
  world.clock.advance(10 * 60000);
  await world.service.refresh();
  assert.equal(lastState(world, device, 'next'), NO_DEPARTURE_MINUTES);
  assert.equal(lastState(world, device, 'departure'), 'Aucun car prévu');
  assert.equal(lastState(world, device, 'seats'), 0);
});

test('the triggers: silent at first, then once per bus', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const { station, events } = await stageEverything(world);
  // 56 → 43 minutes: the 45-minute threshold is crossed.
  const soon = events.filter((e) => e.key === 'departure_soon');
  assert.deepEqual(
    soon.map((e) => [e.data.departure_time, e.data.threshold, e.data.minutes]),
    [['18:15', '45', 43]],
  );
  const sold = events.filter((e) => e.key === 'departure_sold_out');
  assert.equal(sold.length, 1);
  assert.equal(sold[0].data.departure_time, '21:15');
  assert.equal(sold[0].data.station, station.external_id);
  const before = world.fake.sceneEvents.length;
  // From 43 to 4 minutes, one tick per minute: 30, 20, 15, 10 and 5 once each.
  for (let i = 0; i < 39; i += 1) {
    world.clock.advance(60000);
    await world.service.tick();
  }
  const fired = world.fake.sceneEvents.slice(before);
  assert.deepEqual(
    fired.map((e) => e.data.threshold),
    ['30', '20', '15', '10', '5'],
  );
  assert.ok(fired.every((e) => e.data.departure_time === '18:15' && e.key === 'departure_soon'));
  // The same sold-out answer again: nothing new.
  await world.service.refresh();
  assert.equal(world.fake.sceneEvents.slice(before).length, 5);
});

test('a threshold crossed long ago is not announced late', async (t) => {
  const { world } = await bercy(t);
  await action(world, 'add_station', { station: 'Paris (Bercy Seine)', destination: 'Lyon' });
  await world.service.refresh();
  const before = world.fake.sceneEvents.length;
  // Gladys was away 50 minutes: the 18:15 bus is 6 minutes away.
  world.clock.advance(50 * 60000);
  await world.service.tick();
  assert.deepEqual(world.fake.sceneEvents.slice(before), []);
});

test('FlixBus down: one warning, the status says it in every language, then back', async (t) => {
  const { world, device } = await bercy(t);
  const logs = captureLogs(t, 'info');
  world.network.fail = new Error('ECONNRESET');
  world.clock.advance(10 * 60000);
  await world.service.refresh();
  world.clock.advance(10 * 60000);
  await world.service.refresh();
  assert.equal(logs.filter((l) => l.level === 'warn').length, 1);
  const status = world.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.equal(typeof status.message, 'object');
  assert.match(status.message.de, /FlixBus kann nicht gelesen werden/);
  // The countdown goes on from the last timetable.
  assert.equal(lastState(world, device, 'next'), 391 - 20);
  world.network.fail = null;
  await world.service.refresh();
  assert.equal(world.fake.connectionStatus.connected, true);
  assert.ok(logs.some((l) => /reachable again/.test(l.text)));
});

test('a normal cycle writes nothing at info', async (t) => {
  const { world } = await bercy(t);
  const logs = captureLogs(t, 'info');
  for (let i = 0; i < 3; i += 1) {
    world.clock.advance(10 * 60000);
    await world.service.refresh();
    await world.service.tick();
  }
  assert.deepEqual(logs, []);
});

test('the timer refreshes on its own, without Gladys polling', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { world } = await bercy(t, { timers: true });
  const reads = world.network.searches().length;
  t.mock.timers.tick(600000);
  await world.service.inflight;
  assert.ok(world.network.searches().length > reads);
});

test('the watched stations come back from the Gladys devices when /data is lost', async (t) => {
  const first = await createWorld();
  await action(first, 'add_station', BERCY);
  const device = await create(first, 'Bercy');
  await first.app.stop();
  const world = await createWorld({ devices: [device] });
  t.after(() => world.app.stop());
  assert.equal(world.service.watches.length, 1);
  assert.equal(world.service.watches[0].station, STATION.bercy);
  assert.deepEqual(
    world.service.watches[0].destinations.map((d) => d.name),
    ['Toulouse'],
  );
});

test('removing a destination, then the station', async (t) => {
  const { world } = await bercy(t);
  await action(world, 'add_station', { station: 'Paris (Bercy Seine)', destination: 'Lyon' });
  const one = await action(world, 'remove_station', {
    name: 'paris (bercy seine)',
    destination: 'lyon',
  });
  assert.match(one.fr, /Lyon retirée des destinations/);
  const unknown = await world.fake.action('remove_station', {
    name: 'Paris (Bercy Seine)',
    destination: 'Lyon',
  });
  assert.equal(unknown.success, false);
  const all = await action(world, 'remove_station', { name: 'Paris (Bercy Seine)' });
  assert.match(all.en, /no longer watched/);
  assert.equal(world.fake.discoveredDevices.length, 0);
  // Not restored from its device at the next start.
  assert.deepEqual(world.service.removed, [STATION.bercy]);
});

test('the widget: the timetable of the station, valid for the core', async (t) => {
  const { world, device } = await bercy(t);
  await action(world, 'add_station', { station: 'Paris (Bercy Seine)', destination: 'Lyon' });
  await world.service.refresh();
  const content = await widget(world, 'departures', {
    settings: { station: device.external_id, rows: '3' },
    language: 'en',
  });
  assert.deepEqual(validateWidgetContent(content), []);
  const [heading, legend, status] = content.components;
  assert.equal(heading.text, 'FlixBus · Paris (Bercy Seine)');
  assert.equal(legend.variant, 'caption');
  assert.deepEqual(
    status.items.map((item) => [item.label, item.value, item.color]),
    [
      ['18:15 → Lyon (Gerland)', '56 min · 40 seats · direct', 'success'],
      ['21:15 → Lyon (Gerland)', '236 min · 15 seats · direct', 'success'],
      ['23:50 → Toulouse', '391 min · 8 seats · direct', 'success'],
    ],
  );
  const none = await widget(world, 'departures', { settings: {}, language: 'fr' });
  assert.deepEqual(validateWidgetContent(none), []);
  assert.match(none.components[0].text, /Choisissez une gare/);
});

test('the widget can hide the sold-out buses and the legend', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  await action(world, 'add_station', { station: 'Paris (Porte Maillot)', destination: 'Lyon' });
  const device = await create(world, 'Maillot');
  const shown = await widget(world, 'departures', {
    settings: { station: device.external_id },
    language: 'fr',
  });
  assert.equal(shown.components[2].items[0].value, '261 min · complet · direct');
  assert.equal(shown.components[2].items[0].color, 'danger');
  const hidden = await widget(world, 'departures', {
    settings: { station: device.external_id, show_sold_out: false, show_legend: false },
    language: 'fr',
  });
  assert.deepEqual(validateWidgetContent(hidden), []);
  assert.equal(hidden.components.length, 2);
  assert.match(hidden.components[1].text, /Aucun car prévu/);
});

test('the scene action: numbers and a sentence; red when the station is gone', async (t) => {
  const { world, device } = await bercy(t);
  const ack = await world.fake.sceneAction('get_next_departures', { station: device.external_id });
  assert.equal(ack.success, true);
  const out = ack.data.outputs;
  assert.equal(out.departure_time, '23:50');
  assert.equal(out.minutes, 391);
  assert.equal(out.sold_out, 0);
  assert.equal(
    out.sentence,
    'Prochain FlixBus au départ de Paris (Bercy Seine) : 23:50 pour Toulouse, dans 391 min, 8 places restantes, puis 08:15 pour Toulouse.',
  );
  const gone = await world.fake.sceneAction('get_next_departures', { station: 'nope' });
  assert.equal(gone.success, false);
  assert.match(gone.error.fr, /n'est plus suivie/);
});

test('changing a bus in the answer moves the states (fixture helper sanity)', async (t) => {
  const { world, device } = await bercy(t);
  world.network.trips['paris-toulouse-02.12.2026'] = changeBus(
    world.network.trips['paris-toulouse-02.12.2026'],
    '2026-12-02T23:50:00+01:00',
    { available: { seats: 2, bike_slots: 0 } },
  );
  world.clock.advance(10 * 60000);
  await world.service.refresh();
  assert.equal(lastState(world, device, 'seats'), 2);
});

test('a destination in the city of the station is refused in red', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  const ack = await world.fake.action('add_station', {
    station: 'Paris (Bercy Seine)',
    destination: 'Paris',
  });
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /La gare est à Paris/);
});

test('one station failing while another answers: one warning, said in the status', async (t) => {
  const { world } = await bercy(t);
  await action(world, 'add_station', { station: 'Toulouse', destination: 'Paris' });
  await create(world, 'Toulouse');
  const logs = captureLogs(t, 'info');
  const fetch = world.network.fetch;
  world.network.fetch = async (url, options) =>
    url.includes(`from_city_id=${'40dfd612-8646-11e6-9066-549f350fcb0c'}`)
      ? new Response('{}', { status: 400 })
      : fetch(url, options);
  world.service.api.fetch = world.network.fetch;
  for (let i = 0; i < 2; i += 1) {
    world.clock.advance(10 * 60000);
    await world.service.refresh();
  }
  assert.deepEqual(
    logs.map((l) => l.level),
    ['warn'],
  );
  assert.match(world.service.status().en, /Toulouse → Paris — device created — last read failed/);
  assert.equal(world.fake.connectionStatus.connected, true);
});

test('sold out fires once per bus, even when seats come back', async (t) => {
  const world = await createWorld();
  t.after(() => world.app.stop());
  await stageEverything(world);
  const before = world.fake.sceneEvents.length;
  const key = 'paris-lyon-02.12.2026';
  const soldOut = world.network.trips[key];
  world.network.trips[key] = changeBus(soldOut, '2026-12-02T21:15:00+01:00', {
    status: 'available',
    available: { seats: 2, bike_slots: 0 },
  });
  await world.service.refresh();
  world.network.trips[key] = soldOut;
  await world.service.refresh();
  assert.deepEqual(
    world.fake.sceneEvents.slice(before).filter((e) => e.key === 'departure_sold_out'),
    [],
  );
});
