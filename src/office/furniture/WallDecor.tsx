/**
 * Wall-mounted textured decor: the "Agent Office 3D" logo panel, posters, the meeting room TV
 * and a wall clock showing the real local time.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LEFT_WALL, PLACES } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import { clockFaceTexture, hooliTexture, logoTexture, middleOutBoardTexture, piedPiperTexture, posterTexture, setMiddleOutBoardScore, tvTexture } from '../textures.ts';
import { useOfficeStore } from '../../state/store.ts';
import { scoreBurstSignal, shouldBurst } from '../../state/effects.ts';
import { WeissmanMeter, displayScore } from '../../state/weissman.ts';
import { POSTERS } from './zones.ts';

export function WallDecor({ glow }: { glow: number }) {
  const mats = useMemo(() => {
    const logo = new THREE.MeshBasicMaterial({ map: logoTexture(), toneMapped: false, transparent: true });
    logo.color.setScalar(glow > 1 ? 1.55 : 1);
    const tv = new THREE.MeshBasicMaterial({ map: tvTexture(), toneMapped: false });
    tv.color.setScalar(glow > 1 ? 1.25 : 1);
    const posters = POSTERS.map((p) => new THREE.MeshStandardMaterial({ map: posterTexture(p.variant), roughness: 0.75 }));
    const face = new THREE.MeshStandardMaterial({ map: clockFaceTexture(), roughness: 0.5, transparent: true });
    const hand = new THREE.MeshStandardMaterial({ color: PALETTE.graphite, roughness: 0.5 });
    const second = new THREE.MeshStandardMaterial({ color: PALETTE.terracotta, roughness: 0.5 });
    const piper = new THREE.MeshBasicMaterial({ map: piedPiperTexture(), toneMapped: false, transparent: true });
    piper.color.setScalar(glow > 1 ? 1.5 : 1);
    const hooli = new THREE.MeshBasicMaterial({ map: hooliTexture(), toneMapped: false, transparent: true });
    const board = new THREE.MeshBasicMaterial({ map: middleOutBoardTexture(), toneMapped: false, transparent: true });
    return { board, piper, hooli, logo, tv, posters, face, hand, second };
  }, [glow]);

  useEffect(
    () => () => {
      mats.logo.dispose();
      mats.piper.dispose();
      mats.board.dispose();
      mats.hooli.dispose();
      mats.tv.dispose();
      mats.posters.forEach((m) => m.dispose());
      mats.face.dispose();
      mats.hand.dispose();
      mats.second.dispose();
    },
    [mats],
  );

  // Live (parody) Weissman score on the middle-out board: sampled at 1 Hz, redrawn only when the
  // displayed one-decimal value changes.
  useEffect(() => {
    const meter = new WeissmanMeter();
    let shown = -1;
    let lastBurst: number | null = null;
    const tick = () => {
      const agents = Object.values(useOfficeStore.getState().agents);
      const total = agents.reduce((n, a) => n + (a.toolCount || 0), 0);
      const next = displayScore(meter.update(Date.now(), total, agents.length));
      if (next !== shown) {
        const now = Date.now();
        if (shown >= 0 && useOfficeStore.getState().settings.eventEffects && shouldBurst(shown, next, now, lastBurst)) {
          lastBurst = now;
          scoreBurstSignal.count++;
        }
        shown = next;
        setMiddleOutBoardScore(next);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const hourRef = useRef<THREE.Group>(null);
  const minRef = useRef<THREE.Group>(null);
  const secRef = useRef<THREE.Group>(null);
  const lastSec = useRef(-1);

  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds();
    if (s === lastSec.current) return;
    lastSec.current = s;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    // The clock faces +x; hands rotate around the x axis (clockwise as seen from the room).
    if (hourRef.current) hourRef.current.rotation.x = -(h / 12) * Math.PI * 2;
    if (minRef.current) minRef.current.rotation.x = -(m / 60) * Math.PI * 2;
    if (secRef.current) secRef.current.rotation.x = -(s / 60) * Math.PI * 2;
  });

  const lg = PLACES.logo;
  const wallX = LEFT_WALL.x;
  const clock = PLACES.clock;

  return (
    <group name="wall-decor">
      <mesh position={[lg.x, lg.y, -9 + 0.052]} material={mats.logo}>
        <planeGeometry args={[lg.w, lg.w * (392 / 1280)]} />
      </mesh>
      {/* Pied Piper neon (back wall, between the meeting room and the bookshelf) */}
      <mesh position={[-5.4, 2.55, -9 + 0.055]} material={mats.piper}>
        <planeGeometry args={[2.1, 2.1 * (384 / 1024)]} />
      </mesh>
      {/* Hooli banner above the meeting room TV */}
      <mesh position={[wallX + 0.056, 2.66, PLACES.tv.z]} rotation={[0, Math.PI / 2, 0]} material={mats.hooli}>
        <planeGeometry args={[1.3, 1.3 * (288 / 768)]} />
      </mesh>
      {/* Whiteboard on wheels: writing face at local +z, same frame as the kit furniture */}
      <group position={[PLACES.rollingBoard.x, 1.38, PLACES.rollingBoard.z]} rotation={[0, PLACES.rollingBoard.yaw, 0]}>
        <mesh position={[0, 0, 0.0255]} material={mats.board}>
          <planeGeometry args={[PLACES.rollingBoard.w - 0.08, (PLACES.rollingBoard.w - 0.08) * (430 / 640)]} />
        </mesh>
      </group>
      {POSTERS.map((p, i) =>
        p.wall === 'back' ? (
          <mesh key={i} position={[p.u, p.y, -9 + 0.032]} material={mats.posters[i]} receiveShadow>
            <planeGeometry args={[p.w, p.h]} />
          </mesh>
        ) : (
          <mesh key={i} position={[wallX + 0.032, p.y, p.u]} rotation={[0, Math.PI / 2, 0]} material={mats.posters[i]} receiveShadow>
            <planeGeometry args={[p.w, p.h]} />
          </mesh>
        ),
      )}
      <mesh position={[wallX + 0.058, PLACES.tv.y, PLACES.tv.z]} rotation={[0, Math.PI / 2, 0]} material={mats.tv}>
        <planeGeometry args={[PLACES.tv.w, PLACES.tv.h]} />
      </mesh>
      <group position={[wallX + 0.052, clock.y, clock.z]}>
        <mesh rotation={[0, Math.PI / 2, 0]} material={mats.face}>
          <circleGeometry args={[0.25, 32]} />
        </mesh>
        <group ref={hourRef} position={[0.006, 0, 0]}>
          <mesh position={[0, 0.06, 0]} material={mats.hand}>
            <boxGeometry args={[0.008, 0.13, 0.022]} />
          </mesh>
        </group>
        <group ref={minRef} position={[0.01, 0, 0]}>
          <mesh position={[0, 0.09, 0]} material={mats.hand}>
            <boxGeometry args={[0.008, 0.19, 0.014]} />
          </mesh>
        </group>
        <group ref={secRef} position={[0.014, 0, 0]}>
          <mesh position={[0, 0.08, 0]} material={mats.second}>
            <boxGeometry args={[0.006, 0.2, 0.006]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
