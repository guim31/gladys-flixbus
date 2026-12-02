# FlixBus for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) external integration: the next **FlixBus**
coaches from your bus stations towards the cities you choose — departure time, countdown, buses
within the hour and seats left — from the public API of the FlixBus website. No account, no key.

> **Developed without an official API: feedback welcome.** The integration is built and tested on
> real FlixBus answers (recorded on a Wednesday evening at Paris Bercy Seine, Paris Porte Maillot and
> Toulouse) and its container was run against the live API; it has not yet run in a Gladys
> installation. Please report what works and what does not in the
> [issues](https://github.com/guim31/gladys-flixbus/issues) or on the Gladys forum.

## What it does

- One device per watched bus station, towards one to five destination cities: minutes to the next
  and the following bus, the next bus and its arrival station, the buses within the hour, the seats
  left on the next one.
- A _Next FlixBus_ dashboard widget, coloured by the seats left (sold-out buses in red).
- Scene triggers _Time to leave_ (5 to 60 minutes before a departure) and _Bus sold out_.
- A _Get the next buses_ scene action, with a sentence ready for a message or a speaker.
- Texts and documentation in English, French, German and Spanish
  ([en](docs/en.md), [fr](docs/fr.md), [de](docs/de.md), [es](docs/es.md)).

## Requirements

- Gladys Assistant 5.3.0 or later, with Internet access.

## Installation

In Gladys: **Integrations → Install from GitHub**, then paste
`https://github.com/guim31/gladys-flixbus`. Find a station, watch it towards a destination with the
integration's actions, and create its device in the **Discover** tab.

## How it works

The FlixBus website API (`global.api.flixbus.com`) answers without key two questions: the cities
and bus stations matching a name, and the trips between two cities on a day. The station timetable
and the live tracking need a key: they are not used, so the integration sees the **scheduled** times
and the seats left, never a delay nor a cancellation. Every 10 minutes by default (5 at the
shortest), for the created devices only, it runs one trip search per destination (a second for the
next day near midnight), keeps the buses leaving from the watched station, and counts down every
minute in between without any request. It identifies itself with its own User-Agent. Only
`/data/watch.json` is written: the watched stations and their destinations.

## Limits

- No delays, no cancellations (FlixBus publishes them only with a key). For a stop board with real
  time where operators feed it, FlixBus and BlaBlaCar Bus included, see the Transitous departures
  integration; this one adds the seats left and the sold-out buses.
- Only FlixBus: BlaBlaCar Bus has no public API of its own.
- The API is unofficial and can change without notice: the integration may break until an update.
- Up to 10 watched stations, 5 destinations each. Feature names are set when the device is created.

## Development

```bash
npm ci
npm run format:check && npm run lint && npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

The tests run against the SDK's fake Gladys and real FlixBus answers recorded in
`test/fixtures/flixbus`; they never touch the network. See [`CLAUDE.md`](CLAUDE.md) for the project
rules.

## Credits

- Data: [FlixBus](https://www.flixbus.com) (Flix SE), from its public website API.
- Cover: the FlixBus logo from
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Flixbus_201x_logo.svg) (public domain),
  in white on the FlixBus green.
- Modelled on the `gladys-trenitalia` integration.

Not affiliated with FlixBus or Flix SE. The logo is a trademark of its owner.

## License

Apache-2.0
