// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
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
    useOfficeStore.setState({ agents: {}, baseAgents: {}, derived: {}, profiles: {} });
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
