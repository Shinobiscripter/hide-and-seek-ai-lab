import type { ArenaMap, MapObject, ObjectKind } from '../simulation/types';
let counter = 0;
export const object = (
  kind: ObjectKind,
  x: number,
  z: number,
  sx = 2,
  sy = 2,
  sz = 2,
  y = sy / 2,
  rotation = 0,
): MapObject => ({
  id: `${kind}-${++counter}`,
  kind,
  position: { x, y, z },
  size: { x: sx, y: sy, z: sz },
  rotation,
  mass: kind === 'box' ? 5 : 12,
  movable: kind === 'box' || kind === 'barrier',
});
const spawns = () =>
  [-1, 1].flatMap((n, i) => [
    {
      ...object('spawn', -9, n * 2.5, 1, 1, 1, 0.85),
      team: 'hider' as const,
      id: `hider-spawn-${i}`,
    },
    {
      ...object('spawn', 9, n * 2.5, 1, 1, 1, 0.85),
      team: 'seeker' as const,
      id: `seeker-spawn-${i}`,
    },
  ]);
export const maps: ArenaMap[] = [
  {
    version: 1,
    id: 'basic',
    name: 'Basic Arena',
    width: 26,
    depth: 20,
    objects: [
      ...spawns(),
      object('wall', -3, 0, 0.6, 2.4, 6),
      object('wall', 3, -3, 4, 2.4, 0.6),
      object('wall', 3, 5, 4, 2.4, 0.6),
      object('box', -6, -5),
      object('box', -5, 5, 1.6, 1.6, 1.6),
      object('box', 1, 1, 1.5, 1.5, 1.5),
      object('box', 6, 0, 1.6, 1.6, 1.6),
    ],
  },
  {
    version: 1,
    id: 'barricade',
    name: 'Barricade Arena',
    width: 26,
    depth: 22,
    objects: [
      ...spawns(),
      object('wall', -3, -5, 0.7, 2.5, 6),
      object('wall', -3, 5, 0.7, 2.5, 6),
      object('wall', 3, 0, 0.7, 2.5, 6),
      object('wall', 6, -7, 5, 2.5, 0.7),
      object('box', -3, 0, 1.5, 1.8, 1.5),
      object('barrier', 1, 6, 3, 1.5, 0.65),
      object('box', -7, 6),
      object('box', 6, 5),
      object('box', 1, -6, 1.5, 1.5, 1.5),
    ],
  },
  {
    version: 1,
    id: 'ramps',
    name: 'Ramp Arena',
    width: 28,
    depth: 22,
    objects: [
      ...spawns(),
      object('platform', 0, 0, 5, 1, 4),
      object('ramp', 0, 4, 5, 1, 4, 0.5),
      object('ramp', 0, -4, 5, 1, 4, 0.5, Math.PI),
      object('wall', -5, 1, 0.6, 2.4, 4),
      object('wall', 5, -1, 0.6, 2.4, 4),
      object('box', -5, -6),
      object('box', 6, 6),
      object('barrier', -7, 6, 3, 1.4, 0.6),
    ],
  },
];
export const cloneMap = (m: ArenaMap): ArenaMap => structuredClone(m);
