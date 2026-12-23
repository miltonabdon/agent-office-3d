/**
 * Pure triggers for the opt-in T6 event effects (datacenter smoke while an agent is in `error`,
 * sparks on the Weissman board when the score rises). No React, no three.js.
 */
import type { AgentSnapshot } from '../../shared/protocol.ts';

/** Minimum rise of the displayed score that counts as "rising" (one display step). */
export const BURST_MIN_RISE = 0.1;
/** Minimum gap between two bursts. */
export const BURST_COOLDOWN_MS = 4_000;

/** True when at least one agent is currently in `error`. */
export function anyAgentInError(agents: Iterable<Pick<AgentSnapshot, 'state'>>): boolean {
  for (const a of agents) if (a.state === 'error') return true;
  return false;
}

/**
 * Whether the board should burst: the displayed score rose by at least `minRise` and the cooldown has
 * elapsed since `lastBurstAt` (null = never). Non-finite inputs never trigger.
 */
export function shouldBurst(prev: number, next: number, now: number, lastBurstAt: number | null, minRise = BURST_MIN_RISE, cooldownMs = BURST_COOLDOWN_MS): boolean {
  if (!Number.isFinite(prev) || !Number.isFinite(next) || !Number.isFinite(now)) return false;
  if (next - prev < minRise - 1e-9) return false;
  return lastBurstAt === null || now - lastBurstAt >= cooldownMs;
}

/**
 * Tiny cross-component signal (the Weissman tick is `useScoreBursts`, the particles are ScoreSparks):
 * `count` increments on each burst; consumers compare it with the last value they saw, like
 * `sim.celebrateCount` for the confetti.
 */
export const scoreBurstSignal = { count: 0 };
