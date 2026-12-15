/**
 * Pure data + math for the archetype outfits (no React / three.js, so it is unit-testable).
 *
 * Torso group space (see geometry.ts): capsule radius 0.2, straight section y 0.20 .. 0.38, hemispherical
 * caps down to y 0 and up to y 0.58, scaled z * 0.86. Pants belt hugs y 0 .. 0.12 (radius 0.200 -> 0.206).
 * Garments are thin "patches" that wrap the torso surface: each row of a patch is an arc of the torso
 * cross-section between two angles `phi` (0 = straight ahead, +phi toward +x, PI = back), lifted a few
 * millimetres off the shirt. A patch whose arc edges depend on y can describe lapels, V-necks, flaps,
 * armholes... while hugging the curved body (flat boxes would float/sink on the capsule).
 */
import type { Outfit } from '../look.ts';

export const TORSO_CENTER_Y = 0.29;
export const TORSO_R = 0.2;
export const TORSO_Z = 0.86;
const HALF_CYL = 0.09;
const BELT_R_TOP = 0.206;

/** Safe half-angle for panels that must not reach the arms (arms hang at x 0.16 .. 0.27, z within +-0.055). */
export const SAFE_PHI = 1.1;

/** Radius of the bare shirt capsule at torso-group height y (0 outside the capsule). */
export function capsuleR(y: number): number {
  const dy = Math.abs(y - TORSO_CENTER_Y);
  if (dy <= HALF_CYL) return TORSO_R;
  const d = dy - HALF_CYL;
  if (d >= TORSO_R) return 0;
  return Math.sqrt(TORSO_R * TORSO_R - d * d);
}

/** z of the bare shirt surface at (x, y) on the front (0 if x is outside the torso). */
export function surfaceZ(y: number, x = 0): number {
  const r = capsuleR(y);
  return TORSO_Z * Math.sqrt(Math.max(r * r - x * x, 0));
}

/** A garment surface: arc [phiLo(y), phiHi(y)] for y in [yLo, yHi], `off` meters above the shirt. */
export interface PatchSpec {
  yLo: number;
  yHi: number;
  phiLo: (y: number) => number;
  phiHi: (y: number) => number;
  off: number;
  /** Jacket-style hem: below y 0.22 the radius is floored to the belt so the hem drapes over it. */
  skirt?: boolean;
}

function patchRadius(y: number, p: PatchSpec): number {
  let r = capsuleR(y);
  if (p.skirt) {
    const floor = y < 0.17 ? BELT_R_TOP : y < 0.22 ? BELT_R_TOP - ((BELT_R_TOP - TORSO_R) * (y - 0.17)) / 0.05 : 0;
    r = Math.max(r, floor);
  }
  return r + p.off;
}

export interface PatchMesh {
  positions: number[];
  indices: number[];
}

const ROW_STEP = 0.02;
const COL_STEP = 0.1;

/** Triangulates a patch. Winding is outward (front-facing from outside the torso). */
export function buildPatch(p: PatchSpec): PatchMesh {
  const rows = Math.max(6, Math.ceil((p.yHi - p.yLo) / ROW_STEP));
  let maxSpan = 0;
  for (let i = 0; i <= rows; i++) {
    const y = p.yLo + ((p.yHi - p.yLo) * i) / rows;
    maxSpan = Math.max(maxSpan, p.phiHi(y) - p.phiLo(y));
  }
  const cols = Math.max(4, Math.ceil(maxSpan / COL_STEP));
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = p.yLo + ((p.yHi - p.yLo) * i) / rows;
    const r = patchRadius(y, p);
    const lo = p.phiLo(y);
    const hi = p.phiHi(y);
    for (let j = 0; j <= cols; j++) {
      const phi = lo + ((hi - lo) * j) / cols;
      positions.push(r * Math.sin(phi), y, TORSO_Z * r * Math.cos(phi));
    }
  }
  const w = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * w + j;
      const b = a + 1;
      const c = a + w;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  return { positions, indices };
}

/** Point on the garment surface at height y and angle phi, `off` meters above the shirt. */
export function surfacePoint(y: number, phi: number, off: number): [number, number, number] {
  const r = capsuleR(y) + off;
  return [r * Math.sin(phi), y, TORSO_Z * r * Math.cos(phi)];
}

/** Transform of a thin box that lies along the torso front from (x, y0) to (x, y1) (y1 > y0). */
export function cordTransform(x: number, y0: number, y1: number, lift: number) {
  const z0 = surfaceZ(y0, x);
  const z1 = surfaceZ(y1, x);
  const dy = y1 - y0;
  const dz = z1 - z0;
  return {
    position: [x, (y0 + y1) / 2, (z0 + z1) / 2 + lift] as [number, number, number],
    rotationX: Math.atan2(dz, dy),
    length: Math.hypot(dy, dz),
  };
}

/** Linear ramp from v0 at y0 to v1 at y1, clamped outside. */
export const ramp = (y: number, y0: number, y1: number, v0: number, v1: number): number => {
  const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  return v0 + (v1 - v0) * t;
};

export type OutfitMat = 'outfit' | 'outfit2' | 'white' | 'dark';
type V3 = readonly [number, number, number];

export type OutfitPart =
  /** Surface patch wrapping the torso. */
  | { kind: 'patch'; mat: OutfitMat; patch: PatchSpec }
  /** Collar torus (charGeo().collar), laid flat around the neck. */
  | { kind: 'ring'; mat: OutfitMat; pos: V3; scale: V3 }
  /** Ellipsoid (charGeo().sphere). */
  | { kind: 'blob'; mat: OutfitMat; pos: V3; scale: V3 }
  /** Thin strip lying along the front surface (drawstring). */
  | { kind: 'cord'; mat: OutfitMat; x: number; y0: number; y1: number; width: number }
  /** Small round button on the surface. */
  | { kind: 'button'; mat: OutfitMat; y: number; phi: number; off: number; size: number };

type Edge = (y: number) => number;
const neg = (f: Edge): Edge => (y) => -f(y);
const lerpEdge = (f: Edge, add: number): Edge => (y) => f(y) + add;
const k = (v: number): Edge => () => v;

/** Both halves of a symmetric garment front: the +x half and its mirror, between inner(y) and outer(y). */
function halves(yLo: number, yHi: number, inner: Edge, outer: Edge, off: number, mat: OutfitMat, skirt?: boolean): OutfitPart[] {
  return [
    { kind: 'patch', mat, patch: { yLo, yHi, phiLo: inner, phiHi: outer, off, skirt } },
    { kind: 'patch', mat, patch: { yLo, yHi, phiLo: neg(outer), phiHi: neg(inner), off, skirt } },
  ];
}

/** Centered arc [-w(y), +w(y)]. */
function centered(yLo: number, yHi: number, w: Edge, off: number, mat: OutfitMat): OutfitPart {
  return { kind: 'patch', mat, patch: { yLo, yHi, phiLo: neg(w), phiHi: w, off } };
}

const NECK_TOP = 0.545;
const WAIST = 0.125;

/** Hoodie: hood bundle at the nape + front cowl ring + kangaroo pocket + two drawstrings. */
const HOODIE: OutfitPart[] = [
  { kind: 'blob', mat: 'outfit', pos: [0, 0.53, -0.115], scale: [0.165, 0.09, 0.09] },
  { kind: 'ring', mat: 'outfit', pos: [0, 0.53, -0.01], scale: [0.95, 0.8, 1.4] },
  centered(WAIST + 0.005, 0.27, (y) => ramp(y, WAIST + 0.005, 0.27, 0.82, 0.6), 0.009, 'outfit'),
  { kind: 'cord', mat: 'white', x: 0.04, y0: 0.4, y1: 0.52, width: 0.012 },
  { kind: 'cord', mat: 'white', x: -0.04, y0: 0.4, y1: 0.52, width: 0.012 },
];

/** Cardigan: open flaps (outfit) over a visible shirt strip (outfit2) + three buttons. */
const CARDIGAN_INNER: Edge = (y) => ramp(y, 0.36, NECK_TOP, 0.27, 0.55);
const CARDIGAN: OutfitPart[] = [
  centered(WAIST, NECK_TOP, lerpEdge(CARDIGAN_INNER, 0.06), 0.0045, 'outfit2'),
  ...halves(WAIST, NECK_TOP, CARDIGAN_INNER, k(SAFE_PHI), 0.0075, 'outfit'),
  { kind: 'button', mat: 'dark', y: 0.2, phi: 0.45, off: 0.0105, size: 0.013 },
  { kind: 'button', mat: 'dark', y: 0.29, phi: 0.45, off: 0.0105, size: 0.013 },
  { kind: 'button', mat: 'dark', y: 0.38, phi: 0.45, off: 0.0105, size: 0.013 },
];

/** Suit jacket: two fronts meeting at the button, shirt V above it, two collars, one button. */
const SUIT_INNER: Edge = (y) => ramp(y, 0.3, NECK_TOP, 0, 0.5);
const SUIT: OutfitPart[] = [
  centered(0.3, NECK_TOP, lerpEdge(SUIT_INNER, 0.05), 0.0045, 'outfit2'),
  ...halves(0.03, NECK_TOP, SUIT_INNER, k(SAFE_PHI), 0.01, 'outfit', true),
  { kind: 'ring', mat: 'outfit', pos: [0, 0.52, -0.01], scale: [1, 0.85, 1.2] },
  { kind: 'ring', mat: 'outfit2', pos: [0, 0.55, -0.01], scale: [0.8, 0.65, 1] },
  { kind: 'button', mat: 'dark', y: 0.29, phi: 0.03, off: 0.0135, size: 0.014 },
];

/** Tee: crew collar, a stripe around the chest and a diamond print, all outfit2 over the outfit-colored body. */
const TEE: OutfitPart[] = [
  { kind: 'ring', mat: 'outfit2', pos: [0, 0.535, -0.01], scale: [0.88, 0.75, 1.2] },
  { kind: 'patch', mat: 'outfit2', patch: { yLo: 0.33, yHi: 0.39, phiLo: k(-Math.PI), phiHi: k(Math.PI), off: 0.005 } },
  centered(0.14, 0.3, (y) => 0.3 * (1 - Math.abs(y - 0.22) / 0.08), 0.007, 'outfit2'),
];

/** Vest: sleeveless front halves + back (outfit) around a V of shirt (outfit2) with a shirt collar. */
const VEST_INNER: Edge = (y) => ramp(y, 0.24, NECK_TOP, 0, 0.5);
const VEST_OUTER: Edge = (y) => ramp(y, 0.4, NECK_TOP, 1.05, 0.78);
const VEST: OutfitPart[] = [
  centered(0.24, NECK_TOP, lerpEdge(VEST_INNER, 0.05), 0.004, 'outfit2'),
  ...halves(WAIST, NECK_TOP, VEST_INNER, VEST_OUTER, 0.0075, 'outfit'),
  { kind: 'patch', mat: 'outfit', patch: { yLo: WAIST, yHi: NECK_TOP, phiLo: (y) => Math.PI - VEST_OUTER(y), phiHi: (y) => Math.PI + VEST_OUTER(y), off: 0.0075 } },
  { kind: 'ring', mat: 'outfit2', pos: [0, 0.53, -0.01], scale: [0.95, 0.8, 1] },
];

export const OUTFIT_PARTS: Record<Exclude<Outfit, 'none'>, readonly OutfitPart[]> = {
  hoodie: HOODIE,
  cardigan: CARDIGAN,
  suit: SUIT,
  tee: TEE,
  vest: VEST,
};
