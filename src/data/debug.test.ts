import { describe, expect, it } from 'vitest';
import { roleFromText, ROLE_IDS } from '../state/roles.ts';
import { debugAgents, hashIsDemo, parseDebugScene, parsePropFocus, PROP_FOCUS } from './debug.ts';

describe('debug scenes', () => {
  it('parses only known scenes, and only in demo mode', () => {
    expect(parseDebugScene('#/office?demo=1&debug=vr', 'demo')).toBe('vr');
    expect(parseDebugScene('#/office?demo=1&debug=roles', 'demo')).toBe('roles');
    expect(parseDebugScene('#/office?demo=1&debug=meditate', 'demo')).toBe('meditate');
    expect(parseDebugScene('#/office?demo=1&debug=eat', 'demo')).toBe('eat');
    expect(parseDebugScene('#/office?demo=1&debug=nope', 'demo')).toBeNull();
    expect(parseDebugScene('#/office?demo=1', 'demo')).toBeNull();
    expect(parseDebugScene('#/office?debug=vr', 'live')).toBeNull();
  });

  it('detects forced demo hashes', () => {
    expect(hashIsDemo('#/office?demo=1&debug=vr')).toBe(true);
    expect(hashIsDemo('#/office?debug=vr')).toBe(false);
  });

  it('roles scene has one simulated agent per role, each resolving to its role', () => {
    const agents = debugAgents('roles', 0);
    expect(agents).toHaveLength(ROLE_IDS.length);
    expect(agents.map((a) => roleFromText(a.role))).toEqual([...ROLE_IDS]);
    expect(agents.every((a) => a.simulated && a.state === 'available')).toBe(true);
  });

  it('vr scene yields idle agents with unique keys', () => {
    const agents = debugAgents('vr', 0);
    expect(new Set(agents.map((a) => a.key)).size).toBe(agents.length);
    expect(agents.every((a) => a.state === 'available')).toBe(true);
  });
});

describe('meditate scene', () => {
  it('yields simulated idle agents', () => {
    const agents = debugAgents('meditate', 0);
    expect(agents.length).toBeGreaterThan(0);
    expect(agents.every((a) => a.simulated && a.state === 'available')).toBe(true);
  });
});

describe('anton scene', () => {
  it('parses in demo mode and yields simulated agents in error', () => {
    expect(parseDebugScene('#/office?demo=1&debug=anton', 'demo')).toBe('anton');
    expect(parseDebugScene('#/office?debug=anton', 'live')).toBeNull();
    const agents = debugAgents('anton', 0);
    expect(agents.length).toBeGreaterThan(0);
    expect(agents.every((a) => a.simulated && a.state === 'error')).toBe(true);
  });
});

describe('eat scene', () => {
  it('yields simulated idle agents', () => {
    const agents = debugAgents('eat', 0);
    expect(agents.length).toBeGreaterThan(0);
    expect(agents.every((a) => a.simulated && a.state === 'available')).toBe(true);
  });

  it('props scene has no agents and resolves focus presets only in demo mode', () => {
    expect(parseDebugScene('#/office?demo=1&debug=props', 'demo')).toBe('props');
    expect(debugAgents('props', 0)).toEqual([]);
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=pizza', 'demo')).toEqual(PROP_FOCUS.pizza);
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=seefood', 'demo')).toEqual(PROP_FOCUS.seefood);
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=nope', 'demo')).toBeNull();
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=constructor', 'demo')).toBeNull();
    expect(parsePropFocus('#/office?demo=1&debug=vr&focus=pizza', 'demo')).toBeNull();
    expect(parsePropFocus('#/office?debug=props&focus=pizza', 'live')).toBeNull();
  });
});
