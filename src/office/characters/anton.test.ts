import { describe, expect, it } from 'vitest';
import { ANTON_LINES, pickAntonLine, shouldTriggerAnton } from './anton.ts';

describe('son of anton', () => {
  it('triggers only when entering error while enabled', () => {
    expect(shouldTriggerAnton('working', 'error', true)).toBe(true);
    expect(shouldTriggerAnton(undefined, 'error', true)).toBe(true);
    expect(shouldTriggerAnton('error', 'error', true)).toBe(false);
    expect(shouldTriggerAnton('working', 'done', true)).toBe(false);
    expect(shouldTriggerAnton('working', 'error', false)).toBe(false);
  });

  it('picks a deterministic line per agent and locale', () => {
    expect(pickAntonLine('en', 'a')).toBe(pickAntonLine('en', 'a'));
    for (const locale of ['en', 'pt-BR'] as const) {
      expect(ANTON_LINES[locale]).toContain(pickAntonLine(locale, 'some-key'));
      expect(ANTON_LINES[locale].every((l) => l.startsWith('Son of Anton:'))).toBe(true);
    }
  });
});
