/**
 * Developer-only debug scenes for demo mode: `#/office?demo=1&debug=vr` / `&debug=meditate` / `&debug=eat` / `&debug=roles`.
 * Inert unless the param is present AND the office is in demo mode (never in live mode).
 */
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { ROLE_IDS, type RoleId } from '../state/roles.ts';

export type DebugScene = 'vr' | 'meditate' | 'eat' | 'roles';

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
  return value === 'vr' || value === 'meditate' || value === 'eat' || value === 'roles' ? value : null;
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
  if (scene === 'vr') return [0, 1, 2].map((i) => make(i, `VR Tester ${i + 1}`, 'Developer', 'available'));
  if (scene === 'meditate') return [0, 1, 2].map((i) => make(i, `Zen Tester ${i + 1}`, 'Developer', 'available'));
  if (scene === 'eat') return [0, 1, 2].map((i) => make(i, `Pizza Tester ${i + 1}`, 'Developer', 'available'));
  return ROLE_IDS.map((id, i) => make(i, `Role: ${id}`, ROLE_TEXT[id], 'available'));
}
