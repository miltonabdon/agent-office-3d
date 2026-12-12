import { describe, expect, it } from 'vitest';
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { deriveRole, isGenericRole, resolveRole, roleFromText, roleFromTool, ROLE_HOLD_MS, ROLE_IDS, ROLES, sanitizeProfile, sanitizeProfiles, MAX_NAME } from './roles.ts';

type A = Pick<AgentSnapshot, 'role' | 'currentTool' | 'state' | 'kind'>;
const agent = (over: Partial<A> = {}): A => ({ role: 'Claude Code', currentTool: undefined, state: 'working', kind: 'main', ...over });

describe('role detection', () => {
  it('reads roles from free text (demo agents and subagent types)', () => {
    expect(roleFromText('QA Tester')).toBe('qa');
    expect(roleFromText('Node · API')).toBeNull();
    expect(roleFromText('Backend Developer')).toBe('dev');
    expect(roleFromText('Plan')).toBe('architect');
    expect(roleFromText('Explore')).toBe('analyst');
    expect(roleFromText('code-reviewer')).toBe('qa');
    expect(roleFromText('security-reviewer')).toBe('qa'); // first matching rule wins (review)
    expect(roleFromText('Tech Lead')).toBe('pm');
    expect(roleFromText(undefined)).toBeNull();
  });

  it('treats provider names as generic roles', () => {
    expect(isGenericRole('Claude Code')).toBe(true);
    expect(isGenericRole('subagent')).toBe(true);
    expect(isGenericRole(undefined)).toBe(true);
    expect(isGenericRole('QA Tester')).toBe(false);
  });

  it('maps tools to roles and has no opinion about shell commands', () => {
    expect(roleFromTool('Edit')).toBe('dev');
    expect(roleFromTool('mcp__playwright__browser_click')).toBe('qa');
    expect(roleFromTool('mcp__figma__get_design')).toBe('designer');
    expect(roleFromTool('Read')).toBe('analyst');
    expect(roleFromTool('Agent')).toBe('pm');
    expect(roleFromTool('ExitPlanMode')).toBe('architect');
    expect(roleFromTool('Bash')).toBeNull();
    expect(roleFromTool(undefined)).toBeNull();
  });

  it('every role is defined with a color and gear', () => {
    for (const id of ROLE_IDS) {
      expect(ROLES[id].id).toBe(id);
      expect(ROLES[id].color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(ROLES[id].gear.length).toBeGreaterThan(0);
    }
  });
});

describe('deriveRole', () => {
  it('starts as dev for a generic agent that is idle', () => {
    expect(deriveRole(agent({ state: 'available' }), undefined, 1000)).toEqual({ id: 'dev', since: 1000 });
  });

  it('pins a specific agent role', () => {
    const d = deriveRole(agent({ role: 'QA Tester', currentTool: 'Edit' }), undefined, 1000);
    expect(d.id).toBe('qa');
    expect(deriveRole(agent({ role: 'QA Tester', currentTool: 'Edit' }), d, 9000)).toBe(d);
  });

  it('follows the tool, but holds a role for a few seconds (no flicker)', () => {
    const first = deriveRole(agent({ currentTool: 'Edit' }), undefined, 0);
    expect(first.id).toBe('dev');
    const early = deriveRole(agent({ currentTool: 'Read' }), first, ROLE_HOLD_MS - 1);
    expect(early).toBe(first);
    const later = deriveRole(agent({ currentTool: 'Read' }), first, ROLE_HOLD_MS + 1);
    expect(later.id).toBe('analyst');
  });

  it('keeps the current role when a tool has no opinion or the agent is not working', () => {
    const prev = { id: 'qa' as const, since: 0 };
    expect(deriveRole(agent({ currentTool: 'Bash' }), prev, 99_999)).toBe(prev);
    expect(deriveRole(agent({ currentTool: 'Edit', state: 'available' }), prev, 99_999)).toBe(prev);
  });
});

describe('profiles', () => {
  it('sanitizes names/titles and drops empty profiles', () => {
    expect(sanitizeProfile({ name: '  Ada\n\tLovelace  ', role: 'architect', title: 'Tech  Lead' })).toEqual({ name: 'Ada Lovelace', role: 'architect', title: 'Tech Lead' });
    expect(sanitizeProfile({ name: '   ', role: 'nope' })).toBeNull();
    expect(sanitizeProfile('x')).toBeNull();
    expect(sanitizeProfile({ name: 'x'.repeat(100) })?.name).toHaveLength(MAX_NAME);
  });

  it('ignores garbage entries in stored profiles', () => {
    expect(sanitizeProfiles({ a: { name: 'Ok' }, b: null, c: 5, d: { role: 'qa' } })).toEqual({ a: { name: 'Ok' }, d: { role: 'qa' } });
    expect(sanitizeProfiles(null)).toEqual({});
  });

  it('a fixed role beats the derived one; auto follows the derivation', () => {
    const derived = { id: 'analyst' as const, since: 0 };
    expect(resolveRole({ role: 'qa' }, derived)).toBe('qa');
    expect(resolveRole({ role: 'auto' }, derived)).toBe('analyst');
    expect(resolveRole(undefined, undefined)).toBe('dev');
  });
});

describe('gavin (Visionary) role', () => {
  it('is resolved from executive-style role text but never from tools', async () => {
    const m = await import('./roles.ts');
    expect(m.roleFromText('Visionary')).toBe('gavin');
    expect(m.roleFromText('CEO')).toBe('gavin');
    expect(m.roleFromText('Founder')).toBe('gavin');
    for (const tool of ['Read', 'Edit', 'Task', 'Bash', 'WebSearch', 'mcp__figma__x']) expect(m.roleFromTool(tool)).not.toBe('gavin');
    expect(m.ROLES.gavin.gear).toContain('earpiece');
  });
});
