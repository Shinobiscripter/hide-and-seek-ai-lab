# Architecture

`src/simulation/engine.ts` owns a Rapier World, rigid-body maps, agent state, policies, an RNG, phase transitions and real event/result records. It is render-independent and is used unchanged in Vitest and the JSON-lines training bridge.

`physics/world.ts` builds colliders and bodies. Capsules use dynamic rigid bodies, locked rotation and CCD. Movement applies bounded mass-scaled impulses, preserving collisions and gravity. Static preparation bodies keep seekers confined; seeking releases them as dynamic bodies. Fixed ramps use convex hull geometry. Ground, walls and props block visibility queries; agents are excluded from obstacle sensors.

`simulation/clock.ts` accumulates elapsed wall time and advances discrete 1/60-second steps. It caps catch-up to 16 steps per frame and accumulated backlog to 32 steps, never increasing physics dt. Under overload simulated time falls behind wall time; discarded wall-time backlog is exposed in the clock. Inference is awaited and the next animation tick is scheduled after completion. Browser blur pauses play. Same-runtime repeatability is tested with 60 Hz and 20 Hz render schedules.

`navigation/grid.ts` uses a 0.65 m cardinal A* grid with 0.5 m clearance around objects. Static ramps/platforms supply heights; steps above 0.4 m are disallowed. Dynamic obstacles refresh every 30 physics ticks; paths recompute roughly every 0.6 s. Stuck recovery selects alternative destinations. Arbitrary disconnected custom maps are not guaranteed solvable.

`agents/observation.ts` is the shared normalized observation contract. Controllers use the same Policy interface. Heuristics additionally use navigation and physics visibility through an explicit context, so they are not a trained partial-observation policy. ONNX policies only receive their tensor.

`state/store.ts` holds UI state, current/draft map, configuration, completed-round history and undo snapshots. Generation tokens discard superseded async resets. Every fresh round starts with heuristic controllers. Editors work on a draft while physics is paused. Applying validated drafts constructs a fresh world; the old world and policies are released.

`rendering/Arena.tsx` renders rigid body transforms using React Three Fiber. Rendering never owns physics movement. Three.js TransformControls edit only draft scene transforms; invalid commits roll back. Debug layers are independently selectable. The UI samples data approximately every 120 ms while rigid-body transforms update each render frame.

`analytics/statistics.ts` calculates aggregate values only from actual completed-round results. Contact events count moving objects in active contact with agents, limited to one event per agent/object pair per two seconds. It measures contact episodes, not claimed intent or successful barricade creation.

`tests` contains desktop/mobile browser workflows; `src/tests` contains simulation and schema tests. `scripts/evaluate.ts` runs nine full matches. All resources are local except initial dependency installation. No backend, tracking service, paid API or secret is required.
