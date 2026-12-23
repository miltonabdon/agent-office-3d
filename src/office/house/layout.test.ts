import { describe, expect, it } from 'vitest';
import type { AgentState } from '../../../shared/protocol.ts';
import { Crowd } from '../characters/crowd.ts';
import { findPath } from '../nav/astar.ts';
import { getNavGrid } from '../nav/index.ts';
import { DESKS, DOOR, EXIT_SPOTS, FRONT_DOOR, HOUSE_MAP, OBSTACLES, PLACES, POIS, SMOKE } from './layout.ts';

const grid = getNavGrid(HOUSE_MAP);

const targets = [
  ...DESKS.map((d) => ({ label: `desk ${d.index} seat`, p: d.seat })),
  ...DESKS.map((d) => ({ label: `desk ${d.index} side`, p: d.side })),
  ...POIS.map((p) => ({ label: `poi ${p.id}`, p: p.approach })),
  ...EXIT_SPOTS.map((p, i) => ({ label: `exit ${i}`, p })),
  { label: 'door spawn', p: DOOR.spawn },
];

describe('incubator-house layout', () => {
  it('keeps every destination on a free cell', () => {
    const blocked = targets.filter((t) => !grid.isWalkable(t.p.x, t.p.z)).map((t) => t.label);
    expect(blocked).toEqual([]);
  });

  it('reaches every destination from the front door without entering furniture', () => {
    for (const t of targets) {
      const path = findPath(grid, DOOR.spawn, t.p);
      expect(path, t.label).not.toBeNull();
      const last = path!.points.at(-1) ?? DOOR.spawn;
      expect(Math.hypot(last.x - t.p.x, last.z - t.p.z), t.label).toBeLessThan(0.3);
      let prev = DOOR.spawn as { x: number; z: number };
      for (const p of path!.points) {
        const steps = Math.max(1, Math.ceil(Math.hypot(p.x - prev.x, p.z - prev.z) / 0.05));
        for (let i = 0; i <= steps; i++) {
          const x = prev.x + ((p.x - prev.x) * i) / steps;
          const z = prev.z + ((p.z - prev.z) * i) / steps;
          const hit = OBSTACLES.find((o) => x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ);
          expect(hit?.tag, `${t.label} at ${x.toFixed(2)},${z.toFixed(2)}`).toBeUndefined();
        }
        prev = p;
      }
    }
  });

  it('anchors the smoke over the racks and hinges the front door on its gap', () => {
    expect(SMOKE.x).toBeCloseTo(PLACES.racks.reduce((sum, r) => sum + r.x, 0) / PLACES.racks.length);
    expect(FRONT_DOOR.x).toBe(PLACES.door.from);
  });

  it('has a games corner with the ping-pong, arcade and VR spots', () => {
    const byId = Object.fromEntries(POIS.map((p) => [p.id, p.activity]));
    expect(byId).toMatchObject({ 'pingpong-1': 'play', 'pingpong-2': 'play', 'arcade-1': 'arcade', 'vr-play': 'vr' });
  });

  it('sends a debug=vr agent to the VR spot', () => {
    const crowd = new Crowd(grid, HOUSE_MAP);
    crowd.forcePoiPrefix = 'vr-';
    crowd.sync([{ key: 'a', state: 'available' as AgentState, deskIndex: -1 }]);
    for (let i = 0; i < 40 * 20; i++) crowd.update(0.05, { animate: true, speed: 1 });
    expect(crowd.list()[0]?.spot?.id).toBe('poi:vr-play');
  });

  it('walks agents to their desks, sits them, and lets idle ones wander and leave', () => {
    const crowd = new Crowd(grid, HOUSE_MAP);
    const agents = (state: AgentState) => DESKS.map((d) => ({ key: `a${d.index}`, state, deskIndex: d.index }));
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 20; i++) crowd.update(0.05, { animate: true, speed: 1 });
    };
    run(3); // past the initial snap window, so arrivals walk in through the door
    crowd.sync(agents('working'));
    run(60);
    for (const s of crowd.list()) expect({ key: s.key, desk: s.seatedDesk }).toEqual({ key: s.key, desk: s.deskIndex });

    crowd.sync(agents('available'));
    run(30);
    expect(crowd.list().every((s) => s.spot?.id.startsWith('poi:'))).toBe(true);

    crowd.sync([]);
    run(40);
    expect(crowd.size).toBe(0);
  });
});
