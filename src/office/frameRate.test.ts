import { describe, expect, it } from 'vitest';
import { FPS_FOCUSED, FPS_UNFOCUSED, frameAnchor, targetFps } from './frameRate.ts';

/** Frames drawn during one second of display refreshes at `hz`. */
function drawn(hz: number, fps: number): number {
  let last = 0;
  let count = 0;
  for (let i = 1; i <= hz; i++) {
    const next = frameAnchor((i * 1000) / hz, last, fps);
    if (next === null) continue;
    last = next;
    count++;
  }
  return count;
}

describe('frame rate cap', () => {
  it.each([60, 120, 144])('draws about 30 frames per second on a %i Hz display', (hz) => {
    expect(drawn(hz, 30)).toBeGreaterThanOrEqual(29);
    expect(drawn(hz, 30)).toBeLessThanOrEqual(30);
  });

  it('draws every refresh when the display is slower than the cap', () => {
    expect(drawn(24, 30)).toBe(24);
  });

  it('does not try to catch up after a long pause', () => {
    const anchor = frameAnchor(5000, 0, 30);
    expect(anchor).toBe(5000);
    expect(frameAnchor(5008, anchor!, 30)).toBeNull();
  });

  it('lowers the cap when the window is not focused', () => {
    expect(targetFps(true)).toBe(FPS_FOCUSED);
    expect(targetFps(false)).toBe(FPS_UNFOCUSED);
    expect(FPS_UNFOCUSED).toBeLessThan(FPS_FOCUSED);
  });
});
