import { describe, expect, it } from 'vitest';
import { roleFromText, ROLE_IDS } from '../state/roles.ts';
import { Crowd } from '../office/characters/crowd.ts';
import { HOUSE_MAP, PLACES, SMOKE } from '../office/house/layout.ts';
import { NavGrid } from '../office/nav/grid.ts';
import { getNavGrid } from '../office/nav/index.ts';
import {
  CAST_CAMERA,
  CAST_SPACING,
  castPins,
  castSlots,
  debugAgents,
  hashIsDemo,
  parseArchetypesOverride,
  parseCastState,
  parseDebugCamera,
  parseDebugScene,
  parsePropFocus,
  parseSkinOverride,
  PROP_FOCUS,
  parseForcedEffect,
  HOUSE_PROP_FOCUS,
} from './debug.ts';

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
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=garage', 'demo')).toEqual(PROP_FOCUS.garage);
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=nucleus', 'demo')).toEqual(PROP_FOCUS.nucleus);
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=nope', 'demo')).toBeNull();
    expect(parsePropFocus('#/office?demo=1&debug=props&focus=constructor', 'demo')).toBeNull();
    expect(parsePropFocus('#/office?demo=1&debug=vr&focus=pizza', 'demo')).toBeNull();
    expect(parsePropFocus('#/office?debug=props&focus=pizza', 'live')).toBeNull();
  });
});

describe('cast scene', () => {
  const HASH = '#/office?demo=1&debug=cast';

  it('parses only in demo mode', () => {
    expect(parseDebugScene(HASH, 'demo')).toBe('cast');
    expect(parseDebugScene(HASH, 'live')).toBeNull();
    expect(castPins(parseDebugScene('#/office?debug=cast', 'live'))).toBeNull();
    expect(hashIsDemo('#/office?debug=cast')).toBe(false);
  });

  it('yields 9 distinct simulated agents with distinct fixed roles and short role labels', () => {
    const agents = debugAgents('cast', 0);
    expect(agents).toHaveLength(ROLE_IDS.length);
    expect(new Set(agents.map((a) => a.key)).size).toBe(ROLE_IDS.length);
    expect(new Set(agents.map((a) => a.name)).size).toBe(ROLE_IDS.length);
    expect(agents.map((a) => roleFromText(a.role))).toEqual([...ROLE_IDS]);
    expect(agents.every((a) => a.simulated && a.state === 'available' && a.name.length <= 9)).toBe(true);
  });

  it('pins each agent to its own well-separated, walkable spot facing the camera', () => {
    const slots = castSlots();
    const pins = castPins('cast');
    expect(pins?.size).toBe(ROLE_IDS.length);
    expect(debugAgents('cast', 0).every((a) => pins?.has(a.key))).toBe(true);
    expect(castPins('roles')).toBeNull();
    const grid = new NavGrid();
    for (const [i, a] of slots.entries()) {
      expect(grid.isWalkable(a.x, a.z)).toBe(true);
      expect(Math.sin(a.yaw)).toBeGreaterThan(0.7); // facing +x/+z, towards the default camera
      expect(Math.cos(a.yaw)).toBeGreaterThan(0.7);
      for (const b of slots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(CAST_SPACING - 1e-6);
    }
  });

  it('frames the group with a camera preset only in demo mode', () => {
    expect(parseDebugCamera(HASH, 'demo')).toEqual(CAST_CAMERA);
    expect(parseDebugCamera(HASH, 'live')).toBeNull();
    expect(parseDebugCamera('#/office?demo=1&debug=props&focus=pizza', 'demo')).toEqual(PROP_FOCUS.pizza);
    expect(parseDebugCamera('#/office?demo=1&debug=roles', 'demo')).toBeNull();
  });

  it('archetypes=0|1 only overrides inside the cast scene', () => {
    expect(parseArchetypesOverride(`${HASH}&archetypes=0`, 'demo')).toBe(false);
    expect(parseArchetypesOverride(`${HASH}&archetypes=1`, 'demo')).toBe(true);
    expect(parseArchetypesOverride(`${HASH}&archetypes=x`, 'demo')).toBeNull();
    expect(parseArchetypesOverride(HASH, 'demo')).toBeNull();
    expect(parseArchetypesOverride('#/office?demo=1&debug=roles&archetypes=0', 'demo')).toBeNull();
    expect(parseArchetypesOverride(`${HASH}&archetypes=0`, 'live')).toBeNull();
  });
});

describe('cast scene state override', () => {
  const HASH = '#/office?demo=1&debug=cast';
  it('parseCastState accepts the 6 states, rejects garbage, other scenes and live mode', () => {
    for (const s of ['available', 'working', 'waiting', 'done', 'error', 'unknown']) {
      expect(parseCastState(`${HASH}&state=${s}`, 'demo')).toBe(s);
    }
    expect(parseCastState(`${HASH}&state=disconnected`, 'demo')).toBeNull();
    expect(parseCastState(`${HASH}&state=nope`, 'demo')).toBeNull();
    expect(parseCastState(HASH, 'demo')).toBeNull();
    expect(parseCastState('#/office?demo=1&debug=roles&state=error', 'demo')).toBeNull();
    expect(parseCastState(`${HASH}&state=error`, 'live')).toBeNull();
  });
  it('debugAgents(cast, now, state) puts all 9 agents in that state; default stays available', () => {
    const agents = debugAgents('cast', 0, 'error');
    expect(agents).toHaveLength(ROLE_IDS.length);
    expect(agents.every((a) => a.state === 'error')).toBe(true);
    expect(debugAgents('cast', 0).every((a) => a.state === 'available')).toBe(true);
  });
});

describe('themed zone presets (T4)', () => {
  it('frame targets inside the floor, only in demo mode, with no agents', () => {
    for (const name of ['garage', 'nucleus'] as const) {
      const hash = `#/office?demo=1&debug=props&focus=${name}`;
      const f = PROP_FOCUS[name];
      expect(f.x).toBeGreaterThan(-13);
      expect(f.x).toBeLessThan(13);
      expect(f.z).toBeGreaterThan(-9);
      expect(f.z).toBeLessThan(9);
      expect(parseDebugCamera(hash, 'demo')).toEqual(f);
      expect(parseDebugCamera(hash, 'live')).toBeNull();
    }
    expect(debugAgents('props', 0)).toEqual([]);
  });
});

describe('forced event effects (T6)', () => {
  it('parses state=error and fx=score only in the demo props scene', () => {
    expect(parseForcedEffect('#/office?demo=1&debug=props&focus=datacenter&state=error', 'demo')).toBe('error');
    expect(parseForcedEffect('#/office?demo=1&debug=props&focus=whiteboard&fx=score', 'demo')).toBe('score');
    expect(parseForcedEffect('#/office?demo=1&debug=props&state=working', 'demo')).toBeNull();
    expect(parseForcedEffect('#/office?debug=props&state=error', 'live')).toBeNull();
    expect(parseForcedEffect('#/office?demo=1&debug=cast&state=error', 'demo')).toBeNull();
  });
});

describe('skin preview override', () => {
  it('accepts every known skin in demo mode, in any scene or none', () => {
    for (const id of ['default', 'pied-piper', 'hooli', 'raviga']) {
      expect(parseSkinOverride(`#/office?demo=1&skin=${id}`, 'demo')).toBe(id);
      expect(parseSkinOverride(`#/office?demo=1&debug=props&skin=${id}`, 'demo')).toBe(id);
    }
  });
  it('rejects unknown, empty and missing values', () => {
    expect(parseSkinOverride('#/office?demo=1&skin=nope', 'demo')).toBeNull();
    expect(parseSkinOverride('#/office?demo=1&skin=', 'demo')).toBeNull();
    expect(parseSkinOverride('#/office?demo=1', 'demo')).toBeNull();
    expect(parseSkinOverride('#/office?demo=1&skin=HOOLI', 'demo')).toBeNull();
  });
  it('is inert in live mode', () => {
    expect(parseSkinOverride('#/office?skin=hooli', 'live')).toBeNull();
    expect(parseSkinOverride('#/office?demo=1&skin=hooli', 'live')).toBeNull();
  });
});

describe('house debug scenes', () => {
  const props = (focus: string) => `#/office?demo=1&debug=props&focus=${focus}`;

  it('pins the 9 cast agents to separate free cells of the house, facing its camera', () => {
    const slots = castSlots('house');
    const grid = getNavGrid(HOUSE_MAP);
    expect(slots).toHaveLength(ROLE_IDS.length);
    for (const [i, a] of slots.entries()) {
      expect(grid.isWalkable(a.x, a.z)).toBe(true);
      expect(a.yaw).toBeCloseTo(Math.PI / 6);
      for (const b of slots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(CAST_SPACING - 1e-6);
    }
    expect([...castPins('cast', 'house')!.values()]).toEqual(slots);
    expect(castPins('roles', 'house')).toBeNull();
  });

  it('frames house props and the house cast; office-only keys are null', () => {
    const racks = parseDebugCamera(props('datacenter'), 'demo', 'house');
    expect(racks?.x).toBeCloseTo(SMOKE.x);
    expect(racks?.z).toBeCloseTo(PLACES.racks[0].z);
    for (const key of ['datacenter', 'whiteboard', 'sign', 'garage', 'pizza'] as const) {
      expect(parseDebugCamera(props(key), 'demo', 'house')).toEqual(HOUSE_PROP_FOCUS[key]);
      expect(parseDebugCamera(props(key), 'live', 'house')).toBeNull();
    }
    for (const key of ['banner', 'trophy', 'seefood', 'nucleus', 'constructor']) {
      expect(parsePropFocus(props(key), 'demo', 'house')).toBeNull();
    }
    const cast = parseDebugCamera('#/office?demo=1&debug=cast', 'demo', 'house');
    expect(cast).not.toBeNull();
    expect(cast).not.toEqual(CAST_CAMERA);
  });

  it('a forced POI prefix with no matching POI in the house leaves agents standing by their desks', () => {
    const crowd = new Crowd(getNavGrid(HOUSE_MAP), HOUSE_MAP);
    crowd.forcePoiPrefix = 'nope-';
    // With a desk each: a desk-less agent would take an overflow POI as its home.
    crowd.sync(debugAgents('vr', 0).map((a, i) => ({ ...a, deskIndex: i })));
    for (let i = 0; i < 200; i++) crowd.update(0.05, { animate: true, speed: 1 });
    expect(crowd.size).toBe(3);
    expect(crowd.list().filter((s) => s.spot?.id.startsWith('poi:'))).toEqual([]);
  });
});
