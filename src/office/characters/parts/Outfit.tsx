import * as THREE from 'three';
import type { CharMats } from '../mats.ts';
import type { Look } from '../look.ts';
import { charGeo } from '../geometry.ts';
import { buildPatch, cordTransform, OUTFIT_PARTS, surfacePoint, type OutfitPart, type PatchSpec } from './outfitParts.ts';

/** Patch geometries are shared by every character (built lazily, keyed by the spec object). */
const patchGeos = new WeakMap<PatchSpec, THREE.BufferGeometry>();

function patchGeo(spec: PatchSpec): THREE.BufferGeometry {
  let geo = patchGeos.get(spec);
  if (!geo) {
    const { positions, indices } = buildPatch(spec);
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    patchGeos.set(spec, geo);
  }
  return geo;
}

function Part({ part, mats }: { part: OutfitPart; mats: CharMats }) {
  const g = charGeo();
  const material = mats[part.mat];
  switch (part.kind) {
    case 'patch':
      return <mesh geometry={patchGeo(part.patch)} material={material} />;
    case 'ring':
      return <mesh geometry={g.collar} material={material} position={[...part.pos]} rotation={[Math.PI / 2, 0, 0]} scale={[...part.scale]} />;
    case 'blob':
      return <mesh geometry={g.sphere} material={material} position={[...part.pos]} scale={[...part.scale]} />;
    case 'cord': {
      const t = cordTransform(part.x, part.y0, part.y1, 0.006);
      return <mesh geometry={g.box} material={material} position={t.position} rotation={[t.rotationX, 0, 0]} scale={[part.width, t.length, 0.008]} />;
    }
    case 'button':
      return <mesh geometry={g.sphere} material={material} position={surfacePoint(part.y, part.phi, part.off)} scale={part.size} />;
  }
}

/**
 * Archetype garment layered over the torso (torso group space: front surface ≈ z 0.176, y 0 .. 0.58; shirt
 * material is the agent color). Role gear (TorsoGear) is drawn after it and sits on top. Parts live in
 * `outfitParts.ts`; 'none' draws nothing. The bare torso and sleeves take their color from `outfitBody` so the
 * garment reads at a distance (the agent color then shows only on labels, glyphs and the selection ring).
 */
export function Outfit({ look, mats }: { look: Look; mats: CharMats }) {
  if (look.outfit === 'none') return null;
  return (
    <>
      {OUTFIT_PARTS[look.outfit].map((part, i) => (
        <Part key={i} part={part} mats={mats} />
      ))}
    </>
  );
}

/**
 * Materials for the bare torso and the sleeves under an outfit. 'none' keeps the agent color. The jacket-like
 * outfits color everything in the garment color; the vest sits over a shirt, so its sleeves are the shirt color.
 */
export function outfitBody(look: Look, mats: CharMats): { torso: CharMats['shirt']; sleeve: CharMats['shirt'] } {
  switch (look.outfit) {
    case 'none':
      return { torso: mats.shirt, sleeve: mats.shirt };
    case 'vest':
      return { torso: mats.outfit2, sleeve: mats.outfit2 };
    default:
      return { torso: mats.outfit, sleeve: mats.outfit };
  }
}
