import { describe, expect, it } from 'vitest';
import { CAST_NAMES, castNameFor } from './castNames.ts';
import { ROLE_IDS } from './roles.ts';

describe('castNames', () => {
  it('names every role with a short, non-empty first name', () => {
    for (const id of ROLE_IDS) {
      expect(CAST_NAMES[id].length).toBeGreaterThan(0);
      expect(CAST_NAMES[id].length).toBeLessThanOrEqual(12);
    }
  });
  it('uses a different name per role', () => {
    expect(new Set(ROLE_IDS.map((id) => CAST_NAMES[id])).size).toBe(ROLE_IDS.length);
  });
  it('returns null while disabled', () => {
    expect(castNameFor('dev', false)).toBeNull();
    expect(castNameFor('dev', true)).toBe('Richard');
  });
});
