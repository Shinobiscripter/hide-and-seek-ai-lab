# Hide & Seek AI Lab

An original, editable browser-based 3D multi-agent hide-and-seek experiment. Built by Abool with the assistance of chatgpt.

**The default agents are heuristics, not trained neural networks.** The application can load a compatible ONNX model and execute genuine local inference. No pretrained hide-and-seek policy is included.

## Run

Node.js 24 recommended.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. WebGL2 and WebAssembly are required. No server account, API key, subscription, or backend is needed. Fonts and inference runtime assets are served locally.

```sh
npm run build
npm run preview
```

`dist/` is the production output. Vite bundles the exact installed ONNX runtime and WASM asset; they load only when importing a policy. Keep the lockfile so the runtime versions match.

## Experiment

- Two blue hiders and two red seekers by default. During the 10-second preparation phase seekers are fixed in their spawn area. The seeking phase lasts up to 60 seconds. All hiders captured ends the round early.
- Real dynamic capsule agents and movable boxes/barricades; fixed walls, floor, ramps and platforms. Impulse-driven movement and pushing, CCD and real contact response.
- Seeded initialization/decisions, fixed 1/60-second physics, policy decisions at 10 Hz, dynamic navigation refresh at 2 Hz. No cross-device determinism guarantee.
- Play/pause, reset, single-step, 0.25–4× speed, configurable round rules, three default maps, orbit/top/free/follow cameras.
- Agent inspector, independent debug overlays, actual event log and completed-round statistics. Captured agents remain physical obstacles.
- Editor: add/select/move/rotate/resize/duplicate/delete, transform gizmos, snapping, undo/redo, property inspector, schema validation, local saves and JSON import/export. Apply edits to rebuild physics and navigation.
- Controller selection: heuristic, manual debug, optional ONNX policy. Manual controls: WASD, Space to push; touch buttons in controller panel. Play must be running for manual motion.

## Tests

```sh
npm test
npm run test:matches
npm run test:browser
```

The browser suite uses a packaged Chromium on Linux. Elsewhere set `PLAYWRIGHT_CHROMIUM_PATH` to a local Chrome/Chromium executable, or adapt the Playwright config to your installed browser. Tests cover desktop and a Pixel 7-sized mobile viewport; this is mobile emulation, not a physical-device benchmark.

Fixtures under `tests/fixtures` include a constant-action ONNX graph to validate actual inference. It has no trained weights and is not loaded by the app unless deliberately imported.

See [development report](docs/development-report.md) for executed results and limits; [architecture](docs/architecture.md), [controllers](docs/controllers.md), [editor](docs/editor.md), [deployment](docs/deployment.md), and [training](training/README.md) for details.

## Known limits

- Heuristics favor seekers on the evaluated seeds; this is a functioning simulation, not a balanced competitive game or reproduction of learned emergent tool use.
- Navigation uses a 2.5D grid with ramp height sampling. It does not model arbitrary multi-level overhangs, jumping, or climbing boxes. Extremely narrow or disconnected custom maps may be valid geometry but poor experiments.
- Push is supported; grabbing, locking objects and collaborative barricade construction are not implemented. Ramps are fixed geometry in this release.
- ONNX work runs asynchronously on the main browser environment; inference is awaited at AI ticks. Slow models reduce simulation throughput. Training metadata is user-supplied and unverified.
- Maps persist in this browser's localStorage; statistics reset on page reload. Export important maps.
- Performance depends on hardware and enabled overlays; use Low quality on weaker devices. No universal 60 FPS claim.
- Free camera uses keyboard flight; orbit/top/follow are the touch-friendly camera options.

## Credit

Original implementation inspired by the general idea of multi-agent hide-and-seek research. No OpenAI policy weights, environment assets, or recorded agent trajectories are used.
