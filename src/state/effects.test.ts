import { describe, expect, it } from 'vitest';
import { anyAgentInError, BURST_COOLDOWN_MS, shouldBurst } from './effects.ts';

describe('anyAgentInError', () => {
  it('detects error agents', () => {
    expect(anyAgentInError([])).toBe(false);
    expect(anyAgentInError([{ state: 'working' }, { state: 'done' }])).toBe(false);
    expect(anyAgentInError([{ state: 'working' }, { state: 'error' }])).toBe(true);
  });
});

describe('shouldBurst', () => {
  it('needs a rise of at least one display step', () => {
    expect(shouldBurst(1.0, 1.1, 10_000, null)).toBe(true);
    expect(shouldBurst(1.0, 1.05, 10_000, null)).toBe(false);
    expect(shouldBurst(2.0, 1.5, 10_000, null)).toBe(false);
    expect(shouldBurst(2.0, 2.0, 10_000, null)).toBe(false);
  });
  it('honours the cooldown', () => {
    expect(shouldBurst(1, 2, 10_000, 10_000 - BURST_COOLDOWN_MS + 1)).toBe(false);
    expect(shouldBurst(1, 2, 10_000, 10_000 - BURST_COOLDOWN_MS)).toBe(true);
  });
  it('ignores non-finite values', () => {
    expect(shouldBurst(NaN, 2, 0, null)).toBe(false);
    expect(shouldBurst(1, Infinity, 0, null)).toBe(false);
    expect(shouldBurst(1, 2, NaN, null)).toBe(false);
  });
});
