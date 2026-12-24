import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { createFpsCounter, useFpsStore } from './fpsMeter.ts';
import { frameAnchor, targetFps } from './frameRate.ts';

/**
 * Drives a `frameloop="never"` canvas at a capped rate. `advance` takes seconds in that mode. Hidden tabs stop
 * on their own because requestAnimationFrame stops.
 */
export function FrameLimiter({ active, meter = false }: { active: boolean; meter?: boolean }) {
  const advance = useThree((s) => s.advance);
  const clock = useThree((s) => s.clock);

  useEffect(() => {
    if (!active) return;
    let last = 0;
    let raf = 0;
    const record = createFpsCounter();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const target = targetFps(document.hasFocus());
      const next = frameAnchor(now, last, target);
      if (next === null) return;
      // First frame after a (re)start: seed the clock so the scene does not receive the whole pause as one delta.
      if (last === 0) clock.elapsedTime = now / 1000 - 1 / targetFps(true);
      last = next;
      const before = performance.now();
      advance(now / 1000);
      if (!meter) return;
      const sample = record(now, performance.now() - before, target);
      if (sample) useFpsStore.setState({ sample });
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (meter) useFpsStore.setState({ sample: null });
    };
  }, [active, meter, advance, clock]);

  return null;
}
