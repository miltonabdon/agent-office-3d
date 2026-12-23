// Turns the source Quaternius models (assets-src/models) into the compact files the app serves (public/models).
// Run: node scripts/optimize-models.mjs
//
// Per model: all parts welded into one skinned primitive (a `_SLOT` attribute keeps which part and material
// each vertex came from, so colors are chosen at runtime); finger and pole bones folded into their parents;
// only the clips the app plays, with redundant keyframes removed; 16-bit positions, 8-bit normals, joints and
// weights (KHR_mesh_quantization); GPU-friendly triangle order and EXT_meshopt_compression.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { Matrix4, Matrix3, Vector3, Quaternion } from 'three';
import { MeshoptEncoder } from 'meshoptimizer/encoder';

const MODELS = ['casual', 'hoodie', 'suit'];
const CLIPS = ['Idle_Neutral', 'Walk', 'Wave'];
const FINGER = /^(Index|Middle|Ring|Pinky|Thumb)\d/;
const POLE = /^PT[._]?[LR]/;
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

function readGlb(path) {
  const b = readFileSync(path);
  const n = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  return { json, bin: b.subarray(28 + n) };
}

/** Accessor as a tightly packed typed array. */
function read({ json, bin }, index) {
  const a = json.accessors[index];
  const view = json.bufferViews[a.bufferView];
  const Type = ARRAYS[a.componentType];
  const size = SIZES[a.type];
  const stride = view.byteStride ?? size * Type.BYTES_PER_ELEMENT;
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Type(a.count * size);
  const data = new DataView(bin.buffer, bin.byteOffset);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) out[i * size + c] = data[get](start + i * stride + c * Type.BYTES_PER_ELEMENT, true);
  return out;
}

const localMatrix = (node) =>
  new Matrix4().compose(new Vector3(...(node.translation ?? [0, 0, 0])), new Quaternion(...(node.rotation ?? [0, 0, 0, 1])), new Vector3(...(node.scale ?? [1, 1, 1])));

/** Drops keyframes that linear (or spherical) interpolation of their neighbours already reproduces. */
function reduceKeys(times, values, size, tolerance) {
  const at = (i) => values.subarray(i * size, i * size + size);
  const fits = (from, to) => {
    for (let i = from + 1; i < to; i++) {
      const u = (times[i] - times[from]) / (times[to] - times[from]);
      let guess;
      if (size === 4) guess = new Quaternion(...at(from)).slerp(new Quaternion(...at(to)), u).toArray();
      else guess = [...at(from)].map((v, c) => v + (at(to)[c] - v) * u);
      const sign = size === 4 && guess.reduce((s, v, c) => s + v * at(i)[c], 0) < 0 ? -1 : 1;
      if (guess.some((v, c) => Math.abs(v * sign - at(i)[c]) > tolerance)) return false;
    }
    return true;
  };
  const keep = [0];
  for (let i = 2; i < times.length; i++) if (!fits(keep[keep.length - 1], i)) keep.push(i - 1);
  keep.push(times.length - 1);
  const constant = [...values].every((v, i) => Math.abs(v - values[i % size]) <= tolerance);
  const chosen = constant ? [0] : [...new Set(keep)];
  return { times: Float32Array.from(chosen, (i) => times[i]), values: Float32Array.from(chosen.flatMap((i) => [...at(i)])) };
}

function optimize(name) {
  const source = readGlb(new URL(`../assets-src/models/${name}.glb`, import.meta.url));
  const { json } = source;
  const nodes = json.nodes;
  const parent = new Map();
  nodes.forEach((n, i) => n.children?.forEach((c) => parent.set(c, i)));
  const world = (i) => (parent.has(i) ? world(parent.get(i)).clone().multiply(localMatrix(nodes[i])) : localMatrix(nodes[i]));

  const joints = json.skins[0].joints;
  const removed = new Set(joints.filter((j) => FINGER.test(nodes[j].name) || POLE.test(nodes[j].name)));
  const keptJoints = joints.filter((j) => !removed.has(j));
  const jointFor = (node) => (removed.has(node) ? jointFor(parent.get(node)) : node);

  const idle = json.animations.find((a) => a.name.endsWith('|Idle_Neutral'));
  const idleRotation = (node) => {
    const channel = idle.channels.find((c) => c.target.node === node && c.target.path === 'rotation');
    return channel ? Array.from(read(source, idle.samplers[channel.sampler].output).slice(0, 4)) : nodes[node].rotation;
  };

  // ---- weld every part into one mesh, in world (Y up) bind space -------------------------------
  const slots = [];
  const verts = [];
  const indices = [];
  let reference = null;
  nodes.forEach((node) => {
    if (node.mesh === undefined || node.skin === undefined) return;
    const part = /_(Head|Body|Legs|Pants|Feet)$/.exec(node.name)?.[1]?.replace('Pants', 'Legs');
    if (!part) return; // the backpack and other extras are never shown
    const skin = json.skins[node.skin];
    const ibm = read(source, skin.inverseBindMatrices);
    const bind = world(skin.joints[0]).multiply(new Matrix4().fromArray(ibm, 0));
    reference ??= { bind, ibm, joints: skin.joints };
    const normalMatrix = new Matrix3().getNormalMatrix(bind);
    // Fingers are folded into the wrist, so first curl them as the idle clip holds them.
    const inverse = (at) => new Matrix4().fromArray(ibm, at * 16);
    const curl = skin.joints.map((joint, at) => {
      if (!FINGER.test(nodes[joint].name)) return null;
      const chain = [];
      let walk = joint;
      for (; FINGER.test(nodes[walk].name); walk = parent.get(walk)) chain.unshift(walk);
      const local = chain.reduce((m, node) => m.multiply(localMatrix({ ...nodes[node], rotation: idleRotation(node) })), new Matrix4());
      return inverse(skin.joints.indexOf(walk)).invert().multiply(local).multiply(inverse(at));
    });
    const curled = (pos, nor, jnt, wgt, i) => {
      const p = new Vector3();
      const n = new Vector3();
      for (let k = 0; k < 4; k++) {
        const w = wgt[i * 4 + k];
        if (w <= 0) continue;
        const m = curl[jnt[i * 4 + k]];
        const q = new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        const r = new Vector3(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
        if (m) {
          q.applyMatrix4(m);
          r.applyMatrix3(new Matrix3().getNormalMatrix(m));
        }
        p.addScaledVector(q, w);
        n.addScaledVector(r, w);
      }
      const total = wgt[i * 4] + wgt[i * 4 + 1] + wgt[i * 4 + 2] + wgt[i * 4 + 3];
      return [p.divideScalar(total), n.normalize()];
    };
    for (const prim of json.meshes[node.mesh].primitives) {
      const slot = `${part}/${json.materials[prim.material].name}`;
      if (!slots.includes(slot)) slots.push(slot);
      const pos = read(source, prim.attributes.POSITION);
      const nor = read(source, prim.attributes.NORMAL);
      const jnt = read(source, prim.attributes.JOINTS_0);
      const wgt = read(source, prim.attributes.WEIGHTS_0);
      const base = verts.length;
      for (let i = 0; i < pos.length / 3; i++) {
        const weights = new Map();
        for (let k = 0; k < 4; k++) {
          if (wgt[i * 4 + k] <= 0) continue;
          const joint = keptJoints.indexOf(jointFor(skin.joints[jnt[i * 4 + k]]));
          weights.set(joint, (weights.get(joint) ?? 0) + wgt[i * 4 + k]);
        }
        const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const total = top.reduce((s, [, w]) => s + w, 0);
        const q = top.map(([, w]) => Math.round((w / total) * 255));
        q[0] += 255 - q.reduce((s, w) => s + w, 0);
        const [p, n] = curled(pos, nor, jnt, wgt, i);
        verts.push({
          p: p.applyMatrix4(bind),
          n: n.applyMatrix3(normalMatrix).normalize(),
          j: [0, 1, 2, 3].map((k) => top[k]?.[0] ?? 0),
          w: [0, 1, 2, 3].map((k) => q[k] ?? 0),
          s: slots.indexOf(slot),
        });
      }
      for (const i of read(source, prim.indices)) indices.push(base + i);
    }
  });

  // ---- quantize, weld identical vertices, reorder for the GPU cache and for compression ---------
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = min.clone().negate();
  verts.forEach((v) => (min.min(v.p), max.max(v.p)));
  const center = min.clone().add(max).multiplyScalar(0.5);
  const half = Math.max(max.x - min.x, max.y - min.y, max.z - min.z) / 2;
  const snorm = (v, scale) => Math.round(Math.max(-1, Math.min(1, v)) * scale);
  const unique = new Map();
  const welded = [];
  const remapped = indices.map((i) => {
    const v = verts[i];
    const qp = [snorm((v.p.x - center.x) / half, 32767), snorm((v.p.y - center.y) / half, 32767), snorm((v.p.z - center.z) / half, 32767)];
    const key = [...qp, ...v.n.toArray().map((c) => snorm(c, 127)), ...v.j, ...v.w, v.s].join(',');
    let id = unique.get(key);
    if (id === undefined) {
      id = welded.push({ ...v, qp }) - 1;
      unique.set(key, id);
    }
    return id;
  });
  const order = Uint32Array.from(remapped);
  const [remap, count] = MeshoptEncoder.reorderMesh(order, true, true);
  const sorted = new Array(count);
  welded.forEach((v, i) => remap[i] !== 0xffffffff && (sorted[remap[i]] = v));

  // ---- output -----------------------------------------------------------------------------------
  const out = { asset: { version: '2.0', generator: 'scripts/optimize-models.mjs', copyright: 'Quaternius, CC0 1.0' }, accessors: [], bufferViews: [] };
  const chunks = [];
  let offset = 0;
  let rawOffset = 0;
  const align = (n) => (n + 3) & ~3;
  function accessor(bytes, { count: n, stride, mode = 'ATTRIBUTES', filter, ...rest }) {
    const data = MeshoptEncoder.encodeGltfBuffer(bytes, n, stride, mode, 0);
    out.bufferViews.push({
      buffer: 1,
      byteOffset: rawOffset,
      byteLength: n * stride,
      ...(mode === 'ATTRIBUTES' && stride % 4 === 0 && rest.vertex ? { byteStride: stride } : {}),
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: data.length, byteStride: stride, count: n, mode, ...(filter ? { filter } : {}) } },
    });
    chunks.push(data, new Uint8Array(align(data.length) - data.length));
    offset += align(data.length);
    rawOffset += align(n * stride);
    const { vertex: _, ...extra } = rest;
    return out.accessors.push({ bufferView: out.bufferViews.length - 1, count: n, ...extra }) - 1;
  }
  const bytes = (array) => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);

  const P = new Int16Array(count * 4);
  const Nf = new Float32Array(count * 4);
  const J = new Uint8Array(count * 4);
  const W = new Uint8Array(count * 4);
  const S = new Uint8Array(count * 4);
  sorted.forEach((v, i) => {
    P.set(v.qp, i * 4);
    Nf.set([v.n.x, v.n.y, v.n.z, 0], i * 4);
    J.set(v.j, i * 4);
    W.set(v.w, i * 4);
    S[i * 4] = v.s;
  });
  const bounds = [0, 1, 2].map((c) => sorted.map((v) => v.qp[c]));
  const attributes = {
    POSITION: accessor(bytes(P), { count, stride: 8, vertex: true, componentType: 5122, normalized: true, type: 'VEC3', min: bounds.map((a) => Math.min(...a)), max: bounds.map((a) => Math.max(...a)) }),
    NORMAL: accessor(MeshoptEncoder.encodeFilterOct(Nf, count, 4, 8), { count, stride: 4, vertex: true, filter: 'OCTAHEDRAL', componentType: 5120, normalized: true, type: 'VEC3' }),
    JOINTS_0: accessor(J, { count, stride: 4, vertex: true, componentType: 5121, type: 'VEC4' }),
    WEIGHTS_0: accessor(W, { count, stride: 4, vertex: true, componentType: 5121, normalized: true, type: 'VEC4' }),
    _SLOT: accessor(S, { count, stride: 4, vertex: true, componentType: 5121, type: 'SCALAR' }),
  };
  const index = accessor(bytes(Uint16Array.from(order)), { count: order.length, stride: 2, mode: 'TRIANGLES', componentType: 5123, type: 'SCALAR' });

  // Skeleton without the removed bones; the dequantization is folded into the inverse bind matrices.
  const keepNode = new Set();
  const visit = (i) => {
    if (removed.has(i) || nodes[i].mesh !== undefined) return;
    keepNode.add(i);
    nodes[i].children?.forEach(visit);
  };
  json.scenes[0].nodes.forEach(visit);
  const newIndex = new Map([...keepNode].map((old, i) => [old, i]));
  out.nodes = [...keepNode].map((i) => {
    const { children, mesh: _m, skin: _s, ...node } = nodes[i];
    const kids = children?.filter((c) => newIndex.has(c)).map((c) => newIndex.get(c));
    return { ...node, ...(kids?.length ? { children: kids } : {}) };
  });
  const dequantize = new Matrix4().compose(center, new Quaternion(), new Vector3(half, half, half));
  const toMesh = reference.bind.clone().invert().multiply(dequantize);
  const ibm = new Float32Array(keptJoints.length * 16);
  keptJoints.forEach((node, i) => {
    const at = reference.joints.indexOf(node);
    new Matrix4().fromArray(reference.ibm, at * 16).multiply(toMesh).toArray(ibm, i * 16);
  });
  out.skins = [{ joints: keptJoints.map((j) => newIndex.get(j)), inverseBindMatrices: accessor(bytes(ibm), { count: keptJoints.length, stride: 64, componentType: 5126, type: 'MAT4' }) }];
  out.materials = [{ name: 'Painted', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.75 } }];
  out.meshes = [{ name: 'Character', primitives: [{ attributes, indices: index, material: 0 }] }];
  const meshNode = out.nodes.push({ name: 'Character', mesh: 0, skin: 0, extras: { slots } }) - 1;
  out.scenes = [{ nodes: [...json.scenes[0].nodes.filter((n) => newIndex.has(n)).map((n) => newIndex.get(n)), meshNode] }];
  out.scene = 0;

  // Animations.
  const timeCache = new Map();
  const timeAccessor = (times) => {
    const key = times.join(',');
    if (!timeCache.has(key)) timeCache.set(key, accessor(bytes(times), { count: times.length, stride: 4, componentType: 5126, type: 'SCALAR', min: [times[0]], max: [times[times.length - 1]] }));
    return timeCache.get(key);
  };
  out.animations = CLIPS.map((clip) => {
    const anim = json.animations.find((a) => a.name.endsWith(`|${clip}`));
    const channels = [];
    const samplers = [];
    for (const channel of anim.channels) {
      const node = channel.target.node;
      const path = channel.target.path;
      if (!newIndex.has(node) || path === 'weights') continue;
      const sampler = anim.samplers[channel.sampler];
      if ((sampler.interpolation ?? 'LINEAR') === 'CUBICSPLINE') throw new Error('cubic splines are not handled');
      const size = path === 'rotation' ? 4 : 3;
      const track = reduceKeys(read(source, sampler.input), Float32Array.from(read(source, sampler.output)), size, path === 'rotation' ? 0.0012 : 0.00002);
      // A channel that never leaves the rest pose adds mixer work and changes nothing.
      const rest = nodes[node][path] ?? (path === 'scale' ? [1, 1, 1] : path === 'rotation' ? [0, 0, 0, 1] : [0, 0, 0]);
      if (track.times.length === 1 && rest.every((v, c) => Math.abs(v - track.values[c]) < (path === 'rotation' ? 0.0012 : 0.00002))) continue;
      const n = track.times.length;
      const output =
        path === 'rotation'
          ? accessor(MeshoptEncoder.encodeFilterQuat(track.values, n, 8, 14), { count: n, stride: 8, filter: 'QUATERNION', componentType: 5122, normalized: true, type: 'VEC4' })
          : accessor(MeshoptEncoder.encodeFilterExp(track.values, n, 12, 16, 'SharedVector'), { count: n, stride: 12, filter: 'EXPONENTIAL', componentType: 5126, type: 'VEC3' });
      samplers.push({ input: timeAccessor(track.times), output, interpolation: sampler.interpolation ?? 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node: newIndex.get(node), path } });
    }
    return { name: clip, channels, samplers };
  });

  out.buffers = [{ byteLength: offset }, { byteLength: rawOffset, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  out.extensionsUsed = ['KHR_mesh_quantization', 'EXT_meshopt_compression'];
  out.extensionsRequired = ['KHR_mesh_quantization', 'EXT_meshopt_compression'];

  let text = Buffer.from(JSON.stringify(out));
  text = Buffer.concat([text, Buffer.alloc(align(text.length) - text.length, 0x20)]);
  const binary = Buffer.concat(chunks);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + text.length + binary.length, 8);
  header.writeUInt32LE(text.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binary.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  const target = new URL(`../public/models/${name}.glb`, import.meta.url);
  writeFileSync(target, Buffer.concat([header, text, binHeader, binary]));
  const before = statSync(new URL(`../assets-src/models/${name}.glb`, import.meta.url)).size;
  const after = statSync(target).size;
  console.log(`${name}: ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB, ${verts.length} -> ${count} vertices, ${joints.length} -> ${keptJoints.length} bones`);
}

await MeshoptEncoder.ready;
MODELS.forEach(optimize);
