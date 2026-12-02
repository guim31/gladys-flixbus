# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-02

### Added

- A device per watched FlixBus bus station, towards one to five destination
  cities: minutes to the next and the following bus, the next bus and its
  arrival station, the buses within the hour and the seats left on the next
  one (scheduled times from the public FlixBus website API; no delays).
- Actions to find, watch and stop watching a station or one of its
  destinations, and a status.
- A _Next FlixBus_ dashboard widget, coloured by the seats left.
- Scene triggers _Time to leave_ (5 to 60 minutes before a departure) and _Bus
  sold out_, once per bus.
- A _Get the next buses_ scene action, with a sentence ready to send.
- Texts and documentation in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-flixbus/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-flixbus/releases/tag/v1.0.0
