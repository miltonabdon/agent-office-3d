import { describe, expect, it } from 'vitest';
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { ACHIEVEMENTS, emptyData, loadData, observeAgents, sanitizeData, saveData, unlockedIds, ACHIEVEMENTS_KEY } from './achievements.ts';

const agent = (key: string, over: Partial<AgentSnapshot> = {}): AgentSnapshot =>
  ({
    key,
    provider: 'claude-code',
    kind: 'main',
    sessionId: `s-${key}`,
    shortId: key,
    name: key,
    color: '#888888',
    deskIndex: 0,
    state: 'working',
    stateSince: 0,
    createdAt: 0,
    lastEventAt: 0,
    toolCount: 0,
    errorCount: 0,
    recent: [],
    simulated: false,
    ...over,
  }) as AgentSnapshot;

function memStorage(initial?: string) {
  const m = new Map<string, string>(initial === undefined ? [] : [[ACHIEVEMENTS_KEY, initial]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('achievements', () => {
  it('counts only tool-call deltas after the first sighting and ignores simulated agents', () => {
    const last = new Map<string, number>();
    let d = emptyData();
    d = observeAgents(d, [agent('a', { toolCount: 500 }), agent('sim', { toolCount: 9, simulated: true })], last).data;
    expect(d.toolCalls).toBe(0);
    d = observeAgents(d, [agent('a', { toolCount: 530 })], last).data;
    expect(d.toolCalls).toBe(30);
    d = observeAgents(d, [agent('a', { toolCount: 530 })], last).data;
    expect(d.toolCalls).toBe(30);
  });

  it('tracks distinct sessions and max parallel subagents, and reports newly unlocked ids', () => {
    const last = new Map<string, number>();
    const subs = [1, 2, 3].map((i) => agent(`sub${i}`, { kind: 'subagent', sessionId: 'shared' }));
    const r = observeAgents(emptyData(), subs, last);
    expect(r.data.sessions).toBe(1);
    expect(r.data.maxParallel).toBe(3);
    expect(r.newly.sort()).toEqual(['garage', 'hackathon']);
    const again = observeAgents(r.data, subs.slice(0, 1), last);
    expect(again.data.maxParallel).toBe(3);
    expect(again.changed).toBe(false);
  });

  it('is monotonic and unlocks by threshold', () => {
    const d = { ...emptyData(), toolCalls: 1000, sessions: 1 };
    expect(unlockedIds(d)).toEqual(expect.arrayContaining(['garage', 'moveFast', 'disrupt']));
    expect(unlockedIds(d)).not.toContain('unicorn');
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('survives corrupt or hostile storage without throwing', () => {
    expect(loadData(memStorage('{not json'))).toEqual(emptyData());
    expect(loadData(memStorage('null'))).toEqual(emptyData());
    expect(sanitizeData({ toolCalls: -5, maxParallel: 'x', seen: [1, 'a', NaN], sessions: 3 })).toEqual({ toolCalls: 0, maxParallel: 0, seen: [1], sessions: 3 });
    expect(loadData({ getItem: () => { throw new Error('denied'); } })).toEqual(emptyData());
  });

  it('round-trips through storage and tolerates a failing setItem', () => {
    const s = memStorage();
    const d = { toolCalls: 12, maxParallel: 2, seen: [7], sessions: 1 };
    saveData(d, s);
    expect(loadData(s)).toEqual(d);
    expect(() => saveData(d, { setItem: () => { throw new Error('quota'); } })).not.toThrow();
  });
});
