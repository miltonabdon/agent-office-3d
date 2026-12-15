import type { Accessory, Look } from '../look.ts';
import type { CharMats } from '../mats.ts';
import { charGeo, HEAD_R } from '../geometry.ts';

/** Eyewear drawn on the face (head group space; the head center is at headY). Headsets/earpieces stay in Character.tsx. */
export function Eyewear({ accessory, look, mats, headY }: { accessory: Accessory | 'sunglasses'; look: Look; mats: CharMats; headY: number }) {
  // TODO(archetypes): draw look.glassesStyle ('round' | 'square' | 'wire') with mats.frame (today: round, mats.dark).
  void look;
  const g = charGeo();
  return (
    <>
      {accessory === 'sunglasses' && (
        <group position={[0, headY + 0.035, HEAD_R * 0.97]}>
          <mesh geometry={g.box} material={mats.dark} position={[0.09, 0, 0.005]} scale={[0.115, 0.07, 0.014]} />
          <mesh geometry={g.box} material={mats.dark} position={[-0.09, 0, 0.005]} scale={[0.115, 0.07, 0.014]} />
          <mesh geometry={g.box} material={mats.dark} scale={[0.08, 0.012, 0.012]} />
        </group>
      )}
      {accessory === 'glasses' && (
        <group position={[0, headY + 0.035, HEAD_R * 0.97]}>
          <mesh geometry={g.rim} material={mats.dark} position={[0.09, 0, 0]} />
          <mesh geometry={g.rim} material={mats.dark} position={[-0.09, 0, 0]} />
          <mesh geometry={g.box} material={mats.dark} scale={[0.08, 0.01, 0.01]} />
        </group>
      )}
    </>
  );
}

/** Facial hair (head group space). TODO(archetypes): implement look.beard 'stubble' | 'full' | 'goatee' with mats.beard. */
export function Beard({ look, mats, headY }: { look: Look; mats: CharMats; headY: number }) {
  void look;
  void mats;
  void headY;
  return null;
}
