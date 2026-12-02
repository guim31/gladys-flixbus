// -----------------------------------------------------------------------------
// The pure helpers, on the real FlixBus answers of test/fixtures/flixbus.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aged,
  fold,
  mergeDepartures,
  offsetOf,
  parseDepartures,
  pickCity,
  pickStation,
} from '../src/departures.js';
import { apiDate } from '../src/flixbus.js';
import { FIXTURE_TIME, STATION, fixture } from './helpers/world.js';

test('the departures of one station only, sorted, with their local time and seats', () => {
  const departures = parseDepartures(fixture('search-paris-lyon-02.json'), STATION.bercy, 'Lyon');
  assert.deepEqual(
    departures.map((d) => d.time),
    ['18:15', '21:15', '00:30', '01:10'],
  );
  const [first] = departures;
  assert.equal(first.arrivalStation, 'Lyon (Gerland)');
  assert.equal(first.seats, 40);
  assert.equal(first.full, false);
  assert.equal(first.transfers, 0);
  assert.equal(first.offset, 3600);
  assert.equal(first.at, Date.parse('2026-12-02T17:15:00Z'));
});

test('a sold-out bus is full, with no seat', () => {
  const [bus] = parseDepartures(fixture('search-paris-lyon-02.json'), STATION.maillot, 'Lyon');
  assert.equal(bus.time, '21:40');
  assert.equal(bus.full, true);
  assert.equal(bus.seats, 0);
});

test('two trips sharing their first bus are one departure', () => {
  const departures = parseDepartures(
    fixture('search-toulouse-paris-02.json'),
    STATION.toulouse,
    'Paris',
  );
  assert.equal(departures.length, 1);
  assert.equal(departures[0].time, '21:25');
});

test('a connection counts its changes', () => {
  const departures = parseDepartures(
    fixture('search-paris-toulouse-03.json'),
    STATION.bercy,
    'Toulouse',
  );
  assert.deepEqual(
    departures.map((d) => [d.time, d.transfers]),
    [
      ['08:15', 0],
      ['20:30', 1],
      ['23:50', 0],
    ],
  );
});

test('a broken answer gives no departure', () => {
  assert.deepEqual(parseDepartures(null, STATION.bercy, 'Lyon'), []);
  assert.deepEqual(parseDepartures({ trips: [{ results: { x: {} } }] }, STATION.bercy, 'Lyon'), []);
});

test('merging: one bus serving two destinations is one departure', () => {
  const bus = { key: 'r1', at: 2, destination: 'Lyon', arrivalStation: 'Lyon (Gerland)' };
  const merged = mergeDepartures([
    [bus, { key: 'r2', at: 1, destination: 'Lyon', arrivalStation: 'Lyon' }],
    [{ ...bus, destination: 'Grenoble', arrivalStation: 'Grenoble' }],
  ]);
  assert.deepEqual(
    merged.map((d) => [d.key, d.destination, d.arrivalStation]),
    [
      ['r2', 'Lyon', 'Lyon'],
      ['r1', 'Lyon / Grenoble', 'Lyon (Gerland) / Grenoble'],
    ],
  );
});

test('ageing drops the buses gone and counts the minutes', () => {
  const departures = parseDepartures(fixture('search-paris-lyon-02.json'), STATION.bercy, 'Lyon');
  assert.deepEqual(
    aged(departures, FIXTURE_TIME).map((d) => d.minutes),
    [56, 236, 431, 471],
  );
  assert.equal(aged(departures, Date.parse('2026-12-02T17:15:30Z'))[0].time, '21:15');
});

test('the search day is the local day of the station', () => {
  // 23:30 UTC is already the next day in Paris (UTC+1).
  const late = Date.parse('2026-12-02T23:30:00Z');
  assert.equal(apiDate(late, 0), '02.12.2026');
  assert.equal(apiDate(late, 3600), '03.12.2026');
  assert.equal(offsetOf('2026-07-02T08:00:00+02:00'), 7200);
  assert.equal(offsetOf('2026-07-02T08:00:00-05:00'), -18000);
  assert.equal(offsetOf('nope'), null);
});

test('picking a station: exact name, else the stations of the city', () => {
  const cities = fixture('ac-paris.json');
  assert.deepEqual(
    pickStation(cities, 'paris  (BERCY seine)').map((s) => [s.id, s.city, s.offset]),
    [[STATION.bercy, '40de8964-8646-11e6-9066-549f350fcb0c', 3600]],
  );
  assert.equal(pickStation(cities, 'Paris').length, 9);
  const toulouse = pickStation(fixture('ac-toulouse.json'), 'Toulouse');
  assert.deepEqual(
    toulouse.map((s) => s.id),
    [STATION.toulouse],
  );
  assert.deepEqual(pickStation([], 'x'), []);
});

test('picking a city: the best exact name first', () => {
  const [lyon] = pickCity(fixture('ac-lyon.json'), 'lyon');
  assert.equal(lyon.name, 'Lyon');
  assert.equal(fold('  Évry   Courcouronnes '), 'evry courcouronnes');
});
