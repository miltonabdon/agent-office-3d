/**
 * Parody "Weissman score" for the middle-out whiteboard, derived from real activity.
 * Pure and deterministic: tool events per minute across all agents (sliding window) are mapped to a
 * Weissman-like value in [WEISSMAN_MIN, WEISSMAN_MAX], then smoothed. Never returns NaN/Infinity.
 * Not a real compression metric and not affiliated with any show; it is just a gauge for the pace.
 */

export const WEISSMAN_MIN = 1.0;
export const WEISSMAN_MAX = 5.2;
/** Shown with no agents / no activity. */
export const WEISSMAN_BASELINE = WEISSMAN_MIN;
/** Sliding window used to measure the pace. */
export const WINDOW_MS = 60_000;
/** Events/min at which the score has covered ~63% of the way to the maximum. */
export const RATE_SCALE = 14;
/** Smoothing time constant (ms). */
export const SMOOTH_TAU_MS = 6_000;
/** The board is only redrawn when the displayed value moves by at least this step. */
export const DISPLAY_STEP = 0.1;

export interface Sample {
  t: number;
  total: number;
}

function finite(n: number, fallback = 0): number {
  return Number.isFinite(n) ? n : fallback;
}

/** Maps tool events per minute to a score in [WEISSMAN_MIN, WEISSMAN_MAX] (monotone, saturating). */
export function scoreFromRate(eventsPerMin: number): number {
  const r = Math.max(0, finite(eventsPerMin));
  const v = WEISSMAN_MIN + (WEISSMAN_MAX - WEISSMAN_MIN) * (1 - Math.exp(-r / RATE_SCALE));
  return Math.min(WEISSMAN_MAX, Math.max(WEISSMAN_MIN, v));
}

/** Appends a sample of the cumulative tool count and drops samples older than the window. */
export function pushSample(samples: readonly Sample[], now: number, total: number, windowMs = WINDOW_MS): Sample[] {
  const t = finite(now);
  const kept = samples.filter((s) => t - s.t <= windowMs && s.t <= t);
  kept.push({ t, total: Math.max(0, finite(total)) });
  return kept;
}

/**
 * Events per minute inside the window. Only positive increments count, so removing an agent (the
 * total dropping) never produces negative or inflated rates. The divisor is at least 15 s, so a
 * single event right after load cannot spike the score.
 */
export function eventsPerMinute(samples: readonly Sample[]): number {
  if (samples.length < 2) return 0;
  let events = 0;
  for (let i = 1; i < samples.length; i++) events += Math.max(0, samples[i]!.total - samples[i - 1]!.total);
  const elapsed = Math.max(15_000, samples[samples.length - 1]!.t - samples[0]!.t);
  return (events / elapsed) * 60_000;
}

/** Exponential smoothing toward `target`; frame-rate independent. */
export function smooth(prev: number, target: number, dtMs: number, tauMs = SMOOTH_TAU_MS): number {
  const a = 1 - Math.exp(-Math.max(0, finite(dtMs)) / tauMs);
  const p = finite(prev, WEISSMAN_BASELINE);
  const next = p + (finite(target, WEISSMAN_BASELINE) - p) * a;
  return Math.min(WEISSMAN_MAX, Math.max(WEISSMAN_MIN, next));
}

/** The value shown on the board (one decimal). */
export function displayScore(score: number): number {
  const v = Math.min(WEISSMAN_MAX, Math.max(WEISSMAN_MIN, finite(score, WEISSMAN_BASELINE)));
  return Math.round(v / DISPLAY_STEP) * DISPLAY_STEP;
}

/** Stateful helper: feed it the cumulative tool count about once per second. */
export class WeissmanMeter {
  private samples: Sample[] = [];
  private lastT: number | null = null;
  score = WEISSMAN_BASELINE;

  /** Returns the smoothed score. With no agents the target is the baseline. */
  update(now: number, totalToolCount: number, agentCount: number): number {
    this.samples = pushSample(this.samples, now, totalToolCount);
    const target = agentCount > 0 ? scoreFromRate(eventsPerMinute(this.samples)) : WEISSMAN_BASELINE;
    const dt = this.lastT === null ? 0 : now - this.lastT;
    this.lastT = now;
    this.score = smooth(this.score, target, dt);
    return this.score;
  }
}
