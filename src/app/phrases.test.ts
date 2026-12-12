import { describe, expect, it } from 'vitest';
import { PHRASE_POOLS, phraseGroup, pickPhrase } from './phrases.ts';

describe('footer phrases', () => {
  it('is deterministic per agent key and state', () => {
    expect(pickPhrase('en', 'working', 'cc:1')).toBe(pickPhrase('en', 'working', 'cc:1'));
    expect(pickPhrase('pt-BR', 'error', 'cc:1')).toBe(pickPhrase('pt-BR', 'error', 'cc:1'));
  });

  it('has non-empty, equally sized pools for both locales and varies across agents', () => {
    for (const g of Object.keys(PHRASE_POOLS.en) as (keyof typeof PHRASE_POOLS.en)[]) {
      expect(PHRASE_POOLS.en[g].length).toBeGreaterThan(0);
      expect(PHRASE_POOLS['pt-BR'][g].length).toBe(PHRASE_POOLS.en[g].length);
    }
    const seen = new Set(Array.from({ length: 40 }, (_, i) => pickPhrase('en', 'working', `k${i}`)));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('groups states', () => {
    expect(phraseGroup('available')).toBe('idle');
    expect(phraseGroup('disconnected')).toBe('idle');
    expect(phraseGroup('waiting')).toBe('waiting');
  });
});
