/**
 * T2.3: work gestures per archetype. Applies to activities 'type' and 'laptop' while state is 'working'.
 *
 * The base pose (Character.tsx `case 'type'`) has both hands on the keyboard (armLx/armRx ~ -1.15, a 17 rad/s tremor of 0.08,
 * armLz -0.22, armRz 0.22, headRx 0.1, bodyRx 0.08). Everything here is ADDED on top of it.
 * Sign reminders: arm x negative = raised forward; armLz positive / armRz negative = arm out sideways;
 * bodyRx/headRx positive = lean/look down.
 *
 * | role      | static posture (also when animate=false)   | animated gesture                                                        |
 * |-----------|---------------------------------------------|-------------------------------------------------------------------------|
 * | dev       | leaned in, head forward                     | focused: every ~9 s a 1 s quick head shake ("no, that's wrong")          |
 * | qa        | upright, a hair forward                     | every ~5.5 s a 1.4 s sideways glance (head + torso turn), typing pauses |
 * | architect | upright, head slightly up                   | every 6-8 s a 1.5 s "idea!": right arm rises up/out, finger points up    |
 * | designer  | relaxed lean back, head tilted              | wide slow arm sway, head tilt and torso sway                             |
 * | devops    | leaned in hard, head forward                | aggressive typing: arms hammer at 23-26 rad/s, torso jostles             |
 * | pm        | very upright                                | every ~4.5 s: left hand lifts as imaginary clipboard, right hand scribbles |
 * | security  | hunched, head low, eyes narrowed, elbows in | quick 0.5 s sideways glances every ~3.5 s, alternating sides             |
 * | analyst   | slight precise lean                         | small regular nods (about every 1.5 s)                                   |
 * | gavin     | leans back (executive)                      | every ~11 s a 2.5 s dictation: left arm lifts out, head turns slightly   |
 *
 * Bounds: gesture channels within +-0.9 rad, posture within +-0.4 rad, bodyY within +-0.05 m, eyes in -0.2..0.
 * Pure and deterministic: only `ctx.t` / `ctx.seed` drive the oscillation.
 */
import type { PoseCtx, PoseDelta } from './types.ts';

const TAU = Math.PI * 2;
/** Base typing tremor in Character.tsx (rad/s, amplitude, right-hand phase), used to "pause" typing. */
const BASE_RATE = 17;
const BASE_AMP = 0.08;
const BASE_PHASE_R = 1.7;

interface Window {
  /** Smooth 0..1 envelope (sin^2 ramp in and out, exactly 0 outside the window). */
  env: number;
  /** Seconds since the window opened (0 when closed). */
  u: number;
  /** Index of the current cycle (for alternating sides). */
  idx: number;
}

/** Repeating gesture window: `dur` seconds open every `period` seconds, shifted by `offset`. Continuous by construction. */
function windowOf(t: number, period: number, dur: number, offset: number): Window {
  const x = t + offset;
  const idx = Math.floor(x / period);
  const u = x - idx * period;
  if (u >= dur) return { env: 0, u: 0, idx };
  const s = Math.sin((Math.PI * u) / dur);
  return { env: s * s, u, idx };
}

/** Cancels the base keyboard tremor on both hands, scaled by `env` (typing "pauses"). */
function pauseTyping(t: number, env: number, left = true, right = true): PoseDelta {
  return {
    armLx: left ? -Math.sin(t * BASE_RATE) * BASE_AMP * env : 0,
    armRx: right ? -Math.sin(t * BASE_RATE + BASE_PHASE_R) * BASE_AMP * env : 0,
  };
}

export function workDelta(ctx: PoseCtx): PoseDelta {
  if ((ctx.activity !== 'type' && ctx.activity !== 'laptop') || ctx.state !== 'working') return {};
  const { t, seed, animate } = ctx;
  const ph = seed * TAU;

  switch (ctx.role) {
    case 'dev': {
      const d: PoseDelta = { bodyRx: 0.12, headRx: 0.08, bodyY: -0.01 };
      if (!animate) return d;
      const w = windowOf(t, 9, 1, seed * 9);
      // 3 shake cycles inside the window, enveloped so it starts and ends at zero.
      d.headRy = Math.sin((TAU * 3 * w.u) / 1) * 0.3 * w.env;
      d.headRz = Math.sin((TAU * 3 * w.u) / 1 + 1) * 0.06 * w.env;
      d.bodyRx = 0.12 + Math.sin(t * 0.8 + ph) * 0.015;
      return d;
    }
    case 'qa': {
      const d: PoseDelta = { bodyRx: 0.02, headRx: 0.02 };
      if (!animate) return d;
      const w = windowOf(t, 5.5, 1.4, seed * 5.5);
      const side = w.idx % 2 === 0 ? 1 : -1;
      const p = pauseTyping(t, w.env);
      d.armLx = p.armLx;
      d.armRx = p.armRx;
      d.headRy = side * 0.55 * w.env;
      d.bodyRy = side * 0.12 * w.env;
      d.headRz = side * 0.06 * w.env;
      return d;
    }
    case 'architect': {
      const d: PoseDelta = { bodyRx: -0.04, headRx: -0.03 };
      if (!animate) return d;
      const period = 6 + seed * 2;
      const w = windowOf(t, period, 1.5, seed * period);
      const e = w.env;
      // Right arm rises into the air (finger up) and drifts out; typing on that hand stops while it is up.
      d.armRx = -0.8 * e -Math.sin(t * BASE_RATE + BASE_PHASE_R) * BASE_AMP * e;
      d.armRz = -0.45 * e;
      d.headRx = -0.03 - 0.1 * e;
      d.headRz = -0.08 * e;
      d.bodyRz = -0.04 * e;
      d.bodyRx = -0.04 - 0.03 * e;
      return d;
    }
    case 'designer': {
      const d: PoseDelta = { bodyRx: -0.03, headRz: 0.07 };
      if (!animate) return d;
      d.armLx = Math.sin(t * 1.7 + ph) * 0.22;
      d.armRx = Math.sin(t * 1.7 + ph + Math.PI) * 0.22;
      d.armLz = 0.14 + Math.sin(t * 1.1 + ph) * 0.12;
      d.armRz = -0.14 - Math.sin(t * 1.1 + ph + 1) * 0.12;
      d.headRz = 0.07 + Math.sin(t * 0.9 + ph) * 0.14;
      d.bodyRz = Math.sin(t * 0.7 + ph) * 0.045;
      return d;
    }
    case 'devops': {
      const d: PoseDelta = { bodyRx: 0.14, headRx: 0.12, bodyY: -0.015 };
      if (!animate) return d;
      d.armLx = Math.sin(t * 23 + ph) * 0.15;
      d.armRx = Math.sin(t * 26 + ph + 1.3) * 0.15;
      d.armLz = Math.sin(t * 11 + ph) * 0.05;
      d.armRz = Math.sin(t * 13 + ph + 2) * 0.05;
      d.bodyRx = 0.14 + Math.sin(t * 9 + ph) * 0.025;
      d.bodyRz = Math.sin(t * 4.5 + ph) * 0.035;
      d.headRy = Math.sin(t * 2.2 + ph) * 0.05;
      return d;
    }
    case 'pm': {
      const d: PoseDelta = { bodyRx: -0.08, headRx: -0.02, bodyY: 0.005 };
      if (!animate) return d;
      const w = windowOf(t, 4.5, 2.2, seed * 4.5);
      const e = w.env;
      // Left hand holds the imaginary clipboard up and across; right hand scribbles on it.
      d.armLx = -0.55 * e - Math.sin(t * BASE_RATE) * BASE_AMP * e;
      d.armLz = 0.12 * e;
      d.armRx = Math.sin(t * 14 + ph) * 0.08 * e;
      d.armRz = -0.1 * e + Math.sin(t * 9 + ph) * 0.05 * e;
      d.headRx = -0.02 + 0.1 * e;
      d.headRz = 0.06 * e;
      return d;
    }
    case 'security': {
      const d: PoseDelta = { bodyRx: 0.22, headRx: 0.18, bodyY: -0.03, eyes: -0.12, armLz: 0.1, armRz: -0.1 };
      if (!animate) return d;
      const w = windowOf(t, 3.5, 0.5, seed * 3.5);
      const side = w.idx % 2 === 0 ? 1 : -1;
      d.headRy = side * 0.7 * w.env;
      d.bodyRy = side * 0.1 * w.env;
      d.headRx = 0.18 - 0.06 * w.env;
      d.bodyRz = Math.sin(t * 0.5 + ph) * 0.015;
      return d;
    }
    case 'analyst': {
      const d: PoseDelta = { bodyRx: 0.04, headRx: 0.04 };
      if (!animate) return d;
      // Regular small nods: sin^2 pulses, always >= 0 so the head only dips (checking a figure).
      const s = Math.sin(t * 2.1 + ph);
      d.headRx = 0.04 + 0.09 * s * s;
      d.bodyRx = 0.04 + 0.015 * s * s;
      return d;
    }
    case 'gavin': {
      const d: PoseDelta = { bodyRx: -0.18, headRx: -0.08, bodyY: 0.01 };
      if (!animate) return d;
      const w = windowOf(t, 11, 2.5, seed * 11);
      const e = w.env;
      // Dictating to the earpiece: left hand lifts out, free from the keyboard.
      d.armLx = -0.7 * e - Math.sin(t * BASE_RATE) * BASE_AMP * e;
      d.armLz = 0.3 * e;
      d.headRy = 0.15 * e;
      d.headRz = 0.05 * e;
      d.bodyRx = -0.18 - 0.05 * e;
      return d;
    }
    default:
      return {};
  }
}
