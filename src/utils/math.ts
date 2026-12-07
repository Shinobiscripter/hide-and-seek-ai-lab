import type { Vec } from '../simulation/types';
export const v = (x = 0, y = 0, z = 0): Vec => ({ x, y, z });
export const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
export const normalize = (x: number, z: number) => {
  const d = Math.hypot(x, z);
  return d > 0 ? { x: x / d, z: z / d } : { x: 0, z: 0 };
};
export function seededRandom(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
