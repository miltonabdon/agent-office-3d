/**
 * Shared types for archetype poses (T2). Pure data: no React, no three.js.
 * A "delta" is an additive offset layered on top of the base activity pose (`Q` in Character.tsx),
 * so archetype flavor never replaces the base animation, it only tints it.
 */
import type { AgentState } from '../../../../shared/protocol.ts';
import type { RoleId } from '../../../state/roles.ts';
import type { Activity } from '../crowd.ts';

/** Reusable pose record (allocation-free blending). Angles in radians, `bodyY` in metres. */
export interface Pose {
  legL: number;
  legR: number;
  armLx: number;
  armLz: number;
  armRx: number;
  armRz: number;
  bodyY: number;
  bodyRx: number;
  bodyRy: number;
  bodyRz: number;
  headRx: number;
  headRy: number;
  headRz: number;
  /** Eye openness multiplier (1 = open, 0 = closed). */
  eyes: number;
}

/** Additive offsets. Missing keys mean 0. For `eyes` the value is added, then clamped to 0..1 on apply. */
export type PoseDelta = Partial<Pose>;

/** Everything a delta function may look at. */
export interface PoseCtx {
  role: RoleId;
  activity: Activity;
  state: AgentState;
  /** Free-running animation clock (seconds, already scaled by animation speed). */
  t: number;
  /** Seconds since the current activity started (`AgentSim.activityTime`). */
  at: number;
  /** Per-agent deterministic seed in 0..1 (`AgentSim.seed`), for phase offsets. */
  seed: number;
  /** False when animations are off (reduced motion): functions must return static, non-oscillating offsets. */
  animate: boolean;
}

export type DeltaFn = (ctx: PoseCtx) => PoseDelta;

export function neutralPose(p: Pose): Pose {
  p.legL = p.legR = 0;
  p.armLx = p.armRx = 0;
  p.armLz = 0.08;
  p.armRz = -0.08;
  p.bodyY = p.bodyRx = p.bodyRy = p.bodyRz = 0;
  p.headRx = p.headRy = p.headRz = 0;
  p.eyes = 1;
  return p;
}
