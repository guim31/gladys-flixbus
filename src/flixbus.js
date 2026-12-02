// -----------------------------------------------------------------------------
// The public API the FlixBus website uses (https://global.api.flixbus.com):
// not documented nor officially supported, without key. Two reads only:
//
// - the city search (`search/autocomplete/cities`), with the bus stations of
//   each city;
// - the trip search between two cities on a day (`search/service/v4/search`),
//   whose results are the scheduled departures with their seats left.
//
// The station timetable (`gis/v2/timetable/...`) and the live ride tracking
// need an API key: they are not used. The integration therefore sees the
// timetable and the seats, never a delay nor a cancellation.
// -----------------------------------------------------------------------------

export const API_URL = 'https://global.api.flixbus.com';
const HOST = 'global.api.flixbus.com';
const TIMEOUT_MS = 20000;
// An honest agent: the integration, not a browser.
export const USER_AGENT = 'gladys-flixbus (+https://github.com/guim31/gladys-flixbus)';
// FlixBus ids are UUIDs.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class FlixbusError extends Error {}

const pad = (value) => String(value).padStart(2, '0');

/**
 * The day the search wants ("02.12.2026"), seen from a place `offsetSeconds`
 * ahead of UTC.
 */
export function apiDate(ms, offsetSeconds = 0) {
  const date = new Date(ms + offsetSeconds * 1000);
  return `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}.${date.getUTCFullYear()}`;
}

export class Flixbus {
  /** @param {{ fetch?: typeof fetch }} [options] */
  constructor({ fetch: fetchImpl = globalThis.fetch } = {}) {
    this.fetch = fetchImpl;
  }

  async get(path, params) {
    const url = `${API_URL}/${path}?${new URLSearchParams(params)}`;
    let response;
    try {
      response = await this.fetch(url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new FlixbusError(`${HOST}: ${err.name === 'TimeoutError' ? 'timeout' : 'unreachable'}`);
    }
    if (!response.ok) {
      throw new FlixbusError(`${HOST}: HTTP ${response.status}`);
    }
    try {
      return await response.json();
    } catch {
      throw new FlixbusError(`${HOST}: unexpected answer`);
    }
  }

  /**
   * The cities matching a text, best first, each with its bus stations.
   * @returns {Promise<object[]>}
   */
  async cities(query, language = 'en') {
    const data = await this.get('search/autocomplete/cities', {
      q: query,
      lang: language,
      flixbus_cities_only: 'false',
      stations: 'true',
    });
    if (!Array.isArray(data)) {
      throw new FlixbusError(`${HOST}: unexpected answer`);
    }
    return data;
  }

  /**
   * The trips from a city to another on a day (rides after midnight included).
   * @returns {Promise<object>}
   */
  async trips(fromCity, toCity, date, language = 'en') {
    const data = await this.get('search/service/v4/search', {
      from_city_id: fromCity,
      to_city_id: toCity,
      departure_date: date,
      products: JSON.stringify({ adult: 1 }),
      currency: 'EUR',
      locale: language,
      search_by: 'cities',
      include_after_midnight_rides: '1',
    });
    if (!data || !Array.isArray(data.trips)) {
      throw new FlixbusError(`${HOST}: unexpected answer`);
    }
    return data;
  }
}
