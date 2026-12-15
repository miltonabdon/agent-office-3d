import { describe, expect, it } from 'vitest';
import type { AgentState } from '../../../shared/protocol.ts';
import { DATACENTER, DC_RACKS, OBSTACLES, POI_BY_ID } from '../layout.ts';
import { NavGrid } from '../nav/grid.ts';
import { Crowd, type CrowdAgent } from './crowd.ts';

const grid = new NavGrid();
const ANIM = { animate: true, speed: 1 };
const agent = (key: string, state: AgentState, deskIndex: number): CrowdAgent => ({ key, state, deskIndex });

function run(crowd: Crowd, seconds: number, onStep?: () => void) {
  const dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) {
    crowd.update(dt, ANIM);
    onStep?.();
  }
}

describe('VR corner (PS5 + headset)', () => {
  it('is a wander point with the vr activity, facing the TV', () => {
    const poi = POI_BY_ID['vr-play'];
    expect(poi.activity).toBe('vr');
    expect(poi.wander).toBe(true);
    expect(grid.isWalkable(poi.approach.x, poi.approach.z)).toBe(true);
    // faces -x (towards the TV console on its west side)
    expect(Math.sin(poi.yaw)).toBeLessThan(-0.9);
  });

  it('idle agents eventually put the headset on (only one player at a time)', () => {
    const crowd = new Crowd(grid);
    run(crowd, 2);
    const list = Array.from({ length: 6 }, (_, i) => agent(`vr${i}`, 'available', i));
    crowd.sync(list);
    let playedBy = new Set<string>();
    let maxPlayers = 0;
    run(crowd, 600, () => {
      const players = crowd.list().filter((s) => s.activity === 'vr' && s.phase === 'idle');
      maxPlayers = Math.max(maxPlayers, players.length);
      for (const p of players) playedBy.add(p.key);
    });
    expect(playedBy.size).toBeGreaterThan(0);
    expect(maxPlayers).toBe(1);
    playedBy = new Set();
  });
});

describe('Meditation spot', () => {
  it('is a wander seat with the meditate activity, facing the candle', () => {
    const poi = POI_BY_ID['meditate-1'];
    expect(poi.activity).toBe('meditate');
    expect(poi.wander).toBe(true);
    expect(poi.seat).toBeDefined();
    expect(grid.isWalkable(poi.approach.x, poi.approach.z)).toBe(true);
    // faces -z (towards the candle, on the far side of the cushion)
    expect(Math.cos(poi.yaw)).toBeLessThan(-0.9);
    expect(OBSTACLES.some((o) => o.tag === 'meditate-cushion')).toBe(true);
    expect(OBSTACLES.some((o) => o.tag === 'meditate-candle')).toBe(true);
  });

  it('idle agents eventually sit down to meditate (only one at a time)', () => {
    const crowd = new Crowd(grid);
    run(crowd, 2);
    crowd.sync(Array.from({ length: 6 }, (_, i) => agent(`med${i}`, 'available', i)));
    const seen = new Set<string>();
    let max = 0;
    run(crowd, 900, () => {
      const m = crowd.list().filter((s) => s.activity === 'meditate' && s.phase === 'idle');
      max = Math.max(max, m.length);
      for (const s of m) seen.add(s.key);
    });
    expect(seen.size).toBeGreaterThan(0);
    expect(max).toBe(1);
  });

  it('debug prefix restricts wandering to the meditation spot', () => {
    const crowd = new Crowd(grid);
    crowd.forcePoiPrefix = 'meditate';
    run(crowd, 2);
    crowd.sync([agent('only', 'available', 0)]);
    let met = false;
    run(crowd, 300, () => {
      if (crowd.list().some((s) => s.activity === 'meditate' && s.phase === 'idle')) met = true;
    });
    expect(met).toBe(true);
  });
});

describe('Data center', () => {
  it('has two rows of racks with a walkable aisle and a reachable doorway', () => {
    expect(DC_RACKS.filter((r) => r.kind === 'compute' || r.kind === 'storage' || r.kind === 'network').length).toBeGreaterThanOrEqual(6);
    const aisle = { x: -4.65, z: DATACENTER.aisleZ };
    expect(grid.isWalkable(aisle.x, aisle.z)).toBe(true);
    const door = { x: (DATACENTER.doorway.from + DATACENTER.doorway.to) / 2, z: DATACENTER.maxZ };
    expect(grid.isWalkable(door.x, door.z)).toBe(true);
    expect(grid.isWalkable(door.x, door.z + 1)).toBe(true);
  });

  it('racks never overlap each other or leave the room', () => {
    const rects = OBSTACLES.filter((o) => o.tag.startsWith('dc-') && !o.tag.includes('glass'));
    expect(rects.length).toBe(DC_RACKS.length);
    for (const r of rects) {
      expect(r.minX).toBeGreaterThanOrEqual(DATACENTER.minX - 1e-6);
      expect(r.maxX).toBeLessThanOrEqual(DATACENTER.maxX + 1e-6);
      expect(r.minZ).toBeGreaterThanOrEqual(DATACENTER.minZ - 1e-6);
      expect(r.maxZ).toBeLessThanOrEqual(DATACENTER.maxZ + 1e-6);
    }
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i];
        const b = rects[j];
        const overlap = a.minX < b.maxX - 1e-6 && a.maxX > b.minX + 1e-6 && a.minZ < b.maxZ - 1e-6 && a.maxZ > b.minZ + 1e-6;
        expect(overlap, `${a.tag} overlaps ${b.tag}`).toBe(false);
      }
  });

  it('agents can walk into the aisle and inspect the racks', () => {
    for (const id of ['dc-aisle-1', 'dc-aisle-2']) {
      const p = POI_BY_ID[id];
      expect(p.activity).toBe('look');
      expect(grid.isWalkable(p.approach.x, p.approach.z), id).toBe(true);
    }
  });
});

describe('Pizza on the kitchen island', () => {
  it('is a standing wander POI with the eat activity, facing the island, and props block the island', () => {
    const poi = POI_BY_ID['pizza-1'];
    expect(poi.activity).toBe('eat');
    expect(poi.wander).toBe(true);
    expect(grid.isWalkable(poi.approach.x, poi.approach.z)).toBe(true);
    expect(OBSTACLES.some((o) => o.tag === 'island')).toBe(true);
    expect(Math.cos(poi.yaw)).toBeLessThan(-0.9); // faces -z, towards the island
  });

  it('idle agents eventually eat (only one at a time)', () => {
    const crowd = new Crowd(grid);
    crowd.forcePoiPrefix = 'pizza';
    run(crowd, 2);
    crowd.sync(Array.from({ length: 3 }, (_, i) => agent(`pz${i}`, 'available', i)));
    let ate = false;
    let max = 0;
    run(crowd, 300, () => {
      const e = crowd.list().filter((s) => s.activity === 'eat' && s.phase === 'idle');
      max = Math.max(max, e.length);
      if (e.length) ate = true;
    });
    expect(ate).toBe(true);
    expect(max).toBe(1);
  });
});

describe('pinned agents (debug cast scene)', () => {
  it('stand exactly on their spot, never wander, sit or walk', () => {
    const crowd = new Crowd(grid);
    const pins = new Map([
      ['p0', { x: -2, z: -3.5, yaw: Math.PI / 4 }],
      ['p1', { x: 0, z: -4.5, yaw: Math.PI / 4 }],
    ]);
    crowd.pinned = pins;
    crowd.sync([agent('p0', 'available', -1), agent('p1', 'available', -1)]);
    run(crowd, 120);
    for (const [key, pin] of pins) {
      const s = crowd.get(key)!;
      expect(s.phase).toBe('idle');
      expect(s.sit).toBe(0);
      expect(s.activity).toBe('idle');
      expect(Math.hypot(s.x - pin.x, s.z - pin.z)).toBeLessThan(0.02);
      expect(s.yaw).toBeCloseTo(pin.yaw, 2);
    }
  });
});
