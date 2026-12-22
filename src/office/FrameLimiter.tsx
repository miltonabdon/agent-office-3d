import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { frameAnchor, targetFps } from './frameRate.ts';

/**
 * Drives a `frameloop="never"` canvas at a capped rate. `advance` takes seconds in that mode. Hidden tabs stop
 * on their own because requestAnimationFrame stops.
 */
export function FrameLimiter({ active }: { active: boolean }) {
  const advance = useThree((s) => s.advance);
  const clock = useThree((s) => s.clock);

  useEffect(() => {
    if (!active) return;
    let last = 0;
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const next = frameAnchor(now, last, targetFps(document.hasFocus()));
      if (next === null) return;
      // First frame after a (re)start: seed the clock so the scene does not receive the whole pause as one delta.
      if (last === 0) clock.elapsedTime = now / 1000 - 1 / targetFps(true);
      last = next;
      advance(now / 1000);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, advance, clock]);

  return null;
}
