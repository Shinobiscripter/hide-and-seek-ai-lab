/** JSON-lines training bridge. Stdout contains protocol messages; errors stay structured. */
import { createInterface } from 'node:readline';
import { Simulation } from '../src/simulation/engine';
import { maps } from '../src/maps/defaults';
import { defaultConfig, type Action } from '../src/simulation/types';
import { ManualController } from '../src/agents/controllers/heuristic';
let sim: Simulation | undefined;
const state = () => ({
  observations: Object.fromEntries(
    sim!.agents.map((a) => [a.id, Array.from(sim!.observe(a).tensor)]),
  ),
  time: sim!.time,
  phase: sim!.phase,
  terminated: sim!.phase === 'ended',
  result: sim!.result ?? null,
});
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const req = JSON.parse(line);
    if (req.op === 'reset') {
      sim?.dispose();
      const map = maps.find((m) => m.id === req.map) ?? maps[0];
      sim = await Simulation.create(map, { ...defaultConfig, ...req.config });
      for (const a of sim.agents) await sim.setPolicy(a.id, new ManualController());
      console.log(JSON.stringify(state()));
    } else if (!sim) throw new Error('reset first');
    else if (req.op === 'observe') console.log(JSON.stringify(state()));
    else if (req.op === 'step') {
      const captured = new Set(sim.agents.filter((a) => a.state === 'captured').map((a) => a.id));
      for (const a of sim.agents) {
        const raw = req.actions?.[a.id] ?? [0, 0, 0, 0];
        if (!Array.isArray(raw) || raw.length !== 4 || !raw.every(Number.isFinite))
          throw new Error('actions must contain four finite numbers');
        (sim.policies.get(a.id) as ManualController).action = {
          x: raw[0],
          z: raw[1],
          turn: raw[2],
          interact: raw[3],
        } as Action;
      }
      for (let i = 0; i < 6; i++) await sim.step();
      const newly = sim.agents.filter((a) => a.state === 'captured' && !captured.has(a.id));
      const timeout = sim.result?.winner === 'hider';
      const rewards = Object.fromEntries(
        sim.agents.map((a) => [
          a.id,
          a.team === 'seeker'
            ? newly.length - (timeout ? 1 : 0)
            : (newly.some((h) => h.id === a.id) ? -1 : 0) +
              (timeout && a.state !== 'captured' ? 1 : 0),
        ]),
      );
      console.log(JSON.stringify({ ...state(), rewards }));
    } else throw new Error('unknown operation');
  } catch (e) {
    console.log(JSON.stringify({ error: String(e) }));
  }
}
sim?.dispose();
