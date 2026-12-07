import { create } from 'zustand';
import type { ArenaMap, Config, MapObject, ObjectKind, RoundResult } from '../simulation/types';
import { defaultConfig } from '../simulation/types';
import { maps, cloneMap, object } from '../maps/defaults';
import { Simulation } from '../simulation/engine';
import { validateMap } from '../maps/validation';
import { saveMap, loadMaps } from '../editor/persistence';
interface Store {
  sim?: Simulation;
  revision: number;
  loading: boolean;
  running: boolean;
  speed: number;
  map: ArenaMap;
  draft: ArenaMap;
  config: Config;
  edit: boolean;
  selected: string;
  camera: 'orbit' | 'top' | 'free' | 'follow';
  quality: 'high' | 'low';
  labels: boolean;
  debug: {
    paths: boolean;
    vision: boolean;
    rays: boolean;
    colliders: boolean;
    velocity: boolean;
    targets: boolean;
  };
  panel: 'agents' | 'editor' | 'settings' | 'events';
  transform: 'translate' | 'rotate' | 'scale';
  snap: boolean;
  toast: string;
  past: ArenaMap[];
  future: ArenaMap[];
  saved: ArenaMap[];
  rounds: RoundResult[];
  fps: number;
  stepMs: number;
  reset: (map?: ArenaMap, config?: Config) => Promise<void>;
  toggleEdit: () => Promise<void>;
  commit: (map: ArenaMap) => boolean;
  updateObject: (id: string, patch: Partial<MapObject>) => void;
  add: (kind: ObjectKind, team?: 'hider' | 'seeker') => void;
  remove: () => void;
  duplicate: () => void;
  undo: () => void;
  redo: () => void;
  save: () => void;
  notify: (text: string) => void;
  refreshSaved: () => void;
}
let generation = 0;
export const useLab = create<Store>((set, get) => ({
  sim: undefined,
  revision: 0,
  loading: true,
  running: true,
  speed: 1,
  map: cloneMap(maps[0]),
  draft: cloneMap(maps[0]),
  config: { ...defaultConfig },
  edit: false,
  selected: 'hider-1',
  camera: 'orbit',
  quality: 'high',
  labels: true,
  debug: {
    paths: false,
    vision: false,
    rays: false,
    colliders: false,
    velocity: false,
    targets: false,
  },
  panel: 'agents',
  transform: 'translate',
  snap: true,
  toast: '',
  past: [],
  future: [],
  saved: [],
  rounds: [],
  fps: 0,
  stepMs: 0,
  notify: (toast) => set({ toast }),
  reset: async (map = get().map, config = get().config) => {
    const version = ++generation;
    set({ loading: true, running: false });
    try {
      const sim = await Simulation.create(cloneMap(map), { ...config });
      if (version !== generation) {
        sim.dispose();
        return;
      }
      get().sim?.dispose();
      set({
        sim,
        map: cloneMap(map),
        draft: cloneMap(map),
        config: { ...config },
        loading: false,
        revision: get().revision + 1,
        selected: 'hider-1',
        past: [],
        future: [],
      });
    } catch (error) {
      set({ loading: false, toast: String(error) });
    }
  },
  toggleEdit: async () => {
    const s = get();
    if (s.edit) {
      if (!validateMap(s.draft).map) {
        set({ toast: 'Fix map validation before applying.' });
        return;
      }
      await s.reset(s.draft);
      set({
        edit: false,
        panel: 'agents',
        selected: 'hider-1',
        toast: 'Map applied. Ready to run.',
      });
    } else
      set({
        edit: true,
        running: false,
        draft: cloneMap(s.map),
        selected: '',
        panel: 'editor',
        past: [],
        future: [],
        toast: 'Edit mode · physics paused',
      });
  },
  commit: (map) => {
    const v = validateMap(map);
    if (!v.map) {
      set({ toast: v.errors[0] });
      return false;
    }
    set({
      past: [...get().past.slice(-49), cloneMap(get().draft)],
      future: [],
      draft: cloneMap(map),
      toast: 'Map updated',
    });
    return true;
  },
  updateObject: (id, patch) => {
    const map = cloneMap(get().draft);
    map.objects = map.objects.map((o) => (o.id === id ? { ...o, ...patch } : o));
    get().commit(map);
  },
  add: (kind, team) => {
    const map = cloneMap(get().draft);
    for (let z = -map.depth / 2 + 2; z < map.depth / 2 - 2; z += 1.5)
      for (let x = -map.width / 2 + 2; x < map.width / 2 - 2; x += 1.5) {
        const o = object(
          kind,
          x,
          z,
          kind === 'wall' ? 3 : kind === 'spawn' ? 1 : 2,
          kind === 'spawn' ? 1 : kind === 'ramp' ? 1 : 2,
          kind === 'wall' ? 0.5 : kind === 'ramp' ? 4 : kind === 'spawn' ? 1 : 2,
        );
        o.id = `${kind}-${crypto.randomUUID().slice(0, 8)}`;
        if (kind === 'spawn') {
          o.team = team ?? 'hider';
          o.position.y = 0.85;
        }
        const candidate = { ...map, objects: [...map.objects, o] };
        if (validateMap(candidate).map) {
          get().commit(candidate);
          set({ selected: o.id });
          return;
        }
      }
    set({ toast: 'No clear placement found. Make room first.' });
  },
  remove: () => {
    const s = get();
    if (s.commit({ ...s.draft, objects: s.draft.objects.filter((o) => o.id !== s.selected) }))
      set({ selected: '' });
  },
  duplicate: () => {
    const s = get(),
      original = s.draft.objects.find((o) => o.id === s.selected);
    if (!original) return;
    for (let r = 1; r < 12; r++)
      for (const [dx, dz] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ]) {
        const copy = {
          ...structuredClone(original),
          id: `${original.kind}-${crypto.randomUUID().slice(0, 8)}`,
          position: {
            ...original.position,
            x: original.position.x + dx,
            z: original.position.z + dz,
          },
        };
        const map = { ...s.draft, objects: [...s.draft.objects, copy] };
        if (validateMap(map).map) {
          s.commit(map);
          set({ selected: copy.id });
          return;
        }
      }
    set({ toast: 'No clear position available for duplicate.' });
  },
  undo: () => {
    const s = get();
    if (!s.past.length) return;
    set({
      draft: s.past.at(-1)!,
      past: s.past.slice(0, -1),
      future: [cloneMap(s.draft), ...s.future],
    });
  },
  redo: () => {
    const s = get();
    if (!s.future.length) return;
    set({ draft: s.future[0], past: [...s.past, cloneMap(s.draft)], future: s.future.slice(1) });
  },
  save: () => {
    try {
      const s = get();
      const map = {
        ...s.draft,
        id: s.draft.id.startsWith('saved-') ? s.draft.id : `saved-${crypto.randomUUID()}`,
      };
      saveMap(map);
      set({
        draft: map,
        map: s.edit ? s.map : map,
        saved: loadMaps(),
        toast: 'Map saved on this device',
      });
    } catch (error) {
      set({ toast: `Could not save: ${String(error)}` });
    }
  },
  refreshSaved: () => {
    try {
      set({ saved: loadMaps() });
    } catch (error) {
      set({ toast: String(error) });
    }
  },
}));
