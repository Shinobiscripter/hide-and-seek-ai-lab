import RAPIER from '@dimforge/rapier3d-compat';
import type { ArenaMap, MapObject, Vec } from '../simulation/types';
let init: Promise<void> | undefined;
export const initPhysics = () => (init ??= RAPIER.init());
export const rampVertices = (s: Vec) =>
  new Float32Array([
    -s.x / 2,
    -s.y / 2,
    -s.z / 2,
    s.x / 2,
    -s.y / 2,
    -s.z / 2,
    -s.x / 2,
    -s.y / 2,
    s.z / 2,
    s.x / 2,
    -s.y / 2,
    s.z / 2,
    -s.x / 2,
    s.y / 2,
    -s.z / 2,
    s.x / 2,
    s.y / 2,
    -s.z / 2,
  ]);
export function createWorld(map: ArenaMap) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;
  world.integrationParameters.numSolverIterations = 8;
  world.integrationParameters.maxCcdSubsteps = 2;
  const objects = new Map<string, RAPIER.RigidBody>();
  const obstacles = new Set<number>();
  const floor = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.25, 0));
  const fc = world.createCollider(
    RAPIER.ColliderDesc.cuboid(map.width / 2, 0.25, map.depth / 2).setFriction(0.8),
    floor,
  );
  obstacles.add(fc.handle);
  for (const [x, z, sx, sz] of [
    [0, -map.depth / 2, map.width, 0.4],
    [0, map.depth / 2, map.width, 0.4],
    [-map.width / 2, 0, 0.4, map.depth],
    [map.width / 2, 0, 0.4, map.depth],
  ]) {
    const b = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, 1.5, z));
    obstacles.add(world.createCollider(RAPIER.ColliderDesc.cuboid(sx / 2, 1.5, sz / 2), b).handle);
  }
  for (const o of map.objects) {
    if (o.kind === 'spawn') continue;
    const b = world.createRigidBody(
      (o.movable ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.fixed())
        .setTranslation(o.position.x, o.position.y, o.position.z)
        .setRotation({ x: 0, y: Math.sin(o.rotation / 2), z: 0, w: Math.cos(o.rotation / 2) })
        .setLinearDamping(0.7)
        .setAngularDamping(1.5)
        .setCcdEnabled(o.movable),
    );
    const shape =
      o.kind === 'ramp'
        ? RAPIER.ColliderDesc.convexHull(rampVertices(o.size))!
        : RAPIER.ColliderDesc.cuboid(o.size.x / 2, o.size.y / 2, o.size.z / 2);
    const c = world.createCollider(shape.setMass(o.mass).setFriction(0.7).setRestitution(0), b);
    objects.set(o.id, b);
    obstacles.add(c.handle);
  }
  world.step();
  return { world, objects, obstacles };
}
export function addAgent(world: RAPIER.World, position: Vec) {
  const b = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .lockRotations()
      .setLinearDamping(1)
      .setCcdEnabled(true),
  );
  world.createCollider(
    RAPIER.ColliderDesc.capsule(0.32, 0.42).setMass(2).setFriction(0.05).setRestitution(0),
    b,
  );
  return b;
}
export function liveObjects(map: ArenaMap, bodies: Map<string, RAPIER.RigidBody>): MapObject[] {
  return map.objects.map((o) => {
    const b = bodies.get(o.id);
    if (!b) return o;
    const q = b.rotation();
    return {
      ...o,
      position: { ...b.translation() },
      rotation: Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)),
    };
  });
}
