/**
 * Builds the sculpted geometry of one character: many small shapes baked and merged into one mesh per material,
 * so a detailed figure still costs few draw calls. Cached per character.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../util/random.ts';
import { ARM_LEN } from '../geometry.ts';
import type { Toon } from './roster.ts';

export type MatKey = 'skin' | 'hair' | 'beard' | 'lip' | 'iris' | 'dark' | 'white' | 'frame' | 'outfit' | 'outfit2' | 'pants' | 'shoes';
export type Sculpted = [MatKey, THREE.BufferGeometry][];
type V = [number, number, number];

/** Head center above the neck pivot, and half-sizes of the skull. */
export const HEAD_Y = 0.295;
const R = 0.25;
const SX = 0.87;
const SZ = 0.9;
export const EYE_X = 0.08;
export const EYE_Y = HEAD_Y + 0.02;

class Sculpt {
  private parts = new Map<MatKey, THREE.BufferGeometry[]>();

  add(m: MatKey, g: THREE.BufferGeometry, p: V = [0, 0, 0], s: V = [1, 1, 1], r: V = [0, 0, 0]) {
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const list = this.parts.get(m);
    if (list) list.push(g);
    else this.parts.set(m, [g]);
  }

  ball(m: MatKey, p: V, s: V, r?: V) {
    this.add(m, new THREE.SphereGeometry(1, 12, 9), p, s, r);
  }

  /** A speck too small to show its shape: 8 triangles, where a ball costs 192. */
  dot(m: MatKey, p: V, radius: number) {
    this.add(m, new THREE.SphereGeometry(1, 4, 2), p, [radius, radius, radius]);
  }

  box(m: MatKey, p: V, s: V, r?: V) {
    this.add(m, new THREE.BoxGeometry(1, 1, 1), p, s, r);
  }

  /** A rounded strand along the points, `radius` thick at the root and `tip` times that at the end. */
  strand(m: MatKey, points: V[], radius: number, tip = 0.3, segments = 10) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, segments, radius, 6, false);
    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i <= segments; i++) {
      const c = curve.getPointAt(i / segments);
      const k = 1 + (tip - 1) * (i / segments);
      for (let j = 0; j <= 6; j++) {
        const at = i * 7 + j;
        v.fromBufferAttribute(pos, at).sub(c).multiplyScalar(k).add(c);
        pos.setXYZ(at, v.x, v.y, v.z);
      }
    }
    this.add(m, g);
    this.ball(m, points[0], [radius, radius, radius]);
    const end = points[points.length - 1];
    this.ball(m, end, [radius * tip, radius * tip, radius * tip]);
  }

  done(): Sculpted {
    return [...this.parts].map(([m, list]) => {
      const merged = mergeGeometries(list);
      list.forEach((g) => g.dispose());
      return [m, merged];
    });
  }
}

/* ----------------------------------- head ----------------------------------- */

/** How much the skull narrows at height y (relative to the head center): the jaw and chin. */
function taper(y: number, jaw: number) {
  const t = Math.min(Math.max(-y / R, 0), 1);
  return 1 - t * t * (0.62 - jaw * 0.3);
}

/** Point on the face surface at (x, y relative to the head center), pushed forward by `lift`. */
function face(toon: Toon, x: number, y: number, lift = 0): V {
  const k = taper(y, toon.face.jaw);
  const z = Math.sqrt(Math.max(R * R - (x / (SX * k)) ** 2 - y * y, 0));
  return [x, HEAD_Y + y, z * SZ * (0.6 + 0.4 * k) + lift];
}

/** Point on the skull at polar angle `polar` (0 = top) and azimuth `az` (0 = front), `lift` times the radius. */
function skull(toon: Toon, polar: number, az: number, lift = 1): V {
  const y = Math.cos(polar) * R;
  const k = taper(y, toon.face.jaw);
  const rr = Math.sin(polar) * R;
  return [Math.sin(az) * rr * SX * k * lift, HEAD_Y + y * lift, Math.cos(az) * rr * SZ * (0.6 + 0.4 * k) * lift];
}

/** A piece of the skull shell (for the head itself, the hair base and the beard). */
function shell(toon: Toon, lift: number, polar0 = 0, polarLen = Math.PI, az0 = 0, azLen = Math.PI * 2) {
  const g = new THREE.SphereGeometry(R, 36, 28, az0 + Math.PI / 2, azLen, polar0, polarLen);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = taper(y, toon.face.jaw);
    pos.setXYZ(i, pos.getX(i) * SX * k * lift, HEAD_Y + y * lift, pos.getZ(i) * SZ * (0.6 + 0.4 * k) * lift);
  }
  g.computeVertexNormals();
  return g;
}

/** Locks that start on the scalp and flow to another spot of the skull. */
function locks(s: Sculpt, toon: Toon, seed: number, count: number, o: { from: [number, number]; az: [number, number]; flow: [number, number]; lift: number; radius: number; hang?: number }) {
  const rnd = mulberry32(seed);
  const span = (a: number, b: number) => a + rnd() * (b - a);
  for (let i = 0; i < count; i++) {
    const polar = span(o.from[0], o.from[1]);
    const az = o.az[0] + ((i + rnd()) / count) * (o.az[1] - o.az[0]);
    const toPolar = polar + o.flow[0] * span(0.7, 1.3);
    const toAz = az + o.flow[1] * span(0.6, 1.4);
    const end = skull(toon, toPolar, toAz, o.lift * span(0.98, 1.1));
    end[1] -= (o.hang ?? 0) * span(0.6, 1.2);
    s.strand('hair', [skull(toon, polar, az, 1.02), skull(toon, (polar + toPolar) / 2, (az + toAz) / 2, o.lift * span(1.04, 1.14)), end], o.radius * span(0.85, 1.2));
  }
}

function hair(s: Sculpt, toon: Toon) {
  const cap = (polarLen: number, lift = 1.035) => {
    s.add('hair', shell(toon, lift, 0, polarLen, Math.PI * 0.5, Math.PI));
    s.add('hair', shell(toon, lift, 0, Math.PI * 0.29));
  };
  if (toon.hair === 'none') return;
  if (toon.hair === 'buzz') return cap(Math.PI * 0.55, 1.018);
  if (toon.hair === 'crop') {
    cap(Math.PI * 0.56);
    locks(s, toon, 13, 12, { from: [0.6, 0.78], az: [-0.95, 0.95], flow: [0.14, 0.55], lift: 1.05, radius: 0.017 });
    locks(s, toon, 11, 34, { from: [0.05, 0.5], az: [-Math.PI, Math.PI], flow: [0.45, 0.5], lift: 1.05, radius: 0.024 });
  } else if (toon.hair === 'sidePart') {
    cap(Math.PI * 0.58);
    locks(s, toon, 23, 22, { from: [0.3, 0.6], az: [-2.6, 0.5], flow: [0.25, 1.3], lift: 1.07, radius: 0.028 });
    locks(s, toon, 29, 14, { from: [0.35, 0.7], az: [0.6, 3.2], flow: [0.7, 0.3], lift: 1.05, radius: 0.026 });
  } else if (toon.hair === 'quiff') {
    cap(Math.PI * 0.56);
    locks(s, toon, 31, 16, { from: [0.55, 0.8], az: [-0.8, 0.8], flow: [-0.55, 0.45], lift: 1.22, radius: 0.036 });
    locks(s, toon, 37, 22, { from: [0.3, 0.8], az: [0.8, 5.5], flow: [0.5, 0.2], lift: 1.04, radius: 0.024 });
  } else if (toon.hair === 'curls' || toon.hair === 'longCurls') {
    cap(Math.PI * 0.55);
    const rnd = mulberry32(41);
    for (let i = 0; i < 170; i++) {
      const polar = 0.1 + rnd() * (toon.hair === 'curls' ? 1.5 : 2.2);
      const az = rnd() * Math.PI * 2 - Math.PI;
      if (Math.abs(az) < 1.15 && polar > 0.75) continue;
      const [x, y, z] = skull(toon, polar, az, 1.06 + rnd() * 0.1);
      const size = 0.026 + rnd() * 0.012;
      s.add('hair', new THREE.TorusGeometry(size, size * 0.55, 6, 10), [x, y, z], [1, 1, 1], [rnd() * 3, az + rnd(), rnd() * 3]);
    }
  } else if (toon.hair === 'bob') {
    cap(Math.PI * 0.6);
    locks(s, toon, 43, 40, { from: [0.15, 0.7], az: [0.95, 5.35], flow: [1.35, 0.05], lift: 1.1, radius: 0.032, hang: 0.06 });
    locks(s, toon, 47, 14, { from: [0.15, 0.45], az: [-0.5, 1.3], flow: [0.45, -1.2], lift: 1.08, radius: 0.03 });
  } else if (toon.hair === 'bun') {
    cap(Math.PI * 0.55);
    locks(s, toon, 53, 30, { from: [0.55, 0.9], az: [-Math.PI, Math.PI], flow: [-0.55, 0.2], lift: 1.05, radius: 0.025 });
    s.ball('hair', [0, HEAD_Y + 0.27, -0.07], [0.09, 0.085, 0.09]);
    [0.2, 1.3, 2.5].forEach((a) => s.add('hair', new THREE.TorusGeometry(0.078, 0.026, 8, 18), [0, HEAD_Y + 0.27, -0.07], [1, 1, 1], [a, a * 0.7, 0]));
  }
}

function facialHair(s: Sculpt, toon: Toon) {
  if (toon.facial === 'full') {
    s.add('beard', shell(toon, 1.045, Math.PI * 0.69, Math.PI * 0.31, -1.75, 3.5));
    for (const side of [1, -1]) s.add('beard', shell(toon, 1.04, Math.PI * 0.55, Math.PI * 0.2, side > 0 ? 0.85 : -1.75, 0.9));
  }
  if (toon.facial === 'stubble') {
    const rnd = mulberry32(61);
    for (let i = 0; i < 420; i++) {
      const x = (rnd() - 0.5) * 0.28;
      const y = -0.1 - rnd() * 0.13;
      if (Math.abs(x) < 0.055 && y > -0.135) continue;
      if (Math.abs(x) > 0.19 * taper(y, toon.face.jaw)) continue;
      s.dot('beard', face(toon, x, y, -0.001), 0.0028);
    }
  }
  if (toon.facial === 'mustache' || toon.facial === 'full') {
    for (const side of [1, -1]) s.strand('beard', [face(toon, 0, -0.092, 0.022), face(toon, side * 0.04, -0.095, 0.02), face(toon, side * 0.08, -0.122, 0.006)], 0.017, 0.25);
  }
}

function glasses(s: Sculpt, toon: Toon) {
  if (toon.glasses === 'none') return;
  const z = face(toon, EYE_X, 0.02)[2] + 0.028;
  for (const side of [1, -1]) {
    const x = side * EYE_X;
    if (toon.glasses === 'round') s.add('frame', new THREE.TorusGeometry(0.052, 0.006, 6, 24), [x, EYE_Y - 0.004, z]);
    else {
      for (const dy of [0.036, -0.04]) s.box('frame', [x, EYE_Y + dy, z], [0.108, 0.01, 0.01]);
      for (const dx of [0.052, -0.052]) s.box('frame', [x + dx, EYE_Y - 0.002, z], [0.01, 0.084, 0.01]);
    }
    s.strand('frame', [[side * 0.132, EYE_Y, z], skull(toon, Math.PI / 2, side * 1.0, 1.04), skull(toon, Math.PI * 0.52, side * 1.6, 1.04)], 0.006, 1);
  }
  s.box('frame', [0, EYE_Y + 0.012, z], [0.055, 0.008, 0.008]);
}

export function sculptHead(toon: Toon): Sculpted {
  const s = new Sculpt();
  const { nose, tilt, brow } = toon.face;
  s.add('skin', shell(toon, 1));
  s.add('skin', new THREE.CylinderGeometry(toon.fem ? 0.056 : 0.07, toon.fem ? 0.066 : 0.085, 0.14, 14), [0, 0.05, -0.02]);
  // nose: bridge, tip and nostrils
  s.strand('skin', [face(toon, 0, 0.04, -0.012), face(toon, 0, -0.015, 0.012 * nose), face(toon, 0, -0.055, 0.03 * nose)], 0.015 * nose, 1.5);
  for (const side of [1, -1]) s.ball('skin', face(toon, side * 0.022 * nose, -0.062, 0.006), [0.018 * nose, 0.015 * nose, 0.018 * nose]);
  // lips
  const mouth = -0.122;
  s.strand('lip', [face(toon, -0.052, mouth, 0.002), face(toon, -0.018, mouth + 0.01, 0.012), face(toon, 0, mouth + 0.004, 0.01), face(toon, 0.018, mouth + 0.01, 0.012), face(toon, 0.052, mouth, 0.002)], toon.fem ? 0.01 : 0.007, 1, 16);
  s.strand('lip', [face(toon, -0.046, mouth - 0.004, 0.002), face(toon, 0, mouth - (toon.fem ? 0.022 : 0.018), 0.012), face(toon, 0.046, mouth - 0.004, 0.002)], toon.fem ? 0.013 : 0.01, 1, 12);
  for (const side of [1, -1]) {
    // upper lid, lower lid and brow
    const lid = (x: number, y: number) => face(toon, side * x, y, 0.012);
    s.strand('skin', [lid(0.038, 0.026), lid(EYE_X, 0.053), lid(0.122, 0.028)], 0.01, 1);
    s.strand(toon.fem ? 'dark' : 'skin', [face(toon, side * 0.04, 0.026, 0.024), face(toon, side * EYE_X, 0.046, 0.028), face(toon, side * 0.124, 0.03, 0.018)], toon.fem ? 0.0055 : 0.004, 1);
    s.strand('skin', [lid(0.042, 0.008), lid(EYE_X, -0.012), lid(0.118, 0.01)], 0.004, 1);
    const hairy = toon.hair === 'none' ? 'beard' : 'hair';
    s.strand(hairy, [face(toon, side * 0.032, 0.084 + tilt * 0.07, 0.014), face(toon, side * 0.088, 0.096, 0.018), face(toon, side * 0.146, 0.08 - tilt * 0.05, 0.006)], 0.012 * brow, 0.45);
    // ear
    const ear: V = [side * R * SX * 0.99, HEAD_Y - 0.01, -0.02];
    s.add('skin', new THREE.TorusGeometry(0.038, 0.014, 8, 18), ear, [1, 1.25, 1], [0, side * 1.25, 0]);
    s.ball('skin', ear, [0.014, 0.038, 0.03]);
    if (toon.fem) s.ball('frame', [side * R * SX * 1.02, HEAD_Y - 0.07, -0.015], [0.012, 0.012, 0.012]);
  }
  hair(s, toon);
  facialHair(s, toon);
  glasses(s, toon);
  return s.done();
}

/** One eye, centered at the origin (its group is scaled to blink). */
export function sculptEye(): Sculpted {
  const s = new Sculpt();
  s.ball('white', [0, 0, 0], [0.038, 0.027, 0.018]);
  s.ball('iris', [0, -0.001, 0.014], [0.019, 0.02, 0.007]);
  s.ball('dark', [0, -0.001, 0.02], [0.01, 0.011, 0.003]);
  s.ball('white', [0.007, 0.008, 0.023], [0.0045, 0.0045, 0.002]);
  return s.done();
}

/* ----------------------------------- body ----------------------------------- */

/** Torso silhouette (radius by height, torso space): waist, chest, shoulders, neck. */
const PROFILE: [number, number][] = [[0.15, 0.02], [0.168, 0.08], [0.172, 0.2], [0.2, 0.34], [0.228, 0.44], [0.215, 0.505], [0.15, 0.548], [0.06, 0.565], [0.001, 0.57]];
const FLAT = 0.76;

function radiusAt(y: number) {
  const i = PROFILE.findIndex(([, py]) => py >= y);
  if (i <= 0) return PROFILE[0][0];
  const [r0, y0] = PROFILE[i - 1];
  const [r1, y1] = PROFILE[i];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
}

/** Point on the torso at height y and angle `a` (0 = front). */
const chest = (y: number, a: number, lift = 1): V => [Math.sin(a) * radiusAt(y) * lift, y, Math.cos(a) * radiusAt(y) * lift * FLAT];

/** A garment layer: the torso silhouette grown by `lift`, open `gap` radians around the front, between two heights. */
function layer(s: Sculpt, m: MatKey, lift: number, gap = 0, y0 = 0.02, y1 = 0.57) {
  const ys = [y0, ...PROFILE.map(([, y]) => y).filter((y) => y > y0 && y < y1), y1];
  const g = new THREE.LatheGeometry(ys.map((y) => new THREE.Vector2(radiusAt(y) * lift, y)), 36, gap, Math.PI * 2 - gap * 2);
  s.add(m, g, [0, 0, 0], [1, 1, FLAT]);
}

/** A line on the garment surface through (height, angle) pairs. */
function seam(s: Sculpt, m: MatKey, at: [number, number][], radius: number, lift: number) {
  s.strand(m, at.map(([y, a]) => chest(y, a, lift)), radius, 1, 14);
}

function buttons(s: Sculpt, m: MatKey, ys: number[], a: number, lift: number) {
  for (const y of ys) s.ball(m, chest(y, a, lift), [0.014, 0.014, 0.008]);
}

function collar(s: Sculpt, m: MatKey) {
  for (const side of [1, -1]) {
    s.strand(m, [[side * 0.015, 0.545, 0.125], [side * 0.075, 0.555, 0.115], [side * 0.1, 0.56, 0.05]], 0.022, 0.8);
    s.box(m, [side * 0.055, 0.515, 0.158], [0.075, 0.045, 0.014], [-0.3, side * 0.3, side * 0.55]);
  }
}

export function sculptTorso(toon: Toon): Sculpted {
  const s = new Sculpt();
  const c = toon.clothes;
  layer(s, 'pants', 1.01, 0, 0.02, 0.09);
  if (c === 'flannel' || c === 'cardigan' || c === 'blazer' || c === 'bomber') {
    // inner shirt with an open outer garment over it
    layer(s, 'outfit2', 1);
    const gap = c === 'bomber' ? 0.3 : c === 'flannel' ? 0.52 : 0.42;
    layer(s, 'outfit', 1.09, gap, c === 'bomber' ? 0.07 : 0.04, 0.54);
    for (const side of [1, -1]) seam(s, c === 'bomber' ? 'white' : 'outfit', [[0.07, side * gap], [0.3, side * gap], [0.45, side * gap * 1.15], [0.535, side * gap * 1.6]], c === 'bomber' ? 0.007 : 0.013, 1.1);
    if (c === 'flannel') {
      collar(s, 'outfit');
      for (const y of [0.12, 0.22, 0.32, 0.42]) layer(s, 'dark', 1.096, gap, y, y + 0.012);
    } else if (c === 'cardigan') {
      collar(s, 'outfit2');
      buttons(s, 'dark', [0.13, 0.22, 0.31], gap + 0.1, 1.1);
    } else if (c === 'blazer') {
      for (const side of [1, -1]) s.box('outfit', chest(0.42, side * 0.45, 1.13), [0.055, 0.2, 0.016], [-0.2, side * 0.45, side * -0.42]);
      seam(s, 'frame', [[0.53, -0.28], [0.47, -0.15], [0.42, 0], [0.47, 0.15], [0.53, 0.28]], 0.004, 1.07);
      buttons(s, 'dark', [0.17], gap + 0.08, 1.11);
    } else {
      layer(s, 'outfit2', 1.11, gap, 0.055, 0.1);
      s.add('outfit2', new THREE.TorusGeometry(0.095, 0.022, 8, 24), [0, 0.55, 0], [1, 0.85, 1], [Math.PI / 2, 0, 0]);
    }
  } else if (c === 'overall') {
    layer(s, 'outfit', 1);
    layer(s, 'outfit2', 1.03, 0, 0.05, 0.17);
    s.box('outfit2', [0, 0.26, 0.142], [0.19, 0.2, 0.014]);
    for (const side of [1, -1]) {
      seam(s, 'outfit2', [[0.34, side * 0.45], [0.47, side * 0.55], [0.54, side * 0.9]], 0.016, 1.04);
      s.ball('frame', [side * 0.077, 0.345, 0.152], [0.018, 0.018, 0.008]);
    }
    s.box('outfit2', [0, 0.27, 0.152], [0.09, 0.07, 0.008]);
    collar(s, 'outfit');
  } else {
    layer(s, 'outfit', 1.02);
    if (c === 'turtleneck') s.add('outfit', new THREE.CylinderGeometry(0.085, 0.1, 0.075, 18, 1, true), [0, 0.575, -0.015]);
    else if (c === 'polo') {
      collar(s, 'outfit2');
      seam(s, 'outfit2', [[0.36, 0], [0.45, 0], [0.52, 0]], 0.012, 1.02);
      buttons(s, 'white', [0.4, 0.46], 0, 1.09);
    } else {
      s.add('outfit2', new THREE.TorusGeometry(0.092, 0.018, 8, 24), [0, 0.545, -0.005], [1, 0.95, 1], [Math.PI / 2 - 0.18, 0, 0]);
      if (c === 'tee') s.add('outfit2', new THREE.TorusGeometry(0.05, 0.012, 8, 24), [0, 0.34, 0.152]);
      else for (const y of [0.09, 0.3]) layer(s, 'outfit2', 1.035, 0, y, y + 0.03);
    }
  }
  return s.done();
}

/** One arm, shoulder pivot at the origin, hand at the wrist. `side` +1 = left. */
export function sculptArm(toon: Toon, side: number): Sculpted {
  const s = new Sculpt();
  const sleeve: MatKey = 'outfit';
  const short = toon.clothes === 'tee' || toon.clothes === 'polo';
  const thick = toon.fem ? 0.052 : 0.062;
  const end = short ? 0.13 : ARM_LEN - 0.045;
  s.strand(sleeve, [[-side * 0.015, -0.005, 0], [side * 0.012, -end / 2, 0], [side * 0.008, -end, 0]], thick, 0.78);
  if (short) s.strand('skin', [[side * 0.008, -0.11, 0], [side * 0.006, -ARM_LEN + 0.03, 0.005]], thick * 0.66, 0.72);
  else s.add(sleeve, new THREE.TorusGeometry(thick * 0.66, 0.014, 8, 16), [side * 0.008, -end, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  s.ball('skin', [side * 0.005, -ARM_LEN, 0.004], [0.034, 0.045, 0.043]);
  for (const [z, len] of [[0.033, 0.05], [0.012, 0.058], [-0.01, 0.055], [-0.03, 0.043]] as const) {
    s.strand('skin', [[side * 0.005, -ARM_LEN - 0.02, z], [0, -ARM_LEN - len, z * 1.05], [-side * 0.016, -ARM_LEN - len - 0.016, z]], 0.012, 0.85, 6);
  }
  s.strand('skin', [[-side * 0.012, -ARM_LEN + 0.008, 0.028], [-side * 0.03, -ARM_LEN - 0.022, 0.052], [-side * 0.034, -ARM_LEN - 0.046, 0.052]], 0.015, 0.8, 6);
  return s.done();
}

/** One leg with its shoe, hip pivot at the origin. */
export function sculptLeg(): Sculpted {
  const s = new Sculpt();
  s.strand('pants', [[0, 0.02, 0], [0, -0.16, 0.004], [0, -0.315, 0]], 0.078, 0.74);
  s.add('pants', new THREE.TorusGeometry(0.052, 0.013, 8, 16), [0, -0.31, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  s.ball('shoes', [0, -0.352, 0.035], [0.074, 0.052, 0.128]);
  s.ball('white', [0, -0.382, 0.035], [0.08, 0.018, 0.138]);
  return s.done();
}
