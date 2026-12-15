import { describe, expect, it } from 'vitest';
import { addDelta, archetypeDelta, neutralPose, type Pose, type PoseCtx } from './index.ts';

const ctx: PoseCtx = { role: 'dev', activity: 'idle', state: 'available', t: 1, at: 1, seed: 0.3, animate: true };

describe('poses/index', () => {
  it('archetypeDelta is deterministic', () => {
    expect(archetypeDelta(ctx)).toEqual(archetypeDelta({ ...ctx }));
  });
  it('addDelta adds scaled offsets and clamps eyes', () => {
    const q = neutralPose({} as Pose);
    addDelta(q, { armLx: 1, eyes: -5 }, 0.5);
    expect(q.armLx).toBeCloseTo(0.5);
    expect(q.eyes).toBe(0);
  });
});
