/**
 * Pure choices for the ready-made models: which file each role wears and how each of its parts is painted
 * with the colors the role already has. No three.js, so it is unit-testable.
 */
import type { RoleId } from '../../state/roles.ts';
import type { Look } from './look.ts';

export type ModelName = 'casual' | 'hoodie' | 'suit' | 'adventurer';

export const MODEL_FOR: Record<RoleId, ModelName> = {
  dev: 'hoodie',
  qa: 'casual',
  architect: 'adventurer',
  designer: 'casual',
  devops: 'adventurer',
  pm: 'suit',
  security: 'hoodie',
  analyst: 'casual',
  gavin: 'suit',
};

export type Part = 'Head' | 'Body' | 'Legs' | 'Feet';

/** The main piece of clothing on the torso of each model. */
const GARMENT = new Set(['Purple', 'LightBrown', 'Suit', 'Green']);

/** New color for a model material, or null to keep the one it came with. */
export function partColor(part: Part, material: string, look: Look, agentColor: string): string | null {
  // Everyone wears long trousers: some models come in shorts, so the bare shins are painted too.
  if (part === 'Legs') return look.pants;
  if (material === 'Skin' || material === 'Skin_Darker') return look.skin;
  if (material === 'Eye') return null;
  if (part === 'Head') return material === 'Hair' ? look.hairColor : material === 'Eyebrows' ? look.beardColor : null;
  if (part === 'Feet') return look.shoes;
  if (material === 'Tie') return agentColor;
  if (!GARMENT.has(material)) return null;
  return look.outfit === 'none' ? agentColor : look.outfitColor;
}
