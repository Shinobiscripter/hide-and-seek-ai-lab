import type { ArenaMap, MapObject, Vec } from '../simulation/types';
import { insideObject } from '../maps/validation';
export class NavGrid {
  cell = 0.65;
  cols: number;
  rows: number;
  blocked: Uint8Array;
  heights: Float32Array;
  constructor(
    public map: ArenaMap,
    objects: MapObject[] = map.objects,
  ) {
    this.cols = Math.ceil(map.width / this.cell);
    this.rows = Math.ceil(map.depth / this.cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.heights = new Float32Array(this.blocked.length);
    for (let j = 0; j < this.rows; j++)
      for (let i = 0; i < this.cols; i++) {
        const p = this.point(j * this.cols + i);
        const k = j * this.cols + i;
        if (Math.abs(p.x) > map.width / 2 - 0.8 || Math.abs(p.z) > map.depth / 2 - 0.8)
          this.blocked[k] = 1;
        for (const o of objects) {
          if (o.kind === 'spawn') continue;
          if (o.kind === 'ramp' || o.kind === 'platform') {
            if (insideObject(p, o)) {
              if (o.kind === 'platform') this.heights[k] = o.position.y + o.size.y / 2;
              else {
                const dz = p.z - o.position.z,
                  dx = p.x - o.position.x;
                const localZ = Math.sin(o.rotation) * dx + Math.cos(o.rotation) * dz;
                this.heights[k] =
                  o.position.y - o.size.y / 2 + o.size.y * (0.5 - localZ / o.size.z);
              }
            }
          } else if (insideObject(p, o, 0.5)) this.blocked[k] = 1;
        }
      }
  }
  point(k: number): Vec {
    return {
      x: ((k % this.cols) + 0.5) * this.cell - this.map.width / 2,
      y: 0,
      z: (Math.floor(k / this.cols) + 0.5) * this.cell - this.map.depth / 2,
    };
  }
  key(p: Vec) {
    const x = Math.max(
      0,
      Math.min(this.cols - 1, Math.floor((p.x + this.map.width / 2) / this.cell)),
    );
    const z = Math.max(
      0,
      Math.min(this.rows - 1, Math.floor((p.z + this.map.depth / 2) / this.cell)),
    );
    return z * this.cols + x;
  }
  nearest(p: Vec) {
    const k = this.key(p);
    if (!this.blocked[k]) return k;
    let best = -1,
      d = Infinity;
    for (let i = 0; i < this.blocked.length; i++) {
      if (this.blocked[i]) continue;
      const q = this.point(i),
        dd = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
      if (dd < d) {
        d = dd;
        best = i;
      }
    }
    return best;
  }
  path(start: Vec, end: Vec): Vec[] {
    const from = this.nearest(start),
      to = this.nearest(end);
    if (from < 0 || to < 0) return [];
    const open = [from],
      came = new Map<number, number>(),
      g = new Map([[from, 0]]);
    const score = (k: number) =>
      g.get(k)! +
      Math.abs((k % this.cols) - (to % this.cols)) +
      Math.abs(Math.floor(k / this.cols) - Math.floor(to / this.cols));
    let steps = 0;
    const closed = new Set<number>();
    while (open.length && steps++ < this.blocked.length) {
      let best = 0;
      for (let j = 1; j < open.length; j++) if (score(open[j]) < score(open[best])) best = j;
      const k = open.splice(best, 1)[0];
      if (k === to) {
        const result = [k];
        while (came.has(result[0])) result.unshift(came.get(result[0])!);
        return result.slice(1).map((n) => ({ ...this.point(n), y: this.heights[n] }));
      }
      closed.add(k);
      const x = k % this.cols,
        z = Math.floor(k / this.cols);
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx,
          nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= this.cols || nz >= this.rows) continue;
        const n = nz * this.cols + nx;
        if (this.blocked[n] || closed.has(n) || Math.abs(this.heights[n] - this.heights[k]) > 0.4)
          continue;
        const cost = g.get(k)! + 1;
        if (cost < (g.get(n) ?? Infinity)) {
          came.set(n, k);
          g.set(n, cost);
          if (!open.includes(n)) open.push(n);
        }
      }
    }
    return [];
  }
  randomPoint(random: () => number) {
    for (let i = 0; i < 100; i++) {
      const k = Math.floor(random() * this.blocked.length);
      if (!this.blocked[k]) return this.point(k);
    }
    return { x: 0, y: 0, z: 0 };
  }
}
