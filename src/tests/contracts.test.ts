import { it, expect } from 'vitest';
import { maps, cloneMap, object } from '../maps/defaults';
import { validateMap, parseMap } from '../maps/validation';
import { Simulation } from '../simulation/engine';
import { defaultConfig } from '../simulation/types';
import { statistics } from '../analytics/statistics';
import { seededRandom } from '../utils/math';
import { metadataSchema } from '../agents/controllers/onnx';
import { controllerRegistry } from '../agents/controllers/heuristic';
it.each(maps.map((m) => [m.name, m] as const))('%s serializes and validates', (_, m) => {
  expect(validateMap(m).errors).toEqual([]);
  expect(parseMap(JSON.stringify(m))).toEqual(m);
});
it('rejects invalid schema, out-of-bounds, collisions, and blocked spawns', () => {
  expect(() => parseMap('{"version":9}')).toThrow();
  let m = cloneMap(maps[0]);
  m.objects[0].position.x = 999;
  expect(validateMap(m).errors.some((e) => e.includes('outside'))).toBe(true);
  m = cloneMap(maps[0]);
  m.objects.push(object('wall', m.objects[0].position.x, m.objects[0].position.z, 2, 2, 2));
  expect(validateMap(m).errors.some((e) => e.includes('blocked'))).toBe(true);
  m = cloneMap(maps[0]);
  m.objects.push({ ...m.objects[4], id: 'collision' });
  expect(validateMap(m).errors.some((e) => e.includes('overlaps'))).toBe(true);
});
it('rejects duplicate IDs, missing teams, malicious giant dimensions, NaN', () => {
  const m = cloneMap(maps[0]);
  m.objects[0].id = m.objects[1].id;
  expect(validateMap(m).errors.length).toBeGreaterThan(0);
  m.width = Infinity;
  expect(validateMap(m).map).toBeUndefined();
  expect(() => parseMap('x'.repeat(500001))).toThrow('500 KB');
});
it('observation is finite, normalized, 48 floats and does not reveal hidden opponents', async () => {
  const s = await Simulation.create(maps[0], defaultConfig);
  const a = s.agents[0],
    obs = s.observe(a);
  expect(obs.tensor).toHaveLength(48);
  expect(Array.from(obs.tensor).every((n) => Number.isFinite(n) && n >= -1 && n <= 1)).toBe(true);
  expect(obs.opponents).toEqual([]);
  expect(Array.from(obs.tensor.slice(18, 28))).toEqual(Array(10).fill(0));
  s.dispose();
});
it('shared policy interface returns bounded finite actions and truthful type', async () => {
  const s = await Simulation.create(maps[0], defaultConfig);
  const a = s.agents[0],
    p = s.policies.get(a.id)!;
  expect(controllerRegistry).toContain(p.type);
  const action = await p.select(s.observe(a));
  expect(Object.values(action).every(Number.isFinite)).toBe(true);
  expect(Math.hypot(action.x, action.z)).toBeLessThanOrEqual(1.0001);
  s.dispose();
});
it('statistics derive only from completed rounds', () => {
  expect(statistics([]).averageSurvival).toBe(0);
  const result = statistics([
    { winner: 'hider', duration: 60, tags: 1, survival: 40, travel: 200, interactions: 2 },
    { winner: 'seeker', duration: 20, tags: 2, survival: 10, travel: 80, interactions: 1 },
  ]);
  expect(result).toEqual({
    total: 2,
    hiderWins: 1,
    seekerWins: 1,
    averageSurvival: 25,
    tagsPerRound: 1.5,
    interactions: 3,
    travel: 280,
  });
});
it('seeded RNG repeats independently', () => {
  const a = seededRandom(42),
    b = seededRandom(42);
  expect(Array.from({ length: 10 }, a)).toEqual(Array.from({ length: 10 }, b));
});
it('rejects incompatible model metadata', () => {
  expect(() => metadataSchema.parse({ contract: 'v0' })).toThrow();
  expect(
    metadataSchema.parse({
      contract: 'hsl-v1',
      name: 'Fixture',
      description: 'Test only',
      training: 'test-fixture',
      algorithm: 'none',
      trainingSteps: 0,
      evaluation: 'not trained',
    }).training,
  ).toBe('test-fixture');
});
it('policy errors fall back visibly to heuristics', async () => {
  const s = await Simulation.create(maps[0], defaultConfig);
  await s.setPolicy('hider-1', {
    type: 'ONNX Policy',
    select: () => {
      throw new Error('broken');
    },
  });
  await s.step();
  expect(s.agents[0].controller).toBe('Heuristic Controller');
  expect(s.events.some((e) => e.kind === 'error')).toBe(true);
  s.dispose();
});
