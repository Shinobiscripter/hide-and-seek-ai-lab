import RAPIER from '@dimforge/rapier3d-compat';
import type {
  Agent,
  ArenaMap,
  Config,
  LabEvent,
  Policy,
  RoundResult,
  Vec,
  Observation,
} from './types';
import { idleAction } from './types';
import { createWorld, addAgent, liveObjects, initPhysics } from '../physics/world';
import { NavGrid } from '../navigation/grid';
import { distance, seededRandom, normalize, clamp } from '../utils/math';
import { HeuristicController } from '../agents/controllers/heuristic';
import { observation } from '../agents/observation';
import { canTag } from './rules';
import { validateMap } from '../maps/validation';
export const DT = 1 / 60;
export class Simulation {
  world: RAPIER.World;
  objects: Map<string, RAPIER.RigidBody>;
  obstacles: Set<number>;
  bodies = new Map<string, RAPIER.RigidBody>();
  agents: Agent[] = [];
  policies = new Map<string, Policy>();
  nav: NavGrid;
  random: () => number;
  ticks = 0;
  phase: 'preparation' | 'seeking' | 'ended' = 'preparation';
  events: LabEvent[] = [];
  result?: RoundResult;
  interactions = 0;
  disposed = false;
  cost = 0;
  private interactionTimes = new Map<string, number>();
  private detections = new Set<string>();
  private eventId = 0;
  static async create(map: ArenaMap, config: Config) {
    await initPhysics();
    return new Simulation(map, config);
  }
  constructor(
    public map: ArenaMap,
    public config: Config,
  ) {
    const checked = validateMap(map);
    if (!checked.map) throw new Error(checked.errors.join('; '));
    const w = createWorld(map);
    this.world = w.world;
    this.objects = w.objects;
    this.obstacles = w.obstacles;
    this.nav = new NavGrid(map);
    this.random = seededRandom(config.seed);
    for (const team of ['hider', 'seeker'] as const) {
      const spawns = map.objects.filter((o) => o.kind === 'spawn' && o.team === team);
      for (let i = 0; i < config[team === 'hider' ? 'hiders' : 'seekers']; i++) {
        const spawn = spawns[i % spawns.length];
        let p = { ...spawn.position };
        if (i >= spawns.length) {
          let found = false;
          for (let r = 1.5; r < 6 && !found; r += 1.2)
            for (let n = 0; n < 12; n++) {
              const q = {
                x: spawn.position.x + Math.sin((n * Math.PI) / 6) * r,
                y: 0.85,
                z: spawn.position.z + Math.cos((n * Math.PI) / 6) * r,
              };
              if (
                !this.nav.blocked[this.nav.key(q)] &&
                this.agents.every((a) => distance(a.position, q) > 1.2)
              ) {
                p = q;
                found = true;
                break;
              }
            }
          if (!found) throw new Error('Not enough free spawn space for configured agents');
        }
        const a: Agent = {
          id: `${team}-${i + 1}`,
          name: `${team === 'hider' ? 'Hider' : 'Seeker'} ${i + 1}`,
          team,
          position: p,
          velocity: { x: 0, y: 0, z: 0 },
          facing: team === 'hider' ? Math.PI / 2 : -Math.PI / 2,
          state: team === 'hider' ? 'preparing' : 'confined',
          controller: 'Heuristic Controller',
          action: idleAction(),
          visible: [],
          lastSeen: -100,
          path: [],
          pathAge: 1,
          travel: 0,
          stuckTime: 0,
          lastProgress: p,
          recovery: 0,
        };
        this.agents.push(a);
        const body = addAgent(this.world, p);
        if (team === 'seeker' && config.prepDuration > 0)
          body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
        this.bodies.set(a.id, body);
        this.policies.set(a.id, this.heuristic());
      }
    }
    this.world.step();
    this.sync();
    this.log('Round initialized · heuristic controllers', 'info');
  }
  get time() {
    return this.ticks * DT;
  }
  get seekTime() {
    return Math.max(0, this.time - this.config.prepDuration);
  }
  heuristic() {
    return new HeuristicController({
      nav: () => this.nav,
      random: this.random,
      time: () => this.time,
      prep: () => this.phase === 'preparation',
      clear: (a, b) => this.lineOfSight(a, b),
    });
  }
  log(text: string, kind: LabEvent['kind']) {
    this.events.unshift({ id: ++this.eventId, time: this.time, text, kind });
    if (this.events.length > 150) this.events.pop();
  }
  lineOfSight(a: Vec, b: Vec) {
    const length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (length < 0.01) return true;
    return !this.world.castRay(
      new RAPIER.Ray(a, {
        x: (b.x - a.x) / length,
        y: (b.y - a.y) / length,
        z: (b.z - a.z) / length,
      }),
      Math.max(0, length - 0.05),
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      (c) => this.obstacles.has(c.handle),
    );
  }
  visible(a: Agent, b: Agent) {
    const d = distance(a.position, b.position);
    if (d > this.config.visionRange || b.state === 'captured') return false;
    const angle = Math.atan2(b.position.x - a.position.x, b.position.z - a.position.z);
    const diff = Math.atan2(Math.sin(angle - a.facing), Math.cos(angle - a.facing));
    return (
      (d < 1.4 || Math.abs(diff) <= (this.config.fov * Math.PI) / 360) &&
      this.lineOfSight(a.position, b.position)
    );
  }
  observe(a: Agent): Observation {
    const rays = Array.from({ length: 12 }, (_, i) => {
      const angle = a.facing + (i * Math.PI) / 6;
      const hit = this.world.castRay(
        new RAPIER.Ray(a.position, { x: Math.sin(angle), y: 0, z: Math.cos(angle) }),
        this.config.visionRange,
        true,
        undefined,
        undefined,
        undefined,
        undefined,
        (c) => this.obstacles.has(c.handle),
      );
      return (hit?.timeOfImpact ?? this.config.visionRange) / this.config.visionRange;
    });
    const movables = liveObjects(this.map, this.objects)
      .filter((o) => o.movable && distance(a.position, o.position) <= this.config.visionRange)
      .sort((x, y) => distance(a.position, x.position) - distance(a.position, y.position))
      .map((o) => o.position);
    return observation(
      a,
      this.agents,
      this.map,
      this.config,
      rays,
      this.phase === 'preparation' ? 0 : 1,
      1 - this.seekTime / this.config.matchDuration,
      movables,
    );
  }
  async setPolicy(id: string, policy: Policy) {
    const old = this.policies.get(id);
    this.policies.set(id, policy);
    const a = this.agents.find((a) => a.id === id);
    if (a) a.controller = policy.type;
    await old?.dispose?.();
    this.log(`${a?.name}: ${policy.type}`, 'info');
  }
  sync() {
    for (const a of this.agents) {
      const b = this.bodies.get(a.id)!;
      const pos = b.translation();
      a.travel += distance(a.position, pos);
      a.position = { ...pos };
      a.velocity = { ...b.linvel() };
    }
  }
  async step() {
    if (this.disposed || this.phase === 'ended') return;
    const started = performance.now();
    if (this.time + 1e-8 >= this.config.prepDuration && this.phase === 'preparation') {
      this.phase = 'seeking';
      for (const a of this.agents.filter((a) => a.team === 'seeker'))
        this.bodies.get(a.id)!.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      this.log('Seekers released · seeking phase', 'info');
    }
    if (this.ticks % 6 === 0) {
      if (this.ticks % 30 === 0)
        this.nav = new NavGrid(this.map, liveObjects(this.map, this.objects));
      const seenNow = new Set<string>();
      for (const a of this.agents) {
        a.visible = this.agents
          .filter(
            (b) =>
              a.team !== b.team &&
              this.visible(a, b) &&
              !(a.team === 'seeker' && this.phase === 'preparation'),
          )
          .map((b) => b.id);
        if (a.team === 'seeker')
          for (const id of a.visible) {
            const key = `${a.id}:${id}`;
            seenNow.add(key);
            if (!this.detections.has(key))
              this.log(
                `${a.name} detected ${this.agents.find((b) => b.id === id)!.name}`,
                'detection',
              );
          }
        if (distance(a.position, a.lastProgress) < 0.07 && Math.hypot(a.action.x, a.action.z) > 0.3)
          a.stuckTime += 0.1;
        else a.stuckTime = 0;
        a.lastProgress = { ...a.position };
        a.recovery = Math.max(0, a.recovery - 0.1);
      }
      this.detections = seenNow;
      await Promise.all(
        this.agents.map(async (a) => {
          if (a.state === 'captured') return;
          try {
            const action = await this.policies.get(a.id)!.select(this.observe(a));
            if (!Object.values(action).every(Number.isFinite)) throw new Error('Non-finite action');
            const n = Math.hypot(action.x, action.z) > 1 ? normalize(action.x, action.z) : action;
            a.action = {
              x: clamp(n.x, -1, 1),
              z: clamp(n.z, -1, 1),
              turn: clamp(action.turn, -1, 1),
              interact: clamp(action.interact, -1, 1),
            };
          } catch (error) {
            this.log(
              `${a.name}: policy error; switched to heuristic. ${String(error).slice(0, 150)}`,
              'error',
            );
            await this.setPolicy(a.id, this.heuristic());
            a.action = idleAction();
          }
        }),
      );
      if (this.disposed) return;
      for (const h of this.agents.filter((a) => a.team === 'hider' && a.state !== 'captured')) {
        if (this.agents.some((s) => s.team === 'seeker' && s.visible.includes(h.id)))
          h.state = this.agents.some((s) => s.target === h.id) ? 'evading' : 'detected';
      }
    }
    for (const a of this.agents) {
      const b = this.bodies.get(a.id)!;
      const stopped =
        a.state === 'captured' || (a.team === 'seeker' && this.phase === 'preparation');
      const speed = this.config.moveSpeed * (a.team === 'seeker' ? 1.06 : 1);
      const action = stopped ? idleAction() : a.action;
      const vel = b.linvel();
      const dv = normalize(action.x * speed - vel.x, action.z * speed - vel.z);
      const magnitude = Math.min(
        Math.hypot(action.x * speed - vel.x, action.z * speed - vel.z),
        20 * DT,
      );
      b.applyImpulse(
        { x: dv.x * magnitude * b.mass(), y: 0, z: dv.z * magnitude * b.mass() },
        true,
      );
      if (Math.hypot(action.x, action.z) > 0.05) a.facing = Math.atan2(action.x, action.z);
      a.facing += action.turn * 2 * DT;
      if (action.interact > 0.5) {
        for (const o of this.map.objects.filter((o) => o.movable)) {
          const ob = this.objects.get(o.id)!;
          if (distance(a.position, ob.translation()) < 1.7) {
            ob.applyImpulse(
              { x: Math.sin(a.facing) * 0.12, y: 0, z: Math.cos(a.facing) * 0.12 },
              true,
            );
          }
        }
      }
    }
    this.world.step();
    this.ticks++;
    this.sync();
    for (const a of this.agents) {
      const collider = this.bodies.get(a.id)!.collider(0);
      this.world.contactPairsWith(collider, (other) => {
        const entry = [...this.objects.entries()].find(
          ([, b]) => b.handle === other.parent()?.handle,
        );
        if (!entry) return;
        const [id, b] = entry;
        const o = this.map.objects.find((o) => o.id === id)!;
        if (!o.movable || Math.hypot(b.linvel().x, b.linvel().z) < 0.2) return;
        const key = `${a.id}:${id}`;
        if (this.time - (this.interactionTimes.get(key) ?? -100) > 2) {
          this.interactionTimes.set(key, this.time);
          this.interactions++;
          this.log(`${a.name} moved ${o.kind} ${id}`, 'interaction');
        }
      });
    }
    if (this.phase === 'seeking') {
      for (const s of this.agents.filter((a) => a.team === 'seeker'))
        for (const h of this.agents.filter((a) => a.team === 'hider'))
          if (canTag(s, h, this.config, (a, b) => this.lineOfSight(a, b))) {
            h.state = 'captured';
            h.capturedAt = this.seekTime;
            h.action = idleAction();
            h.path = [];
            this.log(`${s.name} tagged ${h.name}`, 'tag');
          }
      const hiders = this.agents.filter((a) => a.team === 'hider');
      if (
        hiders.every((a) => a.state === 'captured') ||
        this.seekTime + 1e-8 >= this.config.matchDuration
      ) {
        const winner = hiders.every((a) => a.state === 'captured') ? 'seeker' : 'hider';
        this.phase = 'ended';
        this.result = {
          winner,
          duration: this.seekTime,
          tags: hiders.filter((a) => a.state === 'captured').length,
          survival: hiders.reduce((s, a) => s + (a.capturedAt ?? this.seekTime), 0) / hiders.length,
          interactions: this.interactions,
          travel: this.agents.reduce((s, a) => s + a.travel, 0),
        };
        this.log(`Round ended: ${winner === 'hider' ? 'Hiders' : 'Seekers'} win`, 'end');
      }
    }
    this.cost = performance.now() - started;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const policy of this.policies.values()) void policy.dispose?.();
    this.world.free();
  }
}
