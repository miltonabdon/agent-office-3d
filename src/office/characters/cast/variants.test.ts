import { describe, expect, it } from 'vitest';
import { ROLE_IDS } from '../../../state/roles.ts';
import { COSTUMES } from './costumes.ts';
import { costumeFor, slotFor } from './variants.ts';

const look = (c: ReturnType<typeof costumeFor>) => `${c.hair.cut}|${c.hair.color}|${c.top}|${c.skin}|${c.pants}`;

describe('costume variants', () => {
  it('keeps the signature costume for the first agent whose name matches it', () => {
    expect(costumeFor('dev', 'Richard', 0)).toBe(COSTUMES.dev);
    expect(costumeFor('pm', 'Monica', 0)).toBe(COSTUMES.pm);
  });

  it('dresses a female name as a woman in every role', () => {
    for (const role of ROLE_IDS) {
      for (let slot = 0; slot < 6; slot++) {
        const c = costumeFor(role, 'Tara', slot);
        expect(c.beard, role).toBeUndefined();
        expect(['longDark', 'longBlonde', 'bob'], role).toContain(c.hair.cut);
        expect(c.details, role).toContain('lips');
      }
    }
  });

  it('dresses a male name as a man in every role', () => {
    for (const role of ROLE_IDS) {
      const c = costumeFor(role, 'Jared 12', 0);
      expect(c.details, role).not.toContain('lips');
      expect(c.details, role).not.toContain('earrings');
      expect(['longBlonde', 'bob'], role).not.toContain(c.hair.cut);
    }
  });

  it('never makes clones among six agents of the same role', () => {
    for (const role of ROLE_IDS) {
      for (const name of ['Richard', 'Tara', undefined]) {
        expect(new Set([0, 1, 2, 3, 4, 5].map((s) => look(costumeFor(role, name, s)))).size).toBe(6);
      }
    }
  });
});

describe('variant slots', () => {
  it('gives live agents of one role distinct, stable slots and reuses the freed ones', () => {
    const live = new Set(['a', 'b', 'c']);
    expect(['a', 'b', 'c'].map((k) => slotFor(k, 'dev', 'Richard', live))).toEqual([0, 1, 2]);
    expect(slotFor('b', 'dev', 'Richard', live)).toBe(1);
    const later = new Set(['b', 'c', 'd']);
    expect(slotFor('d', 'dev', 'Richard', later)).toBe(0);
    expect(slotFor('c', 'dev', 'Richard', later)).toBe(2);
  });
});
