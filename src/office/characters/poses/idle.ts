/**
 * T2.2: idle posture + micro-movements per archetype. Applies to the calm activities 'idle', 'look' and
 * 'relax'; every other activity returns {} (work.ts / reactions.ts own those).
 *
 * The result is an additive delta over the base pose `Q` of Character.tsx. Sign conventions: armLx/armRx
 * negative = arm raised forward; armLz positive = left arm out sideways (negative = inward / across the
 * chest); armRz negative = right arm out sideways (positive = inward); bodyRx/headRx positive = lean/look
 * down; bodyRz = sideways tilt.
 *
 * Role       | Archetype  | Static posture                                  | Micro-movement
 * -----------|------------|-------------------------------------------------|----------------------------------------
 * dev        | Founder    | hunched, head dipped, hands near hoodie pocket  | restless weight shift, quick head flicks
 * qa         | Skeptic    | arms crossed over chest, squint, head cocked    | slow head tilt back and forth
 * architect  | Guru       | chest open, head up, arms relaxed and open      | slow calm sway, slow body turn
 * designer   | Optimist   | light, hands slightly out, head up              | bouncy sway, swinging arms, head wobble
 * devops     | Night owl  | slumped, head low, heavy eyelids                | slow drift, sleepy head nods
 * pm         | Organizer  | upright, arms slightly forward (clipboard)      | tiny head turns as if scanning the room
 * security   | Lurker     | hunched, head low, hands tucked, narrowed eyes  | quick, small, sharp glances
 * analyst    | Numbers    | very upright, arms tight to the sides           | almost still, small precise nods
 * gavin      | Executive  | chest out, chin up, hands behind the back       | slow, imposing turns of body and head
 *
 * 'look' keeps the base head sweep; its arm base (arms swung back) is first normalised to the 'idle' arm
 * base so the role's hands read the same. 'relax' (hands behind head) only gets a faint, scaled-down tint:
 * no arm channels, ~30% of the posture, ~50% of the motion.
 *
 * Contract: pure and deterministic (no randomness, no clock), cheap (one small object per call).
 * `ctx.t` drives oscillation, `ctx.seed` (0..1) offsets its phase. With `animate: false` only the static
 * offsets are returned. Every rotation channel stays within ±0.6 rad, bodyY within ±0.05 m, eyes in -0.3..0.
 */
import type { RoleId } from '../../../state/roles.ts';
import type { Pose, PoseCtx, PoseDelta } from './types.ts';

const TAU = Math.PI * 2;
const ROT_LIM = 0.6;
const BODY_Y_LIM = 0.05;
const EYES_MIN = -0.3;
/** Share of the static posture kept while relaxing (hands behind head). */
const RELAX_POSE = 0.3;
/** Share of the oscillation kept while relaxing. */
const RELAX_MOTION = 0.5;

const KEYS: readonly (keyof Pose)[] = ['legL', 'legR', 'armLx', 'armLz', 'armRx', 'armRz', 'bodyY', 'bodyRx', 'bodyRy', 'bodyRz', 'headRx', 'headRy', 'headRz', 'eyes'];

/** `m * sin(t * f + phase)`: `m` is 0 when animations are off, which freezes every oscillator at exactly 0. */
function sw(m: number, t: number, f: number, phase: number): number {
  return m * Math.sin(t * f + phase);
}

/** Sharpened wave in -1..1: mostly near 0 with quick peaks (glances, flicks). Cube keeps the sign. */
function sharp(m: number, t: number, f: number, phase: number): number {
  const s = Math.sin(t * f + phase);
  return m * s * s * s;
}

/** Short one-sided pulse in 0..1 (nods): rises and falls once per period, flat otherwise. */
function pulse(m: number, t: number, f: number, phase: number): number {
  const s = Math.max(0, Math.sin(t * f + phase));
  const s2 = s * s;
  return m * s2 * s2 * s2;
}

function clampTo(v: number, lo: number, hi: number): number {
  // `+ 0` normalises -0 so static results compare equal regardless of t.
  return Math.max(lo, Math.min(hi, v)) + 0;
}

/**
 * @param t     animation clock (already scaled)
 * @param p     per-agent phase offset in radians
 * @param m     1 when animating, 0 for static offsets only
 */
function roleDelta(role: RoleId, t: number, p: number, m: number): PoseDelta {
  switch (role) {
    case 'dev': {
      // Founder: hunched, restless. Weight shifts from foot to foot, head flicks, hands drift to the pocket.
      const shift = sw(m, t, 1.7, p);
      return {
        bodyRx: 0.1,
        headRx: 0.1 + sw(m, t, 0.9, p) * 0.03,
        headRy: sharp(m, t, 2.3, p + 1) * 0.1,
        armLx: -0.3 + sw(m, t, 2.1, p) * 0.04,
        armRx: -0.3 + sw(m, t, 2.1, p + 2) * 0.04,
        armLz: -0.15,
        armRz: 0.15,
        bodyRz: shift * 0.05,
        legL: shift * 0.06,
        legR: -shift * 0.06,
        bodyY: -0.01,
      };
    }
    case 'qa': {
      // Skeptic: arms folded across the chest, one eyebrow raised (squint), head slowly cocking to either side.
      return {
        armLx: -0.6,
        armRx: -0.6,
        armLz: -0.35,
        armRz: 0.35,
        bodyRx: -0.03,
        headRz: 0.1 + sw(m, t, 0.5, p) * 0.12,
        headRx: 0.03,
        headRy: sw(m, t, 0.3, p + 1) * 0.05,
        eyes: -0.12,
      };
    }
    case 'architect': {
      // Guru: open chest, chin slightly up, arms open and loose, slow breathing sway.
      return {
        bodyRx: -0.08,
        headRx: -0.12,
        armLx: 0.1,
        armRx: 0.1,
        armLz: 0.12,
        armRz: -0.12,
        bodyRz: sw(m, t, 0.5, p) * 0.04,
        bodyRy: sw(m, t, 0.35, p + 1) * 0.06,
        headRz: sw(m, t, 0.5, p + 2) * 0.03,
        bodyY: 0.005 + sw(m, t, 0.9, p) * 0.006,
        eyes: -0.06,
      };
    }
    case 'designer': {
      // Optimist: light on the toes, bouncy sway, arms swinging a little, head wobbling happily.
      const bounce = Math.abs(sw(m, t, 3.2, p));
      return {
        bodyY: 0.01 + bounce * 0.025,
        bodyRz: sw(m, t, 1.6, p) * 0.06,
        headRz: sw(m, t, 1.6, p + 1) * 0.08,
        headRx: -0.05,
        armLx: sw(m, t, 1.6, p) * 0.18,
        armRx: -sw(m, t, 1.6, p) * 0.18,
        armLz: 0.1,
        armRz: -0.1,
        legL: sw(m, t, 1.6, p + 3) * 0.04,
        legR: -sw(m, t, 1.6, p + 3) * 0.04,
      };
    }
    case 'devops': {
      // Night owl: slumped, head low, heavy lids that sag a bit more now and then, slow drowsy drift.
      return {
        bodyRx: 0.22,
        headRx: 0.3 + sw(m, t, 0.5, p) * 0.04,
        armLx: 0.1,
        armRx: 0.1,
        armLz: -0.04,
        armRz: 0.04,
        bodyRz: sw(m, t, 0.4, p) * 0.025,
        headRz: sw(m, t, 0.3, p + 1) * 0.05,
        bodyY: -0.02,
        eyes: -0.2 - pulse(m, t, 0.35, p) * 0.1,
      };
    }
    case 'pm': {
      // Organizer: upright, arms slightly forward as if holding a clipboard, tiny head turns scanning the room.
      return {
        bodyRx: -0.04,
        headRx: -0.02,
        armLx: -0.15,
        armRx: -0.15,
        armLz: -0.04,
        armRz: 0.04,
        headRy: sw(m, t, 0.9, p) * 0.1 + sharp(m, t, 0.55, p + 2) * 0.1,
        bodyRy: sw(m, t, 0.45, p) * 0.02,
      };
    }
    case 'security': {
      // Lurker: hunched, head low, hands tucked in, narrowed eyes; sharp little glances left and right.
      return {
        bodyRx: 0.12,
        headRx: 0.18,
        armLx: -0.2,
        armRx: -0.2,
        armLz: -0.1,
        armRz: 0.1,
        headRy: sharp(m, t, 1.7, p) * 0.22,
        headRz: sharp(m, t, 1.1, p + 1) * 0.05,
        bodyRy: sharp(m, t, 1.7, p - 0.3) * 0.04,
        bodyY: -0.015,
        eyes: -0.1,
      };
    }
    case 'analyst': {
      // Numbers person: very upright, arms tight to the sides, almost motionless, small precise nods.
      return {
        bodyRx: -0.02,
        headRx: 0.04 + pulse(m, t, 0.8, p) * 0.08,
        armLx: -0.1,
        armRx: -0.1,
        armLz: -0.04,
        armRz: 0.04,
      };
    }
    case 'gavin': {
      // Executive: chest out, chin up, hands clasped behind the back, slow imposing turns.
      return {
        bodyRx: -0.1,
        headRx: -0.14,
        armLx: 0.45,
        armRx: 0.45,
        armLz: -0.1,
        armRz: 0.1,
        bodyRy: sw(m, t, 0.3, p) * 0.04,
        headRy: sw(m, t, 0.4, p + 1) * 0.05,
        bodyY: 0.01,
      };
    }
  }
}

export function idleDelta(ctx: PoseCtx): PoseDelta {
  const a = ctx.activity;
  if (a !== 'idle' && a !== 'look' && a !== 'relax') return {};
  const relax = a === 'relax';
  const m = ctx.animate ? (relax ? RELAX_MOTION : 1) : 0;
  const d = roleDelta(ctx.role, ctx.t, ctx.seed * TAU, m);

  if (relax) {
    // Hands stay behind the head: drop the arm channels, shrink the static posture; the motion part
    // (value minus static) is already weighted by `m` = RELAX_MOTION.
    const s = roleDelta(ctx.role, ctx.t, ctx.seed * TAU, 0);
    for (const k of KEYS) {
      const v = d[k];
      if (v !== undefined) d[k] = (s[k] ?? 0) * RELAX_POSE + (v - (s[k] ?? 0));
    }
    delete d.armLx;
    delete d.armRx;
    delete d.armLz;
    delete d.armRz;
  } else if (a === 'look') {
    // The base 'look' pose swings the arms back; bring them to the 'idle' arm base so the role's hands read the same.
    d.armLx = (d.armLx ?? 0) - 0.4;
    d.armRx = (d.armRx ?? 0) - 0.4;
    d.armLz = (d.armLz ?? 0) - 0.2;
    d.armRz = (d.armRz ?? 0) + 0.2;
  }

  for (const k of KEYS) {
    const v = d[k];
    if (v === undefined) continue;
    d[k] = k === 'bodyY' ? clampTo(v, -BODY_Y_LIM, BODY_Y_LIM) : k === 'eyes' ? clampTo(v, EYES_MIN, 0) : clampTo(v, -ROT_LIM, ROT_LIM);
  }
  return d;
}
