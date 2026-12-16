import { describe, expect, it } from 'vitest';
import type { AgentState } from '../../shared/protocol.ts';
import { captionGroup, pickCaption, STATE_CAPTIONS, WORKING_CAPTIONS } from './documentary.ts';
import { ROLE_IDS } from './roles.ts';

describe('documentary captions', () => {
  it('cover every role and state group in both locales, short and non-empty', () => {
    for (const r of ROLE_IDS) {
      expect(WORKING_CAPTIONS['pt-BR'][r].length).toBe(WORKING_CAPTIONS.en[r].length);
      for (const c of [...WORKING_CAPTIONS.en[r], ...WORKING_CAPTIONS['pt-BR'][r]]) {
        expect(c.length).toBeGreaterThan(0);
        expect(c.length).toBeLessThanOrEqual(90);
      }
    }
    for (const g of ['waiting', 'done', 'error', 'idle'] as const) {
      expect(STATE_CAPTIONS['pt-BR'][g].length).toBe(STATE_CAPTIONS.en[g].length);
      for (const c of [...STATE_CAPTIONS.en[g], ...STATE_CAPTIONS['pt-BR'][g]]) expect(c.length).toBeLessThanOrEqual(90);
    }
  });

  it('is deterministic and never uses Math.random', () => {
    const input = { key: 'demo:a1', role: 'qa' as const, state: 'working' as AgentState };
    const a = pickCaption('en', input);
    for (let i = 0; i < 20; i++) expect(pickCaption('en', input)).toBe(a);
    expect(WORKING_CAPTIONS.en.qa).toContain(a);
  });

  it('draws from the locale and state pools', () => {
    expect(STATE_CAPTIONS['pt-BR'].error).toContain(pickCaption('pt-BR', { key: 'k', role: 'dev', state: 'error' }));
    expect(STATE_CAPTIONS.en.waiting).toContain(pickCaption('en', { key: 'k', role: 'pm', state: 'waiting' }));
    expect(WORKING_CAPTIONS['pt-BR'].gavin).toContain(pickCaption('pt-BR', { key: 'k', role: 'gavin', state: 'working' }));
  });

  it('groups non-active states as idle', () => {
    for (const s of ['available', 'disconnected', 'unknown'] as AgentState[]) expect(captionGroup(s)).toBe('idle');
    expect(captionGroup('done')).toBe('done');
  });

  it('can vary across agents (not a constant)', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) seen.add(pickCaption('en', { key: `demo:${i}`, role: 'dev', state: 'working' }));
    expect(seen.size).toBeGreaterThan(1);
  });
});
