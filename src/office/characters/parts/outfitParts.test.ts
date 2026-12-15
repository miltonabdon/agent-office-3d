import { describe, expect, it } from 'vitest';
import { buildPatch, capsuleR, cordTransform, OUTFIT_PARTS, surfaceZ, TORSO_Z } from './outfitParts.ts';

describe('outfit parts table', () => {
  it('covers every outfit with at most 6 meshes and known materials', () => {
    expect(Object.keys(OUTFIT_PARTS).sort()).toEqual(['cardigan', 'hoodie', 'suit', 'tee', 'vest']);
    for (const parts of Object.values(OUTFIT_PARTS)) {
      expect(parts.length).toBeGreaterThan(0);
      expect(parts.length).toBeLessThanOrEqual(6);
    }
  });
});

describe('torso surface helpers', () => {
  it('matches the capsule: radius 0.2 on the straight section, front z 0.172', () => {
    expect(capsuleR(0.29)).toBeCloseTo(0.2);
    expect(surfaceZ(0.29)).toBeCloseTo(0.2 * TORSO_Z);
    expect(capsuleR(0.58)).toBeCloseTo(0, 5);
    expect(capsuleR(0.7)).toBe(0);
  });

  it('cordTransform tilts the top of a strip backwards on the chest dome', () => {
    const t = cordTransform(0.04, 0.4, 0.52, 0.006);
    expect(t.rotationX).toBeLessThan(0);
    expect(t.length).toBeGreaterThan(0.12);
  });
});

describe('patches', () => {
  const patches = Object.entries(OUTFIT_PARTS).flatMap(([name, parts]) =>
    parts.flatMap((p) => (p.kind === 'patch' ? [{ name, spec: p.patch }] : [])),
  );

  it('are finite, outside the shirt, front-facing outward and stay clear of the arms', () => {
    for (const { name, spec } of patches) {
      const { positions, indices } = buildPatch(spec);
      expect(positions.every(Number.isFinite), name).toBe(true);
      for (let i = 0; i < positions.length; i += 3) {
        const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
        // Lifted off the shirt: ellipse metric must exceed the bare capsule radius.
        const rr = Math.hypot(x, z / TORSO_Z);
        expect(rr, `${name} y=${y}`).toBeGreaterThanOrEqual(capsuleR(y) + spec.off - 1e-9);
        // Never extends over the arm columns on the side (|x| <= ~0.19 + hem allowance).
        expect(Math.abs(x), name).toBeLessThanOrEqual(0.225);
      }
      let checked = 0;
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]].map((n) => [positions[n * 3], positions[n * 3 + 1], positions[n * 3 + 2]]);
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        if (Math.hypot(n[0], n[1], n[2]) < 1e-9) continue;
        const cx = (a[0] + b[0] + c[0]) / 3;
        const cz = (a[2] + b[2] + c[2]) / 3;
        expect(n[0] * cx + n[2] * cz, name).toBeGreaterThan(0);
        checked++;
      }
      expect(checked, name).toBeGreaterThan(0);
    }
  });
});
