/** Feeds the on-screen FPS meter with what the frame limiter actually drew. */
import { create } from 'zustand';

export interface FpsSample {
  /** Frames drawn per second. */
  fps: number;
  /** Mean main-thread time spent drawing one frame. */
  ms: number;
  /** The cap in force (lower while the window is not focused). */
  target: number;
}

export const useFpsStore = create<{ sample: FpsSample | null }>(() => ({ sample: null }));

const WINDOW_MS = 1000;
/** A gap this long means the loop was paused (hidden tab), not slow. */
const PAUSE_MS = 2000;

/** Averages over one-second windows. `record` returns a sample when a window closes, otherwise null. */
export function createFpsCounter() {
  let start: number | null = null;
  let last = 0;
  let frames = 0;
  let cost = 0;
  return function record(now: number, ms: number, target: number): FpsSample | null {
    if (start === null || now - last > PAUSE_MS) {
      start = last = now;
      frames = cost = 0;
      return null;
    }
    last = now;
    frames += 1;
    cost += ms;
    const span = now - start;
    if (span < WINDOW_MS) return null;
    const sample = { fps: Math.round((frames * 1000) / span), ms: Math.round(cost / frames), target };
    start = now;
    frames = cost = 0;
    return sample;
  };
}
