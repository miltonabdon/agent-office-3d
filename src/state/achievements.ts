/**
 * Parody achievements. Pure logic + local persistence (localStorage only, nothing leaves the
 * machine). Counters are derived from non-sensitive agent state only: tool-call counts, how many
 * subagents work in parallel and how many distinct sessions were seen. No prompts, tool inputs or
 * names are read or stored (sessions are kept as small numeric hashes).
 */
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { hashString } from '../office/util/random.ts';

export const ACHIEVEMENTS_KEY = 'agent-office-3d:achievements:v1';
const MAX_SEEN_SESSIONS = 200;

export type Metric = 'toolCalls' | 'maxParallel' | 'sessions';

export interface AchievementDef {
  id: string;
  metric: Metric;
  threshold: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'garage', metric: 'sessions', threshold: 1 },
  { id: 'seriesA', metric: 'sessions', threshold: 10 },
  { id: 'hackathon', metric: 'maxParallel', threshold: 3 },
  { id: 'headcount', metric: 'maxParallel', threshold: 6 },
  { id: 'moveFast', metric: 'toolCalls', threshold: 100 },
  { id: 'disrupt', metric: 'toolCalls', threshold: 1000 },
  { id: 'unicorn', metric: 'toolCalls', threshold: 10000 },
];

export interface AchievementData {
  toolCalls: number;
  maxParallel: number;
  /** Distinct sessions seen (bounded set of numeric hashes, newest last). */
  seen: number[];
  sessions: number;
}

export const emptyData = (): AchievementData => ({ toolCalls: 0, maxParallel: 0, seen: [], sessions: 0 });

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), 1e9) : 0);

/** Accept only well-typed values from storage; anything else yields fresh counters. */
export function sanitizeData(raw: unknown): AchievementData {
  if (!raw || typeof raw !== 'object') return emptyData();
  const r = raw as Record<string, unknown>;
  const seen = Array.isArray(r.seen) ? r.seen.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)).slice(-MAX_SEEN_SESSIONS) : [];
  return { toolCalls: count(r.toolCalls), maxParallel: count(r.maxParallel), seen, sessions: Math.max(count(r.sessions), seen.length) };
}

export function loadData(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): AchievementData {
  try {
    const raw = storage?.getItem(ACHIEVEMENTS_KEY);
    return raw ? sanitizeData(JSON.parse(raw)) : emptyData();
  } catch {
    return emptyData();
  }
}

export function saveData(data: AchievementData, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(ACHIEVEMENTS_KEY, JSON.stringify(data));
  } catch {
    // storage unavailable — ignore
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function metricValue(data: AchievementData, metric: Metric): number {
  return data[metric];
}

export function unlockedIds(data: AchievementData): string[] {
  return ACHIEVEMENTS.filter((a) => metricValue(data, a.metric) >= a.threshold).map((a) => a.id);
}

export interface ObserveResult {
  data: AchievementData;
  /** Ids unlocked by this observation. */
  newly: string[];
  changed: boolean;
}

/**
 * Folds the current agents into the counters. `lastTools` (in memory, per page load) holds the last
 * seen toolCount per agent: an agent seen for the first time sets its baseline without counting its
 * history, so reloading never double counts. Simulated (demo) agents are ignored.
 */
export function observeAgents(data: AchievementData, agents: readonly AgentSnapshot[], lastTools: Map<string, number>): ObserveResult {
  let toolCalls = data.toolCalls;
  let parallel = 0;
  let seen = data.seen;
  let sessions = data.sessions;
  for (const a of agents) {
    if (a.simulated) continue;
    const prev = lastTools.get(a.key);
    if (prev !== undefined && a.toolCount > prev) toolCalls += a.toolCount - prev;
    lastTools.set(a.key, a.toolCount);
    if (a.kind === 'subagent' && (a.state === 'working' || a.state === 'waiting')) parallel++;
    const h = hashString(a.sessionId);
    if (!seen.includes(h)) {
      seen = [...seen, h].slice(-MAX_SEEN_SESSIONS);
      sessions++;
    }
  }
  const next: AchievementData = { toolCalls: count(toolCalls), maxParallel: Math.max(data.maxParallel, parallel), seen, sessions };
  const changed = next.toolCalls !== data.toolCalls || next.maxParallel !== data.maxParallel || next.sessions !== data.sessions;
  if (!changed) return { data, newly: [], changed: false };
  const before = new Set(unlockedIds(data));
  return { data: next, newly: unlockedIds(next).filter((id) => !before.has(id)), changed: true };
}
