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
    case 'shaggy':
      // Messy founder hair: cap + a ring of tousled tufts on top, volume over the ears and a loose back, plus a
      // side-swept lock above the forehead (kept above eye level, y >= 0.15, so glasses/eyes stay clear).
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2;
            const lift = 0.2 + (i % 3) * 0.018;
            return (
              <mesh
                key={i}
                geometry={g.sphere}
                material={mats.hair}
                position={[Math.cos(a) * 0.17, lift, Math.sin(a) * 0.15 - 0.03]}
                rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}
                scale={[0.075, 0.1 + (i % 2) * 0.03, 0.075]}
              />
            );
          })}
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={g.sphere} material={mats.hair} position={[s * 0.235, -0.02, -0.03]} scale={[0.07, 0.14, 0.15]} />
          ))}
          <mesh geometry={g.sphere} material={mats.hair} position={[0, -0.07, -0.2]} scale={[0.22, 0.18, 0.1]} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0.07, 0.19, 0.17]} rotation={[-0.7, 0, -0.35]} scale={[0.13, 0.05, 0.07]} />
        </group>
      );
    case 'mop':
      // Shaggy bowl: a heavy fringe falling over the forehead (bottom edge stays above the eyes), full sides and a
      // short curtain at the back. Reads as "hair in the eyes" from the front and as a bowl from the side.
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={capRot} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0, 0.2, -0.02]} scale={[0.22, 0.08, 0.2]} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0, 0.135, 0.2]} rotation={[0.35, 0, 0]} scale={[0.225, 0.07, 0.075]} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={g.sphere} material={mats.hair} position={[s * 0.228, -0.03, 0.0]} scale={[0.06, 0.15, 0.14]} />
          ))}
          <mesh geometry={g.sphere} material={mats.hair} position={[0, -0.1, -0.17]} scale={[0.22, 0.2, 0.09]} />
        </group>
      );
    case 'crown':
      // Receding "monk" hair: no cap, only a horseshoe of hair around the sides and back; the top stays bald.
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.sphere} material={mats.hair} position={[0, 0.0, -0.205]} scale={[0.2, 0.12, 0.08]} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={g.sphere} material={mats.hair} position={[s * 0.235, 0.0, -0.07]} scale={[0.045, 0.1, 0.13]} />
          ))}
        </group>
      );
    case 'slick':
      // Thin, combed-back hair with a high hairline: a flatter cap tilted far back (exposes the forehead), a swept
      // back volume and short sideburns.
      return (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.hairCap} material={mats.hair} rotation={[capRot[0] - 0.4, capRot[1], capRot[2]]} scale={0.985} />
          <mesh geometry={g.sphere} material={mats.hair} position={[0, 0.1, -0.2]} rotation={[0.3, 0, 0]} scale={[0.2, 0.12, 0.09]} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={g.sphere} material={mats.hair} position={[s * 0.24, 0.0, 0.02]} scale={[0.03, 0.08, 0.08]} />
          ))}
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
