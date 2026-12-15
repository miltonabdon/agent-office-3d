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
    case 'longStraight':
      // Smooth long hair: cap + a tall curtain behind the head/neck (it stays behind the torso back, z < -0.09, and ends
      // above the arm tops, so it never crosses the shoulders) + two side locks that stop above the shoulder line.
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0, -0.21, -0.16]} scale={[0.225, 0.26, 0.08]} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={g.sphere} material={mats.hair} position={[s * 0.205, -0.13, -0.04]} rotation={[0, 0, -s * 0.06]} scale={[0.055, 0.15, 0.13]} />
          ))}
        </group>
      );
    case 'swept':
      // Combed-back hair: cap + tilted volume on top (quiff) + a slanted fringe lying on the forehead.
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0.015, 0.215, -0.03]} rotation={[-0.3, 0, -0.15]} scale={[0.2, 0.085, 0.19]} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0.06, 0.15, 0.18]} rotation={[-0.65, 0, -0.4]} scale={[0.15, 0.05, 0.065]} />
        </group>
      );
    case 'buzz':
      // Close-cropped: a single thin cap hugging the skull, with a slightly higher hairline than the short style.
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={[capRot[0] - 0.1, capRot[1], capRot[2]]} scale={0.975} />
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
