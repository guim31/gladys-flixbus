// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`, Gladys 5.1+).
//
// - departures: the timetable of one watched station — a status row per bus
//   ("18:15 → Lyon (Gerland)" / "12 min · 40 seats · direct"), green with
//   seats left, orange under 5 seats, red when sold out; the heading is the
//   name given in Gladys, the caption the legend. The legend and the sold-out
//   buses can be hidden.
//
// Budget of the core: 8 components, 2 texts, a status of 10 rows at most.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { clip } from './devices.js';
import { TEXT, say } from './messages.js';

export const ROW_OPTIONS = [3, 5, 8, 10];
const DEFAULT_ROWS = 5;
const MAX_LABEL = 40;
const FEW_SEATS = 5;

const t = (language, key, params) => say(TEXT, language, key, params);

export function seatsColor(departure) {
  if (departure.full) {
    return WIDGET_COLORS.DANGER;
  }
  return departure.seats < FEW_SEATS ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS;
}

/** "12 min · 40 seats · direct": 40 characters at most. */
export function departureValue(departure, language) {
  return clip(
    [
      t(language, 'wait', { minutes: departure.minutes }),
      departure.full ? t(language, 'full') : t(language, 'seats', { seats: departure.seats }),
      departure.transfers > 0
        ? t(language, 'transfers', { count: departure.transfers })
        : t(language, 'direct'),
    ].join(' · '),
    40,
  );
}

async function departuresContent(service, { settings, language }) {
  const ttl = 60;
  if (!settings?.station) {
    return { ttl_seconds: ttl, components: [{ type: 'text', text: t(language, 'pickStation') }] };
  }
  const found = await service.boardOf(settings.station);
  if (!found) {
    return { ttl_seconds: ttl, components: [{ type: 'text', text: t(language, 'gone') }] };
  }
  const { watch } = found;
  // The name the user gave the device in Gladys, else the station.
  const device = (service.gladys.devices ?? []).find((d) => d.external_id === settings.station);
  const components = [
    { type: 'text', variant: 'heading', text: clip(device?.name || watch.name, 40) },
  ];
  if (!found.departures) {
    components.push({ type: 'text', variant: 'body', text: t(language, 'loading') });
    return { ttl_seconds: ttl, components };
  }
  const departures =
    settings.show_sold_out === false
      ? found.departures.filter((departure) => !departure.full)
      : found.departures;
  if (departures.length === 0) {
    components.push({ type: 'text', variant: 'body', text: t(language, 'noDeparture') });
    return { ttl_seconds: ttl, components };
  }
  if (settings.show_legend !== false) {
    components.push({ type: 'text', variant: 'caption', text: t(language, 'legend') });
  }
  const rows = ROW_OPTIONS.includes(Number(settings.rows)) ? Number(settings.rows) : DEFAULT_ROWS;
  components.push({
    type: 'status',
    items: departures.slice(0, rows).map((departure) => ({
      label: clip(`${departure.time} → ${departure.arrivalStation}`, MAX_LABEL),
      value: departureValue(departure, language),
      color: seatsColor(departure),
    })),
  });
  return { ttl_seconds: ttl, components };
}

export const WIDGETS = {
  departures: { get: departuresContent },
};
