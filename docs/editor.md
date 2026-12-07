# Map editor

Click **Edit arena**, or the cube icon on the left. This pauses physics and opens an editable copy of the initial map. Editing does not capture live moved-prop positions.

Add a wall, box, fixed ramp, fixed platform, barrier or team spawn. The first valid free location is chosen. Select in the scene or object hierarchy. Move/rotate/scale with TransformControls or edit the numeric inspector fields; numeric edits commit on Enter or blur. Snapping uses 0.5 m translation, 15° rotation and 0.25 scale increments. Rotation is around Y; geometry sizes must stay positive. Resizing height through the inspector also moves the object center to preserve its base height. Gizmo scaling is center-based, so increasing height at floor level may be rejected; use the height inspector for that operation.

Duplicate tries nearby valid positions. Delete cannot remove the last spawn for a team. Undo/redo keeps up to 50 accepted geometry snapshots. Map name is cosmetic and does not create undo snapshots. Map schema has version 1, finite dimensions, unique IDs and a 200-object limit.

Validation checks rotated arena bounds, below-floor placements, overlapping solid bounding volumes and blocked/overlapping spawns. Ramp/platform contact at shared edges is allowed. It rejects invalid transforms/imports without corrupting the current map. Schema-valid disconnected maps are possible; all three defaults are tested for complete matches but custom map solvability is not guaranteed.

Save writes a named map to this origin's localStorage. A first save of a default map creates a new saved ID; subsequent saves of that loaded copy replace it. Load the saved map in the editor and **Apply map & return**. Export/import use portable JSON. Malformed/oversized input is rejected. Applying recreates physics bodies, navigation and seeded initial conditions. The simulation remains paused until Play.

Touch: use the object list or tap the scene. Orbit with one finger and pan/zoom with two. Collapse the right panel when it obscures the arena. Numeric fields are often easier than gizmos on small screens.
