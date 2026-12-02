// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, Gladys 5.1+).
//
// - get_next_departures: the next buses of a watched station, as numbers for
//   a "Continue only if" step and as a sentence ready for a message or a
//   speaker ("Next FlixBus from Paris (Bercy Seine): 18:15 to Lyon (Gerland),
//   in 12 min, 40 seats left, then 21:15 to Lyon (Gerland).").
//
// A scene action does not receive the user's language: the sentence follows
// the `language` of the configuration. Outputs are numbers and strings, never
// booleans: the core's "Continue only if" compares with ===.
// -----------------------------------------------------------------------------

import { ActionFailure, TEXT, sayAll } from './messages.js';

export const SCENE_ACTIONS = {
  async get_next_departures(service, { fields }) {
    const found = await service.boardOf(fields?.station);
    if (!found) {
      throw new ActionFailure(sayAll(TEXT, 'gone'));
    }
    if (!found.departures) {
      throw new ActionFailure(sayAll(TEXT, 'unavailable'));
    }
    return service.summary(found.watch, found.departures, service.config.language);
  },
};
