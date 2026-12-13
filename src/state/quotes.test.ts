import { describe, expect, it } from 'vitest';
import { ROLE_IDS } from './roles.ts';
import { createQuoteScheduler, pickQuote, QUOTES, type QuoteCandidate } from './quotes.ts';
import { mulberry32 } from '../office/util/random.ts';

const cand = (key: string, eligible = true): QuoteCandidate => ({ key, role: 'dev', eligible });

describe('quote pools', () => {
  it('cover every role in both locales with equal, non-empty, short entries', () => {
    for (const r of ROLE_IDS) {
      expect(QUOTES.en[r].length).toBeGreaterThanOrEqual(4);
      expect(QUOTES['pt-BR'][r].length).toBe(QUOTES.en[r].length);
      for (const q of [...QUOTES.en[r], ...QUOTES['pt-BR'][r]]) expect(q.length).toBeLessThanOrEqual(70);
    }
  });

  it('never repeats the previous quote and is deterministic for a seed', () => {
    const rng = mulberry32(7);
    let last = -1;
    for (let i = 0; i < 60; i++) {
      const p = pickQuote('en', 'pm', rng, last);
      expect(p.index).not.toBe(last);
      last = p.index;
    }
    expect(pickQuote('pt-BR', 'qa', mulberry32(3)).text).toBe(pickQuote('pt-BR', 'qa', mulberry32(3)).text);
  });
});

describe('quote scheduler', () => {
  const make = (extra = {}) => createQuoteScheduler({ rng: mulberry32(1), ...extra });

  it('stays silent before the first interval and speaks within 25-60 s', () => {
    const s = make();
    expect(s.tick(0, [cand('a')], 'en')).toEqual([]);
    expect(s.tick(24_000, [cand('a')], 'en')).toEqual([]);
    const ev = s.tick(60_001, [cand('a')], 'en');
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ type: 'show', key: 'a', durationMs: 4_000 });
  });

  it('hides a bubble once its visible time has elapsed', () => {
    const s = make({ minIntervalMs: 1000, jitterMs: 0 });
    s.tick(0, [cand('a')], 'en');
    expect(s.tick(1000, [cand('a')], 'en')).toHaveLength(1);
    expect(s.tick(4999, [cand('a')], 'en')).toEqual([]);
    expect(s.tick(5000, [cand('a')], 'en')).toEqual([{ type: 'hide', key: 'a' }]);
    expect(s.tick(5100, [cand('a')], 'en')).toEqual([]);
  });

  it('caps simultaneous bubbles across the office', () => {
    const s = make({ minIntervalMs: 1000, jitterMs: 0, maxVisible: 2 });
    const all = ['a', 'b', 'c', 'd', 'e'].map((k) => cand(k));
    s.tick(0, all, 'en');
    const ev = s.tick(1000, all, 'en');
    expect(ev.filter((e) => e.type === 'show')).toHaveLength(2);
    // still capped on the next tick while those two are visible
    expect(s.tick(2000, all, 'en').filter((e) => e.type === 'show')).toHaveLength(0);
    // once they expire, others get their turn (never more than two at a time)
    const later = s.tick(5000, all, 'en');
    expect(later.filter((e) => e.type === 'hide')).toHaveLength(2);
    expect(later.filter((e) => e.type === 'show').length).toBeLessThanOrEqual(2);
  });

  it('never makes an ineligible (error) agent speak and hides a visible one that turns ineligible', () => {
    const s = make({ minIntervalMs: 1000, jitterMs: 0 });
    s.tick(0, [cand('a', false)], 'en');
    expect(s.tick(5000, [cand('a', false)], 'en')).toEqual([]);
    s.tick(5000, [cand('b')], 'en');
    expect(s.tick(6000, [cand('b')], 'en')).toHaveLength(1);
    expect(s.tick(6500, [cand('b', false)], 'en')).toEqual([{ type: 'hide', key: 'b' }]);
  });

  it('hides bubbles of agents that disappear and waits a full interval before the next quote', () => {
    const s = make({ minIntervalMs: 1000, jitterMs: 0 });
    s.tick(0, [cand('a')], 'en');
    s.tick(1000, [cand('a')], 'en');
    expect(s.tick(1500, [], 'en')).toEqual([{ type: 'hide', key: 'a' }]);
    s.tick(10_000, [cand('a')], 'en');
    expect(s.tick(10_500, [cand('a')], 'en')).toEqual([]);
  });

  it('is deterministic for the same seed', () => {
    const run = () => {
      const s = make();
      const out: unknown[] = [];
      for (let t = 0; t <= 200_000; t += 250) out.push(...s.tick(t, [cand('a'), cand('b'), cand('c')], 'pt-BR'));
      return out;
    };
    expect(run()).toEqual(run());
    expect(run().length).toBeGreaterThan(0);
  });
});
