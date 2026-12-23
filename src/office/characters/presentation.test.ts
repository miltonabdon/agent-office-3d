import { describe, expect, it } from 'vitest';
import { FRIENDLY_NAMES } from '../../../shared/engine.ts';
import { applyArchetype, varyLook } from './archetypes.ts';
import { lookFor } from './look.ts';
import { FEMALE_NAMES, harmonizeLook, MALE_NAMES, presentationOf } from './presentation.ts';
import { ROLE_IDS } from '../../state/roles.ts';

describe('presentation', () => {
  it('classifies every default name', () => {
    for (const n of FRIENDLY_NAMES) expect(presentationOf(n), n).not.toBeNull();
    expect([...FEMALE_NAMES].some((n) => MALE_NAMES.has(n))).toBe(false);
  });
  it('ignores unknown names and strips a numeric suffix', () => {
    expect(presentationOf('Zed')).toBeNull();
    expect(presentationOf(undefined)).toBeNull();
    expect(presentationOf('Laurie 42')).toBe('f');
  });
  it('never gives a female name a beard or a male-coded cut, for any role and key', () => {
    for (const role of ROLE_IDS) {
      for (let i = 0; i < 40; i++) {
        const l = harmonizeLook(applyArchetype(lookFor(`k${i}`), role), 'Laurie');
        expect(l.beard).toBe('none');
        expect(['bald', 'buzz', 'crown', 'mop', 'shaggy', 'slick']).not.toContain(l.hair);
      }
    }
  });
  it('never gives a male name a bun or long straight hair', () => {
    for (const role of ROLE_IDS) {
      for (let i = 0; i < 40; i++) {
        const l = harmonizeLook(applyArchetype(lookFor(`k${i}`), role), 'Richard');
        expect(['bun', 'longStraight']).not.toContain(l.hair);
      }
    }
  });
  it('leaves custom names untouched', () => {
    const l = applyArchetype(lookFor('x'), 'architect');
    expect(harmonizeLook(l, 'Whatever')).toBe(l);
  });
});

describe('female and same-role looks on the office map', () => {
  it('gives every female name long or tied hair and the feminine details, in every role', () => {
    for (const role of ROLE_IDS) {
      for (let slot = 0; slot < 6; slot++) {
        const l = harmonizeLook(varyLook(applyArchetype(lookFor('k'), role), role, slot), 'Tara');
        expect(l.feminine).toBe(true);
        expect(['long', 'longStraight', 'bun']).toContain(l.hair);
      }
    }
  });
  it('never clones six agents of the same role', () => {
    for (const role of ROLE_IDS) {
      for (const name of ['Richard', 'Tara']) {
        const looks = [0, 1, 2, 3, 4, 5].map((s) => {
          const l = harmonizeLook(varyLook(applyArchetype(lookFor('k'), role), role, s), name);
          return `${l.hair}|${l.hairColor}|${l.outfit}|${l.outfitColor}|${l.skin}`;
        });
        expect(new Set(looks).size, `${role} ${name}`).toBe(6);
      }
    }
  });
});
