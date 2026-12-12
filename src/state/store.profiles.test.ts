// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { roleIdOf, useOfficeStore } from './store.ts';

function mk(over: Partial<AgentSnapshot> = {}): AgentSnapshot {
  return {
    key: 'demo:s1',
    provider: 'demo',
    kind: 'main',
    sessionId: 's1',
    shortId: 'dm-1',
    name: 'Grace',
    role: 'Claude Code',
    color: '#77DD77',
    deskIndex: 0,
    state: 'working',
    stateSince: 0,
    currentTool: 'Edit',
    createdAt: 0,
    lastEventAt: 0,
    toolCount: 0,
    errorCount: 0,
    recent: [],
    simulated: true,
    ...over,
  };
}

describe('agent profiles in the store', () => {
  beforeEach(() => {
    localStorage.clear();
    useOfficeStore.setState({ agents: {}, baseAgents: {}, derived: {}, profiles: {}, projectProfiles: {} });
  });

  it('applies a name override to the displayed agent and keeps the original', () => {
    const s = useOfficeStore.getState();
    s.upsertAgent(mk());
    s.setProfile('demo:s1', { name: 'Ada' });
    expect(useOfficeStore.getState().agents['demo:s1'].name).toBe('Ada');
    expect(useOfficeStore.getState().baseAgents['demo:s1'].name).toBe('Grace');
  });

  it('keeps the override when the server sends the agent again, and resets it', () => {
    const s = useOfficeStore.getState();
    s.upsertAgent(mk());
    s.setProfile('demo:s1', { name: 'Ada' });
    s.upsertAgent(mk({ toolCount: 5 }));
    expect(useOfficeStore.getState().agents['demo:s1'].name).toBe('Ada');
    expect(useOfficeStore.getState().agents['demo:s1'].toolCount).toBe(5);
    s.setProfile('demo:s1', null);
    expect(useOfficeStore.getState().agents['demo:s1'].name).toBe('Grace');
    expect(useOfficeStore.getState().profiles['demo:s1']).toBeUndefined();
  });

  it('persists profiles and reloads them', () => {
    useOfficeStore.getState().setProfile('demo:s1', { name: 'Ada', role: 'qa', title: 'Lead QA' });
    expect(JSON.parse(localStorage.getItem('agent-office-3d:profiles:v1') ?? '{}')).toEqual({ 'demo:s1': { name: 'Ada', role: 'qa', title: 'Lead QA' } });
  });

  it('derives the role from the tool and lets a profile override it', () => {
    const s = useOfficeStore.getState();
    s.upsertAgent(mk({ currentTool: 'Edit' }));
    expect(roleIdOf(useOfficeStore.getState(), 'demo:s1')).toBe('dev');
    s.setProfile('demo:s1', { role: 'security' });
    expect(roleIdOf(useOfficeStore.getState(), 'demo:s1')).toBe('security');
  });

  it('applies profiles to snapshots and forgets removed agents', () => {
    const s = useOfficeStore.getState();
    s.setProfile('demo:s1', { name: 'Ada' });
    s.applySnapshot({ agents: [mk()], activity: [], serverTime: 0 });
    expect(useOfficeStore.getState().agents['demo:s1'].name).toBe('Ada');
    s.removeAgent('demo:s1');
    expect(useOfficeStore.getState().baseAgents['demo:s1']).toBeUndefined();
    expect(useOfficeStore.getState().derived['demo:s1']).toBeUndefined();
  });
});

describe('project default profiles', () => {
  const PK = 'agent-office-3d:project-profiles:v1';
  beforeEach(() => {
    localStorage.clear();
    useOfficeStore.setState({ agents: {}, baseAgents: {}, derived: {}, profiles: {}, projectProfiles: {} });
  });
  const shop = (over: Partial<AgentSnapshot> = {}) => mk({ projectName: 'shop', ...over });

  it('a new main agent of the project inherits name/role/title', () => {
    const s = useOfficeStore.getState();
    s.setProjectProfile('shop', { name: 'Ada', role: 'qa', title: 'Lead QA' });
    s.upsertAgent(shop({ key: 'c:new', sessionId: 'new' }));
    const st = useOfficeStore.getState();
    expect(st.agents['c:new'].name).toBe('Ada');
    expect(roleIdOf(st, 'c:new')).toBe('qa');
    expect(JSON.parse(localStorage.getItem(PK) ?? '{}')).toEqual({ shop: { name: 'Ada', role: 'qa', title: 'Lead QA' } });
  });

  it('own profile wins over the project default', () => {
    const s = useOfficeStore.getState();
    s.setProjectProfile('shop', { name: 'Ada', role: 'qa' });
    s.upsertAgent(shop());
    s.setProfile('demo:s1', { name: 'Bob' });
    const st = useOfficeStore.getState();
    expect(st.agents['demo:s1'].name).toBe('Bob');
    expect(roleIdOf(st, 'demo:s1')).toBe('dev'); // own profile has no role: no field-level merge
  });

  it('subagents and other projects never inherit', () => {
    const s = useOfficeStore.getState();
    s.setProjectProfile('shop', { name: 'Ada', role: 'qa' });
    s.upsertAgent(shop({ key: 'c:sub', kind: 'subagent' }));
    s.upsertAgent(mk({ key: 'c:other', projectName: 'blog' }));
    s.upsertAgent(mk({ key: 'c:none' }));
    const st = useOfficeStore.getState();
    expect(st.agents['c:sub'].name).toBe('Grace');
    expect(st.agents['c:other'].name).toBe('Grace');
    expect(st.agents['c:none'].name).toBe('Grace');
    expect(roleIdOf(st, 'c:sub')).toBe('dev');
  });

  it('setting and clearing updates already-open agents', () => {
    const s = useOfficeStore.getState();
    s.upsertAgent(shop());
    s.setProjectProfile('shop', { name: 'Ada' });
    expect(useOfficeStore.getState().agents['demo:s1'].name).toBe('Ada');
    s.setProjectProfile('shop', null);
    expect(useOfficeStore.getState().agents['demo:s1'].name).toBe('Grace');
    expect(useOfficeStore.getState().projectProfiles.shop).toBeUndefined();
    expect(JSON.parse(localStorage.getItem(PK) ?? 'null')).toEqual({});
  });

  it('sanitizes input and ignores an empty project', () => {
    const s = useOfficeStore.getState();
    s.setProjectProfile('shop', { name: 'A\n\tda\u0007' });
    expect(useOfficeStore.getState().projectProfiles.shop).toEqual({ name: 'A da' });
    s.setProjectProfile('  ', { name: 'X' });
    s.setProjectProfile(undefined, { name: 'X' });
    expect(Object.keys(useOfficeStore.getState().projectProfiles)).toEqual(['shop']);
  });

  it('caps stored entries, evicting the oldest', () => {
    const s = useOfficeStore.getState();
    for (let i = 0; i < 205; i++) s.setProjectProfile(`p${i}`, { name: `n${i}` });
    const keys = Object.keys(useOfficeStore.getState().projectProfiles);
    expect(keys).toHaveLength(200);
    expect(keys).not.toContain('p0');
    expect(keys).toContain('p204');
  });

  it('survives corrupt storage', async () => {
    localStorage.setItem(PK, '{not json');
    vi.resetModules();
    const mod = await import('./store.ts');
    expect(mod.useOfficeStore.getState().projectProfiles).toEqual({});
    localStorage.setItem(PK, JSON.stringify({ shop: { name: 'Ok' }, bad: 5, __proto__x: null, '__proto__': { name: 'evil' } }));
    vi.resetModules();
    const mod2 = await import('./store.ts');
    expect(mod2.useOfficeStore.getState().projectProfiles).toEqual({ shop: { name: 'Ok' } });
  });
});
