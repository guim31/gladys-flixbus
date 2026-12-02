// -----------------------------------------------------------------------------
// A scenario staging the two triggers on the real evening data of Paris
// (Bercy Seine) → Lyon: the first look is silent; 13 minutes later, the 18:15
// bus leaves in 3 minutes ("time to leave" at 5 minutes) and the 21:15 one,
// which had 15 seats left, is sold out.
// -----------------------------------------------------------------------------

import { action, changeBus, create } from './world.js';

/** Resolves with the station device and the scene events fired after the first look. */
export async function stageEverything(world) {
  await action(world, 'add_station', { station: 'Paris (Bercy Seine)', destination: 'Lyon' });
  const station = await create(world, 'Bercy');
  const before = world.fake.sceneEvents.length;
  world.network.trips['paris-lyon-02.12.2026'] = changeBus(
    world.network.trips['paris-lyon-02.12.2026'],
    '2026-12-02T21:15:00+01:00',
    { status: 'full', available: { seats: 0, bike_slots: 0 } },
  );
  world.clock.advance(13 * 60000);
  await world.service.refresh();
  return { station, events: world.fake.sceneEvents.slice(before) };
}
