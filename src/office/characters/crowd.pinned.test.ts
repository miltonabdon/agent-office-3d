import { describe, expect, it } from 'vitest';
import type { AgentState } from '../../../shared/protocol.ts';
import { NavGrid } from '../nav/grid.ts';
import { Crowd, type CrowdAgent } from './crowd.ts';

const grid = new NavGrid();
const ANIM = { animate: true, speed: 1 };
const pin = { x: -2, z: -3.5, yaw: Math.PI / 4 };

function pinnedCrowd(state: AgentState, seconds: number): Crowd {
  const crowd = new Crowd(grid);
  crowd.pinned = new Map([['p0', pin]]);
  const a: CrowdAgent = { key: 'p0', state, deskIndex: -1 };
  crowd.sync([a]);
  const dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) crowd.update(dt, ANIM);
  return crowd;
}

describe('pinned agents derive their pose from state', () => {
  const expected: [AgentState, string][] = [
    ['available', 'idle'],
    ['working', 'type'],
    ['error', 'slump'],
    ['waiting', 'tap'],
    ['unknown', 'puzzled'],
    ['done', 'celebrate'],
  ];
  for (const [state, activity] of expected) {
    it(`${state} -> ${activity}, standing on the pin`, () => {
      const s = pinnedCrowd(state, 60).get('p0')!;
      expect(s.phase).toBe('idle');
      expect(s.sit).toBe(0);
      expect(s.activity).toBe(activity);
      expect(Math.hypot(s.x - pin.x, s.z - pin.z)).toBeLessThan(0.02);
    });
  }

  it('a done agent keeps celebrating well past the celebration timer', () => {
    const crowd = new Crowd(grid);
    crowd.pinned = new Map([['p0', pin]]);
    crowd.sync([{ key: 'p0', state: 'done', deskIndex: -1 }]);
    const dt = 1 / 30;
    for (let t = 0; t < 120; t += dt) {
      crowd.update(dt, ANIM);
      if (t > 20) expect(crowd.get('p0')!.activity).toBe('celebrate');
    }
  });
});
