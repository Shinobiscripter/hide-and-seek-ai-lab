# Genuine learning: next stage

**No policy has been trained.** Default agents are heuristics. The constant ONNX file under `tests/fixtures` exists only to prove inference works and is never automatically loaded into the application.

A working JSON-lines bridge shares the production Rapier environment:

```sh
node --import tsx training/bridge.ts
```

Send one JSON object per line:

```json
{"op":"reset","map":"basic","config":{"seed":42,"prepDuration":10,"matchDuration":60}}
{"op":"step","actions":{"hider-1":[1,0,0,0],"hider-2":[0,1,0,0],"seeker-1":[0,0,0,0],"seeker-2":[0,0,0,0]}}
{"op":"observe"}
```

Responses include per-agent observations, phase, time, terminal state, result, and rewards for step. Do not call step after terminal; reset for a new episode. This bridge is a starter interface, not a Gym environment or a training run.

Recommended implementation order:

1. Wrap the bridge as a PettingZoo ParallelEnv or a vectorized Gymnasium adapter. Separate environment state from agent observations; preserve visibility masks.
2. Reproduce heuristic baselines on held-out seeds and every arena. Measure tag rate, survival, collision violations and path failures. Include manual scripted baselines honestly labeled as such.
3. Train small PyTorch PPO policies with 48 inputs / 4 continuous outputs. Start against frozen heuristics; reward design needs experiments. Training may require substantial compute but no paid API.
4. Add self-play opponent snapshots and randomized obstacle placement after navigation is learned. Avoid training only on three fixed layouts.
5. Export float32 ONNX with exact names/shapes in `environment-contract/hsl-v1.md`. Verify action parity between PyTorch and the browser over recorded observations.
6. Evaluate on unseen seeds/maps and include genuine checkpoint hashes, training logs and success/failure statistics in model metadata and a model card. Mark the policy trained only after this evidence exists.

Generate the inference test fixture (optional; the small file is included): `python -m pip install onnx && python scripts/make-fixture.py`. This does not train anything.
