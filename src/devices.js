// -----------------------------------------------------------------------------
// The Gladys devices: one per watched bus station, its destinations merged:
// minutes to the next bus and to the following one, the next bus and its
// destination, the buses leaving within the hour and the seats left on the
// next one.
//
// Read-only, no polling: the service refreshes everything on its own timer
// (src/service.js), Gladys never polls (`should_poll: false`). Countdowns and
// texts keep no history: a value recomputed every minute whose past means
// nothing would write thousands of rows a day per station.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { NAMES, TEXT, say } from './messages.js';

export const STATION_TYPE = 'station';
// Published when no bus is scheduled.
export const NO_DEPARTURE_MINUTES = 1440;
export const MAX_COUNT = 100;
export const MAX_SEATS = 999;
export const MAX_TEXT_STATE = 200;
export const STATION_FEATURES = ['next', 'following', 'departure', 'hour', 'seats'];

/** Shortens a text to `max` characters, with an ellipsis. */
export function clip(text, max) {
  const value = String(text ?? '');
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
}

const readOnly = { read_only: true, has_feedback: false, keep_history: false };

const countdown = (name, externalId) => ({
  name,
  external_id: externalId,
  category: DEVICE_FEATURE_CATEGORIES.DURATION,
  type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
  unit: DEVICE_FEATURE_UNITS.MINUTES,
  min: 0,
  max: NO_DEPARTURE_MINUTES,
  ...readOnly,
});

const counter = (name, externalId, max) => ({
  name,
  external_id: externalId,
  category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
  min: 0,
  max,
  ...readOnly,
});

/** The names of the destinations of a watch: "Lyon, Toulouse". */
export const destinationsOf = (watch) => watch.destinations.map((d) => d.name).join(', ');

/**
 * The device of a watched station. Its external id is the FlixBus id of the
 * station: adding a destination never makes a new device.
 * @param {object} gladys
 * @param {{ station: string, name: string, city: string, destinations: object[] }} watch
 * @param {string} language
 */
export function buildStationDevice(gladys, watch, language) {
  const ids = gladys.externalIds(STATION_TYPE, watch.station);
  const names = NAMES[language] ?? NAMES.en;
  return {
    name: clip(`FlixBus · ${watch.name}`, 80),
    external_id: ids.device,
    should_poll: false,
    // What is needed to watch the station again when /data is lost (as of the
    // last "Update" of the device in Gladys: destinations added later are not in it).
    params: [
      { name: 'station_id', value: watch.station },
      { name: 'station_name', value: watch.name },
      { name: 'city_id', value: watch.city },
      { name: 'utc_offset', value: String(watch.offset ?? 0) },
      {
        name: 'destinations',
        value: JSON.stringify(watch.destinations.map(({ id, name }) => ({ id, name }))),
      },
    ],
    features: [
      countdown(names.next, ids.feature('next')),
      countdown(names.following, ids.feature('following')),
      {
        name: names.departure,
        external_id: ids.feature('departure'),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        // NOT NULL in the core, even for a text (422 on "Add to Gladys" without).
        min: 0,
        max: 0,
        ...readOnly,
      },
      counter(names.hour, ids.feature('hour'), MAX_COUNT),
      counter(names.seats, ids.feature('seats'), MAX_SEATS),
    ],
  };
}

/** "18:15 → Lyon (Gerland)", or "No bus scheduled". */
export function departureText(departure, language) {
  if (!departure) {
    return say(TEXT, language, 'noDeparture');
  }
  return clip(`${departure.time} → ${departure.arrivalStation}`, MAX_TEXT_STATE);
}

/**
 * The states of a watched station.
 * @param {object} gladys
 * @param {object} watch
 * @param {object[]} departures aged departures (src/departures.js)
 * @param {string} language
 */
export function stationStates(gladys, watch, departures, language) {
  const ids = gladys.externalIds(STATION_TYPE, watch.station);
  const [next, following] = departures;
  const minutes = (departure) =>
    departure ? Math.min(departure.minutes, NO_DEPARTURE_MINUTES) : NO_DEPARTURE_MINUTES;
  return [
    { device_feature_external_id: ids.feature('next'), state: minutes(next) },
    { device_feature_external_id: ids.feature('following'), state: minutes(following) },
    { device_feature_external_id: ids.feature('departure'), text: departureText(next, language) },
    {
      device_feature_external_id: ids.feature('hour'),
      state: Math.min(departures.filter((d) => d.minutes < 60).length, MAX_COUNT),
    },
    {
      device_feature_external_id: ids.feature('seats'),
      state: next ? Math.min(next.seats, MAX_SEATS) : 0,
    },
  ];
}
