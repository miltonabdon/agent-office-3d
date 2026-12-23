/**
 * One fixed costume per role: an original parody of a recognizable type (hair, clothes, build and accessories),
 * never an actor's face. Pure data, no three.js.
 */
import type { RoleId } from '../../../state/roles.ts';

export type ModelName = 'casual' | 'hoodie' | 'suit';

export type HairCut = 'curlyShort' | 'neat' | 'bushy' | 'sidePart' | 'longDark' | 'longBlonde' | 'messy' | 'bob' | 'sweptBack';
export type Beard = 'stubble' | 'full' | 'erlich';

export type Detail =
  | 'zipper'
  | 'drawstrings'
  | 'innerTee'
  | 'collar'
  | 'placket'
  | 'vestFront'
  | 'openJacket'
  | 'lapels'
  | 'tie'
  | 'chain'
  | 'emblem'
  | 'stripes'
  | 'belt'
  | 'turtleneck'
  | 'earrings'
  | 'lips'
  | 'lanyard';

export interface Costume {
  model: ModelName;
  skin: string;
  hair: { cut: HairCut; color: string };
  beard?: { style: Beard; color: string };
  glasses?: { shape: 'round' | 'rect' | 'thin'; color: string };
  /** Body shape factors applied to the model (1 = as modelled). */
  shape: { torso: number; waist: number; belly: number; limbs: number };
  /** Main garment on the torso, and on the arms when it differs. */
  top: string;
  sleeve: string;
  /** Long sleeves cover the forearms; short ones leave them bare. */
  longSleeves: boolean;
  /** Color of the inner layer / collar / trim details. */
  accent: string;
  accent2: string;
  pants: string;
  shoes: string;
  soles: string;
  details: readonly Detail[];
}

export const COSTUMES: Record<RoleId, Costume> = {
  // The founder: skinny, short brown curls, zip hoodie over a tee, jeans and grey sneakers.
  dev: {
    model: 'hoodie',
    skin: '#eec1a0',
    hair: { cut: 'curlyShort', color: '#7a5233' },
    shape: { torso: 0.9, waist: 0.88, belly: 0, limbs: 0.88 },
    top: '#47699c',
    sleeve: '#47699c',
    longSleeves: true,
    accent: '#d9d5cb',
    accent2: '#2f4468',
    pants: '#33445e',
    shoes: '#8b9096',
    soles: '#e9e7e0',
    details: ['innerTee', 'zipper', 'drawstrings'],
  },
  // Neat black hair, stubble, a teal track jacket with white trim and a gold chain.
  qa: {
    model: 'casual',
    skin: '#a86f4a',
    hair: { cut: 'neat', color: '#14100f' },
    beard: { style: 'stubble', color: '#3a2a24' },
    shape: { torso: 1, waist: 1, belly: 0.01, limbs: 0.98 },
    top: '#147d7a',
    sleeve: '#147d7a',
    longSleeves: true,
    accent: '#f2f1ec',
    accent2: '#e2b23c',
    pants: '#26282e',
    shoes: '#f2f1ec',
    soles: '#c9372c',
    details: ['innerTee', 'zipper', 'stripes', 'chain'],
  },
  // The incubator host: big build, bushy curls, sideburns and goatee, loud shirt under an open jacket.
  architect: {
    model: 'casual',
    skin: '#e8b28c',
    hair: { cut: 'bushy', color: '#5a3b24' },
    beard: { style: 'erlich', color: '#5a3b24' },
    shape: { torso: 1.16, waist: 1.26, belly: 0.075, limbs: 1.12 },
    top: '#6b4a32',
    sleeve: '#6b4a32',
    longSleeves: true,
    accent: '#e0a52e',
    accent2: '#b8362c',
    pants: '#4a4238',
    shoes: '#5f3f2b',
    soles: '#2b211a',
    details: ['openJacket', 'emblem', 'belt'],
  },
  // The relentlessly polite one: side part, button-up under a navy fleece vest, khakis.
  designer: {
    model: 'casual',
    skin: '#f3cfb2',
    hair: { cut: 'sidePart', color: '#a9784a' },
    shape: { torso: 0.88, waist: 0.86, belly: 0, limbs: 0.86 },
    top: '#2c3d5c',
    sleeve: '#a9c6e8',
    longSleeves: true,
    accent: '#cfe0f5',
    accent2: '#1d2a42',
    pants: '#b6a076',
    shoes: '#6b4a32',
    soles: '#3a2c20',
    details: ['collar', 'vestFront', 'belt', 'lanyard'],
  },
  // Long dark hair, short beard, rectangular glasses, black tee with an emblem, black jeans and boots.
  devops: {
    model: 'casual',
    skin: '#e9c4a8',
    hair: { cut: 'longDark', color: '#1b1512' },
    beard: { style: 'full', color: '#241b16' },
    glasses: { shape: 'rect', color: '#101113' },
    shape: { torso: 0.94, waist: 0.92, belly: 0, limbs: 0.92 },
    top: '#17181a',
    sleeve: '#17181a',
    longSleeves: false,
    accent: '#a8323a',
    accent2: '#d7d3c8',
    pants: '#1e2024',
    shoes: '#141414',
    soles: '#26221d',
    details: ['emblem', 'belt'],
  },
  // Long blonde hair, teal blouse under a fitted dark blazer, dark trousers, earrings.
  pm: {
    model: 'suit',
    skin: '#f4cdb0',
    hair: { cut: 'longBlonde', color: '#d3a45c' },
    shape: { torso: 0.86, waist: 0.74, belly: 0, limbs: 0.8 },
    top: '#43304f',
    sleeve: '#43304f',
    longSleeves: true,
    accent: '#3fa7a0',
    accent2: '#e2b23c',
    pants: '#2b2a33',
    shoes: '#7a2e24',
    soles: '#3a1a14',
    details: ['lapels', 'earrings', 'lips'],
  },
  // Easygoing: soft build, messy mop, olive polo, relaxed jeans.
  security: {
    model: 'casual',
    skin: '#f0c5a5',
    hair: { cut: 'messy', color: '#4a3120' },
    shape: { torso: 1.08, waist: 1.14, belly: 0.035, limbs: 1.05 },
    top: '#77844a',
    sleeve: '#77844a',
    longSleeves: false,
    accent: '#d8d2b8',
    accent2: '#4f5a30',
    pants: '#5b7294',
    shoes: '#e4e0d6',
    soles: '#8a5a3b',
    details: ['collar', 'placket'],
  },
  // The investor's numbers person: straight bob, thin glasses, buttoned grey blazer.
  analyst: {
    model: 'suit',
    skin: '#f2d0bc',
    hair: { cut: 'bob', color: '#6b4630' },
    glasses: { shape: 'thin', color: '#3b3f45' },
    shape: { torso: 0.82, waist: 0.74, belly: 0, limbs: 0.76 },
    top: '#8d929b',
    sleeve: '#8d929b',
    longSleeves: true,
    accent: '#f2f1ec',
    accent2: '#6a707a',
    pants: '#4a4e57',
    shoes: '#1d1f23',
    soles: '#111214',
    details: ['lapels', 'collar', 'lips'],
  },
  // The executive: swept-back silver hair, black turtleneck under a charcoal jacket.
  gavin: {
    model: 'suit',
    skin: '#e5b492',
    hair: { cut: 'sweptBack', color: '#b9bdc2' },
    shape: { torso: 1.08, waist: 1.06, belly: 0.02, limbs: 1.02 },
    top: '#333844',
    sleeve: '#333844',
    longSleeves: true,
    accent: '#14151a',
    accent2: '#c9a24a',
    pants: '#2a2e38',
    shoes: '#17130f',
    soles: '#0e0c0a',
    details: ['turtleneck', 'lapels', 'belt'],
  },
};
