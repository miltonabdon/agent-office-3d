/**
 * Pure helpers for the cast-card portrait (agent editor): which look / gear a role would wear, the
 * signature line shown next to it and the turntable angle. No React / three.js, so it is unit-testable.
 *
 * `portraitSpec` mirrors how Character.tsx dresses a live agent (archetype overlay, gear replaced by the
 * outfit, role hats winning over the random hair, role eyewear winning over the random accessory).
 */
import { QUOTES, type QuoteLocale } from '../../state/quotes.ts';
import { ROLES, type Gear, type RoleId } from '../../state/roles.ts';
import { applyArchetype, archetypeGear, ARCHETYPES, varyLook } from './archetypes.ts';
import { lookFor, type Accessory, type Look } from './look.ts';
import { harmonizeLook } from './presentation.ts';

export interface PortraitSpec {
  roleId: RoleId;
  /** Look after the archetype overlay (when enabled). */
  look: Look;
  /** Look handed to the hair part (role hats replace beanies/caps/etc.). */
  hairLook: Look;
  gear: ReadonlySet<Gear>;
  accessory: Accessory | 'sunglasses';
  roleColor: string;
  /** Generic archetype label, or null when archetypes are off. */
  archetype: string | null;
}

export function portraitSpec(agentKey: string, roleId: RoleId, archetypes: boolean, name?: string, slot?: number): PortraitSpec {
  const role = ROLES[roleId];
  const base = lookFor(agentKey);
  let dressed = archetypes ? applyArchetype(base, roleId) : base;
  if (archetypes && slot !== undefined) dressed = varyLook(dressed, roleId, slot);
  const look = harmonizeLook(dressed, name);
  const gear = new Set<Gear>(archetypes ? archetypeGear(role.gear, roleId) : role.gear);
  const roleHat = gear.has('beret') || gear.has('hardhat') || gear.has('cap');
  const hairLook: Look = roleHat ? { ...look, hair: look.hair === 'long' || look.hair === 'longStraight' ? look.hair : 'short' } : look;
  const accessory = gear.has('headset') ? 'headset' : gear.has('glasses') ? 'glasses' : gear.has('sunglasses') ? 'sunglasses' : look.accessory;
  return { roleId, look, hairLook, gear, accessory, roleColor: role.color, archetype: archetypes ? ARCHETYPES[roleId].label : null };
}

/** The role's signature line: always the first quote of its pool (stable, so the card does not flicker). */
export function signatureQuote(locale: QuoteLocale, roleId: RoleId): string {
  return (QUOTES[locale] ?? QUOTES.en)[roleId][0];
}

/** Resting 3/4 view angle (rad). */
export const PORTRAIT_BASE_YAW = 0.55;
const TURN_SPEED = 0.45; // rad/s: a full turn in ~14 s

/** Turntable angle after `elapsed` seconds; frozen at the resting angle when motion is reduced. */
export function portraitYaw(elapsed: number, reducedMotion: boolean): number {
  return reducedMotion ? PORTRAIT_BASE_YAW : PORTRAIT_BASE_YAW + elapsed * TURN_SPEED;
}
