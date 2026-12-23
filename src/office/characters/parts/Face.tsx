import * as THREE from 'three';
import type { Accessory, Look } from '../look.ts';
import type { CharMats } from '../mats.ts';
import { charGeo, HEAD_R } from '../geometry.ts';

/**
 * Face-only geometries (created once, shared by every character, never disposed - same policy as charGeo()).
 * Kept local to this file so nothing else has to change.
 */
let faceCache: ReturnType<typeof createFaceGeo> | null = null;

/** Rounded-rectangle outline centered on the origin, appended to `p` (a Shape or a hole Path). */
function roundedRect(p: THREE.Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  p.lineTo(x + w, y + h - r);
  p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  p.lineTo(x + r, y + h);
  p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  p.lineTo(x, y + r);
  p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
}

function createFaceGeo() {
  // Square lens rim: rounded-rect ring, 0.112 x 0.09 outer, 0.009 border, 0.01 deep, centered on the origin.
  const outer = new THREE.Shape();
  roundedRect(outer, 0.112, 0.09, 0.014);
  const hole = new THREE.Path();
  roundedRect(hole, 0.112 - 0.018, 0.09 - 0.018, 0.008);
  outer.holes.push(hole);
  const rimSquare = new THREE.ExtrudeGeometry(outer, { depth: 0.01, bevelEnabled: false, curveSegments: 6 });
  rimSquare.translate(0, 0, -0.005);
  // Thin wire rim (smaller tube than charGeo().rim, which is the 'round' frame).
  const rimWire = new THREE.TorusGeometry(0.047, 0.0035, 6, 20);
  // Lower-face shell: front half (z >= 0) of a unit sphere from polar angle 2.0 rad (cos = -0.416, i.e. ~0.108 below the head
  // center once scaled by the head's y radius) down to the chin. Scaled per use to hug the head ellipsoid. The cut sits just
  // under the smile (smile spans y = -0.06 .. -0.1) so the mouth stays visible.
  const jawShell = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI, 2.0, Math.PI - 2.0);
  return { rimSquare, rimWire, jawShell };
}

function faceGeo() {
  if (!faceCache) faceCache = createFaceGeo();
  return faceCache;
}

// Head ellipsoid semi-axes (Character.tsx scales the head sphere by [1, 0.95, 0.96]).
const HEAD_RX = HEAD_R;
const HEAD_RY = HEAD_R * 0.95;
const HEAD_RZ = HEAD_R * 0.96;

// Eyewear layout (group space: x across, z forward; origin at the lens-line in front of the face).
const LENS_X = 0.09;
const TEMPLE_FROM_X = 0.15;
const TEMPLE_TO_X = 0.268;
const TEMPLE_DZ = -0.182; // front of the lens line back to the ear
const TEMPLE_LEN = Math.hypot(TEMPLE_TO_X - TEMPLE_FROM_X, TEMPLE_DZ);
const TEMPLE_YAW = Math.atan2(-(TEMPLE_TO_X - TEMPLE_FROM_X), -TEMPLE_DZ); // box is long along z

/** Two arms from the lens edge back to the ears (side = +1 / -1). */
function Temples({ mats, thickness }: { mats: CharMats; thickness: number }) {
  const g = charGeo();
  const midX = (TEMPLE_FROM_X + TEMPLE_TO_X) / 2;
  return (
    <>
      {[1, -1].map((side) => (
        <mesh
          key={side}
          geometry={g.box}
          material={mats.frame}
          position={[side * midX, 0, TEMPLE_DZ / 2]}
          rotation={[0, side * TEMPLE_YAW, 0]}
          scale={[thickness, thickness, TEMPLE_LEN]}
        />
      ))}
    </>
  );
}

/** Eyewear drawn on the face (head group space; the head center is at headY). Headsets/earpieces stay in Character.tsx. */
export function Eyewear({ accessory, look, mats, headY }: { accessory: Accessory | 'sunglasses'; look: Look; mats: CharMats; headY: number }) {
  const g = charGeo();
  const f = faceGeo();
  return (
    <>
      {accessory === 'sunglasses' && (
        <group position={[0, headY + 0.035, HEAD_R * 0.97]}>
          <mesh geometry={g.box} material={mats.dark} position={[0.09, 0, 0.005]} scale={[0.115, 0.07, 0.014]} />
          <mesh geometry={g.box} material={mats.dark} position={[-0.09, 0, 0.005]} scale={[0.115, 0.07, 0.014]} />
          <mesh geometry={g.box} material={mats.dark} scale={[0.08, 0.012, 0.012]} />
        </group>
      )}
      {accessory === 'glasses' && look.glassesStyle === 'round' && (
        <group position={[0, headY + 0.035, HEAD_R * 0.97]}>
          <mesh geometry={g.rim} material={mats.frame} position={[LENS_X, 0, 0]} />
          <mesh geometry={g.rim} material={mats.frame} position={[-LENS_X, 0, 0]} />
          <mesh geometry={g.box} material={mats.frame} scale={[0.08, 0.01, 0.01]} />
        </group>
      )}
      {accessory === 'glasses' && look.glassesStyle === 'square' && (
        <group position={[0, headY + 0.035, HEAD_R * 0.97]}>
          <mesh geometry={f.rimSquare} material={mats.frame} position={[LENS_X, 0, 0]} />
          <mesh geometry={f.rimSquare} material={mats.frame} position={[-LENS_X, 0, 0]} />
          <mesh geometry={g.box} material={mats.frame} position={[0, 0.012, 0]} scale={[0.07, 0.012, 0.01]} />
          <Temples mats={mats} thickness={0.01} />
        </group>
      )}
      {accessory === 'glasses' && look.glassesStyle === 'wire' && (
        <group position={[0, headY + 0.035, HEAD_R * 0.97]}>
          <mesh geometry={f.rimWire} material={mats.frame} position={[LENS_X, 0, 0]} />
          <mesh geometry={f.rimWire} material={mats.frame} position={[-LENS_X, 0, 0]} />
          <mesh geometry={g.box} material={mats.frame} position={[0, 0.008, 0]} scale={[0.08, 0.0035, 0.0035]} />
          <Temples mats={mats} thickness={0.0035} />
        </group>
      )}
    </>
  );
}

/** Facial hair (head group space). Never covers the eyes (y >= headY) or the smile (y = headY - 0.06 .. - 0.1, |x| < 0.04). */
export function Beard({ look, mats, headY }: { look: Look; mats: CharMats; headY: number }) {
  const g = charGeo();
  const f = faceGeo();
  if (look.beard === 'none') return null;

  if (look.beard === 'stubble') {
    // One thin shell hugging the jaw/chin: little volume, reads as a shadow.
    const o = 0.007;
    return <mesh geometry={f.jawShell} material={mats.beard} position={[0, headY, 0]} scale={[HEAD_RX + o, HEAD_RY + o, HEAD_RZ + o]} />;
  }

  if (look.beard === 'full') {
    const o = 0.013;
    return (
      <group position={[0, headY, 0]}>
        {/* jaw + chin shell, open above the mouth */}
        <mesh geometry={f.jawShell} material={mats.beard} scale={[HEAD_RX + o, HEAD_RY + o, HEAD_RZ + o]} />
        {/* chin bulge for a fuller silhouette */}
        <mesh geometry={g.sphere} material={mats.beard} position={[0, -0.185, 0.135]} scale={[0.1, 0.07, 0.09]} />
        {/* sideburns joining the jaw (kept behind the cheek blush at x = 0.15) */}
        <mesh geometry={g.sphere} material={mats.beard} position={[0.226, -0.05, 0.11]} scale={[0.03, 0.075, 0.055]} />
        <mesh geometry={g.sphere} material={mats.beard} position={[-0.226, -0.05, 0.11]} scale={[0.03, 0.075, 0.055]} />
      </group>
    );
  }

  // goatee: chin tuft + discreet mustache above the smile
  return (
    <group position={[0, headY, 0]}>
      <mesh geometry={g.sphere} material={mats.beard} position={[0, -0.155, 0.19]} rotation={[0.4, 0, 0]} scale={[0.045, 0.05, 0.04]} />
      <mesh geometry={g.sphere} material={mats.beard} position={[0.034, -0.043, 0.242]} rotation={[0, 0, -0.2]} scale={[0.04, 0.009, 0.014]} />
      <mesh geometry={g.sphere} material={mats.beard} position={[-0.034, -0.043, 0.242]} rotation={[0, 0, 0.2]} scale={[0.04, 0.009, 0.014]} />
    </group>
  );
}

/** Lashes, lips and earrings for characters with a female name (head group space). */
export function Feminine({ look, mats, headY }: { look: Look; mats: CharMats; headY: number }) {
  const g = charGeo();
  if (!look.feminine) return null;
  return (
    <group position={[0, headY, 0]}>
      <mesh geometry={g.sphere} material={mats.cheek} position={[0, -0.092, 0.236]} scale={[0.042, 0.016, 0.014]} />
      {[1, -1].map((side) => (
        <group key={side}>
          <mesh geometry={g.box} material={mats.dark} position={[side * 0.118, 0.072, HEAD_R * 0.935]} rotation={[0, 0, side * 0.55]} scale={[0.045, 0.01, 0.01]} />
          <mesh geometry={g.sphere} material={mats.roleAccent} position={[side * (HEAD_R + 0.012), -0.075, 0.03]} scale={[0.024, 0.032, 0.024]} />
        </group>
      ))}
    </group>
  );
}
