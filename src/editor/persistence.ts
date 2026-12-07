import type { ArenaMap } from '../simulation/types';
import { parseMap, validateMap } from '../maps/validation';
export const STORAGE_KEY = 'hide-seek-maps-v1';
export function loadMaps(): ArenaMap[] {
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) return [];
  const raw: unknown = JSON.parse(data);
  if (!Array.isArray(raw)) throw new Error('Saved maps are malformed');
  return raw.map((m) => parseMap(JSON.stringify(m)));
}
export function saveMap(map: ArenaMap) {
  const valid = validateMap(map);
  if (!valid.map) throw new Error(valid.errors.join('; '));
  const all = loadMaps().filter((m) => m.id !== map.id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...all, map]));
}
export function downloadMap(map: ArenaMap) {
  const blob = new Blob([JSON.stringify(map, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${map.name.replace(/[^a-z0-9-]/gi, '-').toLowerCase()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
