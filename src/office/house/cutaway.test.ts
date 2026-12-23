import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../furniture/kit.ts';
import { SKINS, skinOf } from '../skins.ts';
import { buildWall, restylesHouse } from './build.ts';
import { hiddenWalls } from './cutaway.ts';
import { HOUSE } from './layout.ts';

/** View direction (camera → target) on the floor, for an orbit azimuth. */
const view = (deg: number) => ({ x: -Math.sin((deg * Math.PI) / 180), z: -Math.cos((deg * Math.PI) / 180) });

describe('house cut-away', () => {
  it('keeps both full walls from the default angle', () => {
    expect(hiddenWalls(view(30))).toEqual({ back: false, left: false });
  });

  it('cuts whichever full wall stands between the camera and the room', () => {
    expect(hiddenWalls(view(120))).toEqual({ back: true, left: false });
    expect(hiddenWalls(view(-45))).toEqual({ back: false, left: true });
    expect(hiddenWalls(view(225))).toEqual({ back: true, left: true });
  });

  it.each([
    ['back', 'max', 'z', HOUSE.minZ + 0.2],
    ['left', 'max', 'x', HOUSE.minX + 0.2],
  ] as const)('builds only the %s wall in its own batch', (side, edge, axis, limit) => {
    const kit = new Kit({ detail: true, glow: 1 });
    buildWall(kit, side, SKINS.default.palette);
    const box = new THREE.Box3();
    for (const mesh of kit.build()) box.union(mesh.boundingBox!);
    expect(box[edge][axis]).toBeLessThan(limit);
    expect(box.max.y).toBeGreaterThan(2.5);
  });
});

describe('house skins', () => {
  it.each([
    ['default', false],
    ['pied-piper', false],
    ['no-such-skin', false],
    ['hooli', true],
    ['raviga', true],
  ])('skin %s restyles the house: %s', (id, restyles) => {
    expect(restylesHouse(skinOf(id).palette)).toBe(restyles);
  });
});
