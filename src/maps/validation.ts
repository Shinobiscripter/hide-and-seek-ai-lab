import { z } from 'zod';
import type { ArenaMap, MapObject, Vec } from '../simulation/types';
const num = z.number().finite();
const vec = z.object({ x: num, y: num, z: num }).strict();
export const mapSchema = z
  .object({
    version: z.literal(1),
    id: z.string().min(1).max(100),
    name: z.string().min(1).max(60),
    width: num.min(12).max(80),
    depth: num.min(12).max(80),
    objects: z
      .array(
        z
          .object({
            id: z.string().min(1).max(100),
            kind: z.enum(['wall', 'box', 'ramp', 'barrier', 'platform', 'spawn']),
            position: vec,
            size: z
              .object({ x: num.min(0.3).max(30), y: num.min(0.3).max(10), z: num.min(0.3).max(30) })
              .strict(),
            rotation: num,
            team: z.enum(['hider', 'seeker']).optional(),
            mass: num.min(0.5).max(100),
            movable: z.boolean(),
          })
          .strict(),
      )
      .max(200),
  })
  .strict();
export function insideObject(p: Vec, o: MapObject, padding = 0) {
  const dx = p.x - o.position.x,
    dz = p.z - o.position.z,
    c = Math.cos(o.rotation),
    s = Math.sin(o.rotation);
  return (
    Math.abs(c * dx - s * dz) < o.size.x / 2 + padding &&
    Math.abs(s * dx + c * dz) < o.size.z / 2 + padding
  );
}
export function validateMap(value: unknown): { map?: ArenaMap; errors: string[] } {
  const parsed = mapSchema.safeParse(value);
  if (!parsed.success)
    return { errors: parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`) };
  const map = parsed.data as ArenaMap;
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const o of map.objects) {
    if (ids.has(o.id)) errors.push(`Duplicate object ID: ${o.id}`);
    ids.add(o.id);
    const c = Math.abs(Math.cos(o.rotation)),
      s = Math.abs(Math.sin(o.rotation));
    const hx = (c * o.size.x + s * o.size.z) / 2,
      hz = (s * o.size.x + c * o.size.z) / 2;
    if (
      Math.abs(o.position.x) + hx > map.width / 2 - 0.3 ||
      Math.abs(o.position.z) + hz > map.depth / 2 - 0.3
    )
      errors.push(`${o.id} is outside the arena`);
    if (o.position.y < o.size.y / 2 - 0.02 || o.position.y > 10)
      errors.push(`${o.id} intersects floor or is too high`);
    if (['wall', 'platform', 'spawn', 'ramp'].includes(o.kind) && o.movable)
      errors.push(`${o.kind} must be static`);
    if (o.kind === 'spawn' && !o.team) errors.push('Spawn must have a team');
  }
  const solids = map.objects.filter((o) => o.kind !== 'spawn');
  for (let i = 0; i < solids.length; i++)
    for (let j = i + 1; j < solids.length; j++) {
      const a = solids[i],
        b = solids[j];
      if (Math.abs(a.position.y - b.position.y) >= (a.size.y + b.size.y) / 2 - 0.02) continue;
      let overlap = true;
      for (const angle of [a.rotation, b.rotation])
        for (const off of [0, Math.PI / 2]) {
          const nx = Math.cos(angle + off),
            nz = -Math.sin(angle + off);
          const projection = (o: MapObject) =>
            (Math.abs(nx * Math.cos(o.rotation) - nz * Math.sin(o.rotation)) * o.size.x) / 2 +
            (Math.abs(nx * Math.sin(o.rotation) + nz * Math.cos(o.rotation)) * o.size.z) / 2;
          if (
            Math.abs((a.position.x - b.position.x) * nx + (a.position.z - b.position.z) * nz) >=
            projection(a) + projection(b) - 0.03
          )
            overlap = false;
        }
      if (overlap) errors.push(`${a.id} overlaps ${b.id}`);
    }
  const spawns = map.objects.filter((o) => o.kind === 'spawn');
  for (const team of ['hider', 'seeker'])
    if (!spawns.some((s) => s.team === team)) errors.push(`At least one ${team} spawn required`);
  for (const s of spawns) {
    if (solids.some((o) => insideObject(s.position, o, 0.5))) errors.push(`${s.id} is blocked`);
    if (
      spawns.some(
        (t) =>
          t.id !== s.id &&
          Math.hypot(s.position.x - t.position.x, s.position.z - t.position.z) < 1.1,
      )
    )
      errors.push(`${s.id} overlaps another spawn`);
  }
  return { map: errors.length ? undefined : map, errors };
}
export function parseMap(json: string) {
  if (json.length > 500000) throw new Error('Map exceeds 500 KB');
  const result = validateMap(JSON.parse(json));
  if (!result.map) throw new Error(result.errors.join('; '));
  return result.map;
}
