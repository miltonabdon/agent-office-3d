/**
 * Roles: what an agent "is" at a given moment (dev, QA, architect...) and how it dresses.
 *
 * Resolution order (see `resolveRole`):
 *  1. a role the user picked in the agent editor (profile.role !== 'auto');
 *  2. the agent's own role text, when it is specific (demo agents, subagent types: "QA Tester",
 *     "Plan", "Explore"...);
 *  3. otherwise the role is derived live from the tool the agent is using, and held for a few
 *     seconds so the character does not change clothes on every tool call.
 *
 * Pure TypeScript (no React / three.js) so it can be unit-tested.
 */
import type { AgentSnapshot } from '../../shared/protocol.ts';

export const ROLE_IDS = ['dev', 'qa', 'architect', 'designer', 'devops', 'pm', 'security', 'analyst', 'gavin'] as const;
export type RoleId = (typeof ROLE_IDS)[number];

/** Wearables the 3D character knows how to draw. */
export type Gear = 'hood' | 'headset' | 'glasses' | 'sunglasses' | 'lanyard' | 'tie' | 'tube' | 'beret' | 'scarf' | 'hardhat' | 'vest' | 'blazer' | 'cap' | 'shield' | 'labcoat' | 'earpiece' | 'quarterzip';

export interface RoleDef {
  id: RoleId;
  /** Chip / accent color (also used for the role-colored garments). */
  color: string;
  gear: readonly Gear[];
}

export const ROLES: Record<RoleId, RoleDef> = {
  dev: { id: 'dev', color: '#77DD77', gear: ['hood', 'headset'] },
  qa: { id: 'qa', color: '#6EE7D8', gear: ['glasses', 'lanyard'] },
  architect: { id: 'architect', color: '#7FB8FF', gear: ['tie', 'tube', 'glasses'] },
  designer: { id: 'designer', color: '#E58CFF', gear: ['beret', 'scarf'] },
  devops: { id: 'devops', color: '#FFB36B', gear: ['hardhat', 'vest'] },
  pm: { id: 'pm', color: '#FFE07A', gear: ['blazer', 'tie'] },
  security: { id: 'security', color: '#FF8A8A', gear: ['cap', 'sunglasses', 'shield'] },
  analyst: { id: 'analyst', color: '#B39DFF', gear: ['labcoat', 'glasses'] },
  /** "Visionary" executive (Silicon Valley parody): wireless earpiece + mic, quarter-zip. Never derived from tools. */
  gavin: { id: 'gavin', color: '#FF7AC6', gear: ['earpiece', 'quarterzip'] },
};

export const DEFAULT_ROLE: RoleId = 'dev';

export function isRoleId(v: unknown): v is RoleId {
  return typeof v === 'string' && (ROLE_IDS as readonly string[]).includes(v);
}

/* ------------------------------ role detection ----------------------------- */

const TEXT_RULES: [RegExp, RoleId][] = [
  [/\b(visionary|executive|exec|ceo|cto|founder)\b/i, 'gavin'],
  [/\b(qa|quality|test(er|ing)?|e2e|verif|review(er)?)\b/i, 'qa'],
  [/\b(architect|architecture|plan(ner)?|design[- ]?doc)\b/i, 'architect'],
  [/\b(design(er)?|ui|ux|frontend[- ]?design)\b/i, 'designer'],
  [/\b(devops|sre|infra(structure)?|deploy(ment)?|platform|ops|release)\b/i, 'devops'],
  [/\b(pm|product|manager|lead|scrum|orchestrat\w*)\b/i, 'pm'],
  [/\b(security|sec|pentest|audit)\b/i, 'security'],
  [/\b(analyst|analysis|data|research(er)?|explor\w*|ml)\b/i, 'analyst'],
  [/\b(dev(eloper)?|engineer|backend|frontend|full[- ]?stack|coder|general[- ]purpose|programmer)\b/i, 'dev'],
];

/** Role implied by free text (agent.role / subagent type), or null. */
export function roleFromText(text: string | undefined): RoleId | null {
  if (!text) return null;
  for (const [re, id] of TEXT_RULES) if (re.test(text)) return id;
  return null;
}

/** Roles that say nothing ("Claude Code", "subagent", provider ids...). */
const GENERIC = new Set(['claude code', 'subagent', 'demo agent', 'claude-code', 'codex', 'opencode', 'gemini-cli', 'openclaw', 'demo']);
export function isGenericRole(role: string | undefined): boolean {
  return !role || GENERIC.has(role.trim().toLowerCase());
}

/** Role implied by the tool being used right now, or null (= keep the current role). */
export function roleFromTool(tool: string | undefined): RoleId | null {
  if (!tool) return null;
  const t = tool.toLowerCase();
  if (/(playwright|chrome|browser|puppeteer|selenium|cypress|preview_|computer)/.test(t)) return 'qa';
  if (/(figma|design|canvas|artifact)/.test(t)) return 'designer';
  if (/(terraform|kubectl|docker|aws|vercel|deploy|ssh|cloud)/.test(t)) return 'devops';
  if (/(sentry|snyk|sonar|greptile|security)/.test(t)) return 'security';
  if (/^(edit|write|multiedit|notebookedit|applypatch|apply_patch)$/.test(t)) return 'dev';
  if (/^(exitplanmode|enterplanmode|todowrite|taskcreate|taskupdate|tasklist|askuserquestion)$/.test(t)) return 'architect';
  if (/^(task|agent|sendmessage|skill)$/.test(t)) return 'pm';
  if (/^(read|grep|glob|ls|websearch|webfetch|lsp)$/.test(t) || /search|fetch|query|read_/.test(t)) return 'analyst';
  return null;
}

/** How long a live-derived role is held before another one may replace it. */
export const ROLE_HOLD_MS = 4000;

export interface DerivedRole {
  id: RoleId;
  /** Epoch ms when `id` was set. */
  since: number;
}

/**
 * Live role of an agent (profile excluded). `prev` makes the result sticky: a new role only
 * replaces the previous one after ROLE_HOLD_MS, and tools with no opinion keep the current role.
 */
export function deriveRole(agent: Pick<AgentSnapshot, 'role' | 'currentTool' | 'state' | 'kind'>, prev: DerivedRole | undefined, now: number): DerivedRole {
  // A specific role text pins the role (demo agents, named subagents).
  const fixed = isGenericRole(agent.role) ? null : roleFromText(agent.role);
  if (fixed) return prev?.id === fixed ? prev : { id: fixed, since: now };
  const live = agent.state === 'working' ? roleFromTool(agent.currentTool) : null;
  if (!prev) return { id: live ?? DEFAULT_ROLE, since: now };
  if (!live || live === prev.id) return prev;
  if (now - prev.since < ROLE_HOLD_MS) return prev;
  return { id: live, since: now };
}

/* -------------------------------- profiles --------------------------------- */

/** User overrides for one agent, keyed by agent.key and persisted in localStorage. */
export interface AgentProfile {
  name?: string;
  /** 'auto' (or missing) = derive the role; otherwise a fixed role. */
  role?: 'auto' | RoleId;
  /** Free-text title shown instead of the role label (e.g. "Tech Lead"). */
  title?: string;
}

export const MAX_NAME = 24;
export const MAX_TITLE = 28;
export const MAX_PROFILES = 300;
export const MAX_PROJECT_PROFILES = 200;

function cleanText(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  // Whitespace (incl. newlines/tabs) collapses to one space first; any other control char is dropped.
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
  return s || undefined;
}

/** Normalizes untrusted input (form / storage) into a profile; empty profile → null. */
export function sanitizeProfile(raw: unknown): AgentProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = cleanText(r.name, MAX_NAME);
  const title = cleanText(r.title, MAX_TITLE);
  const role = isRoleId(r.role) ? r.role : undefined;
  if (!name && !title && !role) return null;
  const out: AgentProfile = {};
  if (name) out.name = name;
  if (role) out.role = role;
  if (title) out.title = title;
  return out;
}

export function sanitizeProfiles(raw: unknown, max: number = MAX_PROFILES): Record<string, AgentProfile> {
  const out: Record<string, AgentProfile> = {};
  if (!raw || typeof raw !== 'object') return out;
  let n = 0;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (n >= max) break;
    if (key === '__proto__') continue;
    const p = sanitizeProfile(value);
    if (p) {
      out[key] = p;
      n++;
    }
  }
  return out;
}

/** Final role id of an agent given its profile and live-derived role. */
export function resolveRole(profile: AgentProfile | undefined, derived: DerivedRole | undefined): RoleId {
  if (profile?.role && profile.role !== 'auto') return profile.role;
  return derived?.id ?? DEFAULT_ROLE;
}

/** Profile that applies to an agent: its own > (main agents only) the project default. */
export function effectiveProfile(
  own: AgentProfile | undefined,
  projectDefault: AgentProfile | undefined,
  kind: AgentSnapshot['kind'] | undefined,
): AgentProfile | undefined {
  if (own) return own;
  return kind === 'main' ? projectDefault : undefined;
}

/** Normalized project key (display name of the project folder), or null when unusable. */
export function projectKeyOf(projectName: string | undefined): string | null {
  return cleanText(projectName, 120) ?? null;
}
