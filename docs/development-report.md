# Hide & Seek AI Lab — development report

## Delivery state

A working Vite/React/TypeScript application has been implemented and tested. The production build is generated in `dist/`. The original source is maintained in `https://github.com/Shinobiscripter/hide-and-seek-ai-lab`.

Netlify was checked through available integrations and its actual website. No Netlify connector was available; its browser session opened to a sign-in screen. **A live Netlify deployment has not been completed.** The build and `netlify.toml` are ready; account sign-in is the remaining publishing step. No deployment URL is claimed.

## Implemented and exercised

| Area             | Implementation                                                                                                                              | Verification                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Simulation       | Fixed 1/60 s Rapier physics, seeded decisions, speed, pause, single step, reset, timers                                                     | Unit/integration tests, desktop/mobile browser controls                                          |
| Agents           | 2 hiders/2 seekers by default, configurable 1–4 per team; heuristic pursuit/evasion/cover search                                            | Nine complete matches across three maps and three seeds                                          |
| Match rules      | Confined preparation, seeking release, occlusion-aware distance tags, timeout and all-captured endings                                      | Phase/tag/timeout tests, browser completion                                                      |
| Physics          | Gravity, friction, mass, dynamic capsules, boxes and barriers, fixed convex ramps/platforms, CCD                                            | Wall navigation, blocked box, deliberate pushing, ramp climb, stable contacts                    |
| Navigation       | A* grid, sampled ramp elevations, dynamic obstacle refresh, last-known targets, stuck recovery                                              | Path routing tests and complete matches on every default map                                     |
| Editor           | Add walls/boxes/ramps/barriers/platforms/spawns; selection/hierarchy; gizmos; numeric transform/mass; duplicate/delete; undo/redo; snapping | Browser add, move/rotate/resize, duplicate, undo/redo, delete, export and reload                 |
| Persistence      | localStorage save/load, JSON export/import, schema/bounds/overlap/spawn checks                                                              | Unit serialization/validation and browser persistence/malformed import tests                     |
| Rendering/UI     | Responsive dashboard, orbit/top/free/follow cameras, touch orbit/pan/zoom, labels, low/high quality                                         | Desktop and mobile-emulated Chromium; visual inspection of captured frames                       |
| Inspection/debug | Team/controller/state/visibility/position/velocity/target/action; independent paths, vision, rays, colliders, velocity, target overlays     | Browser inspection and overlay toggles                                                           |
| Analytics        | Real contacts, detections, captures, completed-round win/survival/tag statistics, travel, event log                                         | Statistics unit tests, contact/tag tests, browser completed-round counter                        |
| Neural inference | Lazy ONNX Runtime WASM, hsl-v1 contract, shape/type checks, metadata, real inference, visible fallback                                      | Browser tests execute a constant-action test graph; invalid metadata and policy error unit tests |
| Training starter | JSON-lines reset/observe/step bridge using the production simulation                                                                        | Executed reset, 0.1 s action step and 48-element observation check                               |
| Production       | Local fonts/assets, no backend/API key, Netlify configuration, lockfile                                                                     | TypeScript and Vite production build executed                                                    |

Transform gizmos are implemented and visually inspected. Automated geometry transformations use the property inspector; automated gizmo dragging and physical touch hardware were not separately tested.

## Executed test evidence

- **28 Vitest tests passed.** Raw results: `evidence/unit-results.json`.
- Desktop/mobile production browser suite: see `evidence/browser-results.json` and `evidence/summary.json` for the final executed count. Workflows cover load, pause invariance, one-step advancement, reset, camera modes, editor changes, local persistence, downloads, malformed imports, debug toggles, completed rounds and real ONNX inference. The final suite checks browser console errors from initial page load onward.
- **Nine seeded complete matches** across Basic, Barricade and Ramp arenas. Results: `evidence/matches.json`. All nine ended with seekers capturing both hiders. This is evidence that matches complete and that this heuristic balance favors seekers; it is not an RL evaluation.
- Training bridge smoke test: `evidence/training-bridge.json`.
- Short render cadence samples: `evidence/performance-desktop.json` and `evidence/performance-mobile.json`, if present in the final run. These use Chromium/SwiftShader in the cloud and mobile emulation, not the user's hardware. They do not establish universal 60 FPS performance.
- Build: `evidence/build.log`. Vite reports a large initial JS chunk because the compatible Rapier distribution includes its WASM payload. The optional ONNX WASM asset is about 14.85 MB uncompressed and loads only for policy import. This first-load optimization remains a follow-up.

During development, browser checks caught a React/drei DOM label cleanup issue on resets. Replacing those labels with Three.js sprites fixed the observed errors. ONNX's public-directory module path was replaced with a Vite-bundled WASM URL and the real inference test then passed. Early failed runs are not represented as successful final results.

## Deliberate boundaries and remaining work

1. **No neural policy has been trained.** Default behavior is rules, A*, steering and finite-state decisions. The test fixture is explicitly untrained. User-provided training metadata is not authenticated.
2. Push/contact works; grab/release, locking objects and collaborative barricade-building strategy are not implemented. Fixed ramps were chosen for predictable navigation and stable experiments.
3. The navigation representation is 2.5D. It supports the tested ramps but not arbitrary overhangs, jumps, tall steps or planning around every possible toppled-object shape. Geometry validation does not prove connectivity of every custom map. Stuck recovery can fail in impossible layouts.
4. Single-runtime repeatability at different render schedules is tested. Determinism across devices, browsers and Rapier versions is not claimed.
5. Slow ONNX models reduce throughput. The UI/model limit is 50 MB; no recurrent state or GPU inference provider is implemented.
6. Maps persist on this browser origin; stats/history are session-only. Export JSON for transfer or backup. Map names are outside geometry undo history.
7. Mobile browser emulation passed; real Android/iOS hardware and Safari/Firefox remain untested. Free flight is keyboard-oriented; orbit/top/follow support touch observation.
8. Netlify sign-in and actual publication remain pending. The repository and deployable build preserve the implementation while that is resolved.

## Next executable steps

After Netlify authentication, create a free site from this repository with build command `npm run build` and publish directory `dist`, or upload the production folder. Verify the live site's initial rendering, edit/apply flow and optional ONNX asset loading.

For genuine learning, use `node --import tsx training/bridge.ts` as the environment bridge; add a Gymnasium/PettingZoo adapter and PyTorch PPO training, frozen heuristic baselines and held-out map/seed evaluation. Export exact hsl-v1 tensors and include checkpoints, hashes, learning curves and actual evaluation results. See `training/README.md` for the ordered work.
