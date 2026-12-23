/**
 * Turns a compact base model (one skinned primitive with a `_slot` per vertex, see scripts/optimize-models.mjs)
 * into one character: body shape, vertex colors and its own hair, face, glasses and clothing details, all merged
 * into a single skinned geometry, so a whole character costs one draw call (plus one in the shadow pass).
 */
import * as THREE from 'three';
import type { Expression, Mouth } from '../parts/expression.ts';
import type { Costume, HairCut } from './costumes.ts';

interface Vertex {
  p: THREE.Vector3;
  n: THREE.Vector3;
  j: number[];
  w: number[];
}

export interface Base {
  verts: (Vertex & { slot: string; bone: string })[];
  tris: number[];
  bones: string[];
  joints: THREE.Vector3[];
  inverses: THREE.Matrix4[];
  eyes: THREE.Box3;
  brows: THREE.Box3;
  /** Skull ellipsoid: center and radii. */
  skull: { c: THREE.Vector3; r: THREE.Vector3 };
}

const bases = new WeakMap<THREE.Object3D, Base>();

export function skinnedMeshOf(scene: THREE.Object3D): THREE.SkinnedMesh {
  let found: THREE.SkinnedMesh | null = null;
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) found = o as THREE.SkinnedMesh;
  });
  if (!found) throw new Error('character model has no skinned mesh');
  return found;
}

/** Decodes a loaded model once: positions in meters (Y up, facing +z) in the pose it was skinned in. */
export function readBase(scene: THREE.Object3D): Base {
  const cached = bases.get(scene);
  if (cached) return cached;
  scene.updateMatrixWorld(true);
  const mesh = skinnedMeshOf(scene);
  const { geometry, skeleton } = mesh;
  const slots = (mesh.userData as { slots: string[] }).slots;
  const toWorld = skeleton.bones[0].matrixWorld.clone().multiply(skeleton.boneInverses[0]);
  const back = toWorld.clone().invert();
  const inverses = skeleton.boneInverses.map((m) => m.clone().multiply(back));
  const normal = new THREE.Matrix3().getNormalMatrix(toWorld);
  const bones = skeleton.bones.map((b) => b.name);
  const attr = (name: string) => geometry.getAttribute(name);
  const [position, normals, joints, weights, slot] = ['position', 'normal', 'skinIndex', 'skinWeight', '_slot'].map(attr);
  const verts: Base['verts'] = [];
  for (let i = 0; i < position.count; i++) {
    const j = [joints.getX(i), joints.getY(i), joints.getZ(i), joints.getW(i)];
    const w = [weights.getX(i), weights.getY(i), weights.getZ(i), weights.getW(i)];
    verts.push({
      p: new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(toWorld),
      n: new THREE.Vector3().fromBufferAttribute(normals, i).applyMatrix3(normal).normalize(),
      j,
      w,
      slot: slots[slot.getX(i)],
      bone: bones[j[w.indexOf(Math.max(...w))]],
    });
  }
  const tris = Array.from(geometry.index!.array);
  const eyes = new THREE.Box3();
  const brows = new THREE.Box3();
  const head = new THREE.Box3();
  for (const v of verts) {
    if (v.slot === 'Head/Eye') eyes.expandByPoint(v.p);
    if (v.slot === 'Head/Eyebrows') brows.expandByPoint(v.p);
    if (v.slot === 'Head/Skin' && v.bone === 'Head') head.expandByPoint(v.p);
  }
  const eye = eyes.getCenter(new THREE.Vector3());
  const c = new THREE.Vector3(0, eye.y + (head.max.y - eye.y) * 0.12, (head.max.z + head.min.z) / 2);
  const r = new THREE.Vector3(Math.max(head.max.x, -head.min.x) * 0.9, head.max.y - c.y, (head.max.z - head.min.z) / 2);
  const base: Base = {
    verts,
    tris,
    bones,
    joints: inverses.map((m) => new THREE.Vector3().setFromMatrixPosition(m.clone().invert())),
    inverses,
    eyes,
    brows,
    skull: { c, r },
  };
  bases.set(scene, base);
  return base;
}

/* ------------------------------------------------------------------------------------------------ */

/** The same buffers as typed arrays, ready for the GPU. */
interface Packed {
  position: Float32Array;
  normal: Int8Array;
  color: Uint16Array;
  glow: Uint8Array;
  skinIndex: Uint8Array;
  skinWeight: Uint8Array;
  index: Uint16Array;
}

/** Joins the parts into one geometry; the indices of each part are shifted past the vertices before it. */
function assemble(parts: Packed[]): THREE.BufferGeometry {
  const join = <K extends keyof Packed>(key: K): Packed[K] => {
    const out = new (parts[0][key].constructor as new (n: number) => Packed[K])(parts.reduce((n, p) => n + p[key].length, 0));
    let at = 0;
    for (const part of parts) {
      out.set(part[key], at);
      at += part[key].length;
    }
    return out;
  };
  const index = join('index');
  let at = 0;
  let base = 0;
  for (const part of parts) {
    for (let i = 0; i < part.index.length; i++) index[at + i] += base;
    at += part.index.length;
    base += part.glow.length;
  }
  if (base > 65535) throw new Error('character has too many vertices for 16-bit indices');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(join('position'), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(join('normal'), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(join('color'), 3, true));
  g.setAttribute('glow', new THREE.BufferAttribute(join('glow'), 1, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(join('skinIndex'), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(join('skinWeight'), 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingBox();
  return g;
}

/** Growing vertex buffers. `glow` marks the garment, which lights up when the agent is selected. */
class Buffers {
  position: number[] = [];
  normal: number[] = [];
  color: number[] = [];
  glow: number[] = [];
  skinIndex: number[] = [];
  skinWeight: number[] = [];
  index: number[] = [];

  push(v: Vertex, color: THREE.Color, glow = 0): number {
    this.position.push(v.p.x, v.p.y, v.p.z);
    this.normal.push(v.n.x, v.n.y, v.n.z);
    this.color.push(color.r, color.g, color.b);
    this.glow.push(glow);
    this.skinIndex.push(...v.j);
    this.skinWeight.push(...v.w);
    return this.glow.length - 1;
  }

  pack(): Packed {
    const bytes = (a: number[]) => Uint8Array.from(a, (x) => Math.round(Math.min(1, Math.max(0, x)) * 255));
    return {
      position: Float32Array.from(this.position),
      normal: Int8Array.from(this.normal, (x) => Math.round(Math.min(1, Math.max(-1, x)) * 127)),
      color: Uint16Array.from(this.color, (x) => Math.round(x * 65535)),
      glow: bytes(this.glow),
      skinIndex: Uint8Array.from(this.skinIndex),
      skinWeight: bytes(this.skinWeight),
      index: Uint16Array.from(this.index),
    };
  }
}

// The shoulder bones carry the top of the chest, so they count as torso, not as sleeve.
const ARM = /^(UpperArm|LowerArm)/;
const FOREARM = /^LowerArm/;
const TORSO = new Set(['Hips', 'Abdomen', 'Torso', 'Chest', 'Body']);
/** The bone each limb bone points to, so thickness can be changed around its axis. */
const CHILD: Record<string, string> = { UpperArmL: 'LowerArmL', UpperArmR: 'LowerArmR', LowerArmL: 'WristL', LowerArmR: 'WristR', UpperLegL: 'LowerLegL', UpperLegR: 'LowerLegR', LowerLegL: 'FootL', LowerLegR: 'FootR' };

/** Models in shorts: widen the bare shins and narrow the hem above them, so both read as one trouser leg. */
const shorts = (slot: string, atHem: boolean) => (slot === 'Legs/Skin' ? 1.45 : slot === 'Legs/LightBlue' && atHem ? 0.86 : 1);

/** Body shape: slimmer or heavier limbs and torso, without touching head, hands or feet. */
function reshape(base: Base, shape: Costume['shape']): THREE.Vector3[] {
  const at = (name: string) => base.joints[base.bones.indexOf(name)];
  const hips = at('Hips').y;
  const neck = at('Neck').y;
  const axis = new THREE.Line3();
  const closest = new THREE.Vector3();
  const part = new THREE.Vector3();
  return base.verts.map((v) => {
    if (v.slot.startsWith('Head/') || v.slot.startsWith('Feet/')) return v.p;
    const out = new THREE.Vector3();
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const w = v.w[k];
      if (w <= 0) continue;
      const name = base.bones[v.j[k]];
      part.copy(v.p);
      if (CHILD[name]) {
        axis.set(at(name), at(CHILD[name]));
        axis.closestPointToPoint(v.p, true, closest);
        // Some models wear shorts: their bare shins are widened into trouser legs.
        part.sub(closest).multiplyScalar(shape.limbs * shorts(v.slot, v.p.y < at('LowerLegL').y * 1.35)).add(closest);
      } else if (TORSO.has(name)) {
        const u = THREE.MathUtils.clamp((v.p.y - hips) / (neck - hips), 0, 1);
        const waisted = Math.sin(Math.PI * Math.min(1, u * 1.5));
        const k2 = THREE.MathUtils.lerp(shape.torso, shape.waist, waisted);
        part.x *= k2;
        part.z *= k2;
        if (part.z > 0) part.z += shape.belly * waisted;
      }
      out.addScaledVector(part, w);
      total += w;
    }
    return total > 0 ? out.divideScalar(total) : v.p;
  });
}

const colors = new Map<string, THREE.Color>();
const color = (hex: string) => {
  let c = colors.get(hex);
  if (!c) colors.set(hex, (c = new THREE.Color(hex)));
  return c;
};
const darker = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);

/** Color of one base vertex, or null to drop it (the model's own hair and brows are replaced). */
function paint(slot: string, bone: string, c: Costume): [THREE.Color, number] | null {
  const [part, material] = slot.split('/');
  if (material === 'Hair' || material === 'Eyebrows') return null;
  if (material === 'Eye') return [color('#2a1a14'), 0];
  if (part === 'Head') return [material === 'Skin_Darker' ? darker(c.skin, 0.8) : color(c.skin), 0];
  if (part === 'Legs') return [color(c.pants), 0];
  if (part === 'Feet') return [color(material === 'White' || material === 'Red_Dark' ? c.soles : c.shoes), 0];
  const skin = material === 'Skin' || material === 'Skin_Darker';
  if (ARM.test(bone)) {
    if (skin && FOREARM.test(bone) && !c.longSleeves) return [color(c.skin), 0];
    return [color(c.sleeve), 1];
  }
  if (skin) return [color(c.skin), 0];
  if (material === 'White') return [color(c.accent), 0];
  if (material === 'Tie') return [color(c.details.includes('tie') ? c.accent2 : c.accent), 0];
  return [color(c.top), 1];
}

/* ------------------------------------------------------------------------------------------------ */

/** The part of a polygon on the positive side of `side` (a signed distance to a plane). */
function clip(polygon: Vertex[], side: (p: THREE.Vector3) => number): Vertex[] {
  const out: Vertex[] = [];
  polygon.forEach((from, i) => {
    const to = polygon[(i + 1) % polygon.length];
    const [d0, d1] = [side(from.p), side(to.p)];
    if (d0 >= 0) out.push(from);
    if (d0 >= 0 !== d1 >= 0) {
      const t = d0 / (d0 - d1);
      const near = t < 0.5 ? from : to;
      out.push({ p: from.p.clone().lerp(to.p, t), n: from.n.clone().lerp(to.n, t).normalize(), j: near.j, w: near.w });
    }
  });
  return out;
}

/** Everything added on top of the base mesh. */
class Dresser {
  private readonly surface: [Base['verts'][number], Base['verts'][number], Base['verts'][number]][] = [];
  private readonly bone: (name: string) => number;

  constructor(
    private readonly out: Buffers,
    private readonly base: Base,
    /** Reshaped vertex positions; only needed for clothing details. */
    positions?: THREE.Vector3[],
  ) {
    this.bone = (name) => Math.max(0, base.bones.indexOf(name));
    for (let t = 0; positions && t < base.tris.length; t += 3) {
      const tri = [0, 1, 2].map((k) => ({ ...base.verts[base.tris[t + k]], p: positions[base.tris[t + k]] }));
      // Chest decorations follow the torso, never the arms or the head.
      const facing = tri[1].p.clone().sub(tri[0].p).cross(tri[2].p.clone().sub(tri[0].p)).normalize().z;
      if (facing > 0.15 && tri.every((v) => !v.slot.startsWith('Head/') && !v.slot.startsWith('Feet/') && !ARM.test(v.bone))) this.surface.push(tri as (typeof this.surface)[number]);
    }
  }

  /** A primitive placed rigidly on a bone. */
  shape(geometry: THREE.BufferGeometry, hex: string | THREE.Color, bone: string, matrix: THREE.Matrix4, glow = 0, doubleSided = false) {
    const g = geometry.index ? geometry : geometry.setIndex([...Array(geometry.getAttribute('position').count).keys()]);
    g.applyMatrix4(matrix);
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const paintColor = typeof hex === 'string' ? color(hex) : hex;
    const j = [this.bone(bone), 0, 0, 0];
    const w = [1, 0, 0, 0];
    const add = (flip: number) =>
      Array.from({ length: pos.count }, (_, i) =>
        this.out.push({ p: new THREE.Vector3().fromBufferAttribute(pos, i), n: new THREE.Vector3().fromBufferAttribute(nor, i).multiplyScalar(flip), j, w }, paintColor, glow),
      );
    const front = add(1);
    const index = g.index!.array;
    for (let i = 0; i < index.length; i += 3) this.out.index.push(front[index[i]], front[index[i + 1]], front[index[i + 2]]);
    if (doubleSided) {
      const rear = add(-1);
      for (let i = 0; i < index.length; i += 3) this.out.index.push(rear[index[i]], rear[index[i + 2]], rear[index[i + 1]]);
    }
    g.dispose();
  }

  box(hex: string, bone: string, at: THREE.Vector3, size: [number, number, number], rot: [number, number, number] = [0, 0, 0]) {
    const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...size));
    this.shape(new THREE.BoxGeometry(1, 1, 1), hex, bone, m);
  }

  /**
   * "Fabric" on the chest, from y0 to y1, as wide as `span(u)` says. It is cut out of the torso's own triangles
   * and lifted along their normals, so it follows every fold, bends with the body and is never poked through.
   */
  patch(hex: string, y0: number, y1: number, span: (u: number) => [number, number], lift = 0.008, rows = 1, glow = 0) {
    const tone = color(hex);
    for (let r = 0; r < rows; r++) {
      const [a, b] = [r / rows, (r + 1) / rows];
      const [low, high] = [y0 + (y1 - y0) * a, y0 + (y1 - y0) * b];
      const [bottom, top] = [span(a), span(b)];
      // Signed distances to the four sides of this trapezoidal slab; inside is positive.
      const sides = [
        (p: THREE.Vector3) => p.y - low,
        (p: THREE.Vector3) => high - p.y,
        (p: THREE.Vector3) => p.x - THREE.MathUtils.lerp(bottom[0], top[0], (p.y - low) / (high - low)),
        (p: THREE.Vector3) => THREE.MathUtils.lerp(bottom[1], top[1], (p.y - low) / (high - low)) - p.x,
      ];
      const left = Math.min(bottom[0], top[0]);
      const right = Math.max(bottom[1], top[1]);
      for (const tri of this.surface) {
        const [p, q, s] = [tri[0].p, tri[1].p, tri[2].p];
        if (Math.max(p.y, q.y, s.y) < low || Math.min(p.y, q.y, s.y) > high || Math.max(p.x, q.x, s.x) < left || Math.min(p.x, q.x, s.x) > right) continue;
        let polygon: Vertex[] = tri.map((v) => ({ p: v.p, n: v.n, j: v.j, w: v.w }));
        for (const side of sides) {
          const clipped = clip(polygon, side);
          polygon = clipped;
          if (polygon.length < 3) break;
        }
        if (polygon.length < 3) continue;
        const ids = polygon.map((v) => this.out.push({ ...v, p: new THREE.Vector3(v.p.x, v.p.y, v.p.z + lift) }, tone, glow));
        for (let i = 1; i + 1 < ids.length; i++) this.out.index.push(ids[0], ids[i], ids[i + 1]);
      }
    }
  }

  /** A shell copied from the model's own head skin, pushed outwards: beards and cropped hair that fit exactly. */
  skinShell(hex: string | THREE.Color, thickness: number, keep: (p: THREE.Vector3) => boolean) {
    const { verts, tris } = this.base;
    const made = new Map<number, number>();
    const paintColor = typeof hex === 'string' ? color(hex) : hex;
    const centroid = new THREE.Vector3();
    for (let t = 0; t < tris.length; t += 3) {
      const ids = [tris[t], tris[t + 1], tris[t + 2]];
      if (ids.some((i) => verts[i].slot !== 'Head/Skin')) continue;
      centroid.copy(verts[ids[0]].p).add(verts[ids[1]].p).add(verts[ids[2]].p).divideScalar(3);
      if (!keep(centroid)) continue;
      this.out.index.push(
        ...ids.map((i) => {
          let id = made.get(i);
          if (id === undefined) {
            const v = verts[i];
            made.set(i, (id = this.out.push({ ...v, p: v.p.clone().addScaledVector(v.n, thickness) }, paintColor)));
          }
          return id;
        }),
      );
    }
  }
}

/* -------------------------------------------- hair ---------------------------------------------- */

/** Where the hair starts, as a height on the unit skull, going from the face (front) round to the nape. */
type Hairline = [front: number, side: number, back: number];

function hair(d: Dresser, base: Base, cut: HairCut, hex: string) {
  const { c, r } = base.skull;
  const eyeTop = (base.eyes.max.y - c.y) / r.y;
  const forehead = Math.max(0.5, eyeTop + 0.38);
  const light = darker(hex, 1.25);

  /** Skull-hugging shell limited by the hairline. */
  const cap = (grow: [number, number, number], line: Hairline, lift = 0, tilt = 0) => {
    const g = new THREE.SphereGeometry(1, 22, 16).toNonIndexed();
    const pos = g.getAttribute('position');
    const kept: number[] = [];
    const normals: number[] = [];
    const nor = g.getAttribute('normal');
    for (let t = 0; t < pos.count; t += 3) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (let k = 0; k < 3; k++) {
        x += pos.getX(t + k) / 3;
        y += pos.getY(t + k) / 3;
        z += pos.getZ(t + k) / 3;
      }
      const facing = z / Math.max(1e-6, Math.hypot(x, z));
      const limit = facing > 0 ? THREE.MathUtils.lerp(line[1], line[0], facing ** 2) : THREE.MathUtils.lerp(line[1], line[2], facing ** 2);
      if (y < limit) continue;
      for (let k = 0; k < 3; k++) {
        kept.push(pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k));
        normals.push(nor.getX(t + k), nor.getY(t + k), nor.getZ(t + k));
      }
    }
    g.dispose();
    const shell = new THREE.BufferGeometry();
    shell.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
    shell.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(c.x, c.y + lift * r.y, c.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0)),
      new THREE.Vector3(r.x * grow[0], r.y * grow[1], r.z * grow[2]),
    );
    d.shape(shell, hex, 'Head', m, 0, true);
  };

  /** A lock of hair: a squashed low-poly ball at a skull-relative position. */
  const lock = (x: number, y: number, z: number, size: [number, number, number], tone: string | THREE.Color = hex, spin = 0) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(c.x + x * r.x, c.y + y * r.y, c.z + z * r.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(spin * 0.7, spin, spin * 0.4)),
      new THREE.Vector3(size[0] * r.x, size[1] * r.y, size[2] * r.x),
    );
    d.shape(new THREE.IcosahedronGeometry(1, 0), tone, 'Head', m);
  };

  /** Curls spread evenly (golden angle) over the part of the skull above the hairline. */
  const curls = (count: number, radius: number, out: number, line: Hairline) => {
    for (let i = 0; i < count; i++) {
      const y = 1 - (i + 0.5) / count * 1.5;
      const ring = Math.sqrt(1 - y * y);
      const a = i * 2.399963;
      const [x, z] = [Math.sin(a) * ring, Math.cos(a) * ring];
      const facing = z / Math.max(1e-6, ring);
      const limit = facing > 0 ? THREE.MathUtils.lerp(line[1], line[0], facing ** 2) : THREE.MathUtils.lerp(line[1], line[2], facing ** 2);
      if (y < limit) continue;
      lock(x * out, y * out, z * out, [radius, radius, radius], i % 3 === 0 ? light : hex, a);
    }
  };

  /** Hair hanging from the sides and back of the head down to `bottom` (skull units). */
  const curtain = (bottom: number, flare: number, wave: number, opening = 1.2) => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 20, 6, true, opening, Math.PI * 2 - opening * 2);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const u = 0.5 - pos.getY(i); // 0 at the top, 1 at the tips
      const a = Math.atan2(pos.getX(i), pos.getZ(i));
      const radius = 1.08 + flare * u + Math.sin(u * 9 + a * 3) * wave * u;
      pos.setXYZ(i, Math.sin(a) * radius * r.x, THREE.MathUtils.lerp(0.25, bottom, u) * r.y, Math.cos(a) * radius * r.z - 0.08 * u * r.z);
    }
    g.computeVertexNormals();
    d.shape(g, hex, 'Head', new THREE.Matrix4().makeTranslation(c.x, c.y, c.z), 0, true);
  };

  switch (cut) {
    case 'curlyShort':
      cap([1.08, 1.06, 1.08], [forehead, 0.2, -0.35]);
      curls(95, 0.2, 1.07, [forehead + 0.02, 0.25, -0.3]);
      break;
    case 'neat':
      cap([1.1, 1.09, 1.09], [forehead, 0.15, -0.45]);
      lock(0.1, 0.86, 0.45, [0.7, 0.2, 0.55], hex, 0);
      lock(-0.18, 0.92, 0.2, [0.62, 0.18, 0.6], light, 0.2);
      break;
    case 'bushy':
      cap([1.2, 1.12, 1.18], [forehead, -0.05, -0.55]);
      curls(150, 0.27, 1.2, [forehead, -0.1, -0.55]);
      break;
    case 'sidePart':
      cap([1.09, 1.07, 1.09], [forehead + 0.05, 0.2, -0.45]);
      lock(0.32, 0.86, 0.68, [0.66, 0.2, 0.36], hex, 0.35);
      lock(-0.58, 0.8, 0.55, [0.28, 0.2, 0.34], light, -0.3);
      break;
    case 'longDark':
      cap([1.14, 1.1, 1.13], [forehead, 0.05, -0.5]);
      curtain(-1.75, 0.22, 0.07);
      break;
    case 'longBlonde':
      cap([1.14, 1.12, 1.13], [forehead + 0.02, 0.1, -0.5]);
      curtain(-2.5, 0.34, 0.1);
      lock(0.3, 0.72, 0.68, [0.55, 0.16, 0.3], light, 0.25);
      for (const side of [-1, 1]) lock(side * 0.98, -0.45, 0.45, [0.2, 0.8, 0.2], hex, side * 0.15);
      break;
    case 'messy':
      cap([1.12, 1.1, 1.12], [forehead - 0.04, 0.05, -0.5]);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.399963;
        const y = 0.55 + ((i * 37) % 50) / 100;
        const ring = Math.sqrt(Math.max(0.1, 1.1 - y * y));
        lock(Math.sin(a) * ring, y, Math.cos(a) * ring, [0.36, 0.17, 0.24], i % 3 === 0 ? light : hex, a * 1.7);
      }
      break;
    case 'bob':
      cap([1.15, 1.11, 1.14], [forehead - 0.08, 0.1, -0.45]);
      curtain(-0.95, 0.12, 0, 1.25);
      lock(0, 0.66, 0.86, [0.8, 0.14, 0.2], hex, 0);
      break;
    case 'sweptBack':
      cap([1.09, 1.09, 1.1], [forehead + 0.12, 0.22, -0.45]);
      lock(0, 0.98, 0.32, [0.72, 0.26, 0.72], light, 0);
      lock(0.24, 0.9, -0.2, [0.62, 0.24, 0.8], hex, 0.2);
      lock(-0.3, 0.9, -0.1, [0.55, 0.22, 0.75], hex, -0.2);
      break;
  }
}

/* -------------------------------------------- face ---------------------------------------------- */

function face(d: Dresser, base: Base, costume: Costume, mood: Expression) {
  const eye = base.eyes.getCenter(new THREE.Vector3());
  const w = base.eyes.max.x - base.eyes.min.x;
  const front = base.eyes.max.z;
  const at = (x: number, y: number, z: number) => new THREE.Vector3(eye.x + x * w, eye.y + y * w, z);
  const ink = costume.beard?.color ?? costume.hair.color;

  if (costume.beard) {
    const { style, color: hex } = costume.beard;
    const mouth = eye.y - w * 0.78;
    const jaw = (p: THREE.Vector3) => p.y < mouth - w * 0.1 && p.z > base.skull.c.z - base.skull.r.z * 0.1;
    if (style === 'stubble') d.skinShell(new THREE.Color(costume.skin).lerp(new THREE.Color(hex), 0.55), 0.004, jaw);
    if (style === 'full') d.skinShell(hex, 0.016, jaw);
    if (style === 'erlich') {
      // Sideburns down the jaw, a moustache and a chin beard.
      d.skinShell(hex, 0.018, (p) => p.y < eye.y && Math.abs(p.x) > w * 0.62 && p.z > base.skull.c.z - base.skull.r.z * 0.15);
      const { c, r } = base.skull;
      for (const side of [-1, 1]) d.box(hex, 'Head', new THREE.Vector3(c.x + side * r.x * 0.98, eye.y - w * 0.4, c.z + r.z * 0.25), [w * 0.14, w * 0.75, w * 0.26]);
      d.skinShell(hex, 0.022, (p) => p.y < mouth - w * 0.12 && Math.abs(p.x) < w * 0.34 && p.z > base.skull.c.z);
    }
    if (style !== 'stubble') d.box(hex, 'Head', at(0, -0.62, front + w * 0.06), [w * 0.5, w * 0.09, w * 0.09]);
  }

  // Brows follow the role and the state.
  const browY = base.brows.isEmpty() ? eye.y + w * 0.3 : base.brows.getCenter(new THREE.Vector3()).y;
  const browZ = (base.brows.isEmpty() ? front : base.brows.max.z) + w * 0.04;
  [1, -1].forEach((side, i) => {
    d.box(ink, 'Head', new THREE.Vector3(eye.x + side * w * 0.33, browY + mood.lift[i] * w * 4, browZ), [w * 0.4, w * 0.085, w * 0.06], [0, 0, side * mood.tilt[i]]);
  });

  const lips = costume.details.includes('lips') ? '#a8394a' : '#4a2622';
  const mouthAt = (name: Mouth) => at(name === 'smirk' ? 0.06 : 0, name === 'frown' ? -0.95 : -0.8, front + w * 0.05);
  if (mood.mouth === 'flat') d.box(lips, 'Head', mouthAt('flat'), [w * 0.34, w * 0.07, w * 0.05]);
  else if (mood.mouth === 'open') d.shape(new THREE.SphereGeometry(1, 10, 8), lips, 'Head', new THREE.Matrix4().compose(mouthAt('open'), new THREE.Quaternion(), new THREE.Vector3(w * 0.11, w * 0.085, w * 0.05)));
  else {
    const turn = mood.mouth === 'frown' ? 0 : mood.mouth === 'smirk' ? Math.PI + 0.4 : Math.PI;
    const m = new THREE.Matrix4().compose(mouthAt(mood.mouth), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, turn)), new THREE.Vector3(1, 1, 1));
    d.shape(new THREE.TorusGeometry(w * 0.19, w * 0.04, 5, 12, Math.PI), lips, 'Head', m);
  }

  const g = costume.glasses;
  if (g) {
    const z = front + w * 0.09;
    const bar = g.shape === 'thin' ? w * 0.03 : w * 0.06;
    for (const side of [-1, 1]) {
      const cx = side * 0.33;
      if (g.shape === 'rect') {
        for (const dy of [0.16, -0.16]) d.box(g.color, 'Head', at(cx, dy, z), [w * 0.54, bar, bar]);
        for (const dx of [0.27, -0.27]) d.box(g.color, 'Head', at(cx + dx, 0, z), [bar, w * 0.32, bar]);
      } else d.shape(new THREE.TorusGeometry(w * 0.24, bar / 2, 5, 16), g.color, 'Head', new THREE.Matrix4().setPosition(at(cx, 0, z)));
      // Temple arm back to the ear.
      const depth = z - base.skull.c.z;
      d.box(g.color, 'Head', new THREE.Vector3(eye.x + side * base.skull.r.x * 1.04, eye.y + w * 0.05, z - depth / 2), [bar, bar, depth]);
      d.box(g.color, 'Head', new THREE.Vector3(eye.x + side * (w * 0.6 + base.skull.r.x * 1.04) / 2, eye.y + w * 0.05, z), [base.skull.r.x * 1.04 - w * 0.6, bar, bar]);
    }
    d.box(g.color, 'Head', at(0, 0.03, z), [w * 0.14, bar, bar]);
  }

  if (costume.details.includes('earrings')) {
    const { c, r } = base.skull;
    for (const side of [-1, 1]) d.shape(new THREE.IcosahedronGeometry(w * 0.09, 0), costume.accent2, 'Head', new THREE.Matrix4().setPosition(c.x + side * r.x * 1.05, eye.y - w * 0.6, c.z));
  }
}

/* ------------------------------------------- clothes -------------------------------------------- */

function clothes(d: Dresser, base: Base, c: Costume) {
  const at = (name: string) => base.joints[base.bones.indexOf(name)];
  const hips = at('Hips').y;
  const neck = at('Neck').y;
  const h = neck - hips;
  const y = (u: number) => hips + h * u;
  const has = (name: (typeof c.details)[number]) => c.details.includes(name);
  const strip = (w: number): [number, number] => [-w * h, w * h];

  if (has('innerTee')) d.patch(c.accent, y(0.66), y(0.98), (u) => strip(0.004 + u * u * 0.2), 0.005, 5);
  if (has('vestFront')) d.patch(c.sleeve, y(0.6), y(0.98), (u) => strip(0.01 + u * 0.17), 0.006, 3);
  if (has('openJacket')) {
    d.patch(c.accent, y(0.08), y(0.96), (u) => strip(0.15 + u * 0.05), 0.007, 6, 1);
    for (const side of [-1, 1]) d.patch('#4a3322', y(0.08), y(0.96), (u) => [side * (0.15 + u * 0.05) * h - 0.014, side * (0.15 + u * 0.05) * h + 0.014], 0.012, 5);
  }
  if (has('lapels')) {
    if (c.model === 'suit' && !has('turtleneck')) d.patch(c.accent, y(0.55), y(0.95), (u) => strip(0.015 + u * 0.14), 0.006, 3);
    for (const side of [-1, 1])
      d.patch(`#${darker(c.top, 0.72).getHexString()}`, y(0.48), y(0.96), (u) => {
        const inner = side * (0.02 + u * 0.15) * h;
        const outer = side * (0.06 + u * 0.24) * h;
        return side > 0 ? [inner, outer] : [outer, inner];
      }, 0.01, 4, 1);
  }
  if (has('zipper')) d.patch(c.details.includes('stripes') ? c.accent : '#c9ced6', y(0.04), y(0.66), () => [-0.008, 0.008], 0.012, 4);
  if (has('placket')) {
    d.patch(c.accent2, y(0.45), y(0.95), () => strip(0.04), 0.007, 3);
    for (const u of [0.55, 0.7, 0.85]) d.patch(c.accent, y(u), y(u) + 0.022, () => [-0.011, 0.011], 0.012);
  }
  if (has('tie')) d.patch(c.accent2, y(0.2), y(0.92), (u) => strip(0.06 - u * 0.03), 0.011, 4);
  if (has('stripes')) {
    // Contrast bands around the upper arms.
    for (const side of ['L', 'R']) {
      const from = at(`UpperArm${side}`);
      const along = at(`LowerArm${side}`).clone().sub(from);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), along.clone().normalize());
      for (const u of [0.45, 0.62]) {
        const m = new THREE.Matrix4().compose(from.clone().addScaledVector(along, u), turn, new THREE.Vector3(1, 1, 1.6));
        d.shape(new THREE.TorusGeometry(h * 0.105 * c.shape.limbs, h * 0.014, 4, 12), c.accent, `UpperArm${side}`, m);
      }
    }
  }
  if (has('belt')) {
    d.patch('#1b1512', y(-0.02), y(0.07), () => strip(0.3), 0.014);
    d.patch('#c9a24a', y(-0.01), y(0.06), () => strip(0.05), 0.019);
  }
  if (has('emblem')) {
    // An original mark: a ring around a triangle.
    const mid = y(0.66);
    const R = h * 0.14;
    d.patch(c.accent2, mid - R, mid + R, (u) => { const k = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); return [-R * k, R * k]; }, has('openJacket') ? 0.013 : 0.007, 8);
    d.patch(c.model === 'casual' && has('openJacket') ? c.accent : c.top, mid - R * 0.72, mid + R * 0.72, (u) => { const k = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)); return [-R * 0.72 * k, R * 0.72 * k]; }, has('openJacket') ? 0.017 : 0.011, 8);
    d.patch(c.accent2, mid - R * 0.4, mid + R * 0.55, (u) => [-R * 0.5 * (1 - u), R * 0.5 * (1 - u)], has('openJacket') ? 0.021 : 0.015, 4);
  }
  if (has('lanyard')) {
    for (const side of [-1, 1]) d.patch('#c9372c', y(0.45), y(0.97), (u) => [side * (0.02 + u * 0.11) * h - 0.006, side * (0.02 + u * 0.11) * h + 0.006], 0.014, 4);
    d.patch('#f2f1ec', y(0.29), y(0.46), () => strip(0.07), 0.018);
  }
  if (has('chain')) {
    const sag = (u: number) => Math.sqrt(u) * 0.15 * h;
    for (const side of [-1, 1]) d.patch('#f0c14b', y(0.72), y(0.98), (u) => [side * sag(u) - 0.011, side * sag(u) + 0.011], 0.019, 6);
    d.patch('#f0c14b', y(0.71), y(0.74), () => strip(0.035), 0.021);
  }
  if (has('drawstrings')) for (const side of [-1, 1]) d.patch('#eceae4', y(0.55), y(0.86), () => [side * 0.05 - 0.005, side * 0.05 + 0.005], 0.016, 3);

  // Models in shorts: a short tube over each knee hides the hem, so the trousers read as one piece.
  if (base.verts.some((v) => v.slot === 'Legs/Skin')) {
    for (const side of ['L', 'R']) {
      const knee = at(`LowerLeg${side}`);
      const up = at(`UpperLeg${side}`).clone().sub(knee).normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      const m = new THREE.Matrix4().compose(knee.clone().addScaledVector(up, 0.025), turn, new THREE.Vector3(1, 1, 1));
      d.shape(new THREE.CylinderGeometry(h * 0.138 * c.shape.limbs, h * 0.118 * c.shape.limbs, h * 0.26, 8, 1, true), c.pants, `LowerLeg${side}`, m, 0, true);
    }
  }

  const neckAt = at('Neck');
  if (has('collar')) {
    for (const side of [-1, 1])
      d.patch(c.accent, y(0.83), y(0.99), (u) => {
        const inner = side * (0.015 + u * 0.07) * h;
        const outer = side * (0.07 + u * 0.2) * h;
        return side > 0 ? [inner, outer] : [outer, inner];
      }, 0.014, 3);
  }
  if (has('turtleneck')) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(neckAt.x, neckAt.y + h * 0.015, neckAt.z + 0.005), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    d.shape(new THREE.CylinderGeometry(h * 0.125, h * 0.15, h * 0.11, 14, 1, true), c.accent, 'Neck', m, 0, true);
    d.patch(c.accent, y(0.55), y(0.98), (u) => strip(0.02 + u * 0.15), 0.007, 4);
  }
}

/* ------------------------------------------------------------------------------------------------ */

const bodies = new WeakMap<Costume, Packed>();

/** Everything that does not change with the mood: built once per costume. */
function buildBody(base: Base, costume: Costume): Packed {
  const out = new Buffers();
  const positions = reshape(base, costume.shape);
  // One color per triangle (from the bone most of its corners follow), so sleeves and hems end in crisp edges.
  const made = new Map<string, number>();
  const armhole = Math.abs(base.joints[base.bones.indexOf('UpperArmL')].x) * 1.02;
  for (let t = 0; t < base.tris.length; t += 3) {
    const ids = [base.tris[t], base.tris[t + 1], base.tris[t + 2]];
    const [a, second, third] = ids.map((i) => base.verts[i]);
    const lead = second.bone === third.bone ? second : a;
    const [, material] = lead.slot.split('/');
    if (costume.sleeve !== costume.top && lead.slot.startsWith('Body/') && !/^(Skin|White|Tie)/.test(material)) {
      const corners = ids.map((i) => ({ ...base.verts[i], p: positions[i] }));
      for (const [limit, hex] of [[(p: THREE.Vector3) => armhole - Math.abs(p.x), costume.top], [(p: THREE.Vector3) => Math.abs(p.x) - armhole, costume.sleeve]] as const) {
        const polygon = clip(corners, limit);
        if (polygon.length < 3) continue;
        const cut = polygon.map((v) => out.push(v, color(hex), 1));
        for (let i = 1; i + 1 < cut.length; i++) out.index.push(cut[0], cut[i], cut[i + 1]);
      }
      continue;
    }
    const painted = paint(lead.slot, lead.bone, costume);
    if (!painted) continue;
    const [tone, glow] = painted;
    out.index.push(
      ...ids.map((i) => {
        const key = `${i}:${tone.getHex()}:${glow}`;
        let id = made.get(key);
        if (id === undefined) made.set(key, (id = out.push({ ...base.verts[i], p: positions[i] }, tone, glow)));
        return id;
      }),
    );
  }
  const dresser = new Dresser(out, base, positions);
  clothes(dresser, base, costume);
  hair(dresser, base, costume.hair.cut, costume.hair.color);
  return out.pack();
}

/** The merged geometry of one costume with one facial expression. */
export function buildGeometry(base: Base, costume: Costume, mood: Expression): THREE.BufferGeometry {
  let body = bodies.get(costume);
  if (!body) bodies.set(costume, (body = buildBody(base, costume)));
  const features = new Buffers();
  face(new Dresser(features, base), base, costume, mood);
  return assemble([body, features.pack()]);
}

/**
 * One material per character (fade, grey and selection are per agent); all of them share one shader program.
 * `uGrey` desaturates the whole figure without rewriting vertex colors.
 */
export function characterMaterial(): THREE.MeshStandardMaterial & { grey: { value: number } } {
  const grey = { value: 0 };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrey = grey;
    shader.vertexShader = `attribute float glow;\nvarying float vGlow;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGlow = glow;')}`;
    shader.fragmentShader = `uniform float uGrey;\nvarying float vGlow;\n${shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 0.85), uGrey);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vGlow;')}`;
  };
  material.customProgramCacheKey = () => 'cast-character';
  return Object.assign(material, { grey });
}

/** Puts a built geometry on a cloned model scene. */
export function dress(clone: THREE.Object3D, base: Base, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.SkinnedMesh {
  const mesh = skinnedMeshOf(clone);
  mesh.geometry = geometry;
  mesh.material = material;
  mesh.bind(new THREE.Skeleton(mesh.skeleton.bones, base.inverses), new THREE.Matrix4());
  mesh.castShadow = true;
  // A fixed sphere that holds every pose, so off-screen characters are culled without per-frame work.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
  return mesh;
}

const cache = new Map<string, { geometry: THREE.BufferGeometry; users: number }>();
/** Unused geometries kept for reuse, since agents flip between the same few moods. */
const SPARE = 6;

/** Agents in the same costume and mood share one geometry. Call `release` with the same key when done. */
export function acquireGeometry(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const entry = cache.get(key) ?? { geometry: make(), users: 0 };
  entry.users++;
  // Re-inserting keeps the map ordered by last use.
  cache.delete(key);
  cache.set(key, entry);
  return entry.geometry;
}

export function releaseGeometry(key: string): void {
  const entry = cache.get(key);
  if (!entry) return;
  entry.users--;
  const idle = [...cache].filter(([, e]) => e.users <= 0);
  for (const [old, e] of idle.slice(0, Math.max(0, idle.length - SPARE))) {
    e.geometry.dispose();
    cache.delete(old);
  }
}
