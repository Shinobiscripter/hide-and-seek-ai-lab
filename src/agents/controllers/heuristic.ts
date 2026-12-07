import type { Action, Agent, Observation, Policy, Vec } from '../../simulation/types';
import type { NavGrid } from '../../navigation/grid';
import { distance, normalize } from '../../utils/math';
export interface HeuristicContext {
  nav: () => NavGrid;
  random: () => number;
  time: () => number;
  prep: () => boolean;
  clear: (a: Vec, b: Vec) => boolean;
}
export class HeuristicController implements Policy {
  type = 'Heuristic Controller' as const;
  constructor(private ctx: HeuristicContext) {}
  select(obs: Observation): Action {
    const a = obs.self,
      nav = this.ctx.nav(),
      time = this.ctx.time();
    a.pathAge += 0.1;
    if (a.state === 'captured' || (a.team === 'seeker' && this.ctx.prep()))
      return { x: 0, z: 0, turn: 0, interact: 0 };
    const threat = obs.opponents[0];
    if (a.team === 'seeker') {
      if (threat) {
        a.state = 'pursuing';
        a.target = threat.id;
        a.lastKnown = { ...threat.position };
        a.lastSeen = time;
        a.destination = { ...threat.position };
      } else if (a.lastKnown && time - a.lastSeen < 7 && distance(a.position, a.lastKnown) > 1) {
        a.state = 'investigating';
        a.target = undefined;
        a.destination = { ...a.lastKnown };
      } else {
        a.state = 'searching';
        a.target = undefined;
        if (!a.destination || distance(a.position, a.destination) < 1 || a.stuckTime > 1.2)
          a.destination = nav.randomPoint(this.ctx.random);
      }
    } else {
      a.target = threat?.id;
      a.state = this.ctx.prep() ? 'preparing' : threat ? 'evading' : 'hidden';
      if (threat) {
        a.lastKnown = { ...threat.position };
        a.lastSeen = time;
      }
      if (
        !a.destination ||
        distance(a.position, a.destination) < 1 ||
        a.stuckTime > 1.2 ||
        (threat && a.pathAge > 0.6)
      ) {
        let best = -Infinity;
        let dest: Vec | undefined;
        for (let i = 0; i < 24; i++) {
          const p = nav.randomPoint(this.ctx.random);
          const danger =
            threat?.position ?? (a.lastKnown && time - a.lastSeen < 5 ? a.lastKnown : undefined);
          const d = distance(a.position, p);
          let score = -d * 0.18 + this.ctx.random() * 2;
          if (danger) {
            score += distance(danger, p) * 0.8;
            if (!this.ctx.clear(danger, { ...p, y: 0.85 })) score += 7;
          } else {
            if (nav.blocked.some((b, k) => b && distance(nav.point(k), p) < 1.8)) score += 2;
            score += Math.min(d, 5) * 0.25;
          }
          if (score > best && nav.path(a.position, p).length) {
            best = score;
            dest = p;
          }
        }
        if (dest) a.destination = dest;
      }
    }
    if (a.stuckTime > 1.2) {
      a.recovery = 1.2;
      a.stuckTime = 0;
      a.path = [];
      a.destination = nav.randomPoint(this.ctx.random);
    }
    if (a.destination && (a.pathAge >= 0.6 || !a.path.length)) {
      a.path = nav.path(a.position, a.destination);
      a.pathAge = 0;
    }
    while (a.path.length && distance(a.position, a.path[0]) < 0.38) a.path.shift();
    let goal = a.path[0];
    if (
      threat &&
      a.team === 'seeker' &&
      distance(a.position, threat.position) < 2.5 &&
      Math.abs(a.position.y - threat.position.y) < 0.7 &&
      this.ctx.clear(a.position, threat.position)
    )
      goal = threat.position;
    if (!goal) return { x: 0, z: 0, turn: 0.5, interact: 0 };
    const n = normalize(goal.x - a.position.x, goal.z - a.position.z);
    return { ...n, turn: 0, interact: a.recovery > 0 ? 1 : 0 };
  }
}
export class ManualController implements Policy {
  type = 'Manual Debug Controller' as const;
  action: Action = { x: 0, z: 0, turn: 0, interact: 0 };
  select() {
    return this.action;
  }
}
export const controllerRegistry = [
  'Heuristic Controller',
  'ONNX Policy',
  'Manual Debug Controller',
] as const;
