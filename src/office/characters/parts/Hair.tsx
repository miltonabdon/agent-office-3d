import type { CharMats } from '../mats.ts';
import { charGeo, HEAD_R } from '../geometry.ts';
import type { Look } from '../look.ts';

export function Hair({ look, mats, headY, capRot }: { look: Look; mats: CharMats; headY: number; capRot: [number, number, number] }) {
  const g = charGeo();
  switch (look.hair) {
    case 'bald':
      return null;
    case 'beanie':
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hat} rotation={[-0.32, 0, 0]} scale={1.04} />
          <mesh geometry={g.sphere} material={mats.hat} position={[0, HEAD_R + 0.05, -0.04]} scale={0.06} />
        </group>
      );
    case 'cap':
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hat} rotation={[-0.4, 0, 0]} scale={1.03} />
          <mesh geometry={g.brim} material={mats.hat} position={[0, 0.11, 0.2]} rotation={[0.25, 0, 0]} scale={[1, 1, 0.9]} />
        </group>
      );
    case 'curly':
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const a = (i / 7) * Math.PI * 2;
            return <mesh key={i} geometry={g.sphere} material={mats.hair} position={[Math.cos(a) * 0.17, 0.19, Math.sin(a) * 0.17 - 0.03]} scale={0.085} />;
          })}
        </group>
      );
    case 'bun':
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0, 0.25, -0.1]} scale={0.1} />
        </group>
      );
    case 'long':
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0, -0.12, -0.12]} scale={[0.25, 0.26, 0.16]} />
        </group>
      );
    default:
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
        </group>
      );
  }
}
