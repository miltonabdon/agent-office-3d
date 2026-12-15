import type { Gear } from '../../../state/roles.ts';
import type { CharMats } from '../mats.ts';
import { charGeo } from '../geometry.ts';

/** Role hats (head group space; the head center is at headY). */
export function HeadGear({ gear, mats, headY }: { gear: ReadonlySet<Gear>; mats: CharMats; headY: number }) {
  const g = charGeo();
  return (
    <>
      {gear.has('beret') && (
        <group position={[0.02, headY + 0.215, -0.01]} rotation={[0, 0, 0.18]}>
          <mesh geometry={g.sphere} material={mats.roleAccent} scale={[0.29, 0.085, 0.29]} />
          <mesh geometry={g.sphere} material={mats.roleAccent} position={[0, 0.08, 0]} scale={0.025} />
        </group>
      )}
      {gear.has('hardhat') && (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hardhat} rotation={[-0.12, 0, 0]} scale={1.07} />
          <mesh geometry={g.brim} material={mats.hardhat} position={[0, 0.115, 0.06]} rotation={[0.1, 0, 0]} scale={[1.22, 1, 1.18]} />
          <mesh geometry={g.box} material={mats.hardhat} position={[0, 0.3, -0.02]} scale={[0.05, 0.03, 0.34]} />
        </group>
      )}
      {gear.has('cap') && (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.dark} rotation={[-0.4, 0, 0]} scale={1.04} />
          <mesh geometry={g.brim} material={mats.dark} position={[0, 0.11, 0.2]} rotation={[0.25, 0, 0]} scale={[1, 1, 0.9]} />
          <mesh geometry={g.box} material={mats.roleAccent} position={[0, 0.17, 0.205]} scale={[0.07, 0.04, 0.01]} />
        </group>
      )}
    </>
  );
}
