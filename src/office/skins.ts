/**
 * Office skins (T7): one pure table that re-themes the room in a single choice. A skin carries the
 * palette (floor / walls / accent / partitions / rugs / trim), the light parameters and a few prop colours.
 * The `default` skin holds the exact values the scene always used (a test pins them to PALETTE / '#77DD77', so
 * this module stays free of three.js and the store can import it), so it renders exactly as before. Original parody colours only: no logos or assets.
 * Consumers: room.ts (walls, LEDs, partitions, trim), textures.ts (floor, carpet, rug), Lights.tsx.
 */

export type SkinId = 'default' | 'pied-piper' | 'hooli' | 'raviga';

export const SKIN_IDS: readonly SkinId[] = ['default', 'pied-piper', 'hooli', 'raviga'];

export interface SkinPalette {
  /** Base wood plank colour of the main floor. */
  floor: string;
  /** Back wall and left wall faces. */
  wall: string;
  wallSide: string;
  /** LED strips / exit sign accent (the brand green in the default skin). */
  accent: string;
  /** Wall-cap, window and glass-frame graphite. */
  frame: string;
  /** Slab edge trim (front edges). */
  trim: string;
  /** Desk-cluster partition felt. */
  partition: string;
  /** Meeting-room carpet, workspace rug field and border. */
  carpet: string;
  rug: string;
  rugBorder: string;
}

export interface SkinLight {
  ambient: { color: string; intensity: number };
  hemisphere: { sky: string; ground: string; intensity: number };
  sun: { color: string; intensity: number };
  fill: { color: string; intensity: number };
  /** Lightformer environment intensity. */
  environment: number;
}

export interface Skin {
  id: SkinId;
  palette: SkinPalette;
  light: SkinLight;
}

const DEFAULT: Skin = {
  id: 'default',
  palette: {
    floor: '#c49a6c',
    wall: '#ece6db',
    wallSide: '#a9bca8',
    accent: '#77DD77',
    frame: '#2b2f2c',
    trim: '#8b5e3f',
    partition: '#8fa98c',
    carpet: '#6d8571',
    rug: '#4e7f78',
    rugBorder: '#3b625d',
  },
  light: {
    ambient: { color: '#fff4e6', intensity: 0.32 },
    hemisphere: { sky: '#eef3ff', ground: '#7a6450', intensity: 1.05 },
    sun: { color: '#ffe2c2', intensity: 3.3 },
    fill: { color: '#d6e4ff', intensity: 0.55 },
    environment: 0.55,
  },
};

export const SKINS: Record<SkinId, Skin> = {
  default: DEFAULT,
  // Garage: warm, worn wood tones, tungsten light.
  'pied-piper': {
    id: 'pied-piper',
    palette: {
      floor: '#b07a47',
      wall: '#e3cfae',
      wallSide: '#c9a477',
      accent: '#ffb347',
      frame: '#3a2a1e',
      trim: '#6b4328',
      partition: '#b5834f',
      carpet: '#8a6a45',
      rug: '#a5683c',
      rugBorder: '#6e4527',
    },
    light: {
      ambient: { color: '#ffe9cc', intensity: 0.36 },
      hemisphere: { sky: '#ffe8cf', ground: '#8a5f3a', intensity: 1.05 },
      sun: { color: '#ffcf96', intensity: 3.3 },
      fill: { color: '#ffd9ad', intensity: 0.45 },
      environment: 0.55,
    },
  },
  // Corporate glass: cool blues, bright cold light.
  hooli: {
    id: 'hooli',
    palette: {
      floor: '#9aa7b4',
      wall: '#e1e9f2',
      wallSide: '#b4c6da',
      accent: '#4aa3ff',
      frame: '#1f2a38',
      trim: '#46586c',
      partition: '#7d9bbb',
      carpet: '#4d6a8c',
      rug: '#3f6fa3',
      rugBorder: '#2b4a73',
    },
    light: {
      ambient: { color: '#e8f1ff', intensity: 0.36 },
      hemisphere: { sky: '#e4efff', ground: '#52627a', intensity: 1.1 },
      sun: { color: '#e8f0ff', intensity: 3.0 },
      fill: { color: '#bcd6ff', intensity: 0.7 },
      environment: 0.6,
    },
  },
  // Original parody venture-fund look: deep teal and violet, moody light.
  raviga: {
    id: 'raviga',
    palette: {
      floor: '#6d5a82',
      wall: '#b9b3d6',
      wallSide: '#5f9aa0',
      accent: '#b57bff',
      frame: '#1e1a2b',
      trim: '#3f3358',
      partition: '#4f8c93',
      carpet: '#3f5f7a',
      rug: '#2f7f86',
      rugBorder: '#4a3a6a',
    },
    light: {
      ambient: { color: '#e8e0ff', intensity: 0.38 },
      hemisphere: { sky: '#d9d0ff', ground: '#3f5560', intensity: 1.0 },
      sun: { color: '#e6d8ff', intensity: 2.9 },
      fill: { color: '#a8e4ee', intensity: 0.6 },
      environment: 0.55,
    },
  },
};

export function isSkinId(v: unknown): v is SkinId {
  return typeof v === 'string' && (SKIN_IDS as readonly string[]).includes(v);
}

/** Persisted / URL-provided id -> a known skin id; anything unknown falls back to `default`. */
export function sanitizeSkinId(v: unknown): SkinId {
  return isSkinId(v) ? v : 'default';
}

export function skinOf(id: unknown): Skin {
  return SKINS[sanitizeSkinId(id)];
}
