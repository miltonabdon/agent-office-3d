/**
 * Static, rig-less rendition of a character for the cast-card portrait (agent editor). Built from the same
 * geometries, materials and parts as Character.tsx, in a relaxed standing pose; no AgentSim, no scene context,
 * no animation (the caller turns the whole group). Facing +z, feet on y = 0.
 */
import { useEffect, useMemo } from 'react';
import { ARM_LEN, charGeo, HEAD_OFFSET, HEAD_R, HIP_Y, LEG_X, NECK_Y, SHOULDER_X, SHOULDER_Y } from './geometry.ts';
import { createMats, disposeMats } from './mats.ts';
import { Beard, Eyewear, Feminine } from './parts/Face.tsx';
import { Hair } from './parts/Hair.tsx';
import { HeadGear } from './parts/HeadGear.tsx';
import { Outfit, outfitBody } from './parts/Outfit.tsx';
import { TorsoGear } from './parts/TorsoGear.tsx';
import type { PortraitSpec } from './portrait.ts';

const HAIR_CAP_ROT: [number, number, number] = [-0.5, 0, 0];
const ARM_SPLAY = 0.1;

export function PortraitFigure({ spec, color }: { spec: PortraitSpec; color: string }) {
  const g = charGeo();
  const { look, hairLook, gear, accessory, roleColor } = spec;
  const mats = useMemo(() => createMats(color, look, roleColor), [color, look, roleColor]);
  const body = useMemo(() => outfitBody(look, mats), [look, mats]);
  useEffect(() => () => disposeMats(mats), [mats]);
  const headY = HEAD_OFFSET;

  return (
    <group scale={look.height}>
      <mesh geometry={g.ring} material={mats.shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} scale={0.95} />
      {/* legs */}
      {[1, -1].map((s) => (
        <group key={s} position={[s * LEG_X, HIP_Y, 0]}>
          <mesh geometry={g.leg} material={mats.pants} />
          <mesh geometry={g.sphere} material={mats.shoes} position={[0, -0.33, 0.035]} scale={[0.075, 0.05, 0.11]} />
        </group>
      ))}
      {/* torso */}
      <group position={[0, 0.37, 0]}>
        <mesh geometry={g.torso} material={body.torso} position={[0, 0.29, 0]} scale={[1, 1, 0.86]} />
        <mesh geometry={g.belt} material={mats.pants} position={[0, 0.06, 0]} scale={[1, 1, 0.86]} />
        <mesh geometry={g.box} material={mats.white} position={[0.09, 0.4, 0.176]} scale={[0.05, 0.065, 0.012]} />
        <Outfit look={look} mats={mats} />
        <TorsoGear gear={gear} mats={mats} />
      </group>
      {/* relaxed arms */}
      {[1, -1].map((s) => (
        <group key={s} position={[s * SHOULDER_X, SHOULDER_Y, 0]} rotation={[0, 0, s * ARM_SPLAY]}>
          <mesh geometry={g.arm} material={body.sleeve} />
          <mesh geometry={g.sphere} material={mats.skin} position={[0, -ARM_LEN, 0]} scale={0.06} />
        </group>
      ))}
      {/* head */}
      <group position={[0, NECK_Y, 0]}>
        <mesh geometry={g.head} material={mats.skin} position={[0, headY, 0]} scale={[1, 0.95, 0.96]} />
        {[1, -1].map((s) => (
          <group key={s} position={[s * 0.09, headY + 0.035, HEAD_R * 0.93]}>
            <mesh geometry={g.sphere} material={mats.dark} scale={[0.036, 0.05, 0.02]} />
            <mesh geometry={g.sphere} material={mats.white} position={[0.011, 0.018, 0.016]} scale={0.011} />
          </group>
        ))}
        {[1, -1].map((s) => (
          <mesh key={s} geometry={g.sphere} material={mats.cheek} position={[s * 0.15, headY - 0.04, HEAD_R * 0.84]} scale={[0.04, 0.024, 0.012]} />
        ))}
        <mesh geometry={g.smile} material={mats.dark} position={[0, headY - 0.06, HEAD_R * 0.95]} rotation={[0, 0, Math.PI]} />
        <Hair look={hairLook} mats={mats} headY={headY} capRot={HAIR_CAP_ROT} />
        {gear.has('earpiece') && (
          <group position={[0, headY, 0]}>
            <mesh geometry={g.sphere} material={mats.dark} position={[-HEAD_R - 0.015, -0.01, 0.0]} scale={[0.03, 0.05, 0.035]} />
            <mesh geometry={g.sphere} material={mats.roleAccent} position={[-HEAD_R - 0.04, -0.01, 0.0]} scale={0.014} />
            <mesh geometry={g.box} material={mats.dark} position={[-HEAD_R + 0.0, -0.08, 0.1]} rotation={[0.2, 0.9, 0]} scale={[0.01, 0.01, 0.2]} />
            <mesh geometry={g.sphere} material={mats.dark} position={[-0.05, -0.115, HEAD_R * 0.97]} scale={0.016} />
          </group>
        )}
        {accessory === 'headset' && (
          <group position={[0, headY, 0]}>
            <mesh geometry={g.band} material={mats.accent} />
            <mesh geometry={g.cup} material={mats.accent} position={[HEAD_R + 0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
            <mesh geometry={g.cup} material={mats.accent} position={[-HEAD_R - 0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
            <mesh geometry={g.box} material={mats.accent} position={[HEAD_R - 0.02, -0.1, 0.12]} rotation={[0.5, -0.5, 0]} scale={[0.012, 0.012, 0.2]} />
            <mesh geometry={g.sphere} material={mats.shirt} position={[HEAD_R - 0.08, -0.15, 0.2]} scale={0.022} />
          </group>
        )}
        <HeadGear gear={gear} mats={mats} headY={headY} />
        <Eyewear accessory={accessory} look={look} mats={mats} headY={headY} />
        <Beard look={look} mats={mats} headY={headY} />
        <Feminine look={look} mats={mats} headY={headY} />
      </group>
    </group>
  );
}
