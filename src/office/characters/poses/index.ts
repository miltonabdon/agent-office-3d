/**
 * Archetype poses (T2): pure layer that tints the base activity pose per role.
 * `archetypeDelta` sums the three concern modules; Character.tsx adds the result to its pose `Q`.
 * Keep every function here pure and deterministic (no Math.random, no Date.now): the same ctx gives the same delta.
 */
import { idleDelta } from './idle.ts';
import { reactionsDelta } from './reactions.ts';
import type { Pose, PoseCtx, PoseDelta } from './types.ts';
import { workDelta } from './work.ts';

export * from './types.ts';

const KEYS: readonly (keyof Pose)[] = ['legL', 'legR', 'armLx', 'armLz', 'armRx', 'armRz', 'bodyY', 'bodyRx', 'bodyRy', 'bodyRz', 'headRx', 'headRy', 'headRz', 'eyes'];

/** Sums idle + work + reactions for one agent. */
export function archetypeDelta(ctx: PoseCtx): PoseDelta {
  const out: PoseDelta = {};
  for (const d of [idleDelta(ctx), workDelta(ctx), reactionsDelta(ctx)]) {
    for (const k of KEYS) {
      const v = d[k];
      if (v !== undefined) out[k] = (out[k] ?? 0) + v;
    }
  }
  return out;
}

/** Adds `d` (scaled by `k`) into `q`. `eyes` is clamped to 0..1. Mutates and returns `q`. */
export function addDelta(q: Pose, d: PoseDelta, k = 1): Pose {
  for (const key of KEYS) {
    const v = d[key];
    if (v !== undefined) q[key] += v * k;
  }
  q.eyes = Math.min(1, Math.max(0, q.eyes));
  return q;
}
