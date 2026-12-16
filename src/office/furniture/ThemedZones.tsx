/**
 * Textured / transparent / animated parts of the themed zones (T4): the Pied Piper garage floor,
 * board face and warm glow, and the Hooli room's polished floor, banner, plaque and "Nucleus"
 * glass cube. Static furniture for both zones lives in garage.ts / hooliRoom.ts (Kit).
 * Per-frame work is limited to rotating two small groups (skipped when animations are off).
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLACES } from '../layout.ts';
import { garageBoardTexture, garageFloorTexture, hooliFloorTexture, hooliTexture, nucleusPlaqueTexture } from '../textures.ts';
import { animationsOn, animSpeed } from '../runtime.ts';

const ROT: [number, number, number] = [-Math.PI / 2, 0, 0];
const G = PLACES.garage;
const H = PLACES.hooli;
const N = H.nucleus;
const CYAN = '#7fd4ff';

const ATOMS: [number, number, number][] = [
  [0.2, 0, 0],
  [-0.1, 0.17, 0.05],
  [-0.1, -0.12, -0.15],
];

export function ThemedZones({ glow }: { glow: number }) {
  const boost = glow > 1 ? 1.6 : 1;
  const mats = useMemo(() => {
    const floorGarage = new THREE.MeshStandardMaterial({ map: garageFloorTexture(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2 });
    const board = new THREE.MeshBasicMaterial({ map: garageBoardTexture(), toneMapped: false, transparent: true });
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb85c').multiplyScalar(boost), transparent: true, opacity: 0.1, toneMapped: false, depthWrite: false });
    const floorHooli = new THREE.MeshStandardMaterial({ map: hooliFloorTexture(), roughness: 0.16, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 });
    const banner = new THREE.MeshBasicMaterial({ map: hooliTexture(), toneMapped: false, transparent: true, side: THREE.DoubleSide });
    const plaque = new THREE.MeshBasicMaterial({ map: nucleusPlaqueTexture(), toneMapped: false, transparent: true });
    const cube = new THREE.MeshStandardMaterial({ color: '#cfeeff', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.15, depthWrite: false, side: THREE.DoubleSide });
    const edge = new THREE.LineBasicMaterial({ color: '#e6f7ff', transparent: true, opacity: 0.85 });
    const core = new THREE.MeshBasicMaterial({ color: new THREE.Color(CYAN).multiplyScalar(boost), toneMapped: false });
    const atom = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9f3ff').multiplyScalar(boost), toneMapped: false });
    const halo = new THREE.MeshBasicMaterial({ color: new THREE.Color(CYAN).multiplyScalar(boost), transparent: true, opacity: 0.1, toneMapped: false, depthWrite: false });
    return { floorGarage, board, warm, floorHooli, banner, plaque, cube, edge, core, atom, halo };
  }, [boost]);
  const cubeEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), []);

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      cubeEdges.dispose();
    },
    [mats, cubeEdges],
  );

  const spin = useRef<THREE.Group>(null);
  const orbit = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, delta) => {
    const animate = animationsOn();
    if (animate) t.current += Math.min(delta, 0.1) * animSpeed();
    const time = t.current;
    if (spin.current) spin.current.rotation.y = time * 0.5;
    if (orbit.current) {
      orbit.current.rotation.y = time * 1.1;
      orbit.current.rotation.z = Math.sin(time * 0.4) * 0.35;
    }
    mats.halo.opacity = 0.1 + (animate ? Math.sin(time * 1.6) * 0.03 : 0);
    mats.warm.opacity = 0.1 + (animate ? Math.sin(time * 2.3) * 0.01 + Math.sin(time * 5.1) * 0.008 : 0);
  });

  const gf = G.floor;
  const hf = H.floor;
  const bd = G.board;
  const cubeY = N.plinthH + 0.02 + N.cube / 2;
  return (
    <group name="themed-zones">
      {/* Pied Piper garage */}
      <mesh rotation={ROT} position={[(gf.minX + gf.maxX) / 2, 0.007, (gf.minZ + gf.maxZ) / 2]} receiveShadow material={mats.floorGarage}>
        <planeGeometry args={[gf.maxX - gf.minX, gf.maxZ - gf.minZ]} />
      </mesh>
      <mesh rotation={ROT} position={[G.glowCenter.x, 0.012, G.glowCenter.z]} material={mats.warm} renderOrder={2}>
        <circleGeometry args={[G.glowCenter.r, 40]} />
      </mesh>
      <group position={[bd.x, 1.2, bd.z]} rotation={[0, bd.yaw, 0]}>
        <mesh position={[0, 0, 0.0255]} material={mats.board}>
          <planeGeometry args={[bd.w - 0.08, (bd.w - 0.08) * (336 / 512)]} />
        </mesh>
      </group>

      {/* Hooli room */}
      <mesh rotation={ROT} position={[(hf.minX + hf.maxX) / 2, 0.007, (hf.minZ + hf.maxZ) / 2]} receiveShadow material={mats.floorHooli}>
        <planeGeometry args={[hf.maxX - hf.minX, hf.maxZ - hf.minZ]} />
      </mesh>
      <mesh rotation={ROT} position={[N.x, 0.012, N.z]} material={mats.halo} renderOrder={2}>
        <circleGeometry args={[1.5, 40]} />
      </mesh>
      <mesh position={[H.banner.x, H.banner.y, H.banner.z]} rotation={[0, Math.PI / 2, 0]} material={mats.banner}>
        <planeGeometry args={[H.banner.w, H.banner.w * (288 / 768)]} />
      </mesh>
      <mesh position={[N.x, N.plinthH * 0.55, N.z + N.plinth / 2 + 0.004]} material={mats.plaque}>
        <planeGeometry args={[0.6, 0.15]} />
      </mesh>
      <group position={[N.x, cubeY, N.z]}>
        <mesh scale={N.cube} material={mats.cube} renderOrder={3}>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
        <lineSegments scale={N.cube} geometry={cubeEdges} material={mats.edge} />
        <group ref={spin}>
          <mesh material={mats.core} scale={0.1}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
        </group>
        <group ref={orbit}>
          {ATOMS.map((p, i) => (
            <mesh key={i} position={p} material={mats.atom} scale={0.032}>
              <sphereGeometry args={[1, 8, 6]} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
