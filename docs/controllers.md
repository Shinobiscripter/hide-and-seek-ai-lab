# Actual controllers

## Heuristic Controller

Finite-state rules plus grid A*. Hiders select reachable candidate destinations, favor cover and distance from visible/recent threats, and move away from detected seekers. Seekers sample search destinations, detect opponents using distance/FOV/Rapier occlusion, pursue visible opponents, remember last seen positions for seven seconds, and search again after reaching or losing the remembered target. Both replan around dynamic obstacles and attempt stuck recovery. Facing follows movement.

Hider behavior and visibility are separate inspector fields: hidden, detected, pursued and captured. A hider can be pursued while evading. Policies are not represented as neural networks and events never invent motives. Heuristics have explicit access to navigation/line-of-sight services; they are not restricted to the exported neural tensor.

## Manual Debug Controller

Returns keyboard/touch actions via the same Policy interface. WASD is world X/Z movement; Space pushes. Useful for verifying contacts and ramps. Physics still enforces walls and gravity. Agents cannot teleport. Captured/manual seekers in preparation cannot move. Start Play after selecting manual control.

## ONNX Policy

Upload a `.onnx` model and sidecar metadata. The dynamic loader uses ONNX Runtime Web's CPU WASM execution provider (one thread; no cross-origin isolation needed). Names, data types, tensor shapes and a real validation inference must pass. Each selected agent gets its own session. Inference errors emit an error event and replace that policy with a heuristic. Reset clears all imported sessions.

No trained policy ships. The UI displays user-supplied model provenance as an unverified claim. Tests use a deterministic constant-action graph with zero learning steps and explicit test-fixture labeling. It proves execution and error handling, not intelligence.

See the [exact versioned tensor and action contract](../training/environment-contract/hsl-v1.md). v1 supports movement, turn and push; grab/release is not supported. Any genuine training work must produce artifacts and evaluation results before being described as trained.
