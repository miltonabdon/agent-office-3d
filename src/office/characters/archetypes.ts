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
  /** Role gear replaced by the outfit (e.g. 'blazer' for the cardigan). */
  dropGear: readonly Gear[];
}

export const ARCHETYPES: Record<RoleId, ArchetypeLook> = {
  dev: { label: 'Founder', hair: 'shaggy', hairPool: ['shaggy', 'swept', 'curly', 'mop', 'short'], beard: 'stubble', glasses: null, outfit: 'hoodie', outfitColor: '#3d4a5c', outfitColor2: '#2b3440', dropGear: ['hood'] },
  qa: { label: 'Skeptic', hair: 'crown', hairPool: ['crown', 'buzz', 'bald', 'short'], beard: 'none', glasses: 'square', outfit: 'tee', outfitColor: '#5a4b3c', outfitColor2: '#e8e6df', dropGear: [] },
  architect: { label: 'Guru', hair: 'curly', hairPool: ['curly', 'long', 'crown'], beard: 'full', glasses: 'round', outfit: 'tee', outfitColor: '#4a6a55', outfitColor2: '#e8e6df', dropGear: [] },
  designer: { label: 'Optimist', hair: 'longStraight', hairPool: ['longStraight', 'long'], hairColor: '#7a4a2a', beard: 'none', glasses: 'round', frameColor: '#c7714d', outfit: 'tee', outfitColor: '#d9b26a', outfitColor2: '#e8e6df', dropGear: [] },
  devops: { label: 'Night owl', hair: 'mop', hairPool: ['mop', 'shaggy', 'longStraight'], hairColor: '#1f1f2e', beard: 'none', glasses: 'wire', outfit: 'tee', outfitColor: '#1d1f21', outfitColor2: '#3a3f3b', dropGear: ['hardhat'] },
  pm: { label: 'Organizer', hair: 'swept', hairPool: ['swept', 'short', 'slick'], beard: 'none', glasses: null, outfit: 'cardigan', outfitColor: '#8a6a4a', outfitColor2: '#e8e6df', dropGear: ['blazer'] },
  security: { label: 'Lurker', hair: 'buzz', hairPool: ['buzz', 'shaggy', 'short'], hairColor: '#1f1f2e', beard: 'goatee', glasses: null, outfit: 'hoodie', outfitColor: '#23272e', outfitColor2: '#12151b', dropGear: ['cap'] },
  analyst: { label: 'Numbers person', hair: 'short', hairPool: ['short', 'swept', 'slick', 'bun'], beard: 'none', glasses: 'wire', outfit: 'vest', outfitColor: '#5b6770', outfitColor2: '#e8e6df', dropGear: ['labcoat'] },
  gavin: { label: 'Executive', hair: 'slick', hairPool: ['slick', 'crown', 'swept'], hairColor: '#9ea3a8', beard: 'none', glasses: 'square', frameColor: '#2b2f2c', outfit: 'suit', outfitColor: '#2f3542', outfitColor2: '#e8e6df', dropGear: ['quarterzip'] },
};

/** Overlays the role archetype on a random look. Pure; returns a new object. */
export function applyArchetype(look: Look, role: RoleId): Look {
  const a = ARCHETYPES[role];
  const pool = a.hairPool;
  const hair = pool[hashString(`${look.skin}${look.pants}${look.shoes}${look.height}`) % pool.length];
  return {
    ...look,
    hair,
    hairColor: a.hairColor ?? look.hairColor,
    beard: a.beard,
    beardColor: a.hairColor ?? look.hairColor,
    accessory: a.glasses ? 'glasses' : look.accessory,
    glassesStyle: a.glasses ?? look.glassesStyle,
    frameColor: a.frameColor ?? look.frameColor,
    outfit: a.outfit,
    outfitColor: a.outfitColor,
    outfitColor2: a.outfitColor2,
  };
}

/** Role gear after the archetype replaced some of it. */
export function archetypeGear(gear: readonly Gear[], role: RoleId): Gear[] {
  const drop = ARCHETYPES[role].dropGear;
  return gear.filter((g) => !drop.includes(g));
}
