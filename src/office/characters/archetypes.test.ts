import { describe, expect, it } from 'vitest';
import { ROLE_IDS, ROLES } from '../../state/roles.ts';
import { ARCHETYPES, applyArchetype, archetypeGear } from './archetypes.ts';
import { lookFor } from './look.ts';

describe('lookFor', () => {
  it('is deterministic and has no archetype fields set', () => {
    const a = lookFor('agent-1');
    expect(lookFor('agent-1')).toEqual(a);
    expect(a.beard).toBe('none');
    expect(a.outfit).toBe('none');
  });
});

describe('archetypes', () => {
  it('defines one archetype per role', () => {
    for (const id of ROLE_IDS) expect(ARCHETYPES[id]).toBeDefined();
  });

  it('hair silhouettes are varied: at most two roles share a hair style', () => {
    const counts = new Map<string, number>();
    for (const a of Object.values(ARCHETYPES)) counts.set(a.hair, (counts.get(a.hair) ?? 0) + 1);
    expect(counts.size).toBeGreaterThanOrEqual(7);
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(2);
  });

  it('hair pools start with the signature hair and give agents of one role different hair', () => {
    for (const id of ROLE_IDS) {
      const a = ARCHETYPES[id];
      expect(a.hairPool[0]).toBe(a.hair);
    }
    const styles = new Set(Array.from({ length: 40 }, (_, i) => applyArchetype(lookFor(`agent-${i}`), 'dev').hair));
    expect(styles.size).toBeGreaterThanOrEqual(4);
    expect(applyArchetype(lookFor('agent-3'), 'dev')).toEqual(applyArchetype(lookFor('agent-3'), 'dev'));
  });

  it('outfit pools start with the signature outfit and give agents of one role different clothes', () => {
    for (const id of ROLE_IDS) {
      const a = ARCHETYPES[id];
      expect(a.outfitPool[0]).toEqual({ outfit: a.outfit, outfitColor: a.outfitColor, outfitColor2: a.outfitColor2 });
    }
    const looks = Array.from({ length: 40 }, (_, i) => applyArchetype(lookFor(`agent-${i}`), 'dev'));
    expect(new Set(looks.map((l) => `${l.outfit}${l.outfitColor}`)).size).toBeGreaterThanOrEqual(3);
  });

  it('every role is visually distinguishable (unique hair/beard/outfit/glasses combination)', () => {
    const sigs = ROLE_IDS.map((id) => {
      const a = ARCHETYPES[id];
      return [a.hair, a.beard, a.glasses, a.outfit, a.outfitColor].join('|');
    });
    expect(new Set(sigs).size).toBe(ROLE_IDS.length);
  });

  it('applyArchetype keeps per-agent skin/pants/shoes/height and does not mutate the input', () => {
    const base = lookFor('agent-2');
    const frozen = JSON.stringify(base);
    const out = applyArchetype(base, 'architect');
    expect(JSON.stringify(base)).toBe(frozen);
    expect(out.skin).toBe(base.skin);
    expect(out.pants).toBe(base.pants);
    expect(out.shoes).toBe(base.shoes);
    expect(out.height).toBe(base.height);
    expect(out.beard).toBe('full');
    expect(out.outfit).toBe('tee');
  });

  it('forces glasses on only when the archetype asks for them', () => {
    const base = { ...lookFor('agent-3'), accessory: 'headset' as const };
    expect(applyArchetype(base, 'qa').accessory).toBe('glasses');
    expect(applyArchetype(base, 'qa').glassesStyle).toBe('square');
    expect(applyArchetype(base, 'dev').accessory).toBe('headset');
  });

  it('drops replaced role gear only', () => {
    expect(archetypeGear(ROLES.pm.gear, 'pm')).not.toContain('blazer');
    expect(archetypeGear(ROLES.pm.gear, 'pm')).toContain('tie');
    // the analyst's vest outfit replaces the lab coat (which used to cover it); glasses stay
    expect(archetypeGear(ROLES.analyst.gear, 'analyst')).toEqual(['glasses']);
    expect(archetypeGear(ROLES.qa.gear, 'qa')).toEqual([...ROLES.qa.gear]);
  });
});
