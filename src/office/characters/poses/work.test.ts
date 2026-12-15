import { describe, expect, it } from 'vitest';
import { ROLE_IDS, type RoleId } from '../../../state/roles.ts';
import type { Activity } from '../crowd.ts';
import type { Pose, PoseCtx } from './types.ts';
import { workDelta } from './work.ts';

const base = (over: Partial<PoseCtx> = {}): PoseCtx => ({ role: 'dev', activity: 'type', state: 'working', t: 1, at: 1, seed: 0.3, animate: true, ...over });

const KEYS: (keyof Pose)[] = ['legL', 'legR', 'armLx', 'armLz', 'armRx', 'armRz', 'bodyY', 'bodyRx', 'bodyRy', 'bodyRz', 'headRx', 'headRy', 'headRz', 'eyes'];
const ROT: (keyof Pose)[] = ['armLx', 'armLz', 'armRx', 'armRz', 'bodyRx', 'bodyRy', 'bodyRz', 'headRx', 'headRy', 'headRz'];
const DT = 1 / 60;

function sweep(role: RoleId, seed: number, from = 0, to = 60, animate = true) {
  const out: { t: number; d: ReturnType<typeof workDelta> }[] = [];
  for (let t = from; t <= to; t += DT) out.push({ t, d: workDelta(base({ role, seed, t, animate })) });
  return out;
}

const range = (xs: number[]) => Math.max(...xs) - Math.min(...xs);

describe('workDelta', () => {
  it('returns {} outside working typing activities', () => {
    for (const role of ROLE_IDS) {
      for (const activity of ['idle', 'tap', 'read', 'mug', 'puzzled'] as Activity[]) {
        expect(workDelta(base({ role, activity }))).toEqual({});
      }
      for (const state of ['available', 'waiting', 'done', 'error', 'disconnected', 'unknown'] as const) {
        expect(workDelta(base({ role, state }))).toEqual({});
      }
    }
  });

  it('gives all 9 roles a non-empty delta for type and laptop', () => {
    expect(ROLE_IDS).toHaveLength(9);
    for (const role of ROLE_IDS) {
      for (const activity of ['type', 'laptop'] as Activity[]) {
        expect(Object.keys(workDelta(base({ role, activity }))).length).toBeGreaterThan(0);
      }
    }
  });

  it('devops hammers harder than dev (arm oscillation amplitude)', () => {
    const amp = (role: RoleId) => range(sweep(role, 0.3, 0, 30).map((s) => s.d.armLx ?? 0));
    expect(amp('devops')).toBeGreaterThan(amp('dev'));
    expect(amp('devops')).toBeGreaterThan(0.2);
  });

  it('architect raises an arm clearly, smoothly', () => {
    for (const seed of [0, 0.3, 0.77, 1]) {
      const s = sweep('architect', seed, 0, 40);
      expect(Math.min(...s.map((x) => x.d.armRx ?? 0))).toBeLessThan(-0.6);
      let worst = 0;
      for (let i = 1; i < s.length; i++) for (const k of ROT) worst = Math.max(worst, Math.abs((s[i].d[k] ?? 0) - (s[i - 1].d[k] ?? 0)));
      expect(worst).toBeLessThan(0.25);
    }
  });

  it('architect gesture recurs every 6-8 s and is mostly at rest', () => {
    const s = sweep('architect', 0.3, 0, 60);
    const up = s.map((x) => (x.d.armRx ?? 0) < -0.5);
    let starts = 0;
    for (let i = 1; i < up.length; i++) if (up[i] && !up[i - 1]) starts++;
    expect(starts).toBeGreaterThanOrEqual(7);
    expect(starts).toBeLessThanOrEqual(10);
    expect(up.filter(Boolean).length / up.length).toBeLessThan(0.3);
  });

  it('every role is continuous frame to frame', () => {
    for (const role of ROLE_IDS) {
      const s = sweep(role, 0.62, 0, 30);
      let worst = 0;
      for (let i = 1; i < s.length; i++) {
        for (const k of KEYS) worst = Math.max(worst, Math.abs((s[i].d[k] ?? 0) - (s[i - 1].d[k] ?? 0)));
      }
      expect(worst, role).toBeLessThan(0.25);
    }
  });

  it('respects channel bounds', () => {
    for (const role of ROLE_IDS) {
      for (const animate of [true, false]) {
        for (const seed of [0, 0.5, 1]) {
          let rot = 0;
          let bodyY = 0;
          let eyesMin = 0;
          let eyesMax = -1;
          let legs = 0;
          for (const { d } of sweep(role, seed, 0, 20, animate)) {
            for (const k of ROT) rot = Math.max(rot, Math.abs(d[k] ?? 0));
            bodyY = Math.max(bodyY, Math.abs(d.bodyY ?? 0));
            eyesMin = Math.min(eyesMin, d.eyes ?? 0);
            eyesMax = Math.max(eyesMax, d.eyes ?? 0);
            legs = Math.max(legs, Math.abs(d.legL ?? 0), Math.abs(d.legR ?? 0));
          }
          const tag = `${role} animate=${animate} seed=${seed}`;
          expect(rot, tag).toBeLessThanOrEqual(0.9);
          expect(bodyY, tag).toBeLessThanOrEqual(0.05);
          expect(eyesMin, tag).toBeGreaterThanOrEqual(-0.2);
          expect(eyesMax, tag).toBeLessThanOrEqual(0);
          expect(legs, tag).toBe(0);
        }
      }
    }
  });

  it('keeps static posture within +-0.4 rad', () => {
    for (const role of ROLE_IDS) {
      const d = workDelta(base({ role, animate: false }));
      for (const k of ROT) expect(Math.abs(d[k] ?? 0), `${role}.${k}`).toBeLessThanOrEqual(0.4);
    }
  });

  it('is deterministic', () => {
    for (const role of ROLE_IDS) {
      const c = base({ role, t: 12.345, seed: 0.41 });
      expect(workDelta(c)).toEqual(workDelta({ ...c }));
    }
  });

  it('is static (time independent) when animate is false', () => {
    for (const role of ROLE_IDS) {
      const a = workDelta(base({ role, animate: false, t: 0 }));
      const b = workDelta(base({ role, animate: false, t: 3.7 }));
      const c = workDelta(base({ role, animate: false, t: 41.2 }));
      expect(b).toEqual(a);
      expect(c).toEqual(a);
      expect(Object.keys(a).length).toBeGreaterThan(0);
    }
  });

  it('differs between roles (distinct postures)', () => {
    const seen = new Set(ROLE_IDS.map((role) => JSON.stringify(workDelta(base({ role, animate: false })))));
    expect(seen.size).toBe(ROLE_IDS.length);
  });
});
