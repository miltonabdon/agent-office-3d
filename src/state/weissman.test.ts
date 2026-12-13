import { describe, expect, it } from 'vitest';
import { WeissmanMeter, WEISSMAN_BASELINE, WEISSMAN_MAX, WEISSMAN_MIN, displayScore, eventsPerMinute, pushSample, scoreFromRate, smooth, type Sample } from './weissman.ts';

describe('scoreFromRate', () => {
  it('is bounded, monotone and finite', () => {
    expect(scoreFromRate(0)).toBe(WEISSMAN_MIN);
    expect(scoreFromRate(-5)).toBe(WEISSMAN_MIN);
    expect(scoreFromRate(1e9)).toBeLessThanOrEqual(WEISSMAN_MAX);
    expect(scoreFromRate(1e9)).toBeGreaterThan(5.1);
    let prev = 0;
    for (const r of [0, 1, 5, 10, 30, 60, 120]) {
      const v = scoreFromRate(r);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    for (const bad of [NaN, Infinity, -Infinity]) expect(Number.isFinite(scoreFromRate(bad))).toBe(true);
  });
});

describe('eventsPerMinute', () => {
  it('counts only positive increments inside the window', () => {
    let s: Sample[] = [];
    s = pushSample(s, 0, 100);
    s = pushSample(s, 30_000, 110);
    s = pushSample(s, 60_000, 130);
    expect(eventsPerMinute(s)).toBeCloseTo(30);
    s = pushSample(s, 70_000, 5); // an agent disappeared: total dropped
    expect(eventsPerMinute(s)).toBeGreaterThanOrEqual(0);
    s = pushSample(s, 200_000, 5);
    expect(s).toHaveLength(1);
    expect(eventsPerMinute(s)).toBe(0);
  });
  it('does not spike on a short span', () => {
    const s = pushSample(pushSample([], 0, 0), 1000, 1);
    expect(eventsPerMinute(s)).toBeCloseTo(4); // 1 event / 15 s
  });
});

describe('smooth / displayScore', () => {
  it('moves toward the target without overshoot and survives bad input', () => {
    const v = smooth(1, 5, 1000);
    expect(v).toBeGreaterThan(1);
    expect(v).toBeLessThan(5);
    expect(smooth(1, 5, 0)).toBe(1);
    expect(smooth(NaN, NaN, NaN)).toBe(WEISSMAN_BASELINE);
    expect(displayScore(NaN)).toBe(WEISSMAN_BASELINE);
    expect(displayScore(3.14159)).toBeCloseTo(3.1);
    expect(displayScore(99)).toBeCloseTo(WEISSMAN_MAX);
  });
});

describe('WeissmanMeter', () => {
  it('stays at baseline with no agents', () => {
    const m = new WeissmanMeter();
    for (let t = 0; t < 30_000; t += 1000) m.update(t, 0, 0);
    expect(m.score).toBe(WEISSMAN_BASELINE);
  });
  it('rises with sustained activity and decays when idle (deterministic)', () => {
    const run = () => {
      const m = new WeissmanMeter();
      let total = 0;
      for (let t = 0; t <= 60_000; t += 1000) m.update(t, (total += 1), 2); // 60 events/min
      const high = m.score;
      for (let t = 61_000; t <= 200_000; t += 1000) m.update(t, total, 2);
      return [high, m.score];
    };
    const [high, low] = run();
    expect(high).toBeGreaterThan(3.0);
    expect(low).toBeLessThan(high);
    expect(low).toBeLessThan(1.5);
    expect(run()).toEqual([high, low]);
  });
});
