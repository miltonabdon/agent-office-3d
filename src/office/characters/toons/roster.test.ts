import { describe, expect, it } from 'vitest';
import { claimToon, TOONS } from './roster.ts';

describe('toon roster', () => {
  it('gives each character to one agent, keeps it, and reuses it after the agent is gone', () => {
    const keys = TOONS.map((_, i) => `k${i}`);
    const live = new Set([...keys, 'extra']);
    expect(keys.map((k) => claimToon(k, live))).toEqual(TOONS);
    expect(claimToon('extra', live)).toBeUndefined();
    expect(claimToon('k1', live)).toBe(TOONS[1]);
    expect(claimToon('extra', new Set([...keys.slice(1), 'extra']))).toBe(TOONS[0]);
  });

  it('matches the presentation of the agent name', () => {
    const live = new Set(['f', 'm']);
    expect(claimToon('f', live, 'f')?.fem).toBe(true);
    expect(claimToon('m', live, 'm')?.fem).toBe(false);
  });
});
