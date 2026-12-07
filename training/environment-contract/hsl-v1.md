# HSL policy contract v1

Contract identifier: `hsl-v1`. Environment version: 1.0.0.

This is an original hide-and-seek environment, not OpenAI's released environment. No trained policy ships with the app.

## Tensor interface

Exactly one input `observations`: float32 `[1,48]`.
Exactly one output `actions`: float32 `[1,4]`.
Static batch size 1. No recurrent hidden state in v1. NaN/Infinity are rejected. Models must be under 50 MiB; use standard ONNX operators supported by ONNX Runtime Web WASM. The loader checks metadata, tensor names, data types and shapes and executes a real validation inference before assigning a model.

## Coordinates and timing

Right-handed world: +Y up. Ground plane X/Z. Facing angle 0 points +Z; positive angles turn toward +X. Positions/meters, velocities/meters per second. Fixed physics 60 Hz, policy action every 6 ticks (10 Hz); actions held between decisions. ONNX inference is awaited at the decision boundary; slow inference slows wall-clock throughput rather than applying out-of-order actions. Rendering is independent. Seeker speed is configured movement speed ×1.06; hider speed ×1.0.

## Observations, exact zero-based offsets

All values clamped to [-1,1]. Unavailable entity slots contain zeros, including presence masks. Two nearest teammates, two nearest visible opponents, and two nearest movable objects are retained; extra entities are omitted. Distance ordering is X/Z distance with stable array ordering for ties. Teammates are globally known; opponents are visible only if in range/FOV and unobstructed. Movables use range-only proximity, not FOV. Sensor height is body center; this is not an eye-height humanoid simulation.

| Indices      | Meaning                                                     | Normalization                                      |
| ------------ | ----------------------------------------------------------- | -------------------------------------------------- |
| 0–1          | self X,Z                                                    | arena half-width, half-depth                       |
| 2–3          | self velocity X,Z                                           | configured movement speed                          |
| 4–5          | sin(facing), cos(facing)                                    | already unit scale                                 |
| 6            | team                                                        | hider +1, seeker -1                                |
| 7            | phase                                                       | preparation 0, seeking 1                           |
| 8            | seeking fraction remaining                                  | 1 - seeking time / seeking duration                |
| 9            | constant bias                                               | 1                                                  |
| 10–13, 14–17 | teammate: presence, relative X,Z, captured flag             | presence/captured 0 or 1; deltas / vision range    |
| 18–22, 23–27 | visible opponent: presence, relative X,Z, velocity X,Z      | deltas / vision range; velocity / configured speed |
| 28–39        | twelve range rays, starting at facing, +30° each            | distance / vision range, 1 on no hit               |
| 40–43, 44–47 | nearby movable: presence, relative X,Z, horizontal distance | deltas and distance / vision range                 |

Rays collide with static geometry and movable rigid bodies, not agents. Every opponent slot must have presence 0 when not observable; do not fill in omniscient enemy locations during training.

## Actions

| Index | Meaning                                                                              |
| ----- | ------------------------------------------------------------------------------------ |
| 0     | world-space X movement demand [-1,1]                                                 |
| 1     | world-space Z movement demand [-1,1]                                                 |
| 2     | additional facing rotation [-1,1], multiplied by 2 rad/s                             |
| 3     | push/interact; values >0.5 apply a small horizontal impulse to nearby movable bodies |

Movement vectors longer than one are normalized. Movement accelerates dynamic capsule bodies toward a target velocity via mass-scaled impulses (acceleration limit 20 m/s²). No agent teleportation. Facing follows nonzero movement, then adds turn; while moving, repeated turns are relative to movement direction. Push radius is 1.7 m center distance, applied every physics tick as a 0.12 N·s horizontal impulse in facing direction. Contact can also push rigid bodies naturally. Grab/release and object locking are not implemented in v1; they require a new action contract if added.

## Sidecar metadata

See `example-metadata.json`. Training status is a user-supplied claim, never automatically verified by the app. A test fixture is not a trained policy. Include reproducible training parameters, seeds, framework version, checkpoint hash, evaluation episodes and actual results when publishing a trained model. Loading a model replaces one selected agent's controller. Reset returns all agents to heuristics. Invalid inference causes a visible error event and heuristic fallback.

## Training adapter semantics

Use the TypeScript `Simulation` as the authoritative physics implementation. See `training/bridge.ts` for JSON-lines RPC with reset, observe and step commands. A training action advances six physics ticks unless terminal occurs earlier. Rewards are an explicit starter baseline: -1/+1 on capture (hider/seeker), +1/-1 on a hider timeout. They are not validated reward shaping. A Python Gymnasium/PettingZoo adapter and PPO optimizer are future work, not claimed completed training.
