// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder as WasmDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ROLE_IDS, type RoleId } from '../src/state/roles.ts';
import { expressionOf } from '../src/office/characters/parts/expression.ts';
import { acquireGeometry, buildGeometry, characterMaterial, dress, readBase, releaseGeometry } from '../src/office/characters/cast/build.ts';
import { COSTUMES, type ModelName } from '../src/office/characters/cast/costumes.ts';
import { MeshoptDecoder } from '../src/vendor/meshoptDecoder.js';

const models = {} as Record<ModelName, GLTF>;
const file = (name: ModelName) => readFileSync(resolve(import.meta.dirname, `../public/models/${name}.glb`));

beforeAll(async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as unknown as typeof WasmDecoder);
  for (const name of ['casual', 'hoodie', 'suit'] as const) {
    const bytes = file(name);
    models[name] = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, '');
  }
});

const geometryFor = (role: RoleId, state: 'available' | 'error' = 'available') =>
  buildGeometry(readBase(models[COSTUMES[role].model].scene), COSTUMES[role], expressionOf(role, state));

describe('compressed models', () => {
  it('stay small and keep only the clips the app plays', () => {
    for (const name of ['casual', 'hoodie', 'suit'] as const) {
      expect(file(name).byteLength).toBeLessThan(200 * 1024);
      expect(models[name].animations.map((a) => a.name)).toEqual(['Idle_Neutral', 'Walk', 'Wave']);
    }
  });

  it('decode to an upright figure of human size', () => {
    const base = readBase(models.casual.scene);
    const box = new THREE.Box3().setFromPoints(base.verts.map((v) => v.p));
    const size = box.getSize(new THREE.Vector3());
    expect(size.y).toBeGreaterThan(1.4);
    expect(size.y).toBeLessThan(2.3);
    expect(size.y).toBeGreaterThan(size.z * 2);
  });
});

describe('the JavaScript decoder the app ships', () => {
  // The service's CSP blocks WebAssembly, so the app cannot use the usual decoder; both must agree.
  // Rotations may round differently by 1 part in 32767 (about 0.004 degrees).
  it('decodes every buffer like the WebAssembly one', async () => {
    await WasmDecoder.ready;
    for (const name of ['casual', 'hoodie', 'suit'] as const) {
      const bytes = file(name);
      const jsonLength = bytes.readUInt32LE(12);
      const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
      const bin = bytes.subarray(20 + jsonLength + 8);
      const views = gltf.bufferViews.flatMap((view: { extensions?: Record<string, never> }) => view.extensions?.EXT_meshopt_compression ?? []);
      expect(views.length).toBeGreaterThan(0);
      for (const v of views) {
        const source = new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
        const wasm = new Uint8Array(v.count * v.byteStride);
        WasmDecoder.decodeGltfBuffer(wasm, v.count, v.byteStride, source, v.mode, v.filter);
        const js = await MeshoptDecoder.decodeGltfBufferAsync(v.count, v.byteStride, source, v.mode, v.filter);
        const label = `${name} ${v.mode} ${v.filter}`;
        if (v.filter !== 'QUATERNION') {
          expect(Buffer.from(js).equals(Buffer.from(wasm)), label).toBe(true);
          continue;
        }
        const a = new Int16Array(js.buffer);
        const b = new Int16Array(wasm.buffer);
        expect(Math.max(...a.map((value, i) => Math.abs(value - b[i]))), label).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('costumes', () => {
  it('give every role its own silhouette and colors', () => {
    const signatures = ROLE_IDS.map((role) => {
      const g = geometryFor(role);
      return `${g.getAttribute('position').count}:${Array.from(g.getAttribute('color').array).reduce((a, b) => a + b, 0)}`;
    });
    expect(new Set(signatures).size).toBe(ROLE_IDS.length);
  });

  it('merge into one valid skinned geometry within a triangle budget', () => {
    for (const role of ROLE_IDS) {
      const g = geometryFor(role);
      const vertices = g.getAttribute('position').count;
      expect(g.index!.count / 3).toBeLessThan(10_000);
      expect(Math.max(...(g.index!.array as Uint16Array))).toBeLessThan(vertices);
      const weights = g.getAttribute('skinWeight');
      for (let i = 0; i < vertices; i += 97) expect(weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i)).toBeCloseTo(1, 1);
      expect([...(g.getAttribute('position').array as Float32Array)].every(Number.isFinite)).toBe(true);
    }
  });

  it('change the face with the state without touching the rest', () => {
    const calm = geometryFor('dev', 'available');
    const upset = geometryFor('dev', 'error');
    expect([...upset.getAttribute('position').array]).not.toEqual([...calm.getAttribute('position').array]);
    expect([...upset.getAttribute('position').array.slice(0, 9000)]).toEqual([...calm.getAttribute('position').array.slice(0, 9000)]);
  });

  it('goes onto a clone of the model, bound to its own bones', () => {
    const gltf = models.hoodie;
    const scene = clone(gltf.scene);
    const material = characterMaterial();
    const mesh = dress(scene, readBase(gltf.scene), geometryFor('dev'), material);
    expect(mesh.material).toBe(material);
    expect(mesh.skeleton.bones).toHaveLength(22);
    expect(mesh.skeleton.bones[0].parent).not.toBeNull();
  });
});

describe('geometry cache', () => {
  it('shares one geometry per key and disposes old unused ones', () => {
    const disposed: string[] = [];
    const make = (key: string) => () => {
      const g = new THREE.BufferGeometry();
      g.addEventListener('dispose', () => disposed.push(key));
      return g;
    };
    const first = acquireGeometry('k0', make('k0'));
    expect(acquireGeometry('k0', make('k0'))).toBe(first);
    releaseGeometry('k0');
    releaseGeometry('k0');
    expect(disposed).toEqual([]);
    for (let i = 1; i < 10; i++) {
      acquireGeometry(`k${i}`, make(`k${i}`));
      releaseGeometry(`k${i}`);
    }
    expect(disposed).toContain('k0');
    expect(disposed).not.toContain('k9');
  });
});
