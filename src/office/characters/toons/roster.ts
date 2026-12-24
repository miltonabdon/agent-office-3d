/**
 * Original sculpted characters (not based on any show or real person): each one has its own face, hair and
 * clothes. The agent keeps its own name; the character is only the figure. Pure data, no three.js.
 */
import type { Look } from '../look.ts';
import type { Presentation } from '../presentation.ts';

export type ToonId = 'ruivo' | 'grisalho' | 'careca' | 'cacheado' | 'grandao' | 'topete' | 'coque' | 'chanel' | 'cachos';
export type HairCut = 'crop' | 'sidePart' | 'none' | 'curls' | 'buzz' | 'quiff' | 'bun' | 'bob' | 'longCurls';
export type Facial = 'none' | 'mustache' | 'full' | 'stubble';
export type Glasses = 'none' | 'round' | 'square';
export type Clothes = 'flannel' | 'cardigan' | 'turtleneck' | 'tee' | 'polo' | 'bomber' | 'overall' | 'blazer' | 'sweater';

export interface Toon {
  id: ToonId;
  fem: boolean;
  /** Width / height factors of the whole figure. */
  w: number;
  h: number;
  hair: HairCut;
  facial: Facial;
  glasses: Glasses;
  clothes: Clothes;
  /** Face shape: jaw width (1 = average), nose size, brow tilt (+ = worried) and brow thickness. */
  face: { jaw: number; nose: number; tilt: number; brow: number };
  colors: Pick<Look, 'skin' | 'hairColor' | 'beardColor' | 'irisColor' | 'pants' | 'shoes' | 'frameColor' | 'outfitColor' | 'outfitColor2'>;
}

export const TOONS: readonly Toon[] = [
  { id: 'ruivo', fem: false, w: 0.92, h: 1.1, hair: 'crop', facial: 'stubble', glasses: 'none', clothes: 'flannel', face: { jaw: 0.95, nose: 1, tilt: 0.14, brow: 1 }, colors: { skin: '#f3c6a4', hairColor: '#b4522a', beardColor: '#a9603c', irisColor: '#4f7f5a', pants: '#3b4a63', shoes: '#6b4a32', frameColor: '#222222', outfitColor: '#2f6b4f', outfitColor2: '#d9d4c7' } },
  { id: 'grisalho', fem: false, w: 1.02, h: 1.06, hair: 'sidePart', facial: 'none', glasses: 'square', clothes: 'cardigan', face: { jaw: 1.02, nose: 1.12, tilt: -0.04, brow: 0.9 }, colors: { skin: '#e9b995', hairColor: '#b9bcc2', beardColor: '#b9bcc2', irisColor: '#5b7896', pants: '#4a4640', shoes: '#33231b', frameColor: '#2a2a2e', outfitColor: '#7a2e3a', outfitColor2: '#e8e2d4' } },
  { id: 'careca', fem: false, w: 1.06, h: 1, hair: 'none', facial: 'full', glasses: 'round', clothes: 'turtleneck', face: { jaw: 1.06, nose: 1.05, tilt: -0.08, brow: 1.25 }, colors: { skin: '#8d5a3c', hairColor: '#1d1512', beardColor: '#2a1d17', irisColor: '#3a2418', pants: '#2c2e35', shoes: '#15161a', frameColor: '#c9a24a', outfitColor: '#c4872b', outfitColor2: '#9c6a1d' } },
  { id: 'cacheado', fem: false, w: 0.96, h: 0.98, hair: 'curls', facial: 'mustache', glasses: 'none', clothes: 'tee', face: { jaw: 0.98, nose: 1.08, tilt: 0.06, brow: 1.2 }, colors: { skin: '#c68a62', hairColor: '#241712', beardColor: '#241712', irisColor: '#4a2f1c', pants: '#56616e', shoes: '#e8e4da', frameColor: '#222222', outfitColor: '#d9d2bf', outfitColor2: '#2f8f8a' } },
  { id: 'grandao', fem: false, w: 1.28, h: 1.1, hair: 'buzz', facial: 'stubble', glasses: 'none', clothes: 'polo', face: { jaw: 1.18, nose: 0.95, tilt: -0.16, brow: 1.15 }, colors: { skin: '#d9a178', hairColor: '#4a3626', beardColor: '#6a5040', irisColor: '#3d5c74', pants: '#2b2d31', shoes: '#141416', frameColor: '#222222', outfitColor: '#31486b', outfitColor2: '#223350' } },
  { id: 'topete', fem: false, w: 0.9, h: 1.04, hair: 'quiff', facial: 'none', glasses: 'none', clothes: 'bomber', face: { jaw: 0.9, nose: 0.92, tilt: 0.02, brow: 1 }, colors: { skin: '#f0caa6', hairColor: '#d8b25c', beardColor: '#b7944a', irisColor: '#4d84ad', pants: '#23252b', shoes: '#c9463d', frameColor: '#222222', outfitColor: '#4c5a34', outfitColor2: '#d97b29' } },
  { id: 'coque', fem: true, w: 0.92, h: 1, hair: 'bun', facial: 'none', glasses: 'round', clothes: 'overall', face: { jaw: 0.86, nose: 0.82, tilt: 0.04, brow: 0.7 }, colors: { skin: '#a96f4b', hairColor: '#2a1a14', beardColor: '#2a1a14', irisColor: '#44291a', pants: '#3f5f86', shoes: '#e0b23a', frameColor: '#8c2f45', outfitColor: '#e9dcc3', outfitColor2: '#3f5f86' } },
  { id: 'chanel', fem: true, w: 0.9, h: 1.04, hair: 'bob', facial: 'none', glasses: 'none', clothes: 'blazer', face: { jaw: 0.84, nose: 0.8, tilt: -0.1, brow: 0.7 }, colors: { skin: '#f4d0b4', hairColor: '#171419', beardColor: '#171419', irisColor: '#3f6170', pants: '#2a2c33', shoes: '#8c2f45', frameColor: '#222222', outfitColor: '#5b4a7d', outfitColor2: '#f1eee6' } },
  { id: 'cachos', fem: true, w: 0.96, h: 0.96, hair: 'longCurls', facial: 'none', glasses: 'none', clothes: 'sweater', face: { jaw: 0.9, nose: 0.86, tilt: 0.1, brow: 0.8 }, colors: { skin: '#e7b290', hairColor: '#6b3a22', beardColor: '#6b3a22', irisColor: '#6a4a24', pants: '#4b5563', shoes: '#f0ede5', frameColor: '#222222', outfitColor: '#c9584c', outfitColor2: '#f0d7a8' } },
];

const claims = new Map<string, Toon>();

/**
 * Gives the agent a free character that matches its name's presentation (one agent per character, kept while the
 * agent lives). Returns undefined when none is free: those agents keep the normal look.
 */
export function claimToon(agentKey: string, liveKeys: ReadonlySet<string>, presentation: Presentation = null): Toon | undefined {
  const fits = (t: Toon) => presentation === null || t.fem === (presentation === 'f');
  const held = claims.get(agentKey);
  if (held && fits(held)) return held;
  claims.delete(agentKey);
  for (const key of claims.keys()) if (!liveKeys.has(key)) claims.delete(key);
  const taken = new Set(claims.values());
  const free = TOONS.find((t) => !taken.has(t) && fits(t));
  if (free) claims.set(agentKey, free);
  return free;
}
