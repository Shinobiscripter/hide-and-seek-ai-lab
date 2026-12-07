import { describe, it, expect, afterEach } from 'vitest';
import { Simulation, DT } from '../simulation/engine';
import { FixedClock } from '../simulation/clock';
import {
  defaultConfig,
  idleAction,
  type ArenaMap,
  type Policy,
  type Agent,
} from '../simulation/types';
import { maps, cloneMap, object } from '../maps/defaults';
import { ManualController } from '../agents/controllers/heuristic';
import { canTag } from '../simulation/rules';
import { NavGrid } from '../navigation/grid';
import { distance, normalize } from '../utils/math';
const sims: Simulation[] = [];
afterEach(() => {
  sims.splice(0).forEach((s) => s.dispose());
});
async function create(map = maps[0], config = { ...defaultConfig }) {
  const s = await Simulation.create(map, config);
  sims.push(s);
  return s;
}
const ticks = async (s: Simulation, n: number) => {
  for (let i = 0; i < n; i++) await s.step();
};
function testMap(solids: ArenaMap['objects'] = []): ArenaMap {
  return {
    version: 1,
    id: 'test',
    name: 'Test arena',
    width: 24,
    depth: 20,
    objects: [
      { ...object('spawn', -7, 0, 1, 1, 1, 0.85), team: 'seeker' },
      { ...object('spawn', 7, 0, 1, 1, 1, 0.85), team: 'hider' },
      ...solids,
    ],
  };
}
const one = { ...defaultConfig, hiders: 1, seekers: 1, prepDuration: 0 };
describe('fixed simulation and match rules', () => {
  it('spawns two agents per team and gives each a truthful controller', async () => {
    const s = await create();
    expect(s.agents.filter((a) => a.team === 'hider')).toHaveLength(2);
    expect(s.agents.filter((a) => a.team === 'seeker')).toHaveLength(2);
    for (const a of s.agents) expect(a.controller).toBe('Heuristic Controller');
  });
  it('confines seekers through preparation and releases at its boundary', async () => {
    const s = await create();
    const before = s.agents.filter((a) => a.team === 'seeker').map((a) => ({ ...a.position }));
    await ticks(s, 600);
    expect(s.phase).toBe('preparation');
    s.agents
      .filter((a) => a.team === 'seeker')
      .forEach((a, i) => expect(distance(a.position, before[i])).toBe(0));
    await s.step();
    expect(s.phase).toBe('seeking');
  });
  it('does not advance paused time; a single step advances exactly 1/60', async () => {
    const s = await create(),
      clock = new FixedClock();
    await clock.advance(0.2, s, false, 4);
    expect(s.time).toBe(0);
    await s.step();
    expect(s.time).toBe(DT);
    await clock.advance(5, s, false, 1);
    expect(s.time).toBe(DT);
  });
  it('produces the same state for equal fixed steps at different render rates', async () => {
    const a = await create(),
      b = await create();
    const ca = new FixedClock(),
      cb = new FixedClock();
    for (let i = 0; i < 120; i++) await ca.advance(1 / 60, a, true, 1);
    for (let i = 0; i < 40; i++) await cb.advance(1 / 20, b, true, 1);
    expect(a.ticks).toBe(b.ticks);
    expect(a.agents.map((a) => a.position)).toEqual(b.agents.map((a) => a.position));
  });
  it('reset reconstructs initial seeded conditions', async () => {
    const a = await create(),
      before = a.agents.map((x) => x.position);
    await ticks(a, 100);
    const b = await create();
    expect(b.time).toBe(0);
    expect(b.agents.map((a) => a.position)).toEqual(before);
  });
  it('ends in a hider victory at timeout if no one is tagged', async () => {
    const s = await create(testMap(), { ...one, matchDuration: 1 });
    for (const a of s.agents) await s.setPolicy(a.id, new ManualController());
    await ticks(s, 61);
    expect(s.phase).toBe('ended');
    expect(s.result?.winner).toBe('hider');
    expect(s.result?.duration).toBe(1);
    expect(s.result?.survival).toBe(1);
    const time = s.time;
    await s.step();
    expect(s.time).toBe(time);
  });
  it.each(maps.map((m) => [m.name, m] as const))(
    '%s completes a real autonomous match with tags',
    async (_, map) => {
      const s = await create(map);
      await ticks(s, 4300);
      expect(s.phase).toBe('ended');
      expect(s.result?.tags).toBeGreaterThan(0);
      expect(s.agents.every((a) => a.travel > 5)).toBe(true);
      expect(s.events.some((e) => e.kind === 'tag')).toBe(true);
    },
  );
  it('rejects tagging through a solid wall even inside tag radius', async () => {
    const s = await create(testMap([object('wall', 0, 0, 0.3, 2, 5)]), one);
    const seeker = {
        ...s.agents.find((a) => a.team === 'seeker')!,
        position: { x: -0.45, y: 0.8, z: 0 },
      },
      hider = { ...s.agents.find((a) => a.team === 'hider')!, position: { x: 0.45, y: 0.8, z: 0 } };
    expect(canTag(seeker, hider, one, (a, b) => s.lineOfSight(a, b))).toBe(false);
    expect(
      canTag(seeker, { ...hider, position: { x: -0.5, y: 0.8, z: 1 } }, one, (a, b) =>
        s.lineOfSight(a, b),
      ),
    ).toBe(true);
    expect(canTag(seeker, { ...hider, position: { x: -0.4, y: 3, z: 0 } }, one, () => true)).toBe(
      false,
    );
  });
  it('counts a capture exactly once', async () => {
    const s = await create(testMap(), one);
    const h = s.agents.find((a) => a.team === 'hider')!,
      b = s.bodies.get(h.id)!;
    b.setTranslation({ x: -6, y: 0.8, z: 0 }, true);
    s.sync();
    await ticks(s, 30);
    expect(s.result?.tags).toBe(1);
    expect(s.events.filter((e) => e.kind === 'tag')).toHaveLength(1);
  });
});
describe('navigation and rigid-body integration', () => {
  it('routes an actual agent around a wall without crossing it', async () => {
    const map = testMap([object('wall', 0, 0, 0.8, 2.4, 6)]);
    const s = await create(map, one);
    const a = s.agents.find((a) => a.team === 'seeker')!;
    const nav = new NavGrid(map),
      goal = { x: 6, y: 0, z: 0 };
    let path = nav.path(a.position, goal);
    expect(path.some((p) => Math.abs(p.z) > 3.4)).toBe(true);
    await s.setPolicy(s.agents.find((a) => a.team === 'hider')!.id, new ManualController());
    const policy: Policy = {
      type: 'Manual Debug Controller',
      select: () => {
        while (path.length && distance(a.position, path[0]) < 0.35) path.shift();
        const n = path.length
          ? normalize(path[0].x - a.position.x, path[0].z - a.position.z)
          : { x: 0, z: 0 };
        return { ...n, turn: 0, interact: 0 };
      },
    };
    await s.setPolicy(a.id, policy);
    let routed = false;
    for (let i = 0; i < 900; i++) {
      await s.step();
      if (Math.abs(a.position.z) > 3.4) routed = true;
      expect(Math.abs(a.position.x) < 0.65 && Math.abs(a.position.z) < 3).toBe(false);
    }
    expect(routed).toBe(true);
    expect(a.position.x).toBeGreaterThan(5);
  });
  it('a physical box blocks an agent, with no tunneling', async () => {
    const box = { ...object('box', 0, 0, 2, 2, 4), movable: false };
    const s = await create(testMap([box]), one),
      a = s.agents.find((a) => a.team === 'seeker')!;
    const p = new ManualController();
    p.action = { ...idleAction(), x: 1 };
    await s.setPolicy(a.id, p);
    await s.setPolicy(s.agents.find((a) => a.team === 'hider')!.id, new ManualController());
    await ticks(s, 360);
    expect(a.position.x).toBeLessThan(-1.3);
    expect(a.position.x).toBeGreaterThan(-1.6);
  });
  it('physical contact moves a dynamic box and records real interactions', async () => {
    const box = object('box', -3, 0, 1.5, 1.5, 1.5);
    const s = await create(testMap([box]), one);
    const p = new ManualController();
    p.action = { ...idleAction(), x: 1, interact: 1 };
    await s.setPolicy('seeker-1', p);
    await s.setPolicy('hider-1', new ManualController());
    await ticks(s, 240);
    const b = s.objects.get(box.id)!;
    expect(b.translation().x).toBeGreaterThan(-2);
    expect(s.interactions).toBeGreaterThan(0);
    expect(s.events.some((e) => e.kind === 'interaction')).toBe(true);
    expect(s.agents.find((a) => a.id === 'seeker-1')!.position.x).toBeLessThan(b.translation().x);
  });
  it('climbs a ramp onto a platform through collision response', async () => {
    const map = testMap([object('ramp', 0, 3, 4, 1, 4, 0.5), object('platform', 0, -1, 4, 1, 4)]);
    map.objects.find((o) => o.team === 'seeker')!.position = { x: 0, y: 0.85, z: 7 };
    const s = await create(map, one),
      p = new ManualController();
    p.action = { ...idleAction(), z: -1 };
    await s.setPolicy('seeker-1', p);
    await s.setPolicy('hider-1', new ManualController());
    let maxY = 0;
    for (let i = 0; i < 140; i++) {
      await s.step();
      maxY = Math.max(maxY, s.agents.find((a) => a.id === 'seeker-1')!.position.y);
    }
    expect(maxY).toBeGreaterThan(1.65);
  });
  it('rebuilds navigation when an obstacle is moved', () => {
    const map = testMap(),
      before = new NavGrid(map).path({ x: -6, y: 0, z: 0 }, { x: 6, y: 0, z: 0 }),
      after = new NavGrid(map, [object('box', 0, 0, 3, 2, 5)]).path(
        { x: -6, y: 0, z: 0 },
        { x: 6, y: 0, z: 0 },
      );
    expect(before.every((p) => Math.abs(p.z) < 1)).toBe(true);
    expect(after.some((p) => Math.abs(p.z) > 2.8)).toBe(true);
  });
  it('initial bodies settle without non-finite values on every map', async () => {
    for (const map of maps) {
      const s = await create(map);
      await ticks(s, 120);
      for (const b of s.objects.values()) {
        const p = b.translation();
        expect([p.x, p.y, p.z].every(Number.isFinite)).toBe(true);
        expect(p.y).toBeGreaterThan(0);
      }
    }
  });
});
