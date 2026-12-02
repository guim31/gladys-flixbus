// -----------------------------------------------------------------------------
// The FlixBus service: the watched stations and their destinations
// (configuration actions, /data), their devices, the refresh timer (one trip
// search per destination, two near midnight), the minute ticker (countdowns
// and scene triggers between two reads) and the configuration actions.
//
// Triggers never fire at the first look after a start: what was already
// there when the integration started is not news. Their memories live in RAM
// only (a bus lives in the timetable for a day, and /data is often an SD card).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import {
  NO_DEPARTURE_MINUTES,
  STATION_TYPE,
  buildStationDevice,
  clip,
  destinationsOf,
  stationStates,
} from './devices.js';
import {
  aged,
  fold,
  mergeDepartures,
  parseDepartures,
  pickCity,
  pickStation,
} from './departures.js';
import { Flixbus, UUID, apiDate } from './flixbus.js';
import { ActionFailure, TEXT, say, sayAll } from './messages.js';

const logger = createLogger({ name: 'flixbus' });

export const TRIGGERS = {
  SOON: 'departure_soon',
  SOLD_OUT: 'departure_sold_out',
};
// Options of the threshold filter (manifest `scene_triggers`).
export const SOON_MINUTES = [5, 10, 15, 20, 30, 45, 60];

export const MAX_WATCHES = 10;
export const MAX_DESTINATIONS = 5;
const SEARCH_RESULTS = 10;
const LANGS = ['en', 'fr', 'de', 'es'];
// Fewer upcoming buses than this in the day's answer: the next day is read too.
const ENOUGH_DEPARTURES = 3;
const DAY_MS = 24 * 3600 * 1000;
// A value that does not change is published again this often, so that Gladys
// does not show it as stale ("no recent value" after 48 h).
const HEARTBEAT_MS = 6 * 3600 * 1000;
// Scene events sent per minute at most: the core refuses more than 300.
const EVENTS_PER_MINUTE = 200;
// A countdown threshold crossed more than this many minutes ago is too late to announce.
const SOON_SLACK = 2;

const each = (fn) => Object.fromEntries(LANGS.map((lang) => [lang, fn(lang)]));

const fail = (key, params) => new ActionFailure(sayAll(TEXT, key, params));

const cleanDestinations = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((d) => UUID.test(String(d?.id ?? '')) && d?.name)
    .map((d) => ({ id: d.id, name: String(d.name) }))
    .slice(0, MAX_DESTINATIONS);

export class FlixbusService {
  /**
   * @param {object} options
   * @param {object} options.gladys GladysIntegration (or the fake one)
   * @param {object} options.store Store (src/store.js)
   * @param {typeof fetch} [options.fetch]
   * @param {() => number} [options.now]
   * @param {boolean} [options.timers] false in the tests: refresh and tick by hand
   */
  constructor({ gladys, store, fetch, now = Date.now, timers = true }) {
    this.gladys = gladys;
    this.store = store;
    this.config = { language: 'fr', refreshSeconds: 600 };
    this.api = new Flixbus({ fetch });
    this.now = now;
    this.timers = timers;
    this.watches = [];
    this.removed = [];
    // station id → { departures, at }
    this.boards = new Map();
    // station id → Map(ride → { at, soon: Set, full }), RAM only.
    this.seen = new Map();
    this.refreshedAt = 0;
    this.attemptedAt = 0;
    this.lastError = null;
    // Stations whose last read failed while others answered.
    this.failedWatches = new Set();
    this.warnedWatches = new Set();
    this.inflight = null;
    this.timer = null;
    this.ticker = null;
  }

  // --- Lifecycle ---------------------------------------------------------------

  async start(config) {
    this.config = config;
    const saved = await this.store.load();
    this.watches = Array.isArray(saved.watches)
      ? saved.watches
          .filter((watch) => UUID.test(watch?.station ?? '') && UUID.test(watch?.city ?? ''))
          .map((watch) => ({ ...watch, destinations: cleanDestinations(watch.destinations) }))
      : [];
    this.removed = Array.isArray(saved.removed) ? saved.removed : [];
    await this.restoreFromDevices();
    await this.publishDiscovered();
    await this.gladys.setConnectionStatus(true).catch(() => {});
    this.startTimer();
  }

  async resync(config) {
    await this.reconfigure(config, { force: true });
  }

  async reconfigure(config, { force = false } = {}) {
    const previous = this.config;
    this.config = config;
    if (previous.refreshSeconds !== config.refreshSeconds) {
      this.startTimer();
    }
    if (force || previous.language !== config.language) {
      await this.publishDiscovered();
      await this.refresh({ republish: true });
    }
  }

  startTimer() {
    clearInterval(this.timer);
    clearInterval(this.ticker);
    this.timer = null;
    this.ticker = null;
    if (!this.timers) {
      return;
    }
    this.timer = setInterval(() => {
      this.refresh().catch((err) => logger.error('Refresh failed', err));
    }, this.config.refreshSeconds * 1000);
    this.timer.unref?.();
    // Between two reads, the countdowns and the "time to leave" trigger go on
    // every minute from the last timetable (only the changed states are sent).
    // It only reads the last timetables: it runs during a slow read too.
    this.ticker = setInterval(() => {
      this.tick().catch((err) => logger.error('Countdown failed', err));
    }, 60000);
    this.ticker.unref?.();
  }

  async stop() {
    clearInterval(this.timer);
    clearInterval(this.ticker);
    this.timer = null;
    this.ticker = null;
    await this.inflight?.catch(() => {});
    await this.store.flush();
  }

  save() {
    return this.store.save({ watches: this.watches, removed: this.removed });
  }

  // --- Devices ----------------------------------------------------------------

  deviceId(watch) {
    return this.gladys.externalIds(STATION_TYPE, watch.station).device;
  }

  isCreated(externalId) {
    return (this.gladys.devices ?? []).some((device) => device.external_id === externalId);
  }

  watchOfDevice(externalId) {
    return this.watches.find((watch) => this.deviceId(watch) === externalId) ?? null;
  }

  createdWatches() {
    return this.watches.filter((watch) => this.isCreated(this.deviceId(watch)));
  }

  /** The stations of the devices created in Gladys but missing from /data. */
  async restoreFromDevices() {
    let devices;
    try {
      devices = await this.gladys.getDevices();
    } catch (err) {
      logger.warn(`Cannot read the devices of the integration: ${err.message}`);
      return;
    }
    const param = (device, name) => device.params?.find((p) => p.name === name)?.value ?? '';
    let changed = false;
    for (const device of devices ?? []) {
      const station = String(param(device, 'station_id'));
      const city = String(param(device, 'city_id'));
      if (!UUID.test(station) || !UUID.test(city)) {
        continue;
      }
      let destinations = [];
      try {
        destinations = cleanDestinations(JSON.parse(param(device, 'destinations') || '[]'));
      } catch {
        // A broken parameter: the station comes back without destination.
      }
      // A station removed by the user keeps its device until deleted: not restored.
      if (!this.removed.includes(station) && !this.watches.some((w) => w.station === station)) {
        this.watches.push({
          station,
          name: String(param(device, 'station_name') || station),
          city,
          offset: Number(param(device, 'utc_offset')) || 0,
          destinations,
        });
        changed = true;
      }
    }
    if (changed) {
      logger.info(`${this.watches.length} station(s) restored from the Gladys devices`);
      await this.save();
    }
  }

  async publishDiscovered() {
    const language = this.config.language;
    try {
      await this.gladys.publishDiscoveredDevices(
        this.watches.map((watch) => buildStationDevice(this.gladys, watch, language)),
      );
    } catch (err) {
      logger.warn(`Cannot publish the discovered devices: ${err.message}`);
    }
  }

  async onDeviceCreated(device) {
    if (!this.watchOfDevice(device?.external_id)) {
      return;
    }
    // A state published before the device existed was dropped by the core:
    // everything again, then the widgets showing it.
    await this.refresh({ republish: true });
    this.gladys.requestWidgetRefresh?.('departures');
  }

  // --- Refresh ----------------------------------------------------------------

  /** Polling fallback: Gladys does not poll these devices, but if it did. */
  async poll() {
    const last = Math.max(this.refreshedAt, this.attemptedAt);
    if (this.now() - last >= (this.config.refreshSeconds * 1000) / 2) {
      await this.refresh();
    }
  }

  refresh(options = {}) {
    if (this.inflight) {
      // A read in progress may predate a device just created: one more read
      // after it, shared by every caller arriving meanwhile.
      this.queuedRepublish ||= Boolean(options.republish);
      this.queued ??= this.inflight
        .catch(() => {})
        .then(() => {
          const republish = this.queuedRepublish;
          this.queued = null;
          this.queuedRepublish = false;
          return this.refresh({ republish });
        });
      return this.queued;
    }
    this.attemptedAt = this.now();
    this.inflight = this.doRefresh(options).finally(() => {
      this.inflight = null;
    });
    return this.inflight;
  }

  /**
   * The departures of every watch: one search per city, destination and day,
   * shared by the stations of a same city. A watch whose search failed keeps
   * its last timetable; every search failing is FlixBus down.
   */
  async read(watches) {
    const answers = new Map();
    let failures = 0;
    let lastFailure = null;
    const search = async (city, destination, date) => {
      const key = `${city}|${destination}|${date}`;
      if (!answers.has(key)) {
        try {
          answers.set(key, await this.api.trips(city, destination, date, this.config.language));
        } catch (err) {
          answers.set(key, null);
          failures += 1;
          lastFailure = err;
          logger.debug(`Cannot read the trips ${key}: ${err.message}`);
        }
      }
      return answers.get(key);
    };
    const boards = new Map();
    this.failedWatches = new Set();
    for (const watch of watches) {
      const lists = [];
      let complete = true;
      for (const destination of watch.destinations) {
        const now = this.now();
        const today = await search(watch.city, destination.id, apiDate(now, watch.offset));
        if (!today) {
          complete = false;
          break;
        }
        let departures = parseDepartures(today, watch.station, destination.name);
        if (aged(departures, now).length < ENOUGH_DEPARTURES) {
          const tomorrow = await search(
            watch.city,
            destination.id,
            apiDate(now + DAY_MS, watch.offset),
          );
          if (tomorrow) {
            departures = mergeDepartures([
              departures,
              parseDepartures(tomorrow, watch.station, destination.name),
            ]);
          }
        }
        lists.push(departures);
      }
      if (!complete) {
        this.failedWatches.add(watch.station);
      } else {
        boards.set(watch.station, { departures: mergeDepartures(lists), at: this.now() });
      }
    }
    if (failures > 0 && failures === answers.size) {
      throw lastFailure;
    }
    return boards;
  }

  async doRefresh({ republish = false } = {}) {
    const watches = this.createdWatches();
    if (watches.length === 0) {
      return;
    }
    let boards;
    try {
      boards = await this.read(watches);
    } catch (err) {
      if (!this.lastError) {
        logger.warn(`Cannot read FlixBus: ${err.message}`);
        await this.gladys
          .setConnectionStatus(false, sayAll(TEXT, 'serviceDown', { error: err.message }))
          .catch(() => {});
      } else {
        logger.debug(`Cannot read FlixBus: ${err.message}`);
      }
      this.lastError = err.message;
      // The countdowns go on from the last timetable.
      await this.tick({ force: republish });
      return;
    }
    if (this.lastError) {
      logger.info('FlixBus reachable again');
      this.lastError = null;
      await this.gladys.setConnectionStatus(true).catch(() => {});
    }
    this.refreshedAt = this.now();
    // One station failing while the others answer: said once, and when it is back.
    for (const watch of watches) {
      const failed = this.failedWatches.has(watch.station);
      if (failed && !this.warnedWatches.has(watch.station)) {
        this.warnedWatches.add(watch.station);
        logger.warn(`Cannot read the buses of ${watch.name}`);
      } else if (!failed && this.warnedWatches.delete(watch.station)) {
        logger.info(`Buses of ${watch.name} read again`);
      }
    }
    let offsetChanged = false;
    for (const watch of watches) {
      const board = boards.get(watch.station);
      // Removed while FlixBus was read, or its search failed: kept as is.
      if (!board || !this.watches.includes(watch)) {
        continue;
      }
      this.boards.set(watch.station, board);
      // The UTC offset of the station follows its summer time.
      const offset = board.departures.find((d) => d.offset !== null)?.offset;
      if (offset !== undefined && offset !== watch.offset) {
        watch.offset = offset;
        offsetChanged = true;
      }
    }
    if (offsetChanged) {
      await this.save();
    }
    await this.tick({ force: republish });
  }

  /** The states of every created station, then the triggers due. */
  async tick({ force = false } = {}) {
    const language = this.config.language;
    const states = [];
    const events = [];
    for (const watch of this.createdWatches()) {
      const board = this.boards.get(watch.station);
      if (board) {
        const departures = aged(board.departures, this.now());
        states.push(...stationStates(this.gladys, watch, departures, language));
        events.push(...this.detect(watch, departures));
      }
    }
    if (states.length > 0) {
      if (force) {
        this.gladys.forgetPublishedStates?.();
      }
      try {
        await this.gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
        if (this.publishFailed) {
          this.publishFailed = false;
          logger.info('States published again');
        }
      } catch (err) {
        // Gladys restarting: said once, the next minute sends them again.
        if (!this.publishFailed) {
          logger.warn(`Cannot publish ${states.length} state(s): ${err.message}`);
        }
        this.publishFailed = true;
      }
    }
    for (const { key, data } of events) {
      await this.fire(key, data);
    }
  }

  // --- Scene triggers ----------------------------------------------------------

  /** The data every event of a departure carries. */
  eventData(watch, departure) {
    return {
      station: this.deviceId(watch),
      station_name: watch.name,
      destination: departure.destination,
      arrival_station: departure.arrivalStation,
      departure_time: departure.time,
      minutes: departure.minutes,
      seats: departure.seats,
      transfers: departure.transfers,
    };
  }

  /**
   * The two triggers, each once per bus: "time to leave" when the countdown
   * reaches a threshold, "sold out" when a bus with seats left becomes full.
   */
  detect(watch, departures) {
    const firstLook = !this.seen.has(watch.station);
    const previous = this.seen.get(watch.station) ?? new Map();
    const current = new Map();
    const events = [];
    for (const departure of departures) {
      let memory = previous.get(departure.key);
      if (!memory) {
        // First seen: the thresholds already passed and a bus already full are not news.
        memory = {
          at: departure.at,
          soon: new Set(SOON_MINUTES.filter((minutes) => departure.minutes <= minutes)),
          soldOut: departure.full,
        };
      } else if (!firstLook) {
        for (const threshold of SOON_MINUTES) {
          if (departure.minutes <= threshold && !memory.soon.has(threshold)) {
            memory.soon.add(threshold);
            if (departure.minutes >= threshold - SOON_SLACK) {
              events.push({
                key: TRIGGERS.SOON,
                data: { ...this.eventData(watch, departure), threshold: String(threshold) },
              });
            }
          }
        }
        if (departure.full && !memory.soldOut) {
          memory.soldOut = true;
          events.push({ key: TRIGGERS.SOLD_OUT, data: this.eventData(watch, departure) });
        }
      }
      memory.at = departure.at;
      current.set(departure.key, memory);
    }
    // A bus missing from one answer may come back in the next: its memory is
    // kept until its time, so that it never fires twice.
    const now = this.now();
    for (const [ride, memory] of previous) {
      if (!current.has(ride) && memory.at > now) {
        current.set(ride, memory);
      }
    }
    this.seen.set(watch.station, current);
    return events;
  }

  async fire(key, data) {
    const minute = Math.floor(this.now() / 60000);
    if (this.eventMinute !== minute) {
      this.eventMinute = minute;
      this.eventCount = 0;
      this.dropWarned = false;
    }
    this.eventCount += 1;
    if (this.eventCount > EVENTS_PER_MINUTE) {
      if (!this.dropWarned) {
        this.dropWarned = true;
        logger.warn(`More than ${EVENTS_PER_MINUTE} events this minute: the next ones are dropped`);
      }
      return;
    }
    try {
      await this.gladys.publishSceneEvent(key, data);
      this.fireFailed = false;
    } catch (err) {
      if (!this.fireFailed) {
        logger.warn(`Cannot fire the ${key} trigger: ${err.message}`);
      }
      this.fireFailed = true;
    }
  }

  // --- Readings for the widgets and the scene actions -------------------------

  /** The watch and upcoming departures of a station device, or null when it is not watched. */
  async boardOf(externalId) {
    const watch = this.watchOfDevice(externalId);
    if (!watch) {
      return null;
    }
    const interval = this.config.refreshSeconds * 1000;
    const at = this.boards.get(watch.station)?.at;
    if (
      this.isCreated(externalId) &&
      (!at || this.now() - at > interval * 2) &&
      // FlixBus down or just tried: no read per widget load nor scene action.
      !(this.attemptedAt && this.now() - this.attemptedAt < 60000)
    ) {
      await this.refresh();
    }
    const board = this.boards.get(watch.station);
    return { watch, departures: board ? aged(board.departures, this.now()) : null };
  }

  /** "Next FlixBus from Paris (Bercy Seine): 18:15 to Lyon, in 12 min, 40 seats left, then …". */
  sentence(watch, departures, language) {
    const [first, second] = departures;
    if (!first) {
      return say(TEXT, language, 'nothingAt', { station: watch.name });
    }
    const when =
      first.minutes === 0
        ? say(TEXT, language, 'now')
        : say(TEXT, language, 'in', { minutes: first.minutes });
    return `${say(TEXT, language, 'sentence', {
      time: first.time,
      destination: first.arrivalStation,
      station: watch.name,
      when,
      seats: first.full
        ? say(TEXT, language, 'soldOut')
        : say(TEXT, language, 'seatsLeft', { seats: first.seats }),
    })}${
      second
        ? say(TEXT, language, 'then', { time: second.time, destination: second.arrivalStation })
        : ''
    }.`;
  }

  /** The numbers of the scene action, for the next bus. */
  summary(watch, departures, language) {
    const [next, following] = departures;
    return {
      sentence: this.sentence(watch, departures, language),
      station_name: watch.name,
      destination: next?.destination ?? '',
      arrival_station: next?.arrivalStation ?? '',
      departure_time: next?.time ?? '',
      minutes: next ? next.minutes : NO_DEPARTURE_MINUTES,
      following_minutes: following ? following.minutes : NO_DEPARTURE_MINUTES,
      seats: next ? next.seats : 0,
      sold_out: next?.full ? 1 : 0,
      within_hour: departures.filter((d) => d.minutes < 60).length,
    };
  }

  // --- Configuration actions -------------------------------------------------

  /** FlixBus down: a red message in every language. */
  async call(fn) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ActionFailure) {
        throw err;
      }
      throw fail('serviceDown', { error: err.message });
    }
  }

  cities(text) {
    return this.call(() => this.api.cities(text, this.config.language));
  }

  /** "• Paris (Bercy Seine) — Paris, FR". */
  stationLine(station) {
    return `• ${station.name} — ${station.cityName}${station.country ? `, ${station.country}` : ''}`;
  }

  async searchStations({ query } = {}) {
    const text = String(query ?? '').trim();
    if (!text) {
      throw fail('searchNeedText');
    }
    const found = pickStation(await this.cities(text), '');
    if (found.length === 0) {
      throw fail('searchNone', { query: text });
    }
    const shown = found.slice(0, SEARCH_RESULTS);
    return each(
      (lang) =>
        `${say(TEXT, lang, 'searchFound', { count: found.length })}\n${shown
          .map((station) => this.stationLine(station))
          .join(
            '\n',
          )}${found.length > shown.length ? '\n…' : ''}\n${say(TEXT, lang, 'searchHint')}`,
    );
  }

  async addStation({ station: query, destination: destinationQuery } = {}) {
    const text = String(query ?? '').trim();
    if (!text) {
      throw fail('searchNeedText');
    }
    const destinationText = String(destinationQuery ?? '').trim();
    if (!destinationText) {
      throw fail('needDestination');
    }
    const found = pickStation(await this.cities(text), text);
    if (found.length === 0) {
      throw fail('searchNone', { query: text });
    }
    if (found.length > 1) {
      const list = found
        .slice(0, SEARCH_RESULTS)
        .map((station) => this.stationLine(station))
        .join('\n');
      throw new ActionFailure(each((lang) => `${say(TEXT, lang, 'addAmbiguous')}\n${list}`));
    }
    const cities = pickCity(await this.cities(destinationText), destinationText);
    if (cities.length === 0) {
      throw fail('cityUnknown', { query: destinationText });
    }
    if (cities.length > 1) {
      const list = cities
        .slice(0, SEARCH_RESULTS)
        .map(
          (city) =>
            `• ${city.name}${city.country ? `, ${String(city.country).toUpperCase()}` : ''}`,
        )
        .join('\n');
      throw new ActionFailure(each((lang) => `${say(TEXT, lang, 'cityAmbiguous')}\n${list}`));
    }
    const [station] = found;
    const destination = { id: cities[0].id, name: clip(cities[0].name, 40) };
    const params = { name: station.name, destination: destination.name };
    // FlixBus refuses a trip within one city (HTTP 400).
    if (destination.id === station.city) {
      throw fail('sameCity', { destination: destination.name });
    }
    const known = this.watches.find((watch) => watch.station === station.id);
    if (known) {
      if (known.destinations.some((d) => d.id === destination.id)) {
        return each((lang) => say(TEXT, lang, 'alreadyWatched', params));
      }
      if (known.destinations.length >= MAX_DESTINATIONS) {
        throw fail('tooManyDestinations', { max: MAX_DESTINATIONS });
      }
      known.destinations.push(destination);
      await this.save();
      // The new destination is in the params of the device: kept if /data is lost.
      await this.publishDiscovered();
      logger.info(`Destination added: ${station.name} → ${destination.name}`);
      this.refreshSoon();
      return each((lang) => say(TEXT, lang, 'destinationAdded', params));
    }
    if (this.watches.length >= MAX_WATCHES) {
      throw fail('tooMany', { max: MAX_WATCHES });
    }
    this.watches.push({
      station: station.id,
      name: clip(station.name, 60),
      city: station.city,
      offset: station.offset,
      destinations: [destination],
    });
    this.removed = this.removed.filter((removed) => removed !== station.id);
    await this.save();
    await this.publishDiscovered();
    logger.info(`Station added: ${station.name} → ${destination.name}`);
    return each((lang) => say(TEXT, lang, 'added', params));
  }

  /** A destination added to a created station is read without waiting for the timer. */
  refreshSoon() {
    this.refresh({ republish: false }).catch((err) => logger.error('Refresh failed', err));
  }

  async removeStation({ name, destination } = {}) {
    const text = fold(name);
    const found = this.watches.filter((watch) => fold(watch.name) === text);
    if (found.length === 0) {
      throw fail('removeUnknown', { query: String(name ?? '').trim() });
    }
    if (found.length > 1) {
      throw fail('removeAmbiguous');
    }
    const [watch] = found;
    const destinationText = fold(destination);
    if (destinationText) {
      const kept = watch.destinations.filter((d) => fold(d.name) !== destinationText);
      if (kept.length === watch.destinations.length) {
        throw fail('removeNoDestination', {
          name: watch.name,
          destination: String(destination).trim(),
        });
      }
      // The last destination gone: the station is no longer watched.
      if (kept.length > 0) {
        const removed = watch.destinations.find((d) => fold(d.name) === destinationText);
        watch.destinations = kept;
        await this.save();
        await this.publishDiscovered();
        logger.info(`Destination removed: ${watch.name} → ${removed.name}`);
        this.refreshSoon();
        return each((lang) =>
          say(TEXT, lang, 'destinationRemoved', { name: watch.name, destination: removed.name }),
        );
      }
    }
    this.watches = this.watches.filter((known) => known !== watch);
    this.boards.delete(watch.station);
    this.seen.delete(watch.station);
    if (!this.removed.includes(watch.station)) {
      this.removed.push(watch.station);
    }
    await this.save();
    await this.publishDiscovered();
    logger.info(`Station removed: ${watch.name}`);
    return each((lang) => say(TEXT, lang, 'removed', { name: watch.name }));
  }

  status() {
    return each((lang) => {
      if (this.watches.length === 0) {
        return say(TEXT, lang, 'statusNone');
      }
      const out = [say(TEXT, lang, 'statusStations', { count: this.watches.length })];
      for (const watch of this.watches) {
        const created = this.isCreated(this.deviceId(watch)) ? 'statusCreated' : 'statusNotCreated';
        const failed = this.failedWatches.has(watch.station)
          ? ` — ${say(TEXT, lang, 'statusWatchFailed')}`
          : '';
        out.push(
          `• ${watch.name} → ${destinationsOf(watch)} — ${say(TEXT, lang, created)}${failed}`,
        );
      }
      if (this.refreshedAt) {
        out.push(
          say(TEXT, lang, 'statusRefreshed', {
            age: Math.round((this.now() - this.refreshedAt) / 1000),
          }),
        );
      } else if (this.createdWatches().length === 0) {
        out.push(say(TEXT, lang, 'statusNeverRefreshed'));
      }
      if (this.lastError) {
        out.push(say(TEXT, lang, 'statusError', { error: this.lastError }));
      }
      return out.join('\n');
    });
  }
}
