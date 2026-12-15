import type { Gear } from '../../../state/roles.ts';
import type { CharMats } from '../mats.ts';
import { charGeo } from '../geometry.ts';

/** Role wearables on the torso (torso group space: front surface ≈ z 0.176, y 0 .. 0.58). */
export function TorsoGear({ gear, mats }: { gear: ReadonlySet<Gear>; mats: CharMats }) {
  const g = charGeo();
  const F = 0.181;
  return (
    <>
      {gear.has('hood') && <mesh geometry={g.sphere} material={mats.shirt} position={[0, 0.58, -0.15]} scale={[0.19, 0.11, 0.09]} />}
      {gear.has('scarf') && (
        <>
          <mesh geometry={g.collar} material={mats.roleAccent} position={[0, 0.58, 0.0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.9, 1]} />
          <mesh geometry={g.box} material={mats.roleAccent} position={[0.09, 0.44, F]} rotation={[0, 0, 0.12]} scale={[0.07, 0.2, 0.014]} />
        </>
      )}
      {gear.has('lanyard') && (
        <>
          <mesh geometry={g.box} material={mats.roleAccent} position={[-0.06, 0.5, F]} rotation={[0, 0, -0.45]} scale={[0.014, 0.17, 0.008]} />
          <mesh geometry={g.box} material={mats.roleAccent} position={[0.06, 0.5, F]} rotation={[0, 0, 0.45]} scale={[0.014, 0.17, 0.008]} />
          <mesh geometry={g.box} material={mats.white} position={[0, 0.36, F + 0.004]} scale={[0.085, 0.11, 0.012]} />
          <mesh geometry={g.box} material={mats.roleAccent} position={[0, 0.395, F + 0.011]} scale={[0.085, 0.03, 0.004]} />
        </>
      )}
      {gear.has('blazer') && (
        <>
          <mesh geometry={g.box} material={mats.blazer} position={[0.11, 0.34, F - 0.003]} rotation={[0, 0, -0.1]} scale={[0.15, 0.42, 0.012]} />
          <mesh geometry={g.box} material={mats.blazer} position={[-0.11, 0.34, F - 0.003]} rotation={[0, 0, 0.1]} scale={[0.15, 0.42, 0.012]} />
        </>
      )}
      {gear.has('labcoat') && (
        <>
          <mesh geometry={g.box} material={mats.coat} position={[0.115, 0.3, F - 0.003]} scale={[0.15, 0.46, 0.012]} />
          <mesh geometry={g.box} material={mats.coat} position={[-0.115, 0.3, F - 0.003]} scale={[0.15, 0.46, 0.012]} />
          <mesh geometry={g.box} material={mats.accent} position={[-0.13, 0.2, F + 0.005]} scale={[0.05, 0.002, 0.004]} />
        </>
      )}
      {gear.has('vest') && (
        <>
          <mesh geometry={g.box} material={mats.vest} position={[0, 0.3, F - 0.002]} scale={[0.34, 0.4, 0.012]} />
          <mesh geometry={g.box} material={mats.vest} position={[0, 0.3, -F + 0.002]} scale={[0.34, 0.4, 0.012]} />
          <mesh geometry={g.box} material={mats.reflect} position={[0, 0.24, F + 0.003]} scale={[0.345, 0.035, 0.006]} />
          <mesh geometry={g.box} material={mats.reflect} position={[0, 0.35, F + 0.003]} scale={[0.345, 0.035, 0.006]} />
          <mesh geometry={g.box} material={mats.reflect} position={[0, 0.3, -F - 0.003]} scale={[0.345, 0.035, 0.006]} />
        </>
      )}
      {gear.has('quarterzip') && (
        <>
          {/* quarter-zip: accent-colored yoke + collar, zip line and a small chest logo patch (original) */}
          <mesh geometry={g.box} material={mats.roleAccent} position={[0, 0.5, F - 0.002]} scale={[0.34, 0.1, 0.012]} />
          <mesh geometry={g.collar} material={mats.roleAccent} position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.9, 1]} />
          <mesh geometry={g.box} material={mats.dark} position={[0, 0.43, F + 0.004]} scale={[0.012, 0.22, 0.008]} />
          <mesh geometry={g.sphere} material={mats.white} position={[0.1, 0.38, F + 0.006]} scale={[0.03, 0.03, 0.01]} />
        </>
      )}
      {gear.has('tie') && (
        <>
          <mesh geometry={g.box} material={mats.roleAccent} position={[0, 0.52, F + 0.004]} scale={[0.045, 0.04, 0.014]} />
          <mesh geometry={g.box} material={mats.roleAccent} position={[0, 0.38, F + 0.004]} scale={[0.06, 0.24, 0.01]} />
        </>
      )}
      {gear.has('shield') && (
        <>
          <mesh geometry={g.box} material={mats.roleAccent} position={[-0.09, 0.42, F + 0.004]} scale={[0.07, 0.08, 0.012]} />
          <mesh geometry={g.sphere} material={mats.white} position={[-0.09, 0.425, F + 0.012]} scale={0.014} />
        </>
      )}
      {gear.has('tube') && (
        <group position={[0.08, 0.3, -0.19]} rotation={[0, 0, 0.55]}>
          <mesh geometry={g.mug} material={mats.tube} scale={[0.9, 5.2, 0.9]} />
          <mesh geometry={g.sphere} material={mats.roleAccent} position={[0, 0.27, 0]} scale={[0.042, 0.02, 0.042]} />
        </group>
      )}
    </>
  );
}
