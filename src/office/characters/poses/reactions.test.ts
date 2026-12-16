import { describe, expect, it } from 'vitest';
import type { AgentState } from '../../../../shared/protocol.ts';
import { ROLE_IDS, type RoleId } from '../../../state/roles.ts';
import { ANTON_DURATION_MS } from '../anton.ts';
import type { Activity } from '../crowd.ts';
import { reactionsDelta } from './reactions.ts';
import type { PoseCtx, PoseDelta } from './types.ts';

const ROT_KEYS = ['legL', 'legR', 'armLx', 'armLz', 'armRx', 'armRz', 'bodyRx', 'bodyRy', 'bodyRz', 'headRx', 'headRy', 'headRz'] as const;
const ALL_KEYS = [...ROT_KEYS, 'bodyY', 'eyes'] as const;
const ANTON_S = ANTON_DURATION_MS / 1000;

const mk = (role: RoleId, state: AgentState, activity: Activity, over: Partial<PoseCtx> = {}): PoseCtx => ({
  role, state, activity, t: 3.7, at: 2, seed: 0.37, animate: true, ...over,
});
const err = (role: RoleId, over: Partial<PoseCtx> = {}) => mk(role, 'error', 'slump', over);

const mag = (d: PoseDelta): number => ALL_KEYS.reduce((s, k) => s + Math.abs(d[k] ?? 0), 0);
const dist = (a: PoseDelta, b: PoseDelta): number => ALL_KEYS.reduce((s, k) => s + Math.abs((a[k] ?? 0) - (b[k] ?? 0)), 0);

const CASES: [AgentState, Activity][] = [
  ['error', 'slump'],
  ['waiting', 'tap'],
  ['done', 'celebrate'],
];
const WITH_PUZZLED: [AgentState, Activity][] = [...CASES, ['unknown', 'puzzled']];

describe('poses/reactions', () => {
  it('returns {} for non-matching state/activity', () => {
    for (const role of ROLE_IDS) {
      expect(reactionsDelta(mk(role, 'working', 'type'))).toEqual({});
      expect(reactionsDelta(mk(role, 'available', 'idle'))).toEqual({});
      expect(reactionsDelta(mk(role, 'done', 'relax'))).toEqual({});
      expect(reactionsDelta(mk(role, 'error', 'idle'))).toEqual({});
      expect(reactionsDelta(mk(role, 'waiting', 'celebrate'))).toEqual({});
    }
  });

  it('every role reacts to error/slump, waiting/tap and done/celebrate', () => {
    for (const role of ROLE_IDS) {
      for (const [state, activity] of CASES) {
        expect(mag(reactionsDelta(mk(role, state, activity))), `${role} ${state}`).toBeGreaterThan(0.2);
      }
    }
  });

  it('puzzled gets a light, non-empty flavor for every role', () => {
    for (const role of ROLE_IDS) expect(mag(reactionsDelta(mk(role, 'unknown', 'puzzled'))), role).toBeGreaterThan(0.05);
  });

  it('qa facepalms, architect looks up, gavin panics with both arms up', () => {
    const qa = reactionsDelta(err('qa', { at: 1 }));
    expect(Math.min(qa.armRx ?? 0, qa.armLx ?? 0)).toBeLessThan(-1);
    expect(qa.headRx ?? 0).toBeGreaterThan(0);
    const arch = reactionsDelta(err('architect', { at: 1 }));
    expect(arch.headRx ?? 0).toBeLessThan(-0.5);
    const gavin = reactionsDelta(err('gavin', { at: 1 }));
    expect(gavin.armLx ?? 0).toBeLessThan(-1);
    expect(gavin.armRx ?? 0).toBeLessThan(-1);
  });

  it('error static poses are pairwise distinct (all 9 roles)', () => {
    const poses = ROLE_IDS.map((r) => reactionsDelta(err(r, { animate: false })));
    for (let i = 0; i < poses.length; i++) {
      for (let j = i + 1; j < poses.length; j++) {
        expect(dist(poses[i], poses[j]), `${ROLE_IDS[i]} vs ${ROLE_IDS[j]}`).toBeGreaterThan(0.4);
      }
    }
  });

  it('waiting and celebrate static poses are distinct for at least 7 roles', () => {
    for (const [state, activity] of CASES.slice(1)) {
      const poses = ROLE_IDS.map((r) => reactionsDelta(mk(r, state, activity, { animate: false })));
      const distinct = poses.filter((p, i) => poses.every((q, j) => i === j || dist(p, q) > 0.3));
      expect(distinct.length, state).toBeGreaterThanOrEqual(7);
    }
  });

  it('error ramps in from near zero (continuity)', () => {
    for (const role of ROLE_IDS) {
      expect(mag(reactionsDelta(err(role, { at: 0 }))), role).toBeLessThan(1e-9);
      const early = mag(reactionsDelta(err(role, { at: 0.1 })));
      const mid = mag(reactionsDelta(err(role, { at: 0.25 })));
      const full = mag(reactionsDelta(err(role, { at: 1 })));
      expect(early).toBeLessThan(full);
      expect(mid).toBeLessThan(full);
    }
  });

  it('decays after the Anton bubble but stays non-zero and distinguishable', () => {
    for (const role of ROLE_IDS) {
      const peak = reactionsDelta(err(role, { t: ANTON_S, at: ANTON_S - 0.01 }));
      const held = reactionsDelta(err(role, { t: 30, at: 30 }));
      expect(mag(held), role).toBeGreaterThan(0.1);
      expect(mag(held), role).toBeLessThan(mag(peak) * 0.8);
    }
    const heldPoses = ROLE_IDS.map((r) => reactionsDelta(err(r, { t: 30, at: 30 })));
    for (let i = 0; i < heldPoses.length; i++) {
      for (let j = i + 1; j < heldPoses.length; j++) expect(dist(heldPoses[i], heldPoses[j])).toBeGreaterThan(0.1);
    }
  });

  it('respects channel bounds across sweeps', () => {
    // Collect violations and assert once: millions of individual expect() calls made this test take ~16 s.
    const bad: string[] = [];
    for (const role of ROLE_IDS) {
      for (const [state, activity] of WITH_PUZZLED) {
        for (const seed of [0, 0.5, 0.99]) {
          for (let i = 0; i < 400; i++) {
            const d = reactionsDelta(mk(role, state, activity, { t: i * 0.05, at: i * 0.025, seed }));
            for (const k of ROT_KEYS) if (Math.abs(d[k] ?? 0) > 1.2 + 1e-9) bad.push(`${role} ${state} ${k}`);
            if (Math.abs(d.bodyY ?? 0) > 0.1 + 1e-9) bad.push(`${role} ${state} bodyY`);
            const e = d.eyes ?? 0;
            if (e < -0.5 || e > 0) bad.push(`${role} ${state} eyes`);
          }
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('has no frame-to-frame jumps larger than 0.2 rad at 60 fps', () => {
    const dt = 1 / 60;
    for (const role of ROLE_IDS) {
      for (const [state, activity] of WITH_PUZZLED) {
        let prev = reactionsDelta(mk(role, state, activity, { t: 0, at: 0 }));
        for (let i = 1; i < 60 * 9; i++) {
          const cur = reactionsDelta(mk(role, state, activity, { t: i * dt, at: i * dt }));
          for (const k of ROT_KEYS) {
            expect(Math.abs((cur[k] ?? 0) - (prev[k] ?? 0)), `${role} ${state} ${k} @${i}`).toBeLessThanOrEqual(0.2);
          }
          prev = cur;
        }
      }
    }
  });

  it('is deterministic', () => {
    for (const role of ROLE_IDS) {
      for (const [state, activity] of CASES) {
        expect(reactionsDelta(mk(role, state, activity))).toEqual(reactionsDelta(mk(role, state, activity)));
      }
    }
  });

  it('is static (no time dependence) when animate is false', () => {
    for (const role of ROLE_IDS) {
      for (const [state, activity] of WITH_PUZZLED) {
        const a = reactionsDelta(mk(role, state, activity, { animate: false, t: 1, at: 0.1, seed: 0.1 }));
        const b = reactionsDelta(mk(role, state, activity, { animate: false, t: 99, at: 40, seed: 0.9 }));
        expect(a, `${role} ${state}`).toEqual(b);
        expect(mag(a)).toBeGreaterThan(0);
      }
    }
  });
});
