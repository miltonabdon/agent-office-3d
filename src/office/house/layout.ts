/**
 * Incubator-house map: the single source of coordinates for the house scenery and its walking simulation.
 * Same conventions as ../layout.ts (yaw 0 faces +z). Original parody scenery only.
 *
 *   z=-6 ┌─ back wall: 4 desks, signs, windows ──────────┬─ kitchen counter, fridge ─┐
 *        │ LIVING ROOM (workroom)                        │ round table, stools       │
 *        │  2 desks on the left wall, rolling whiteboard ├──── gap ── racks ─────────┤ z=-1.4
 *        │  2 desks back to back                         │ GARAGE: 2 desks           │
 *        │  TV, coffee table, couch, meditation cushion  │                           │
 *   z=+6 └────────────── front door ─────────────────────┴───────────────────────────┘
 *          front yard: kiddie pool, ping-pong, path, flashy car                    z=+9.8
 */
import { DESK_COUNT } from '../../../shared/protocol.ts';
import type { RoleId } from '../../state/roles.ts';
import type { CrowdLayout } from '../characters/crowd.ts';
import { PLACES as OFFICE_PLACES, type DeskLayout, type Poi, type PoiActivity, type Rect, type Vec2 } from '../layout.ts';

export const HOUSE = { minX: -8, maxX: 8, minZ: -6, maxZ: 6, wall: 2.8 } as const;
/** x where the living room ends; z where the kitchen ends and the garage starts. */
export const SPLIT_X = 2.4;
export const SPLIT_Z = -1.4;
/** Walkable bounds: the house plus the front yard. */
export const BOUNDS = { minX: -8, maxX: 8, minZ: -6, maxZ: 9.8 } as const;

const PI = Math.PI;
/** Same cabinet model as the office. */
const ARCADE_SIZE = OFFICE_PLACES.arcadeSize;
const rect = (tag: string, x: number, z: number, w: number, d: number): Rect => ({ tag, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
const dir = (yaw: number): Vec2 => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
const towards = (a: Vec2, b: Vec2) => Math.atan2(b.x - a.x, b.z - a.z);

/* --------------------------------- Desks ---------------------------------- */

export const DESK_SIZE = { w: 1.35, d: 0.68, h: 0.72, gap: 0.72 } as const;

interface DeskSpec {
  x: number;
  z: number;
  /** Direction the seated user faces (towards the monitor). */
  yaw: number;
  /** Which way along the desk the standing spot is (+1 / -1). */
  side: 1 | -1;
  top: string;
  chair: string;
}

/** Index = engine desk index: spread so the first agents don't bunch up. */
const DESK_SPECS: DeskSpec[] = [
  { x: -2.4, z: -5.35, yaw: PI, side: 1, top: '#5f3f2b', chair: '#6a5b70' },
  { x: 2.85, z: 2.4, yaw: -PI / 2, side: 1, top: '#b88a55', chair: '#2b2f2c' },
  { x: -7.35, z: -2.6, yaw: -PI / 2, side: -1, top: '#b88a55', chair: '#3b625d' },
  { x: -0.35, z: -1.8, yaw: PI / 2, side: 1, top: '#d7d3c8', chair: '#c7714d' },
  { x: -6.2, z: -5.35, yaw: PI, side: 1, top: '#8b5e3f', chair: '#2b2f2c' },
  { x: 0.35, z: -1.8, yaw: -PI / 2, side: 1, top: '#8b5e3f', chair: '#a5473a' },
  { x: -0.5, z: -5.35, yaw: PI, side: 1, top: '#d7d3c8', chair: '#3b625d' },
  { x: 2.85, z: 4.4, yaw: -PI / 2, side: 1, top: '#d7d3c8', chair: '#a5473a' },
  { x: -4.3, z: -5.35, yaw: PI, side: 1, top: '#d7d3c8', chair: '#a5473a' },
  { x: -7.35, z: -0.4, yaw: -PI / 2, side: -1, top: '#8b5e3f', chair: '#6a5b70' },
];

export interface HouseDesk extends DeskLayout {
  top: string;
  chair: string;
}

export const DESKS: HouseDesk[] = DESK_SPECS.map((d, index) => {
  const f = dir(d.yaw);
  const seat = { x: d.x - f.x * DESK_SIZE.gap, z: d.z - f.z * DESK_SIZE.gap };
  // standing spot: beside the chair, slightly away from the desk
  const side = { x: seat.x + f.z * 0.75 * d.side - f.x * 0.2, z: seat.z - f.x * 0.75 * d.side - f.z * 0.2 };
  return { index, slot: index, x: d.x, z: d.z, yaw: d.yaw, seat, side, sideYaw: towards(side, d), monitors: 1, cluster: 'A', top: d.top, chair: d.chair };
});
if (DESKS.length !== DESK_COUNT) throw new Error(`House layout must define exactly ${DESK_COUNT} desks (got ${DESKS.length}).`);

/* ------------------------------- Furniture -------------------------------- */

export const PLACES = {
  sofa: { x: -3.4, z: 3.0, w: 2.5, d: 0.9 },
  coffeeTable: { x: -3.4, z: 1.9, w: 1.2, d: 0.6 },
  tv: { x: -3.4, z: 0.75, w: 1.3, d: 0.4 },
  beanbag: { x: -6.8, z: 2.6 },
  floorLamp: { x: -7.55, z: 5.55 },
  bookshelf: { x: -7.8, z: -5.1, w: 0.34, d: 1.3 },
  whiteboard: { x: -4.0, z: -2.4, w: 2.4, d: 0.5 },
  cushion: { x: -6.4, z: 4.9 },
  counter: { x: 4.45, z: -5.65, w: 3.1, d: 0.68 },
  fridge: { x: 7.3, z: -5.6, w: 0.9, d: 0.75 },
  table: { x: 5.0, z: -3.3, r: 0.65 },
  stools: [
    { x: 3.95, z: -3.3, yaw: PI / 2 },
    { x: 6.05, z: -3.3, yaw: -PI / 2 },
    { x: 5.0, z: -2.4, yaw: PI },
    { x: 5.0, z: -4.2, yaw: 0 },
  ],
  racks: [
    { x: 5.6, z: -0.95 },
    { x: 6.75, z: -0.95 },
  ],
  heater: { x: 7.55, z: 1.0 },
  boxesGarage: { x: 7.3, z: 4.8, w: 0.8, d: 1.6 },
  boxesLiving: { x: 1.7, z: 5.45, w: 0.9, d: 0.7 },
  bike: { x: 5.0, z: 5.6, w: 1.6, d: 0.3 },
  plant: { x: 1.9, z: -5.5 },
  pool: { x: -5.4, z: 8.0, r: 1.3 },
  /** Games corner. The table's long side runs along z, between the pool and the front path. */
  pingPong: { x: -2.5, z: 7.9, w: 1.2, d: 2.1 },
  /** Cabinet against the left wall, screen facing +x. */
  arcade: { x: -7.65, z: 3.8 },
  /** VR space: a low console with a TV facing +x and a rug where the player stands. */
  vr: {
    rug: { x: 0.2, z: 0.9, w: 2.0, d: 1.9 },
    console: { x: -1.2, z: 0.9, w: 0.36, d: 1.2, h: 0.42 },
    tv: { w: 1.1, h: 0.64, y: 0.95 },
    player: { x: 0.35, z: 0.9 },
    boundaryR: 0.75,
  },
  car: { x: 5.0, z: 8.2, w: 3.3, d: 1.8 },
  /** Front door gap in the low front wall. */
  door: { from: -1.4, to: 0 },
} as const;

/* --------------------------- Effect and door anchors ----------------------- */

/** Smoke and sparks rise from between the two racks. */
export const SMOKE = { x: (PLACES.racks[0].x + PLACES.racks[1].x) / 2, y: 2.05, z: PLACES.racks[0].z };
/** Writing face of the rolling whiteboard: where score sparks burst. */
export const SCORE_BOARD = { x: PLACES.whiteboard.x, y: 1.25, z: PLACES.whiteboard.z + 0.03, yaw: 0 };
/** Company sign on the back wall. */
export const SIGN = { x: 1.0, y: 2.05, z: HOUSE.minZ + 0.02 } as const;
/** Debug `cast` scene: middle of the row of 9 and the yaw facing the house camera (azimuth π/6). */
export const CAST_ROW = { x: -2.4, z: -2.0, yaw: PI / 6 } as const;
/** Front door hinge; yaw π/2 lays the leaf along the front wall, and it swings into the house. */
export const FRONT_DOOR = { x: PLACES.door.from, z: HOUSE.maxZ + 0.09, yaw: PI / 2 };

/** Walls that block walking (the back and left walls are the grid bounds). */
const WALLS: Rect[] = [
  rect('wall-front-a', (HOUSE.minX + PLACES.door.from) / 2, HOUSE.maxZ + 0.09, PLACES.door.from - HOUSE.minX, 0.18),
  rect('wall-front-b', (PLACES.door.to + HOUSE.maxX) / 2, HOUSE.maxZ + 0.09, HOUSE.maxX - PLACES.door.to, 0.18),
  rect('wall-garage-a', SPLIT_X, (SPLIT_Z + 0.2) / 2, 0.18, 0.2 - SPLIT_Z),
  rect('wall-garage-b', SPLIT_X, (1.6 + HOUSE.maxZ) / 2, 0.18, HOUSE.maxZ - 1.6),
  rect('wall-kitchen', (4.0 + HOUSE.maxX) / 2, SPLIT_Z, HOUSE.maxX - 4.0, 0.18),
];

export const OBSTACLES: Rect[] = [
  ...WALLS,
  ...DESKS.map((d) => {
    const along = Math.abs(Math.sin(d.yaw)) > 0.5;
    return rect(`desk-${d.index}`, d.x, d.z, along ? DESK_SIZE.d : DESK_SIZE.w, along ? DESK_SIZE.w : DESK_SIZE.d);
  }),
  rect('sofa', PLACES.sofa.x, PLACES.sofa.z, PLACES.sofa.w, PLACES.sofa.d),
  rect('coffee-table', PLACES.coffeeTable.x, PLACES.coffeeTable.z, PLACES.coffeeTable.w, PLACES.coffeeTable.d),
  rect('tv', PLACES.tv.x, PLACES.tv.z, PLACES.tv.w, PLACES.tv.d),
  rect('beanbag', PLACES.beanbag.x, PLACES.beanbag.z, 0.95, 0.95),
  rect('floor-lamp', PLACES.floorLamp.x, PLACES.floorLamp.z, 0.4, 0.4),
  rect('bookshelf', PLACES.bookshelf.x, PLACES.bookshelf.z, PLACES.bookshelf.w, PLACES.bookshelf.d),
  rect('whiteboard', PLACES.whiteboard.x, PLACES.whiteboard.z, PLACES.whiteboard.w, PLACES.whiteboard.d),
  rect('counter', PLACES.counter.x, PLACES.counter.z, PLACES.counter.w, PLACES.counter.d),
  rect('fridge', PLACES.fridge.x, PLACES.fridge.z, PLACES.fridge.w, PLACES.fridge.d),
  rect('table', PLACES.table.x, PLACES.table.z, PLACES.table.r * 2, PLACES.table.r * 2),
  ...PLACES.racks.map((r, i) => rect(`rack-${i}`, r.x, r.z, 0.98, 0.66)),
  rect('heater', PLACES.heater.x, PLACES.heater.z, 0.7, 0.7),
  rect('boxes-garage', PLACES.boxesGarage.x, PLACES.boxesGarage.z, PLACES.boxesGarage.w, PLACES.boxesGarage.d),
  rect('boxes-living', PLACES.boxesLiving.x, PLACES.boxesLiving.z, PLACES.boxesLiving.w, PLACES.boxesLiving.d),
  rect('bike', PLACES.bike.x, PLACES.bike.z, PLACES.bike.w, PLACES.bike.d),
  rect('plant', PLACES.plant.x, PLACES.plant.z, 0.4, 0.4),
  rect('pool', PLACES.pool.x, PLACES.pool.z, PLACES.pool.r * 2, PLACES.pool.r * 2),
  rect('car', PLACES.car.x, PLACES.car.z, PLACES.car.w, PLACES.car.d),
  rect('ping-pong', PLACES.pingPong.x, PLACES.pingPong.z, PLACES.pingPong.w, PLACES.pingPong.d),
  // the cabinet is rotated by π/2: local depth runs along x
  rect('arcade', PLACES.arcade.x, PLACES.arcade.z, ARCADE_SIZE.d, ARCADE_SIZE.w),
  rect('vr-console', PLACES.vr.console.x, PLACES.vr.console.z, PLACES.vr.console.w, PLACES.vr.console.d),
];

/* ---------------------------- Points of interest --------------------------- */

function stand(id: string, x: number, z: number, yaw: number, activity: PoiActivity, dwell: [number, number] = [6, 11]): Poi {
  return { id, approach: { x, z }, yaw, activity, dwell, wander: true, overflow: false };
}

function sit(id: string, seat: Vec2, y: number, yaw: number, approach: Vec2, activity: PoiActivity, overflow = false, dwell: [number, number] = [9, 16]): Poi {
  return { id, approach, seat: { x: seat.x, z: seat.z, y }, yaw, activity, dwell, wander: true, overflow };
}

const S = PLACES.sofa;
export const POIS: Poi[] = [
  // living room
  sit('sofa-1', { x: S.x - 0.55, z: S.z - 0.05 }, 0.46, PI, { x: S.x - 1.65, z: S.z - 0.1 }, 'relax'),
  sit('sofa-2', { x: S.x + 0.55, z: S.z - 0.05 }, 0.46, PI, { x: S.x + 1.65, z: S.z - 0.1 }, 'relax'),
  sit('beanbag', PLACES.beanbag, 0.34, PI / 2, { x: -5.9, z: 2.6 }, 'relax'),
  sit('meditate-1', PLACES.cushion, 0.12, PI / 2, { x: -5.6, z: 4.9 }, 'meditate', false, [14, 24]),
  stand('whiteboard-1', -4.6, -1.6, PI, 'look'),
  stand('whiteboard-2', -3.4, -1.6, PI, 'look'),
  stand('window-left', -7.5, 1.3, -PI / 2, 'look'),
  stand('bookshelf', -7.25, -4.6, -PI / 2, 'read'),
  // kitchen: coffee, fridge, pizza and the table (overflow seats for agents without a desk)
  stand('coffee', 3.5, -4.95, PI, 'mug'),
  stand('water', 6.3, -4.95, PI, 'drink'),
  stand('fridge', 7.3, -4.85, PI, 'look'),
  stand('pizza-1', 3.6, -2.2, towards({ x: 3.6, z: -2.2 }, PLACES.table), 'eat', [8, 14]),
  ...PLACES.stools.map((s, i) => sit(`stool-${i + 1}`, s, 0.66, s.yaw, { x: s.x + (i === 2 ? 0.55 : 0), z: s.z + (i < 2 ? 0.55 : 0) }, 'work', true)),
  // garage
  stand('rack-1', 5.6, -0.2, PI, 'look', [8, 14]),
  stand('rack-2', 6.75, -0.2, PI, 'look', [8, 14]),
  stand('garage-door', 6.2, 4.4, 0, 'idle'),
  // front yard
  stand('pool-side', -3.5, 8.0, -PI / 2, 'drink', [8, 14]),
  stand('car', 2.8, 8.2, PI / 2, 'look', [6, 12]),
  stand('mailbox', 1.2, 9.3, PI / 2, 'idle'),
  // games corner (ping-pong ids match the office, so Character knows who hits first)
  stand('pingpong-1', PLACES.pingPong.x, PLACES.pingPong.z - PLACES.pingPong.d / 2 - 0.4, 0, 'play', [10, 16]),
  stand('pingpong-2', PLACES.pingPong.x, PLACES.pingPong.z + PLACES.pingPong.d / 2 + 0.4, PI, 'play', [10, 16]),
  stand('arcade-1', PLACES.arcade.x + 0.85, PLACES.arcade.z, -PI / 2, 'arcade', [8, 14]),
  stand('vr-play', PLACES.vr.player.x, PLACES.vr.player.z, -PI / 2, 'vr', [16, 26]),
  // loiter
  stand('loiter-1', -5.4, 0.4, PI / 4, 'idle', [4, 7]),
  stand('loiter-2', 0.6, 2.6, -PI / 2, 'idle', [4, 7]),
  stand('loiter-3', -0.8, 4.6, PI, 'idle', [4, 7]),
  stand('loiter-4', 5.4, 2.4, -PI / 2, 'idle', [4, 7]),
  stand('loiter-5', 1.3, -3.6, PI / 2, 'idle', [4, 7]),
];

export const DOOR = { spawn: { x: -0.7, z: 5.35 }, outside: { x: -0.7, z: 8.6 } } as const;

export const EXIT_SPOTS: Vec2[] = [
  { x: -1.6, z: 5.3 },
  { x: 0.2, z: 5.3 },
  { x: -0.7, z: 4.6 },
  { x: -1.6, z: 4.3 },
  { x: 0.2, z: 4.3 },
  { x: -0.7, z: 3.7 },
  { x: 1.1, z: 4.6 },
  { x: 1.1, z: 3.7 },
];

/** Very different silhouettes per role, so the cast reads from far away. */
export const BUILDS: Record<RoleId, { w: number; h: number; head: number }> = {
  dev: { w: 0.94, h: 1.04, head: 0.84 },
  qa: { w: 1.12, h: 0.94, head: 0.82 },
  architect: { w: 1.28, h: 1.1, head: 0.8 },
  designer: { w: 0.9, h: 0.98, head: 0.84 },
  devops: { w: 0.86, h: 1.18, head: 0.76 },
  pm: { w: 0.95, h: 1.14, head: 0.78 },
  security: { w: 1.04, h: 1.0, head: 0.82 },
  analyst: { w: 0.88, h: 1.06, head: 0.82 },
  gavin: { w: 1.14, h: 1.08, head: 0.8 },
};

export const HOUSE_MAP: CrowdLayout = {
  id: 'house',
  bounds: BOUNDS,
  obstacles: OBSTACLES,
  desks: DESKS,
  door: DOOR,
  exitSpots: EXIT_SPOTS,
  exitAnchor: { x: -0.7, z: 4.4 },
  pois: POIS,
  builds: BUILDS,
};
