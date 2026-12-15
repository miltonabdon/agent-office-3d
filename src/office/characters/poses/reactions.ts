/**
 * T2.4 + T2.5: reactions per archetype. Pure and deterministic (ctx.t / ctx.at / ctx.seed only).
 * The result is ADDED to the base activity pose in Character.tsx, so the base ('slump', 'tap', 'celebrate')
 * keeps running underneath and the flavor only tints it. With `animate: false` only static end-state offsets
 * are returned (no oscillation, no time ramp).
 *
 * Sign conventions: armLx/armRx negative = arm raised forward; armLz > 0 = left arm out/up, armRz < 0 = right
 * arm out/up (so +armLz / -armRz raise, -armLz / +armRz lower or cross in); bodyRx/headRx positive = lean/look
 * down, negative = look up.
 *
 * Role / state table (archetype):
 *
 * | role (archetype)      | error / 'slump' (T2.4)        | waiting / 'tap' (T2.5)       | done / 'celebrate' (T2.5)     |
 * |-----------------------|-------------------------------|------------------------------|-------------------------------|
 * | dev (Founder)         | head in both hands, shudder   | restless two-hand drumming   | double fist pump              |
 * | qa (Skeptic)          | facepalm (one hand, head down)| crossed arms, chin up        | reluctant small fist          |
 * | architect (Guru)      | looks up at the sky, serene   | hands clasped, gazes up      | calm bow, namaste-ish arms    |
 * | designer (Optimist)   | wilts, arms dangle, head tilt | twirls hair, bobs on toes    | extra bounce, waving arms     |
 * | devops (Night owl)    | slow head-shake, sagging      | lazy lean, slow foot-drag    | chill sway, one arm lowered   |
 * | pm (Organizer)        | checks clipboard in dismay    | taps the clipboard           | ticks a box on the clipboard  |
 * | security (Lurker)     | freezes stiff, slow glances   | hands low, wide scanning     | tiny restrained nod, glance   |
 * | analyst (Numbers)     | stares ahead, shakes head     | chin-hand thinking           | adjusts glasses, small nod    |
 * | gavin (Executive)     | panic: both arms up, trembling| checks wrist watch           | fist pump                     |
 *
 * Error timing: ramps in over ~0.4 s (smoothstep on ctx.at), holds the peak for the 'Son of Anton' bubble
 * (ANTON_DURATION_MS), then eases down to a calmer held version (HELD_STRENGTH of the peak).
 * 'puzzled' (unknown state) gets a light per-role flavor on top of the base.
 *
 * Bounds: every rotation channel within +-1.2 rad, bodyY within +-0.1 m, eyes delta within -0.5..0.
 */
import { ANTON_DURATION_MS } from '../anton.ts';
import type { RoleId } from '../../../state/roles.ts';
import type { PoseCtx, PoseDelta } from './types.ts';

const TAU = Math.PI * 2;
const MAX_ROT = 1.2;
const MAX_Y = 0.1;
/** Ramp-in time of every reaction (seconds). */
const RAMP_S = 0.4;
/** Strength of the calm, held error reaction after the bubble is gone. */
const HELD_STRENGTH = 0.4;
/** Seconds over which the peak error eases down to the held version. */
const DECAY_S = 1.2;

const smooth = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** Oscillator: `w(freq, phase)` = sin(...) with a per-agent phase offset; 0 when animations are off. */
type Wave = (freq: number, phase?: number) => number;
type Flavor = (w: Wave) => PoseDelta;

/* ------------------------------------------------------------------ error ('slump') */
// Peak deltas on top of the base slump (bodyRx .38, headRx .5, arms forward -.75, eyes .45).
const ERROR: Record<RoleId, Flavor> = {
  dev: (w) => ({
    armLx: -1.2, armRx: -1.2, armLz: -0.25, armRz: 0.25, // both hands up to the head
    headRx: 0.3, bodyRx: 0.15, bodyRz: w(7, 0) * 0.025, bodyY: -0.02,
  }),
  qa: (w) => ({
    armRx: -1.2, armRz: 0.2, armLx: 0.6, // facepalm: right hand on the face, left arm drops
    headRx: 0.35, headRz: 0.12 + w(0.8, 0) * 0.03, bodyRx: 0.1,
  }),
  architect: (w) => ({
    headRx: -0.9, bodyRx: -0.45, // looks up at the sky
    armLx: 0.7 + w(0.9, 0) * 0.05, armRx: 0.7 + w(0.9, 1.3) * 0.05, armLz: 0.15, armRz: -0.15, // arms loose
    eyes: -0.25,
  }),
  designer: (w) => ({
    bodyRx: 0.3, headRx: 0.25, headRz: 0.32 + w(0.6, 0) * 0.04, // wilts and tilts
    armLx: 0.7, armRx: 0.7, armLz: 0.2, armRz: -0.2, bodyY: -0.04, eyes: -0.2,
  }),
  devops: (w) => ({
    headRy: 0.35 + w(1.5, 0) * 0.55, headRx: 0.12, // slow "no" shake
    armLx: 0.4, armRx: 0.4, bodyRx: 0.1, headRz: -0.08,
  }),
  pm: (w) => ({
    armLx: -1.0, armLz: -0.35, armRx: -0.6, armRz: 0.15 + w(5, 0) * 0.03, // holds the clipboard up
    headRx: -0.1, headRy: 0.2 + w(1.2, 0) * 0.28, bodyRx: -0.12, // scanning it in dismay
  }),
  security: (w) => ({
    armLx: 0.35, armRx: 0.35, armLz: 0.05, armRz: -0.05, bodyRx: -0.3, // stiff, frozen
    headRx: -0.4, headRy: 0.2 + w(1.0, 0) * 0.65, eyes: -0.1, // slow glances
  }),
  analyst: (w) => ({
    headRx: -0.35, bodyRx: -0.25, armLx: 0.4, armRx: 0.3, armLz: 0.1, armRz: -0.1, // stares ahead
    headRy: 0.1 + w(3.2, 0) * 0.2, headRz: -0.06, // small quick head shake
  }),
  gavin: (w) => ({
    armLx: -1.2 + w(23, 0) * 0.08, armRx: -1.2 + w(25, 1) * 0.08, // panic: both arms up, trembling
    armLz: 1.0 + w(21, 2) * 0.06, armRz: -1.0 + w(27, 3) * 0.06,
    bodyY: w(31, 0) * 0.012, bodyRz: w(19, 1) * 0.05, headRz: w(27, 2) * 0.07,
    bodyRx: -0.3, headRx: -0.3, eyes: -0.1,
  }),
};

/* ------------------------------------------------------------------ waiting ('tap') */
// Base tap: standing, arms slightly out (+-0.6) and forward .35, head sweeping, right foot tapping.
const WAITING: Record<RoleId, Flavor> = {
  dev: (w) => ({
    armLx: -0.6 + w(11, 0) * 0.15, armRx: -0.6 + w(11, Math.PI) * 0.15, armLz: -0.3, armRz: 0.3,
    bodyRx: -0.04 + w(3, 0) * 0.04, headRx: 0.05,
  }),
  qa: (w) => ({
    armLx: -1.2, armRx: -1.2, armLz: -0.9, armRz: 0.9, // arms crossed
    headRx: -0.12, headRz: 0.1 + w(0.7, 0) * 0.02, eyes: -0.15,
  }),
  architect: (w) => ({
    armLx: -0.7, armRx: -0.7, armLz: -0.5, armRz: 0.5, // hands clasped
    headRx: -0.15, bodyRz: w(0.5, 0) * 0.03, eyes: -0.2,
  }),
  designer: (w) => ({
    armRx: -1.2, armRz: 0.2, armLx: -0.1, // twirls hair
    headRz: 0.2 + w(1.4, 0) * 0.05, bodyY: 0.025 + w(6, 0) * 0.02, // bobs on toes
  }),
  devops: (w) => ({
    bodyRz: 0.12 + w(0.9, 0) * 0.04, bodyRx: 0.1, // lazy lean
    legL: 0.1 + w(1.6, 0) * 0.22, // slow foot-drag
    armLz: -0.5, armRz: 0.5, armLx: -0.1, armRx: -0.1, headRz: -0.1, eyes: -0.2,
  }),
  pm: (w) => ({
    armLx: -1.0, armLz: -0.5, armRx: -1.2 + w(8, 0) * 0.15, armRz: 0.4, // taps the clipboard
    headRx: 0.15, headRy: w(0.8, 0) * 0.1,
  }),
  security: (w) => ({
    armLz: -0.5, armRz: 0.5, armLx: -0.3, armRx: -0.3, bodyRx: -0.05, // hands low, guarded
    headRy: w(1.1, 0) * 0.55, headRx: -0.05, eyes: -0.1,
  }),
  analyst: (w) => ({
    armRx: -1.2, armRz: 0.3, armLx: -0.8, armLz: -0.5, // chin in hand, thinking
    headRx: 0.15, headRy: w(0.6, 0) * 0.15, headRz: 0.08,
  }),
  gavin: (w) => ({
    armLx: -1.2 + w(2, 0) * 0.05, armLz: -0.5, armRx: 0.2, // checks wrist watch
    headRx: 0.35, bodyRx: 0.05, headRy: -0.2 + w(0.7, 0) * 0.1,
  }),
};

/* ------------------------------------------------------------------ done ('celebrate') */
// Base celebrate: arms overhead (+-2.5, then 2.3), eyes squeezed, jump and spin in the first ~0.9 s.
const CELEBRATE: Record<RoleId, Flavor> = {
  dev: (w) => ({
    armLx: -0.8 + w(8, 0) * 0.4, armRx: -0.8 + w(8, Math.PI) * 0.4, armLz: -0.5, armRz: 0.5, // double fist pump
    bodyRx: -0.1,
  }),
  qa: (w) => ({
    armLz: -0.6, armRz: 1.0, armRx: -0.8 + w(5, 0) * 0.12, armLx: 0.2, // reluctant small fist
    headRz: -0.12, headRy: 0.2, eyes: -0.1,
  }),
  architect: (w) => ({
    armLx: -1.0, armRx: -1.0, armLz: -1.2, armRz: 1.2, // namaste-ish
    bodyRx: 0.15 + w(0.9, 0) * 0.12, headRx: 0.3, eyes: -0.2,
  }),
  designer: (w) => ({
    bodyY: 0.04 + Math.abs(w(6, 0)) * 0.05, // extra bounce
    armLz: w(6, 0) * 0.35, armRz: -w(6, 1) * 0.35, headRz: 0.12 + w(3, 0) * 0.12,
  }),
  devops: (w) => ({
    armLz: -1.2, bodyRz: 0.04 + w(1.5, 0) * 0.1, bodyRx: -0.12, eyes: -0.2, // chill, one arm lowered
  }),
  pm: (w) => ({
    armLx: -1.0, armLz: -1.2, armRx: -0.8 + w(5, 0) * 0.25, armRz: 0.9, // ticks a box
    headRx: 0.2,
  }),
  security: (w) => ({
    armLz: -1.2, armRz: 1.2, armRx: -0.4, headRy: 0.3 + w(1, 0) * 0.15, // restrained
    bodyRx: -0.08, eyes: -0.1, headRz: w(2, 0) * 0.04,
  }),
  analyst: (w) => ({
    armLx: -1.2, armLz: -1.0, armRz: 0.8, // adjusts glasses
    headRx: 0.15 + w(4, 0) * 0.1, eyes: -0.1,
  }),
  gavin: (w) => ({
    armRx: -0.6 + w(7, 0) * 0.5, armRz: 0.9, armLz: -0.3, // fist pump
    bodyRx: -0.1, headRx: -0.1,
  }),
};

/* ------------------------------------------------------------------ puzzled (unknown state, light flavor) */
// Base puzzled: head tilted .28, right hand to the chin (armRx -2.55), head sweeping.
const PUZZLED: Record<RoleId, Flavor> = {
  dev: (w) => ({ armLx: -0.4, armLz: -0.3, headRx: 0.1 + w(1.1, 0) * 0.04 }),
  qa: () => ({ armLx: -1.0, armLz: -0.9, headRz: 0.12, eyes: -0.15 }),
  architect: (w) => ({ headRx: -0.2, bodyRx: -0.08 + w(0.6, 0) * 0.02, eyes: -0.15 }),
  designer: (w) => ({ headRz: 0.2 + w(1.3, 0) * 0.06, armLx: 0.1, bodyY: 0.01 }),
  devops: () => ({ bodyRz: 0.08, bodyRx: 0.08, eyes: -0.2 }),
  pm: (w) => ({ armLx: -0.9, armLz: -0.35, headRx: 0.12 + w(0.9, 0) * 0.03 }),
  security: (w) => ({ headRy: w(1.0, 0) * 0.3, bodyRx: -0.08, eyes: -0.1 }),
  analyst: (w) => ({ headRx: 0.1, armLx: -0.8, armLz: -0.4 + w(1.2, 0) * 0.03 }),
  gavin: (w) => ({ armLx: -0.5, armLz: 0.5, bodyRx: -0.05, headRz: w(0.8, 0) * 0.05 }),
};

/* ------------------------------------------------------------------ helpers */

/** Error strength over time since the activity started: ramp in, hold for the bubble, ease to the held version. */
function errorStrength(at: number): number {
  const ramp = smooth(at / RAMP_S);
  const hold = 1 - smooth((at - ANTON_DURATION_MS / 1000) / DECAY_S);
  return ramp * (HELD_STRENGTH + (1 - HELD_STRENGTH) * hold);
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Scales the peak delta by `s` and clamps every channel to its allowed range. */
function finish(peak: PoseDelta, s: number): PoseDelta {
  const out: PoseDelta = {};
  for (const key of Object.keys(peak) as (keyof PoseDelta)[]) {
    const v = peak[key];
    if (v === undefined) continue;
    const x = v * s;
    out[key] = key === 'bodyY' ? clamp(x, -MAX_Y, MAX_Y) : key === 'eyes' ? clamp(x, -0.5, 0) : clamp(x, -MAX_ROT, MAX_ROT);
  }
  return out;
}

export function reactionsDelta(ctx: PoseCtx): PoseDelta {
  let table: Record<RoleId, Flavor>;
  let strength: number;
  if (ctx.state === 'error' && ctx.activity === 'slump') {
    table = ERROR;
    strength = ctx.animate ? errorStrength(ctx.at) : 1;
  } else if (ctx.state === 'waiting' && ctx.activity === 'tap') {
    table = WAITING;
    strength = ctx.animate ? smooth(ctx.at / RAMP_S) : 1;
  } else if (ctx.state === 'done' && ctx.activity === 'celebrate') {
    table = CELEBRATE;
    strength = ctx.animate ? smooth(ctx.at / RAMP_S) : 1;
  } else if (ctx.state === 'unknown' && ctx.activity === 'puzzled') {
    table = PUZZLED;
    strength = ctx.animate ? smooth(ctx.at / RAMP_S) : 1;
  } else {
    return {};
  }
  const flavor = table[ctx.role];
  if (!flavor) return {};
  const phase = ctx.seed * TAU;
  const w: Wave = ctx.animate ? (freq, ph = 0) => Math.sin(ctx.t * freq + ph + phase) : () => 0;
  return finish(flavor(w), strength);
}
