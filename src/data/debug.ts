/**
 * Developer-only debug scenes for demo mode: `#/office?demo=1&debug=vr` / `&debug=meditate` / `&debug=eat` / `&debug=roles` / `&debug=anton` / `&debug=props&focus=pizza|trophy|datacenter|whiteboard|sign|banner|seefood`.
 * Inert unless the param is present AND the office is in demo mode (never in live mode).
 */
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { ROLE_IDS, type RoleId } from '../state/roles.ts';

export type DebugScene = 'vr' | 'meditate' | 'eat' | 'roles' | 'props' | 'anton';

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
} as const;
export type PropFocus = keyof typeof PROP_FOCUS;

/** Reads `focus=` for the props scene; null when absent/unknown or when the scene is not `props`. */
export function parsePropFocus(hash: string, mode: 'demo' | 'live'): (typeof PROP_FOCUS)[PropFocus] | null {
  if (parseDebugScene(hash, mode) !== 'props') return null;
  const value = new URLSearchParams(hash.split('?')[1] ?? '').get('focus');
  return value !== null && Object.prototype.hasOwnProperty.call(PROP_FOCUS, value) ? PROP_FOCUS[value as PropFocus] : null;
}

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
  return value === 'vr' || value === 'meditate' || value === 'eat' || value === 'roles' || value === 'props' || value === 'anton' ? value : null;
}

/** Synthetic, clearly simulated agents for a debug scene. */
export function debugAgents(scene: DebugScene, now: number): AgentSnapshot[] {
  const make = (i: number, name: string, role: string, state: AgentSnapshot['state']): AgentSnapshot => ({
    key: `demo:debug-${i}`,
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
  return ROLE_IDS.map((id, i) => make(i, `Role: ${id}`, ROLE_TEXT[id], 'available'));
}
