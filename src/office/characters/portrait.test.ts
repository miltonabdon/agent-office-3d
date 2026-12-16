import { describe, expect, it } from 'vitest';
import { QUOTES } from '../../state/quotes.ts';
import { ROLE_IDS, ROLES } from '../../state/roles.ts';
import { ARCHETYPES } from './archetypes.ts';
import { lookFor } from './look.ts';
import { portraitSpec, portraitYaw, PORTRAIT_BASE_YAW, signatureQuote } from './portrait.ts';

describe('portraitSpec', () => {
  it('without archetypes shows the random look of the agent key with the full role gear', () => {
    for (const id of ROLE_IDS) {
      const s = portraitSpec('agent-1', id, false);
      expect(s.look).toEqual(lookFor('agent-1'));
      expect([...s.gear].sort()).toEqual([...ROLES[id].gear].sort());
      expect(s.archetype).toBeNull();
      expect(s.roleColor).toBe(ROLES[id].color);
    }
  });

  it('with archetypes overlays the role archetype and drops replaced gear', () => {
    const dev = portraitSpec('agent-1', 'dev', true);
    expect(ARCHETYPES.dev.outfitPool.map((o) => o.outfit)).toContain(dev.look.outfit);
    expect(ARCHETYPES.dev.hairPool).toContain(dev.look.hair);
    expect(dev.archetype).toBe(ARCHETYPES.dev.label);
    expect(dev.gear.has('hood')).toBe(false);
    expect(dev.gear.has('headset')).toBe(true);
    expect(portraitSpec('agent-1', 'gavin', true).gear.has('quarterzip')).toBe(false);
    expect(portraitSpec('agent-1', 'pm', true).gear.has('blazer')).toBe(false);
  });

  it('keeps per-agent skin/pants/height while the role changes the silhouette', () => {
    const a = portraitSpec('agent-1', 'qa', true).look;
    const b = portraitSpec('agent-1', 'architect', true).look;
    expect(a.skin).toBe(b.skin);
    expect(a.height).toBe(b.height);
    expect(a.outfit === b.outfit && a.hair === b.hair && a.beard === b.beard).toBe(false);
  });

  it('is deterministic and does not mutate the shared role table', () => {
    const before = JSON.stringify(ROLES);
    expect(portraitSpec('k', 'devops', true)).toEqual(portraitSpec('k', 'devops', true));
    expect(JSON.stringify(ROLES)).toBe(before);
  });

  it('role hats replace the random hair, but long hair stays', () => {
    // the night-owl archetype drops the hardhat, so its mop hair stays visible
    expect(ARCHETYPES.devops.hairPool).toContain(portraitSpec('k', 'devops', true).hairLook.hair);
    // security (cap) without archetypes: any non-long hair collapses to 'short'
    const s = portraitSpec('k', 'security', false);
    expect(['short', 'long', 'longStraight']).toContain(s.hairLook.hair);
  });

  it('role eyewear/headset wins over the random accessory', () => {
    expect(portraitSpec('k', 'dev', false).accessory).toBe('headset');
    expect(portraitSpec('k', 'qa', false).accessory).toBe('glasses');
    expect(portraitSpec('k', 'security', false).accessory).toBe('sunglasses');
  });
});

describe('signatureQuote', () => {
  it('returns the first quote of the role in the requested locale', () => {
    for (const id of ROLE_IDS) {
      expect(signatureQuote('en', id)).toBe(QUOTES.en[id][0]);
      expect(signatureQuote('pt-BR', id)).toBe(QUOTES['pt-BR'][id][0]);
    }
  });
});

describe('portraitYaw', () => {
  it('turns with time and stays still under reduced motion', () => {
    expect(portraitYaw(0, false)).toBe(PORTRAIT_BASE_YAW);
    expect(portraitYaw(4, false)).toBeGreaterThan(portraitYaw(2, false));
    expect(portraitYaw(10, true)).toBe(PORTRAIT_BASE_YAW);
  });
});
