/**
 * Body of the original sculpted characters (roster.ts). It hangs the same joints as the procedural body
 * (legs, torso, arms, head, eyes), so every walk, sit and activity pose works unchanged.
 */
import type { ReactNode, RefObject } from 'react';
import type * as THREE from 'three';
import { ARM_LEN, HIP_Y, LEG_X, NECK_Y, SHOULDER_X, SHOULDER_Y } from '../geometry.ts';
import type { CharMats } from '../mats.ts';
import type { Toon, ToonId } from './roster.ts';
import { EYE_X, EYE_Y, HEAD_Y, sculptArm, sculptEye, sculptHead, sculptLeg, sculptTorso, type Sculpted } from './sculpt.ts';

type Ref = RefObject<THREE.Group | null>;

interface Props {
  toon: Toon;
  mats: CharMats;
  shadows: boolean;
  joints: { legL: Ref; legR: Ref; torso: Ref; armL: Ref; armR: Ref; head: Ref; eyeL: Ref; eyeR: Ref };
  hand: ReactNode;
  book: ReactNode;
  lap: ReactNode;
  headGear: ReactNode;
  padL: ReactNode;
  padR: ReactNode;
}

interface Figure {
  head: Sculpted;
  eye: Sculpted;
  torso: Sculpted;
  armL: Sculpted;
  armR: Sculpted;
  leg: Sculpted;
}

/** Geometry is the same for every agent that wears a character, so it is built once. */
const figures = new Map<ToonId, Figure>();

function figureOf(toon: Toon): Figure {
  let f = figures.get(toon.id);
  if (!f) {
    f = { head: sculptHead(toon), eye: sculptEye(), torso: sculptTorso(toon), armL: sculptArm(toon, 1), armR: sculptArm(toon, -1), leg: sculptLeg() };
    figures.set(toon.id, f);
  }
  return f;
}

function Meshes({ parts, mats, shadows }: { parts: Sculpted; mats: CharMats; shadows?: boolean }) {
  return parts.map(([m, geometry]) => <mesh key={m} geometry={geometry} material={mats[m]} castShadow={shadows} dispose={null} />);
}

export function ToonBody({ toon, mats, shadows, joints, hand, book, lap, headGear, padL, padR }: Props) {
  const f = figureOf(toon);
  // The head gear (VR headset) was placed for the procedural head, whose center sits lower.
  const gearLift = HEAD_Y - 0.25;
  return (
    <>
      {[1, -1].map((side) => (
        <group key={side} ref={side === 1 ? joints.legL : joints.legR} position={[side * LEG_X, HIP_Y, 0]}>
          <Meshes parts={f.leg} mats={mats} shadows={shadows} />
        </group>
      ))}
      <group ref={joints.torso} position={[0, 0.37, 0]}>
        <Meshes parts={f.torso} mats={mats} shadows={shadows} />
      </group>
      {[1, -1].map((side) => (
        <group key={side} ref={side === 1 ? joints.armL : joints.armR} position={[side * SHOULDER_X, SHOULDER_Y, 0]}>
          <Meshes parts={side === 1 ? f.armL : f.armR} mats={mats} shadows={shadows} />
          {side === 1 ? padL : padR}
          {side === -1 && <group position={[0, -ARM_LEN, 0]}>{hand}</group>}
        </group>
      ))}
      <group position={[0, 0.7, 0.3]}>{book}</group>
      <group position={[0, HIP_Y + 0.09, 0.28]}>{lap}</group>
      <group ref={joints.head} position={[0, NECK_Y, 0]} scale={[1.06 / toon.w, 1.06 / toon.h, 1.06 / toon.w]}>
        <Meshes parts={f.head} mats={mats} shadows={shadows} />
        {[1, -1].map((side) => (
          <group key={side} ref={side === 1 ? joints.eyeL : joints.eyeR} position={[side * EYE_X, EYE_Y, 0.2]}>
            <Meshes parts={f.eye} mats={mats} />
          </group>
        ))}
        <group position={[0, gearLift, 0]} scale={[0.85, 1, 0.88]}>{headGear}</group>
      </group>
    </>
  );
}
