/** Frame rate cap for the 3D office: drawing at the display refresh rate costs far more CPU/GPU than the scene needs. */

export const FPS_FOCUSED = 30;
export const FPS_UNFOCUSED = 10;

export function targetFps(focused: boolean): number {
  return focused ? FPS_FOCUSED : FPS_UNFOCUSED;
}

/**
 * Decides whether the display refresh at `now` (ms) should draw, given the anchor of the previous drawn frame.
 * Returns the new anchor, or null to skip. The anchor advances by whole intervals so the average rate stays at
 * `fps`, and jumps to `now` after a pause instead of catching up.
 */
export function frameAnchor(now: number, last: number, fps: number): number | null {
  const interval = 1000 / fps;
  const elapsed = now - last;
  // 1 ms of tolerance: refresh timestamps jitter around exact multiples of the interval.
  if (elapsed < interval - 1) return null;
  return elapsed >= 2 * interval ? now : last + interval;
}
