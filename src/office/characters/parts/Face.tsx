import type { Accessory } from '../look.ts';
import type { CharMats } from '../mats.ts';
import { charGeo, HEAD_R } from '../geometry.ts';

/** Eyewear drawn on the face (head group space; the head center is at headY). Headsets/earpieces stay in Character.tsx. */
export function Eyewear({ accessory, mats, headY }: { accessory: Accessory | 'sunglasses'; mats: CharMats; headY: number }) {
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
