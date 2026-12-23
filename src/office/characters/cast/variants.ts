/**
 * Per-agent variation of the role costume. The role keeps its garment (that is what identifies it); hair, face
 * and colors change so that agents sharing a role never look like clones, and the look follows the gender of the
 * agent's name. Pure data, no three.js.
 */
import { presentationOf, type Presentation } from '../presentation.ts';
import type { RoleId } from '../../../state/roles.ts';
import { COSTUMES, type Costume, type Detail, type HairCut } from './costumes.ts';

const FEMALE_CUTS: ReadonlySet<HairCut> = new Set(['longDark', 'longBlonde', 'bob']);
const FEMALE_HAIR: readonly HairCut[] = ['longDark', 'bob', 'longBlonde'];
const MALE_HAIR: readonly HairCut[] = ['neat', 'messy', 'sidePart', 'sweptBack', 'curlyShort', 'bushy'];
const HAIR_COLORS = ['#1b1512', '#b5562b', '#d3a45c', '#3d2418', '#8c6a45', '#101015', '#9a9da3'];
const TOPS = ['#8c3b3b', '#2f6b4f', '#6a4a8c', '#b5762a', '#2b2f38', '#3f7f8c', '#a34f73'];
const PANTS = ['#2a2c33', '#5b7294', '#6b5d48', '#3b3f4a'];
const SKINS = ['#f3cfb2', '#c98f68', '#8d5a3b', '#eec1a0', '#a86f4a', '#e8b28c'];
const FEMININE: readonly Detail[] = ['lips', 'earrings'];
const FEMALE_SHAPE = { torso: 0.86, waist: 0.74, belly: 0, limbs: 0.8 };
const MALE_SHAPE = { torso: 1, waist: 0.98, belly: 0, limbs: 0.98 };

const cache = new Map<string, Costume>();

/** Cache key of the variant; agents with the same key look the same. */
export function variantKey(role: RoleId, presentation: Presentation, slot: number): string {
  return `${role}|${presentation ?? '-'}|${slot}`;
}

/** The costume of one agent. Slot 0 is the role's signature look whenever it matches the name. */
export function costumeFor(role: RoleId, name: string | undefined, slot: number): Costume {
  const presentation = presentationOf(name);
  const key = variantKey(role, presentation, slot);
  let costume = cache.get(key);
  if (!costume) cache.set(key, (costume = make(COSTUMES[role], presentation, slot)));
  return costume;
}

function make(base: Costume, presentation: Presentation, slot: number): Costume {
  const female = FEMALE_CUTS.has(base.hair.cut) && base.details.includes('lips');
  const f = presentation ? presentation === 'f' : female;
  const swap = f !== female;
  if (slot === 0 && !swap) return base;

  const cuts = f ? FEMALE_HAIR : MALE_HAIR;
  const hair = {
    cut: cuts[(slot + (f ? 0 : cuts.indexOf(base.hair.cut) + 1)) % cuts.length],
    color: slot === 0 ? base.hair.color : HAIR_COLORS[(slot - 1) % HAIR_COLORS.length],
  };
  let { details, shape, beard } = base;
  if (swap) {
    details = f ? [...details, ...FEMININE] : details.filter((d) => !FEMININE.includes(d));
    shape = f ? FEMALE_SHAPE : MALE_SHAPE;
  }
  if (f) beard = undefined;
  else if (slot > 0) beard = slot % 3 === 1 ? { style: 'stubble', color: hair.color } : slot % 3 === 2 ? { style: 'full', color: hair.color } : undefined;
  if (slot === 0) return { ...base, hair, details, shape, beard };

  const top = TOPS[(slot - 1) % TOPS.length];
  return {
    ...base,
    hair,
    details,
    shape,
    beard,
    skin: SKINS[(slot - 1) % SKINS.length],
    top,
    // A contrasting sleeve (shirt under a vest) stays; otherwise it is the same garment as the torso.
    sleeve: base.sleeve === base.top ? top : base.sleeve,
    pants: PANTS[(slot - 1) % PANTS.length],
  };
}

const slots = new Map<string, { group: string; slot: number }>();

/** Variant number an agent already has, without assigning one. */
export function slotOf(agentKey: string): number | undefined {
  return slots.get(agentKey)?.slot;
}

/**
 * Smallest variant number not taken by another living agent of the same role and gender, kept while the agent
 * lives. Calling it again for the same agent returns the same number.
 */
export function slotFor(agentKey: string, role: RoleId, name: string | undefined, liveKeys: ReadonlySet<string>): number {
  const group = `${role}|${presentationOf(name) ?? '-'}`;
  const held = slots.get(agentKey);
  if (held?.group === group) return held.slot;
  const taken = new Set<number>();
  for (const [key, s] of slots) {
    if (!liveKeys.has(key)) slots.delete(key);
    else if (key !== agentKey && s.group === group) taken.add(s.slot);
  }
  let slot = 0;
  while (taken.has(slot)) slot++;
  slots.set(agentKey, { group, slot });
  return slot;
}
