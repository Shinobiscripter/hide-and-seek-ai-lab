import type { Agent, ArenaMap, Config, Observation } from '../simulation/types';
import { clamp, distance } from '../utils/math';
export const OBS_SIZE = 48;
export function observation(
  self: Agent,
  agents: Agent[],
  map: ArenaMap,
  config: Config,
  rays: number[],
  phase: number,
  remaining: number,
  movables: { x: number; z: number }[],
): Observation {
  const opponents = agents
    .filter((a) => self.visible.includes(a.id) && a.team !== self.team && !a.capturedAt)
    .sort((a, b) => distance(self.position, a.position) - distance(self.position, b.position));
  const teammates = agents
    .filter((a) => a.id !== self.id && a.team === self.team)
    .sort((a, b) => distance(self.position, a.position) - distance(self.position, b.position));
  const data = [
    self.position.x / (map.width / 2),
    self.position.z / (map.depth / 2),
    self.velocity.x / config.moveSpeed,
    self.velocity.z / config.moveSpeed,
    Math.sin(self.facing),
    Math.cos(self.facing),
    self.team === 'hider' ? 1 : -1,
    phase,
    remaining,
    1,
  ];
  for (let i = 0; i < 2; i++) {
    const a = teammates[i];
    data.push(
      a ? 1 : 0,
      a ? (a.position.x - self.position.x) / config.visionRange : 0,
      a ? (a.position.z - self.position.z) / config.visionRange : 0,
      a?.state === 'captured' ? 1 : 0,
    );
  }
  for (let i = 0; i < 2; i++) {
    const a = opponents[i];
    data.push(
      a ? 1 : 0,
      a ? (a.position.x - self.position.x) / config.visionRange : 0,
      a ? (a.position.z - self.position.z) / config.visionRange : 0,
      a ? a.velocity.x / config.moveSpeed : 0,
      a ? a.velocity.z / config.moveSpeed : 0,
    );
  }
  data.push(...rays.slice(0, 12));
  for (let i = 0; i < 2; i++) {
    const m = movables[i];
    data.push(
      m ? 1 : 0,
      m ? (m.x - self.position.x) / config.visionRange : 0,
      m ? (m.z - self.position.z) / config.visionRange : 0,
      m ? Math.hypot(m.x - self.position.x, m.z - self.position.z) / config.visionRange : 0,
    );
  }
  return {
    version: 1,
    self,
    opponents,
    teammates,
    rays,
    tensor: Float32Array.from(data.map((x) => clamp(x, -1, 1))),
  };
}
