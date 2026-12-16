import { describe, expect, it } from 'vitest';
import { ROLE_IDS, type RoleId } from '../../../state/roles.ts';
import type { Activity } from '../crowd.ts';
import { idleDelta } from './idle.ts';
import type { Pose, PoseCtx, PoseDelta } from './types.ts';

const KEYS: readonly (keyof Pose)[] = ['legL', 'legR', 'armLx', 'armLz', 'armRx', 'armRz', 'bodyY', 'bodyRx', 'bodyRy', 'bodyRz', 'headRx', 'headRy', 'headRz', 'eyes'];
const CALM: readonly Activity[] = ['idle', 'look', 'relax'];

function ctx(role: RoleId, over: Partial<PoseCtx> = {}): PoseCtx {
  return { role, activity: 'idle', state: 'available', t: 3.7, at: 2, seed: 0.42, animate: true, ...over };
}

function sig(d: PoseDelta): string {
  return KEYS.map((k) => (d[k] ?? 0).toFixed(4)).join(',');
}

describe('poses/idle', () => {
  it('returns {} for non-idle activities', () => {
    for (const activity of ['type', 'laptop', 'tap', 'puzzled', 'celebrate', 'slump', 'eat', 'mug', 'drink', 'read', 'play', 'vr', 'meditate'] as Activity[]) {
      for (const role of ROLE_IDS) expect(idleDelta(ctx(role, { activity }))).toEqual({});
    }
  });

  it('gives every role a non-empty delta for idle, look and relax', () => {
    for (const role of ROLE_IDS) {
      for (const activity of CALM) {
        const d = idleDelta(ctx(role, { activity }));
        expect(Object.values(d).some((v) => v !== undefined && v !== 0)).toBe(true);
      }
    }
  });

  it('has at least 7 roles with pairwise-distinct static postures', () => {
    const sigs = new Map<string, RoleId>();
    for (const role of ROLE_IDS) sigs.set(sig(idleDelta(ctx(role, { animate: false }))), role);
    expect(sigs.size).toBeGreaterThanOrEqual(7);
  });

  it('keeps every channel within bounds over a sweep of t, seeds and calm activities', () => {
    // Collect violations and assert once (thousands of expect() calls made this test take ~20 s).
    const bad: string[] = [];
    for (const role of ROLE_IDS) {
      for (const activity of CALM) {
        for (let i = 0; i < 400; i++) {
          const d = idleDelta(ctx(role, { activity, t: i * 0.37, seed: (i % 10) / 10 }));
          for (const k of KEYS) {
            const v = d[k];
            if (v === undefined) continue;
            const ok = !Number.isFinite(v)
              ? false
              : k === 'bodyY'
                ? Math.abs(v) <= 0.05
                : k === 'eyes'
                  ? v >= -0.3 && v <= 0
                  : Math.abs(v) <= 0.6;
            if (!ok) bad.push(`${role} ${activity} ${k}`);
          }
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('is deterministic', () => {
    for (const role of ROLE_IDS) {
      for (const activity of CALM) {
        expect(idleDelta(ctx(role, { activity }))).toEqual(idleDelta(ctx(role, { activity })));
      }
    }
  });

  it('is static when animate is false (same result for any t)', () => {
    for (const role of ROLE_IDS) {
      for (const activity of CALM) {
        const a = idleDelta(ctx(role, { activity, animate: false, t: 0 }));
        for (const t of [0.5, 1.3, 7.9, 42.1]) expect(idleDelta(ctx(role, { activity, animate: false, t }))).toEqual(a);
      }
    }
  });

  it('actually moves when animated', () => {
    for (const role of ROLE_IDS) {
      const seen = new Set<string>();
      for (let i = 0; i < 40; i++) seen.add(sig(idleDelta(ctx(role, { t: i * 0.5 }))));
      expect(seen.size).toBeGreaterThan(1);
    }
  });

  it('keeps relax subtle: no arm channels and smaller than the idle posture', () => {
    for (const role of ROLE_IDS) {
      const r = idleDelta(ctx(role, { activity: 'relax', animate: false }));
      expect(r.armLx).toBeUndefined();
      expect(r.armRx).toBeUndefined();
      expect(r.armLz).toBeUndefined();
      expect(r.armRz).toBeUndefined();
      const i = idleDelta(ctx(role, { activity: 'idle', animate: false }));
      expect(Math.abs(r.bodyRx ?? 0)).toBeLessThanOrEqual(Math.abs(i.bodyRx ?? 0) + 1e-9);
      expect(Math.abs(r.headRx ?? 0)).toBeLessThanOrEqual(Math.abs(i.headRx ?? 0) + 1e-9);
    }
  });
});
