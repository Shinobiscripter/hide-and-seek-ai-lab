export type Vec = { x: number; y: number; z: number };
export type Team = 'hider' | 'seeker';
export type ObjectKind = 'wall' | 'box' | 'ramp' | 'barrier' | 'platform' | 'spawn';
export interface MapObject {
  id: string;
  kind: ObjectKind;
  position: Vec;
  size: Vec;
  rotation: number;
  team?: Team;
  mass: number;
  movable: boolean;
}
export interface ArenaMap {
  version: 1;
  id: string;
  name: string;
  width: number;
  depth: number;
  objects: MapObject[];
}
export interface Config {
  seed: number;
  prepDuration: number;
  matchDuration: number;
  hiders: number;
  seekers: number;
  moveSpeed: number;
  tagDistance: number;
  visionRange: number;
  fov: number;
}
export const defaultConfig: Config = {
  seed: 42,
  prepDuration: 10,
  matchDuration: 60,
  hiders: 2,
  seekers: 2,
  moveSpeed: 3.2,
  tagDistance: 1.05,
  visionRange: 11,
  fov: 120,
};
export type ControllerType = 'Heuristic Controller' | 'ONNX Policy' | 'Manual Debug Controller';
export type AgentState =
  | 'preparing'
  | 'confined'
  | 'hidden'
  | 'detected'
  | 'evading'
  | 'searching'
  | 'pursuing'
  | 'investigating'
  | 'captured';
export interface Action {
  x: number;
  z: number;
  turn: number;
  interact: number;
}
export const idleAction = (): Action => ({ x: 0, z: 0, turn: 0, interact: 0 });
export interface Agent {
  id: string;
  name: string;
  team: Team;
  position: Vec;
  velocity: Vec;
  facing: number;
  state: AgentState;
  controller: ControllerType;
  action: Action;
  visible: string[];
  target?: string;
  destination?: Vec;
  lastKnown?: Vec;
  lastSeen: number;
  path: Vec[];
  pathAge: number;
  travel: number;
  capturedAt?: number;
  stuckTime: number;
  lastProgress: Vec;
  recovery: number;
}
export interface LabEvent {
  id: number;
  time: number;
  text: string;
  kind: 'info' | 'detection' | 'tag' | 'interaction' | 'end' | 'error';
}
export interface RoundResult {
  winner: Team;
  duration: number;
  tags: number;
  survival: number;
  interactions: number;
  travel: number;
}
export interface Observation {
  version: 1;
  tensor: Float32Array;
  self: Agent;
  opponents: Agent[];
  teammates: Agent[];
  rays: number[];
}
export interface Policy {
  type: ControllerType;
  select(observation: Observation): Action | Promise<Action>;
  dispose?(): void | Promise<void>;
}
