import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, FlyControls, Line, TransformControls } from '@react-three/drei';
import * as THREE from 'three';
import { useLab } from '../state/store';
import type { Agent, MapObject, Vec } from '../simulation/types';
import { rampVertices } from '../physics/world';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
const blue = '#4e88eb',
  red = '#e87568';
const colors = {
  wall: '#b2b9bd',
  box: '#a77e57',
  ramp: '#c7b691',
  barrier: '#997b59',
  platform: '#c1c6c8',
  spawn: '#5e92e8',
};
function Ramp({ size }: { size: Vec }) {
  const geometry = useMemo(() => {
    const v = rampVertices(size);
    return new ConvexGeometry(
      Array.from(
        { length: v.length / 3 },
        (_, i) => new THREE.Vector3(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]),
      ),
    );
  }, [size.x, size.y, size.z]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <primitive object={geometry} attach="geometry" />;
}
function ObjectMesh({ object: o, selected = false }: { object: MapObject; selected?: boolean }) {
  if (o.kind === 'spawn')
    return (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -o.position.y + 0.025, 0]}>
          <ringGeometry args={[0.6, 0.76, 40]} />
          <meshBasicMaterial color={o.team === 'hider' ? blue : red} transparent opacity={0.6} />
        </mesh>
        {selected && (
          <mesh>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial wireframe color="#e9b464" />
          </mesh>
        )}
      </group>
    );
  return (
    <mesh castShadow receiveShadow>
      {o.kind === 'ramp' ? (
        <Ramp size={o.size} />
      ) : (
        <boxGeometry args={[o.size.x, o.size.y, o.size.z]} />
      )}
      <meshStandardMaterial color={selected ? '#dbc89d' : colors[o.kind]} roughness={0.9} />
    </mesh>
  );
}
function SceneObject({ object: o }: { object: MapObject }) {
  const group = useRef<THREE.Group>(null);
  const edit = useLab((s) => s.edit);
  const selected = useLab((s) => s.selected === o.id);
  const mode = useLab((s) => s.transform);
  const snap = useLab((s) => s.snap);
  useFrame(() => {
    if (!edit && group.current) {
      const b = useLab.getState().sim?.objects.get(o.id);
      if (b) {
        group.current.position.copy(b.translation());
        group.current.quaternion.copy(b.rotation());
      }
    }
  });
  const commit = () => {
    if (!group.current) return;
    const g = group.current;
    useLab
      .getState()
      .updateObject(o.id, {
        position: { x: g.position.x, y: g.position.y, z: g.position.z },
        rotation: g.rotation.y,
        size: { x: o.size.x * g.scale.x, y: o.size.y * g.scale.y, z: o.size.z * g.scale.z },
      });
    g.scale.set(1, 1, 1);
    const current = useLab.getState().draft.objects.find((x) => x.id === o.id)!;
    g.position.set(current.position.x, current.position.y, current.position.z);
    g.rotation.set(0, current.rotation, 0);
  };
  const node = (
    <group
      ref={group}
      position={[o.position.x, o.position.y, o.position.z]}
      rotation={[0, o.rotation, 0]}
      onClick={(e) => {
        if (edit) {
          e.stopPropagation();
          useLab.setState({ selected: o.id });
        }
      }}
    >
      <ObjectMesh object={o} selected={selected && edit} />
    </group>
  );
  return edit && selected ? (
    <TransformControls
      mode={o.kind === 'spawn' && mode === 'scale' ? 'translate' : mode}
      showX={mode !== 'rotate'}
      showZ={mode !== 'rotate'}
      translationSnap={snap ? 0.5 : null}
      rotationSnap={snap ? Math.PI / 12 : null}
      scaleSnap={snap ? 0.25 : null}
      onMouseUp={commit}
    >
      {node}
    </TransformControls>
  ) : (
    node
  );
}
function AgentLabel({ agent: a, selected }: { agent: Agent; selected: boolean }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = selected ? '#deedf6' : '#f2f5f6';
    ctx.beginPath();
    ctx.roundRect(4, 4, 120, 56, 9);
    ctx.fill();
    ctx.fillStyle = a.team === 'hider' ? '#335b8d' : '#a65045';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${a.team === 'hider' ? 'H' : 'S'}${a.id.split('-')[1]}${a.state === 'captured' ? ' ×' : ''}`,
      64,
      34,
    );
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [a.id, a.team, a.state === 'captured', selected]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={[0, 1.15, 0]} scale={[0.85, 0.425, 1]}>
      <spriteMaterial map={texture} depthTest={false} />
    </sprite>
  );
}
function AgentMesh({ agent: a }: { agent: Agent }) {
  const ref = useRef<THREE.Group>(null);
  const labels = useLab((s) => s.labels);
  const selected = useLab((s) => s.selected === a.id);
  useFrame(() => {
    if (ref.current) {
      ref.current.position.set(a.position.x, a.position.y, a.position.z);
      ref.current.rotation.y = a.facing;
    }
  });
  const color = a.state === 'captured' ? '#89969d' : a.team === 'hider' ? blue : red;
  return (
    <group
      ref={ref}
      onClick={(e) => {
        e.stopPropagation();
        useLab.setState({ selected: a.id, panel: 'agents' });
      }}
    >
      <mesh castShadow>
        <capsuleGeometry args={[0.42, 0.64, 6, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.18, 0.39]}>
        <boxGeometry args={[0.36, 0.13, 0.1]} />
        <meshStandardMaterial color="#172531" />
      </mesh>
      <mesh position={[0, 0.19, 0.45]}>
        <boxGeometry args={[0.19, 0.05, 0.015]} />
        <meshBasicMaterial color="#f4f7f5" />
      </mesh>
      <mesh position={[0, -0.6, 0.68]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.22, 0.42, 3]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.69, 0]}>
          <ringGeometry args={[0.62, 0.67, 36]} />
          <meshBasicMaterial color="#293d49" />
        </mesh>
      )}
      {labels && <AgentLabel agent={a} selected={selected} />}
    </group>
  );
}
function Debug() {
  const s = useLab();
  const sim = s.sim;
  const render = useMemo(
    () => (s.debug.colliders && sim ? sim.world.debugRender() : null),
    [s.debug.colliders, s.revision, sim],
  );
  if (!sim) return null;
  return (
    <group>
      {render && (
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[render.vertices, 3]} />
            <bufferAttribute attach="attributes-color" args={[render.colors, 4]} />
          </bufferGeometry>
          <lineBasicMaterial vertexColors transparent opacity={0.65} />
        </lineSegments>
      )}
      {sim.agents.flatMap((a) => {
        const color = a.team === 'hider' ? blue : red,
          p = a.position;
        const nodes = [];
        if (s.debug.paths && a.path.length)
          nodes.push(
            <Line
              key={a.id + 'p'}
              points={[
                [p.x, 0.12, p.z],
                ...a.path.map((v) => [v.x, v.y + 0.12, v.z] as [number, number, number]),
              ]}
              color={color}
              lineWidth={1.5}
            />,
          );
        if (s.debug.vision) {
          const points: Array<[number, number, number]> = [[p.x, p.y, p.z]];
          for (let i = 0; i <= 24; i++) {
            const angle = a.facing + ((i / 24 - 0.5) * sim.config.fov * Math.PI) / 180;
            points.push([
              p.x + Math.sin(angle) * sim.config.visionRange,
              p.y,
              p.z + Math.cos(angle) * sim.config.visionRange,
            ]);
          }
          points.push([p.x, p.y, p.z]);
          nodes.push(
            <Line key={a.id + 'v'} points={points} color={color} transparent opacity={0.3} />,
          );
        }
        if (s.debug.rays)
          for (const id of a.visible) {
            const b = sim.agents.find((b) => b.id === id)!;
            nodes.push(
              <Line
                key={a.id + id}
                points={[
                  [p.x, p.y, p.z],
                  [b.position.x, b.position.y, b.position.z],
                ]}
                color="#efb850"
                lineWidth={2}
              />,
            );
          }
        if (s.debug.velocity)
          nodes.push(
            <Line
              key={a.id + 'vel'}
              points={[
                [p.x, p.y, p.z],
                [p.x + a.velocity.x, p.y, p.z + a.velocity.z],
              ]}
              color="#43a788"
            />,
          );
        if (s.debug.targets && a.destination)
          nodes.push(
            <mesh
              key={a.id + 't'}
              position={[a.destination.x, 0.1, a.destination.z]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[0.3, 0.4, 20]} />
              <meshBasicMaterial color={color} />
            </mesh>,
          );
        return nodes;
      })}
    </group>
  );
}
function Cameras() {
  const mode = useLab((s) => s.camera),
    selected = useLab((s) => s.selected);
  const { camera } = useThree();
  const orbit = useRef<any>(null);
  useEffect(() => {
    if (mode === 'top') {
      camera.position.set(0, 35, 0.01);
      camera.lookAt(0, 0, 0);
    } else if (mode === 'orbit') {
      camera.position.set(24, 26, 28);
      camera.lookAt(0, 0, 0);
    } else if (mode === 'free') {
      camera.position.set(0, 12, 20);
      camera.lookAt(0, 0, 0);
    }
    if (orbit.current) {
      orbit.current.target.set(0, 0, 0);
      orbit.current.update();
    }
  }, [mode, camera]);
  useFrame(() => {
    if (mode === 'follow') {
      const a =
        useLab.getState().sim?.agents.find((a) => a.id === selected) ??
        useLab.getState().sim?.agents[0];
      if (a) {
        camera.position.lerp(
          new THREE.Vector3(a.position.x + 7, a.position.y + 8, a.position.z + 9),
          0.08,
        );
        camera.lookAt(a.position.x, a.position.y, a.position.z);
      }
    }
  });
  return mode === 'free' ? (
    <FlyControls movementSpeed={8} rollSpeed={0.4} dragToLook />
  ) : mode === 'follow' ? null : (
    <OrbitControls
      ref={orbit}
      makeDefault
      enableRotate={mode !== 'top'}
      maxPolarAngle={Math.PI / 2.2}
      minDistance={8}
      maxDistance={65}
      enableDamping
      dampingFactor={0.12}
    />
  );
}
function World() {
  const s = useLab();
  const map = s.edit ? s.draft : s.map;
  return (
    <>
      <color attach="background" args={['#d5dadc']} />
      <ambientLight intensity={1.1} />
      <directionalLight
        position={[8, 20, 10]}
        intensity={2.2}
        castShadow={s.quality === 'high'}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-bias={-0.0005}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[map.width, map.depth]} />
        <meshStandardMaterial color="#e2e5e5" roughness={1} />
      </mesh>
      <gridHelper
        args={[
          Math.max(map.width, map.depth),
          Math.max(map.width, map.depth),
          '#bcc6c9',
          '#d1d8da',
        ]}
        position={[0, 0.008, 0]}
      />
      {[
        [0, -map.depth / 2, map.width, 0.4],
        [0, map.depth / 2, map.width, 0.4],
        [-map.width / 2, 0, 0.4, map.depth],
        [map.width / 2, 0, 0.4, map.depth],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, 0.25, z]} receiveShadow castShadow>
          <boxGeometry args={[sx, 0.5, sz]} />
          <meshStandardMaterial color="#a4afb4" />
        </mesh>
      ))}
      {map.objects.map((o) => (
        <SceneObject key={o.id + (s.edit ? 'edit' : 'live')} object={o} />
      ))}
      {!s.edit && s.sim?.agents.map((a) => <AgentMesh key={a.id} agent={a} />)}
      {!s.edit && <Debug />}
      <Cameras />
    </>
  );
}
export function Arena() {
  const quality = useLab((s) => s.quality);
  return (
    <Canvas
      shadows={quality === 'high' ? { type: THREE.PCFShadowMap } : false}
      dpr={quality === 'low' ? 1 : [1, 1.5]}
      camera={{ position: [24, 26, 28], fov: 43, near: 0.1, far: 150 }}
      gl={{ antialias: quality === 'high', powerPreference: 'high-performance' }}
      onPointerMissed={() => {
        if (useLab.getState().edit) useLab.setState({ selected: '' });
      }}
    >
      <Suspense fallback={null}>
        <World />
      </Suspense>
    </Canvas>
  );
}
