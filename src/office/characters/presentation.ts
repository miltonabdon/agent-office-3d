/**
 * Keeps the look coherent with the agent's default name: a female series name never gets a beard or a
 * buzz/bald cut, a male one never gets a bun or long straight hair. Names we do not know (custom names,
 * other projects) leave the look untouched. Pure; returns a new object.
 */
import { hashString } from '../util/random.ts';
import type { HairStyle, Look } from './look.ts';

/** Female first names in the default cast (see FRIENDLY_NAMES in shared/engine.ts). */
export const FEMALE_NAMES: ReadonlySet<string> = new Set(['monica', 'laurie', 'carla', 'fiona', 'winnie', 'jan']);
/** Male first names in the default cast. */
export const MALE_NAMES: ReadonlySet<string> = new Set([
  'richard', 'erlich', 'gilfoyle', 'dinesh', 'jared', 'gavin', 'jian-yang', 'big head', 'russ', 'peter', 'jack', 'bachman', 'ron',
  'denpok', 'keenan', 'nelson', 'cyrus', 'ed', 'doug', 'hoover', 'colin', 'pete', 'aly', 'dan',
]);

export type Presentation = 'f' | 'm' | null;

/** Presentation for a display name; accepts a numeric suffix ("Jared 42") from the name fallback. */
export function presentationOf(name: string | undefined): Presentation {
  if (!name) return null;
  const n = name.trim().toLowerCase().replace(/\s+\d+$/, '');
  if (FEMALE_NAMES.has(n)) return 'f';
  if (MALE_NAMES.has(n)) return 'm';
  return null;
}

const FEMALE_HAIR: readonly HairStyle[] = ['long', 'longStraight', 'bun', 'curly', 'swept', 'short'];
const MALE_BLOCKED: ReadonlySet<HairStyle> = new Set(['bun', 'longStraight']);
const MALE_FALLBACK: readonly HairStyle[] = ['short', 'swept', 'slick'];

export function harmonizeLook(look: Look, name: string | undefined): Look {
  const p = presentationOf(name);
  if (!p) return look;
  const h = hashString(`${look.skin}${look.pants}${look.height}`);
  if (p === 'f') {
    const hairOk = look.hair === 'beanie' || look.hair === 'cap' || FEMALE_HAIR.includes(look.hair);
    return { ...look, beard: 'none', hair: hairOk ? look.hair : FEMALE_HAIR[h % FEMALE_HAIR.length] };
  }
  return MALE_BLOCKED.has(look.hair) ? { ...look, hair: MALE_FALLBACK[h % MALE_FALLBACK.length] } : look;
}
