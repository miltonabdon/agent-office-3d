/**
 * The incubator-house map: its own scenery, lights and post effects, with the same walking characters, camera
 * controls and selection as the office. Chosen in Settings (or `#/office?demo=1&map=house`).
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { useOfficeStore } from '../../state/store.ts';
import { CameraRig, type Framing } from '../camera/CameraRig.tsx';
import { Characters } from '../characters/Characters.tsx';
import { DatacenterSmoke, ScoreSparks, useScoreBursts } from '../effects/EventEffects.tsx';
import { Door, PingPongBall } from '../furniture/Animated.tsx';
import { Kit } from '../furniture/kit.ts';
import { VrCorner } from '../furniture/VrCorner.tsx';
import { useScene } from '../runtime.ts';
import { SKINS, skinOf, type SkinPalette } from '../skins.ts';
import { tileTexture, woodFloorTexture } from '../textures.ts';
import { buildHouse, buildStub, buildWall, cableCurves, restylesHouse, SCREENS } from './build.ts';
import { hiddenWalls, type WallSide } from './cutaway.ts';
import { buildGames, PING_PONG_ENDS } from './games.ts';
import { DOOR, FRONT_DOOR, HOUSE, PLACES, SCORE_BOARD, SIGN, SMOKE, SPLIT_X, SPLIT_Z } from './layout.ts';
import { codeTexture, concreteTexture, signTexture, whiteboardTexture } from './textures.ts';

const FRAMING: Framing = {
  target: [-0.6, 0.6, -0.8],
  azimuth: Math.PI / 6,
  elevation: 35,
  fitWidth: 21,
  fitHeight: 15,
  homeZoom: 1.38,
  pan: { minX: -8, maxX: 8, minZ: -6, maxZ: 9 },
};

const TONE: Record<string, string> = { working: '#2ea043', waiting: '#d29922', error: '#f85149' };

/** Monitor faces; the title bar follows the state of whoever owns the desk. */
function Screens() {
  const { crowd } = useScene();
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    SCREENS.forEach((s, i) => {
      const material = meshes.current[i]?.material as THREE.MeshBasicMaterial | undefined;
      if (!material) return;
      const tone = TONE[crowd.deskOwner(s.index)?.state ?? ''] ?? '#30363d';
      const map = codeTexture(s.index, tone);
      if (material.map !== map) material.map = map;
    });
  });
  return (
    <>
      {SCREENS.map((s, i) => (
        <mesh key={s.index} ref={(m) => void (meshes.current[i] = m)} position={[s.x, s.y, s.z]} rotation={[0, s.yaw, 0]}>
          <planeGeometry args={[0.62, 0.38]} />
          <meshBasicMaterial map={codeTexture(s.index, '#30363d')} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

function Panel({ map, w, h, position, yaw = 0 }: { map: THREE.Texture; w: number; h: number; position: [number, number, number]; yaw?: number }) {
  return (
    <mesh position={position} rotation={[0, yaw, 0]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={map} roughness={0.6} />
    </mesh>
  );
}

function FloorPlane({ map, x0, x1, z0, z1, y, repeat }: { map: THREE.Texture; x0: number; x1: number; z0: number; z1: number; y: number; repeat: [number, number] }) {
  const tex = useMemo(() => {
    const t = map.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.needsUpdate = true;
    return t;
  }, [map, repeat]);
  useEffect(() => () => tex.dispose(), [tex]);
  // Click on empty floor (not after a drag) clears the selection.
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta <= 6) useOfficeStore.getState().select(null);
  };
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]} receiveShadow onClick={onClick}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial map={tex} roughness={0.75} />
    </mesh>
  );
}

/** Same height as the other camera-side openings, so the door does not hide the living room. */
const DOOR_SIZE = { width: PLACES.door.to - PLACES.door.from, height: 1.15 };

const ONE: [number, number] = [1, 1];
const TWO: [number, number] = [2, 2];

/** Draws nothing but keeps casting shadows, so the afternoon light does not change as walls are cut away. */
const GHOST = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** A full-height wall with whatever hangs on it, swapped for a low stub while it is between camera and room. */
function CutawayWall({ side, skin, detail, glow, children }: { side: WallSide; skin: SkinPalette; detail: boolean; glow: number; children: ReactNode }) {
  const parts = useMemo(() => {
    const build = (make: typeof buildWall) => {
      const kit = new Kit({ detail, glow });
      make(kit, side, skin);
      return kit.build();
    };
    return { wall: build(buildWall).map((mesh) => ({ mesh, material: mesh.material })), stub: build(buildStub) };
  }, [side, skin, detail, glow]);
  useEffect(
    () => () => {
      parts.wall.forEach((p) => p.mesh.dispose());
      parts.stub.forEach((m) => m.dispose());
    },
    [parts],
  );
  const hung = useRef<THREE.Group>(null);
  const stub = useRef<THREE.Group>(null);
  const view = useRef(new THREE.Vector3());
  useFrame(({ camera }) => {
    const cut = hiddenWalls(camera.getWorldDirection(view.current))[side];
    for (const p of parts.wall) p.mesh.material = cut ? GHOST : p.material;
    if (hung.current) hung.current.visible = !cut;
    if (stub.current) stub.current.visible = cut;
  });
  return (
    <>
      {parts.wall.map((p) => (
        <primitive key={p.mesh.uuid} object={p.mesh} />
      ))}
      <group ref={stub} visible={false}>
        {parts.stub.map((m) => (
          <primitive key={m.uuid} object={m} />
        ))}
      </group>
      <group ref={hung}>{children}</group>
    </>
  );
}

/**
 * Redraws the shadow map on every other frame: only the characters move, slowly enough that shadows at half the
 * frame rate look the same, and the shadow pass is one of the most expensive parts of the frame.
 */
function HalfRateShadows() {
  const gl = useThree((s) => s.gl);
  const frame = useRef(0);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);
  useFrame(() => {
    // The first frames always draw, so the map exists as soon as the scene and the models have loaded.
    const n = frame.current++;
    if (n < 4 || n % 2 === 0) gl.shadowMap.needsUpdate = true;
  });
  return null;
}

export function HouseScene() {
  const { config, variant } = useScene();
  const skin = skinOf(useOfficeStore((s) => s.settings.skin));
  const themed = restylesHouse(skin.palette);
  const { light } = skin;
  useScoreBursts();

  const meshes = useMemo(() => {
    const kit = new Kit({ detail: config.detail, glow: config.glow });
    buildHouse(kit, skin.palette);
    buildGames(kit);
    return kit.build();
  }, [skin, config.detail, config.glow]);
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);

  const cables = useMemo(() => cableCurves().map((c) => ({ color: c.color, geometry: new THREE.TubeGeometry(c.curve, 80, 0.022, 6) })), []);
  useEffect(() => () => cables.forEach((c) => c.geometry.dispose()), [cables]);

  const floors = useMemo(() => ({ wood: woodFloorTexture(themed ? skin : SKINS['pied-piper']), tile: tileTexture(), concrete: concreteTexture() }), [skin, themed]);
  const rack = PLACES.racks[0];
  const board = PLACES.whiteboard;

  return (
    <>
      <color attach="background" args={['#a9cbe6']} />
      <CameraRig framing={FRAMING} />
      <HalfRateShadows />

      {themed && <ambientLight intensity={light.ambient.intensity} color={light.ambient.color} />}
      <hemisphereLight args={themed ? [light.hemisphere.sky, light.hemisphere.ground, light.hemisphere.intensity] : ['#dcecff', '#6b4a32', 0.85]} />
      <directionalLight
        position={[-14, 10, -5]}
        intensity={themed ? light.sun.intensity : 3.4}
        color={themed ? light.sun.color : '#ffc27a'}
        castShadow={config.shadows}
        shadow-mapSize={[config.shadowMapSize, config.shadowMapSize]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[9, 12, 12]} intensity={themed ? light.fill.intensity : 1.0} color={themed ? light.fill.color : '#e4eeff'} />
      {config.pointLights && (
        <>
          <pointLight position={[PLACES.floorLamp.x + 0.3, 1.55, PLACES.floorLamp.z - 0.3]} intensity={5} distance={5} color="#ffb35c" />
          <pointLight position={[-4.3, 1.9, -4.6]} intensity={3} distance={4.5} color="#8fc0ff" />
          <pointLight position={[6.2, 1.4, 0.2]} intensity={5} distance={4.5} color="#4dffa0" />
          <pointLight position={[PLACES.table.x, 2.3, PLACES.table.z]} intensity={5} distance={5} color="#ffd9a0" />
        </>
      )}

      {meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
      <FloorPlane map={floors.wood} x0={HOUSE.minX} x1={SPLIT_X} z0={HOUSE.minZ} z1={HOUSE.maxZ} y={0} repeat={ONE} />
      <FloorPlane map={floors.tile} x0={SPLIT_X} x1={HOUSE.maxX} z0={HOUSE.minZ} z1={SPLIT_Z} y={0.001} repeat={TWO} />
      <FloorPlane map={floors.concrete} x0={SPLIT_X} x1={HOUSE.maxX} z0={SPLIT_Z} z1={HOUSE.maxZ} y={0.001} repeat={ONE} />
      {cables.map((c, i) => (
        <mesh key={i} geometry={c.geometry} castShadow>
          <meshStandardMaterial color={c.color} roughness={0.5} />
        </mesh>
      ))}

      <Screens />
      <Panel map={whiteboardTexture()} w={board.w - 0.1} h={1.14} position={[board.x, 1.25, board.z + 0.03]} />
      <CutawayWall side="back" skin={skin.palette} detail={config.detail} glow={config.glow}>
        <Panel map={signTexture('PIED PIPER', '#14301f', '#9df0a8')} w={2.4} h={0.9} position={[SIGN.x, SIGN.y, SIGN.z]} />
        <Panel map={signTexture('MIDDLE-OUT', '#f4eee2', '#2458b8')} w={1.5} h={0.56} position={[-3.4, 2.15, HOUSE.minZ + 0.02]} />
      </CutawayWall>
      <CutawayWall side="left" skin={skin.palette} detail={config.detail} glow={config.glow}>
        <Panel map={signTexture('INCUBADORA', '#7a2e24', '#ffe2b0')} w={1.8} h={0.68} position={[HOUSE.minX + 0.03, 2.3, -0.2]} yaw={Math.PI / 2} />
      </CutawayWall>
      <Panel map={signTexture('ANTON', '#f4eee2', '#8a2f2a')} w={0.38} h={0.13} position={[rack.x + 0.18, 1.96, rack.z + 0.33]} />

      <Door hinge={FRONT_DOOR} near={DOOR.spawn} size={DOOR_SIZE} twoSided />
      <VrCorner glow={config.glow} place={PLACES.vr} title="VR" />
      <PingPongBall table={PLACES.pingPong} ends={PING_PONG_ENDS} />
      <DatacenterSmoke at={SMOKE} />
      <ScoreSparks at={SCORE_BOARD} />

      <Characters />

      {config.postFx && (
        <EffectComposer multisampling={0}>
          <N8AO halfRes quality="performance" aoRadius={0.7} intensity={3} distanceFalloff={0.8} />
          <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.25} intensity={0.6} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.3} darkness={variant === 'app' ? 0.45 : 0} />
          <SMAA />
        </EffectComposer>
      )}
    </>
  );
}
