import { Simulation } from '../src/simulation/engine';
import { maps } from '../src/maps/defaults';
import { defaultConfig } from '../src/simulation/types';
import { validateMap } from '../src/maps/validation';
const reports = [];
for (const map of maps) {
  const valid = validateMap(map);
  console.log(map.name, valid.errors);
  if (!valid.map) continue;
  for (const seed of [42, 17, 91]) {
    const start = performance.now();
    const sim = await Simulation.create(map, { ...defaultConfig, seed });
    while (sim.phase !== 'ended') await sim.step();
    const result = {
      map: map.name,
      seed,
      ...sim.result,
      wallTimeMs: Math.round(performance.now() - start),
      positions: sim.agents.map((a) => ({
        id: a.id,
        travel: a.travel,
        state: a.state,
        position: a.position,
      })),
    };
    reports.push(result);
    console.log(JSON.stringify(result));
    sim.dispose();
  }
}
await import('node:fs/promises').then((fs) =>
  fs.writeFile('evidence/matches.json', JSON.stringify(reports, null, 2)),
);
