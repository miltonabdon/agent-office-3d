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
