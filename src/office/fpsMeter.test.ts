import { describe, expect, it } from 'vitest';
import { createFpsCounter } from './fpsMeter.ts';

describe('createFpsCounter', () => {
  it('reports frames per second and mean cost once a second', () => {
    const record = createFpsCounter();
    const out = [];
    for (let i = 0; i <= 20; i++) out.push(record(i * 50, 8, 30));
    expect(out.slice(0, 20).every((s) => s === null)).toBe(true);
    expect(out[20]).toEqual({ fps: 20, ms: 8, target: 30 });
  });

  it('does not count a pause as slow frames', () => {
    const record = createFpsCounter();
    record(0, 5, 30);
    record(100, 5, 30);
    expect(record(60_000, 5, 30)).toBeNull();
    let sample = null;
    for (let i = 1; i <= 10; i++) sample = record(60_000 + i * 100, 5, 30);
    expect(sample).toEqual({ fps: 10, ms: 5, target: 30 });
  });
});
