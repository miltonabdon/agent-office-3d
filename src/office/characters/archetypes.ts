/**
 * "Cast" archetypes (original parody silhouettes): each role gets a recognizable outfit, hair, facial hair
 * and glasses, so a role reads at a distance. Pure data + one pure function (no React / three.js).
 *
 * `applyArchetype` overlays the archetype on the agent's deterministic random look (skin, pants, shoes and
 * height stay per-agent). Role gear (hardhat, labcoat...) is still drawn on top; `dropGear` lists role gear
 * that the archetype outfit replaces.
 */
import type { Gear, RoleId } from '../../state/roles.ts';
import { hashString } from '../util/random.ts';
import type { BeardStyle, GlassesStyle, HairStyle, Look, Outfit } from './look.ts';

/** One wardrobe option of a role. */
export interface OutfitVariant {
  outfit: Outfit;
  outfitColor: string;
  outfitColor2: string;
}

export interface ArchetypeLook {
  /** Human-readable archetype label (generic; never a character name). */
  label: string;
  /** Signature hair (the cast card / debug scenes use it). */
  hair: HairStyle;
  /** Hair styles an agent of this role may get (first = `hair`). Picked per agent, deterministically. Must stay hat-safe. */
  hairPool: readonly HairStyle[];
  /** Overrides the random hair color when set. */
  hairColor?: string;
  beard: BeardStyle;
  /** `null` keeps whatever the look/role gear already decided; a style forces glasses on with that frame. */
  glasses: GlassesStyle | null;
  frameColor?: string;
  outfit: Outfit;
  outfitColor: string;
  outfitColor2: string;
  /** Wardrobe options for agents of this role (first = the signature outfit above). Picked per agent, deterministically. */
  outfitPool: readonly OutfitVariant[];
  /** Role gear replaced by the outfit (e.g. 'blazer' for the cardigan). */
  dropGear: readonly Gear[];
}

export const ARCHETYPES: Record<RoleId, ArchetypeLook> = {
  dev: { label: 'Founder', hair: 'shaggy', hairPool: ['shaggy', 'swept', 'curly', 'mop', 'short'], beard: 'stubble', glasses: null, outfit: 'hoodie', outfitColor: '#3d4a5c', outfitColor2: '#2b3440', outfitPool: [{ outfit: 'hoodie', outfitColor: '#3d4a5c', outfitColor2: '#2b3440' }, { outfit: 'hoodie', outfitColor: '#4a3d5c', outfitColor2: '#2f2840' }, { outfit: 'tee', outfitColor: '#2f5d62', outfitColor2: '#e8e6df' }, { outfit: 'hoodie', outfitColor: '#5c4a3d', outfitColor2: '#3a2f26' }], dropGear: ['hood'] },
  qa: { label: 'Skeptic', hair: 'crown', hairPool: ['crown', 'buzz', 'bald', 'short'], beard: 'none', glasses: 'square', outfit: 'tee', outfitColor: '#5a4b3c', outfitColor2: '#e8e6df', outfitPool: [{ outfit: 'tee', outfitColor: '#5a4b3c', outfitColor2: '#e8e6df' }, { outfit: 'tee', outfitColor: '#3f5a6e', outfitColor2: '#e8e6df' }, { outfit: 'cardigan', outfitColor: '#6b6f4e', outfitColor2: '#e8e6df' }, { outfit: 'vest', outfitColor: '#4a4f58', outfitColor2: '#e8e6df' }], dropGear: [] },
  architect: { label: 'Guru', hair: 'curly', hairPool: ['curly', 'long', 'crown'], beard: 'full', glasses: 'round', outfit: 'tee', outfitColor: '#4a6a55', outfitColor2: '#e8e6df', outfitPool: [{ outfit: 'tee', outfitColor: '#4a6a55', outfitColor2: '#e8e6df' }, { outfit: 'tee', outfitColor: '#5b4a6a', outfitColor2: '#e8e6df' }, { outfit: 'cardigan', outfitColor: '#4a5568', outfitColor2: '#e8e6df' }, { outfit: 'vest', outfitColor: '#6a5a4a', outfitColor2: '#e8e6df' }], dropGear: [] },
  designer: { label: 'Optimist', hair: 'longStraight', hairPool: ['longStraight', 'long'], hairColor: '#7a4a2a', beard: 'none', glasses: 'round', frameColor: '#c7714d', outfit: 'tee', outfitColor: '#d9b26a', outfitColor2: '#e8e6df', outfitPool: [{ outfit: 'tee', outfitColor: '#d9b26a', outfitColor2: '#e8e6df' }, { outfit: 'tee', outfitColor: '#c7714d', outfitColor2: '#e8e6df' }, { outfit: 'cardigan', outfitColor: '#8f6bb3', outfitColor2: '#e8e6df' }, { outfit: 'hoodie', outfitColor: '#e0a3b8', outfitColor2: '#b87a90' }], dropGear: [] },
  devops: { label: 'Night owl', hair: 'mop', hairPool: ['mop', 'shaggy', 'longStraight'], hairColor: '#1f1f2e', beard: 'none', glasses: 'wire', outfit: 'tee', outfitColor: '#1d1f21', outfitColor2: '#3a3f3b', outfitPool: [{ outfit: 'tee', outfitColor: '#1d1f21', outfitColor2: '#3a3f3b' }, { outfit: 'hoodie', outfitColor: '#3a3f3b', outfitColor2: '#262a28' }, { outfit: 'tee', outfitColor: '#2f3a4a', outfitColor2: '#3a3f3b' }, { outfit: 'vest', outfitColor: '#3a2f2b', outfitColor2: '#e8e6df' }], dropGear: ['hardhat'] },
  pm: { label: 'Organizer', hair: 'swept', hairPool: ['swept', 'short', 'slick'], beard: 'none', glasses: null, outfit: 'cardigan', outfitColor: '#8a6a4a', outfitColor2: '#e8e6df', outfitPool: [{ outfit: 'cardigan', outfitColor: '#8a6a4a', outfitColor2: '#e8e6df' }, { outfit: 'cardigan', outfitColor: '#4a6a8a', outfitColor2: '#e8e6df' }, { outfit: 'suit', outfitColor: '#4b5563', outfitColor2: '#e8e6df' }, { outfit: 'vest', outfitColor: '#7a4a4a', outfitColor2: '#e8e6df' }], dropGear: ['blazer'] },
  security: { label: 'Lurker', hair: 'buzz', hairPool: ['buzz', 'shaggy', 'short'], hairColor: '#1f1f2e', beard: 'goatee', glasses: null, outfit: 'hoodie', outfitColor: '#23272e', outfitColor2: '#12151b', outfitPool: [{ outfit: 'hoodie', outfitColor: '#23272e', outfitColor2: '#12151b' }, { outfit: 'hoodie', outfitColor: '#2b2330', outfitColor2: '#171219' }, { outfit: 'tee', outfitColor: '#1d1f21', outfitColor2: '#3a3f3b' }, { outfit: 'hoodie', outfitColor: '#2a3a2f', outfitColor2: '#161f19' }], dropGear: ['cap'] },
  analyst: { label: 'Numbers person', hair: 'short', hairPool: ['short', 'swept', 'slick', 'bun'], beard: 'none', glasses: 'wire', outfit: 'vest', outfitColor: '#5b6770', outfitColor2: '#e8e6df', outfitPool: [{ outfit: 'vest', outfitColor: '#5b6770', outfitColor2: '#e8e6df' }, { outfit: 'vest', outfitColor: '#6a5b70', outfitColor2: '#e8e6df' }, { outfit: 'cardigan', outfitColor: '#5b6770', outfitColor2: '#e8e6df' }, { outfit: 'tee', outfitColor: '#4a5a6a', outfitColor2: '#e8e6df' }], dropGear: ['labcoat'] },
  gavin: { label: 'Executive', hair: 'slick', hairPool: ['slick', 'crown', 'swept'], hairColor: '#9ea3a8', beard: 'none', glasses: 'square', frameColor: '#2b2f2c', outfit: 'suit', outfitColor: '#2f3542', outfitColor2: '#e8e6df', outfitPool: [{ outfit: 'suit', outfitColor: '#2f3542', outfitColor2: '#e8e6df' }, { outfit: 'suit', outfitColor: '#3b3b3b', outfitColor2: '#e8e6df' }, { outfit: 'suit', outfitColor: '#1f2a44', outfitColor2: '#e8e6df' }, { outfit: 'suit', outfitColor: '#4a4036', outfitColor2: '#e8e6df' }], dropGear: ['quarterzip'] },
};

/** Overlays the role archetype on a random look. Pure; returns a new object. */
export function applyArchetype(look: Look, role: RoleId): Look {
  const a = ARCHETYPES[role];
  const pool = a.hairPool;
  const hair = pool[hashString(`${look.skin}${look.pants}${look.shoes}${look.height}`) % pool.length];
  const wardrobe = a.outfitPool[hashString(`o${look.shoes}${look.skin}${look.height}${look.pants}`) % a.outfitPool.length];
  return {
    ...look,
    hair,
    hairColor: a.hairColor ?? look.hairColor,
    beard: a.beard,
    beardColor: a.hairColor ?? look.hairColor,
    accessory: a.glasses ? 'glasses' : look.accessory,
    glassesStyle: a.glasses ?? look.glassesStyle,
    frameColor: a.frameColor ?? look.frameColor,
    ...wardrobe,
  };
}

const VARIANT_HAIR = ['#1b1512', '#b5562b', '#d9b26a', '#3d2418', '#8c6a45', '#9ea3a8'];
const VARIANT_SKIN = ['#f6d3b3', '#d39a6f', '#8a5a3b', '#eab894', '#b07650'];

/**
 * Sets agents of one role apart: each variant number takes the next hair and outfit of the role, and from the
 * second agent on also its own hair color and skin. Slot 0 is the signature look. Pure.
 */
export function varyLook(look: Look, role: RoleId, slot: number): Look {
  const a = ARCHETYPES[role];
  const wardrobe = a.outfitPool[slot % a.outfitPool.length];
  const varied = { ...look, hair: a.hairPool[slot % a.hairPool.length], ...wardrobe };
  if (slot === 0) return varied;
  const hairColor = VARIANT_HAIR[(slot - 1) % VARIANT_HAIR.length];
  return { ...varied, hairColor, beardColor: hairColor, skin: VARIANT_SKIN[(slot - 1) % VARIANT_SKIN.length] };
}

/** Role gear after the archetype replaced some of it. */
export function archetypeGear(gear: readonly Gear[], role: RoleId): Gear[] {
  const drop = ARCHETYPES[role].dropGear;
  return gear.filter((g) => !drop.includes(g));
}
