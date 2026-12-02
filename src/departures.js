// -----------------------------------------------------------------------------
// Pure helpers: the departures of a watched station out of the trip searches,
// their ageing, and the station / city pick of the configuration actions.
// -----------------------------------------------------------------------------

/** Lower case, without accents nor extra spaces: "Bercy Seine" ≈ "bercy  seine". */
export const fold = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** "+01:00" → 3600; null when the date carries no offset. */
export function offsetOf(isoDate) {
  const match = /([+-])(\d{2}):(\d{2})$/.exec(String(isoDate ?? ''));
  if (!match) {
    return null;
  }
  const seconds = Number(match[2]) * 3600 + Number(match[3]) * 60;
  return match[1] === '-' ? -seconds : seconds;
}

/**
 * The departures from one station in the answer of a trip search. A ride is
 * the first bus of a trip: two trips sharing it (other connections, other
 * arrival stations) are one departure.
 *
 * @param {object} answer the trip search answer (src/flixbus.js)
 * @param {string} stationId the watched station (UUID)
 * @param {string} destination the name of the destination city, as the user chose it
 * @returns {object[]} sorted by time
 */
export function parseDepartures(answer, stationId, destination) {
  const stations = answer?.stations ?? {};
  const rides = new Map();
  for (const trip of answer?.trips ?? []) {
    for (const result of Object.values(trip?.results ?? {})) {
      const date = result?.departure?.date;
      const at = Date.parse(date ?? '');
      if (result?.departure?.station_id !== stationId || !Number.isFinite(at)) {
        continue;
      }
      const legs = Array.isArray(result.legs) ? result.legs : [];
      const ride = legs[0]?.ride_id || `${stationId}-${date}`;
      const seats = Number(result.available?.seats);
      const departure = {
        key: ride,
        at,
        // The local time of the station, as written by FlixBus.
        time: String(date).slice(11, 16),
        offset: offsetOf(date),
        destination,
        arrivalStation: stations[result.arrival?.station_id]?.name ?? destination,
        arrivalTime: String(result.arrival?.date ?? '').slice(11, 16),
        transfers: Math.max(0, legs.length - 1),
        seats: Number.isFinite(seats) && seats >= 0 ? seats : 0,
        // An answer without a seat count is not a sold-out bus.
        full: result.status === 'full' || seats === 0,
        status: String(result.status ?? ''),
      };
      const known = rides.get(ride);
      // The most direct trip of a ride speaks for it.
      if (!known || departure.transfers < known.transfers) {
        rides.set(ride, departure);
      }
    }
  }
  return [...rides.values()].sort((a, b) => a.at - b.at);
}

/**
 * Merges the departures read for several destinations: one bus serving two
 * of them is one departure ("Lyon / Grenoble").
 */
export function mergeDepartures(lists) {
  const rides = new Map();
  for (const departure of lists.flat()) {
    const known = rides.get(departure.key);
    if (!known) {
      rides.set(departure.key, { ...departure });
    } else if (!known.destination.split(' / ').includes(departure.destination)) {
      known.destination = `${known.destination} / ${departure.destination}`;
      known.arrivalStation = `${known.arrivalStation} / ${departure.arrivalStation}`;
    }
  }
  return [...rides.values()].sort((a, b) => a.at - b.at);
}

/** The departures still to come at `now`, with their minutes to wait. */
export function aged(departures, now) {
  return departures
    .filter((departure) => departure.at >= now)
    .map((departure) => ({
      ...departure,
      minutes: Math.max(0, Math.floor((departure.at - now) / 60000)),
    }));
}

/** Every bus station of a city search, flat, with its city. */
export function stationsOf(cities) {
  const seen = new Set();
  // An airport is both a city of its own and a station of the big city: once.
  return (cities ?? []).flatMap((city) =>
    (city?.stations ?? [])
      .filter((station) => station?.id && station?.name && !station.is_train)
      .filter((station) => !seen.has(station.id) && seen.add(station.id))
      .map((station) => ({
        id: station.id,
        name: station.name,
        city: city.id,
        cityName: city.name,
        country: String(city.country ?? '').toUpperCase(),
        offset: Number.isFinite(city.timezone_offset_seconds) ? city.timezone_offset_seconds : 0,
      })),
  );
}

/**
 * The station a typed text designates: its exact name, else the only station
 * of the city of that exact name, else the only station found. Several left:
 * the caller lists them.
 */
export function pickStation(cities, text) {
  const all = stationsOf(cities);
  const wanted = fold(text);
  const exact = all.filter((station) => fold(station.name) === wanted);
  if (exact.length > 0) {
    return exact.slice(0, 1);
  }
  const ofCity = all.filter((station) => fold(station.cityName) === wanted);
  if (ofCity.length > 0) {
    return ofCity;
  }
  return all;
}

/** The city a typed text designates: the best exact name, else the only one found. */
export function pickCity(cities, text) {
  const all = (cities ?? []).filter((city) => city?.id && city?.name);
  const wanted = fold(text);
  const exact = all.filter((city) => fold(city.name) === wanted);
  if (exact.length > 0) {
    // Answers come best first: "Paris" is Paris, France.
    return exact.slice(0, 1);
  }
  return all;
}
