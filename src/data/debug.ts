/**
 * Developer-only debug scenes for demo mode: `#/office?demo=1&debug=vr` / `&debug=meditate` / `&debug=eat` / `&debug=roles` / `&debug=anton` / `&debug=props&focus=pizza|trophy|datacenter|whiteboard|sign|banner|seefood|garage|nucleus[&state=error|fx=score]`
 * / `&debug=cast[&archetypes=0|1][&state=available|working|waiting|done|error|unknown]` (the 9 roles standing in a row
 * facing the camera, no simulator and no wandering; `archetypes` overrides the setting for that scene only, without
 * persisting it; `state` forces all 9 agents into that state, default `available`, and the pinned agents show the
 * matching pose: type/tap/slump/puzzled/celebrate).
 * `&skin=default|pied-piper|hooli|raviga` previews an office skin in any demo view without persisting it (see `parseSkinOverride`).
 * The same scenes work in the incubator house: `map` picks its own spots and camera presets (HOUSE_PROP_FOCUS
 * has fewer `focus=` keys; the office-only ones are inert there).
 * Inert unless the param is present AND the office is in demo mode (never in live mode).
 */
import type { AgentSnapshot, AgentState } from '../../shared/protocol.ts';
import { CAST_ROW, HOUSE, PLACES, SCORE_BOARD, SIGN, SMOKE, SPLIT_X, SPLIT_Z } from '../office/house/layout.ts';
import { isSkinId, type SkinId } from '../office/skins.ts';
import { ROLE_IDS, type RoleId } from '../state/roles.ts';

export type DebugScene = 'vr' | 'meditate' | 'eat' | 'roles' | 'props' | 'anton' | 'cast';

/**
 * Camera presets for `#/office?demo=1&debug=props&focus=<name>`: orbit target (x, y, z) and a zoom
 * multiplier relative to the default framing. The props scene has no agents, so nothing wanders into frame.
 */
export const PROP_FOCUS = {
  pizza: { x: 10.0, y: 1.0, z: -5.9, zoom: 3.2 },
  trophy: { x: 1.2, y: 0.8, z: -8.75, zoom: 3.4 },
  datacenter: { x: -4.3, y: 1.0, z: -7.1, zoom: 2.4 },
  whiteboard: { x: -4.3, y: 1.2, z: 5.1, zoom: 3.0 },
  sign: { x: -5.4, y: 2.4, z: -9, zoom: 3.0 },
  seefood: { x: 9.25, y: 1.2, z: -5.85, zoom: 5 },
  banner: { x: -12.9, y: 2.4, z: -6.2, zoom: 3.0 },
  /** T4: Pied Piper garage (couch, dev tables, pizza boxes, board) and the Hooli room's "Nucleus" glass cube. */
  garage: { x: 0.4, y: 0.8, z: 1.9, zoom: 2.6 },
  nucleus: { x: 8.5, y: 1.0, z: -2.2, zoom: 3.4 },
} as const;
export type PropFocus = keyof typeof PROP_FOCUS;

export type DebugMap = 'office' | 'house';
export interface DebugCamera {
  x: number;
  y: number;
  z: number;
  zoom: number;
}

/** The incubator house's own `focus=` presets. */
export const HOUSE_PROP_FOCUS = {
  datacenter: { x: SMOKE.x, y: 1.2, z: SMOKE.z, zoom: 2.8 },
  whiteboard: { x: SCORE_BOARD.x, y: SCORE_BOARD.y, z: SCORE_BOARD.z, zoom: 3.0 },
  sign: { x: SIGN.x, y: SIGN.y, z: SIGN.z, zoom: 3.0 },
  garage: { x: (SPLIT_X + HOUSE.maxX) / 2, y: 0.8, z: (SPLIT_Z + HOUSE.maxZ) / 2, zoom: 2.2 },
  pizza: { x: PLACES.table.x, y: 0.9, z: PLACES.table.z, zoom: 3.4 },
} as const;

/** Reads `focus=` for the props scene; null when absent/unknown (for this map) or when the scene is not `props`. */
export function parsePropFocus(hash: string, mode: 'demo' | 'live', map: DebugMap = 'office'): DebugCamera | null {
  if (parseDebugScene(hash, mode) !== 'props') return null;
  const value = new URLSearchParams(hash.split('?')[1] ?? '').get('focus');
  const presets: Record<string, DebugCamera> = map === 'house' ? HOUSE_PROP_FOCUS : PROP_FOCUS;
  return value !== null && Object.prototype.hasOwnProperty.call(presets, value) ? presets[value] : null;
}

/**
 * Standing spots of the `cast` scene: the 9 roles in a shallow arc, left to right on screen in ROLE_IDS order,
 * all facing the default camera (azimuth 45 degrees, so it sits towards +x/+z). The row runs along the screen-horizontal
 * floor direction (1, 0, -1); the ends bow slightly towards the camera. The whole arc lies on free nav-grid
 * cells (checked by a test) between the desk cluster and the kitchen.
 */
export const CAST_SPACING = 1.5;
export const CAST_CENTER = { x: -2, z: -3.5 } as const;
/** Yaw that faces the default camera (the camera sits at +x/+z; facing = (sin yaw, cos yaw)). */
export const CAST_YAW = Math.PI / 4;
export interface CastSlot {
  x: number;
  z: number;
  yaw: number;
}
export function castSlots(map: DebugMap = 'office'): CastSlot[] {
  const half = (ROLE_IDS.length - 1) / 2;
  return ROLE_IDS.map((_, i) => {
    const t = i - half;
    if (map === 'house') {
      // Same arc, turned to the house camera; a flatter bow keeps the ends clear of the furniture.
      const along = t * CAST_SPACING;
      const bow = 0.04 * t * t;
      const sin = Math.sin(CAST_ROW.yaw);
      const cos = Math.cos(CAST_ROW.yaw);
      return { x: CAST_ROW.x + along * cos + bow * sin, z: CAST_ROW.z - along * sin + bow * cos, yaw: CAST_ROW.yaw };
    }
    const along = t * CAST_SPACING * Math.SQRT1_2;
    const bow = 0.07 * t * t * Math.SQRT1_2;
    return { x: CAST_CENTER.x + along + bow, z: CAST_CENTER.z - along + bow, yaw: CAST_YAW };
  });
}

/** Agent key of debug agent `i` (shared by the agent factory and the cast pin map). */
const debugKey = (i: number) => `demo:debug-${i}`;

/** Pin map for the crowd (agent key -> standing spot) in the `cast` scene; null for every other scene. */
export function castPins(scene: DebugScene | null, map: DebugMap = 'office'): Map<string, CastSlot> | null {
  if (scene !== 'cast') return null;
  return new Map(castSlots(map).map((slot, i) => [debugKey(i), slot]));
}

/** Camera framing of the `cast` scene (same shape as a PROP_FOCUS preset): the whole row, labels included. */
export const CAST_CAMERA = { x: -1.7, y: 0.9, z: -3.2, zoom: 2.1 } as const;

const HOUSE_CAST_CAMERA: DebugCamera = { x: CAST_ROW.x, y: 0.9, z: CAST_ROW.z, zoom: 1.3 };

/** Camera preset of the active debug scene (`props&focus=` or `cast`), or null. */
export function parseDebugCamera(hash: string, mode: 'demo' | 'live', map: DebugMap = 'office'): DebugCamera | null {
  if (parseDebugScene(hash, mode) === 'cast') return map === 'house' ? HOUSE_CAST_CAMERA : CAST_CAMERA;
  return parsePropFocus(hash, mode, map);
}

/** `archetypes=0|1` override for the `cast` scene only (debugging aid); null when absent or in any other scene. */
export function parseArchetypesOverride(hash: string, mode: 'demo' | 'live'): boolean | null {
  if (parseDebugScene(hash, mode) !== 'cast') return null;
  const value = new URLSearchParams(hash.split('?')[1] ?? '').get('archetypes');
  return value === '1' ? true : value === '0' ? false : null;
}

/** `skin=` preview override (demo mode only, never persisted); null when absent/unknown or in live mode. */
export function parseSkinOverride(hash: string, mode: 'demo' | 'live'): SkinId | null {
  if (mode !== 'demo') return null;
  const value = new URLSearchParams(hash.split('?')[1] ?? '').get('skin');
  return isSkinId(value) ? value : null;
}

const CAST_STATES: readonly AgentState[] = ['available', 'working', 'waiting', 'done', 'error', 'unknown'];

/** `state=` override for the `cast` scene only (forces all 9 agents into that state); null when absent/invalid or outside the scene. */
export function parseCastState(hash: string, mode: 'demo' | 'live'): AgentState | null {
  if (parseDebugScene(hash, mode) !== 'cast') return null;
  const value = new URLSearchParams(hash.split('?')[1] ?? '').get('state');
  return CAST_STATES.find((s) => s === value) ?? null;
}

/** Short role names shown as the agent label in the `cast` scene. */
const CAST_LABEL: Record<RoleId, string> = {
  dev: 'Dev',
  qa: 'QA',
  architect: 'Architect',
  designer: 'Designer',
  devops: 'DevOps',
  pm: 'PM',
  security: 'Security',
  analyst: 'Analyst',
  gavin: 'Visionary',
};

/** Role text that `roleFromText` resolves to each role (kept specific so it wins over derivation). */
const ROLE_TEXT: Record<RoleId, string> = {
  dev: 'Developer',
  qa: 'QA Tester',
  architect: 'Architect',
  designer: 'Designer',
  devops: 'DevOps',
  pm: 'Product Manager',
  security: 'Security',
  analyst: 'Analyst',
  gavin: 'Visionary',
};

/** True when the hash explicitly forces demo mode (the debug scenes never apply otherwise). */
export function hashIsDemo(hash: string): boolean {
  const params = new URLSearchParams(hash.split('?')[1] ?? '');
  return params.get('demo') === '1' || params.get('mode') === 'demo';
}

/** Reads `debug=` from a location hash; null when absent/unknown or when not in demo mode. */
export function parseDebugScene(hash: string, mode: 'demo' | 'live'): DebugScene | null {
  if (mode !== 'demo') return null;
  const value = new URLSearchParams(hash.split('?')[1] ?? '').get('debug');
  return value === 'vr' || value === 'meditate' || value === 'eat' || value === 'roles' || value === 'props' || value === 'anton' || value === 'cast' ? value : null;
}

/** Synthetic, clearly simulated agents for a debug scene. */
export function debugAgents(scene: DebugScene, now: number, castState: AgentState | null = null): AgentSnapshot[] {
  const make = (i: number, name: string, role: string, state: AgentSnapshot['state']): AgentSnapshot => ({
    key: debugKey(i),
    provider: 'demo',
    kind: 'main',
    sessionId: `debug-${i}`,
    shortId: `dbg-${i}`,
    name,
    role,
    color: '#8899aa',
    deskIndex: -1,
    state,
    stateSince: now,
    createdAt: now,
    lastEventAt: now,
    toolCount: 0,
    errorCount: 0,
    recent: [],
    simulated: true,
  });
  if (scene === 'props') return [];
  if (scene === 'anton') return [0, 1, 2].map((i) => make(i, `Anton Tester ${i + 1}`, 'Developer', 'error'));
  if (scene === 'vr') return [0, 1, 2].map((i) => make(i, `VR Tester ${i + 1}`, 'Developer', 'available'));
  if (scene === 'meditate') return [0, 1, 2].map((i) => make(i, `Zen Tester ${i + 1}`, 'Developer', 'available'));
  if (scene === 'eat') return [0, 1, 2].map((i) => make(i, `Pizza Tester ${i + 1}`, 'Developer', 'available'));
  if (scene === 'cast') return ROLE_IDS.map((id, i) => make(i, CAST_LABEL[id], ROLE_TEXT[id], castState ?? 'available'));
  return ROLE_IDS.map((id, i) => make(i, `Role: ${id}`, ROLE_TEXT[id], 'available'));
}

/**
 * Forces the T6 event effects on for visual validation, regardless of the Settings toggle: in the `props` scene,
 * `state=error` keeps the datacenter smoke/sparks running and `fx=score` repeats Weissman board bursts.
 * Null outside demo mode / the props scene or for any other value.
 */
export function parseForcedEffect(hash: string, mode: 'demo' | 'live'): 'error' | 'score' | null {
  if (parseDebugScene(hash, mode) !== 'props') return null;
  const params = new URLSearchParams(hash.split('?')[1] ?? '');
  if (params.get('state') === 'error') return 'error';
  if (params.get('fx') === 'score') return 'score';
  return null;
}

/** Demo-only map preview: `#/office?demo=1&map=house`. */
export function parseMapOverride(hash: string, mode: 'demo' | 'live'): 'office' | 'house' | null {
  if (mode !== 'demo') return null;
  const value = new URLSearchParams(hash.split('?')[1] ?? '').get('map');
  return value === 'office' || value === 'house' ? value : null;
}
