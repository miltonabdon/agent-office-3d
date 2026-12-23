/**
 * Static scenery of the incubator-house map: a cramped suburban house (living room turned workspace, kitchen,
 * garage with a home-made rack) and its front yard, seen as a dollhouse cut-away: back and left walls are full
 * height, the camera sides are low. Original parody scenery only. All coordinates come from ./layout.ts.
 */
import * as THREE from 'three';
import type { Kit } from '../furniture/kit.ts';
import { officeChair } from '../furniture/workspace.ts';
import { PALETTE } from '../materials.ts';
import { SKINS, type SkinPalette } from '../skins.ts';
import type { WallSide } from './cutaway.ts';
import { DESK_SIZE, DESKS, HOUSE, PLACES, SPLIT_X, SPLIT_Z, type HouseDesk } from './layout.ts';

const DESK_H = DESK_SIZE.h;

/** Screen planes (textured separately): world centre of each monitor face, by desk index. */
export const SCREENS = DESKS.map((d) => ({
  index: d.index,
  x: d.x + Math.sin(d.yaw) * 0.085,
  z: d.z + Math.cos(d.yaw) * 0.085,
  y: DESK_H + 0.29,
  yaw: d.yaw + Math.PI,
}));

function rand(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function wallRun(kit: Kit, axis: 'x' | 'z', at: number, from: number, to: number, y0: number, y1: number, color: string): void {
  if (to <= from || y1 <= y0) return;
  const len = to - from;
  const mid = (from + to) / 2;
  if (axis === 'x') kit.box('matte', color, len, y1 - y0, 0.18, mid, (y0 + y1) / 2, at);
  else kit.box('matte', color, 0.18, y1 - y0, len, at, (y0 + y1) / 2, mid);
}

/** Wall with window openings; venetian blinds cast the striped afternoon sun. */
function windowWall(kit: Kit, axis: 'x' | 'z', at: number, from: number, to: number, windows: [number, number][], color: string): void {
  const sill = 0.85;
  const head = 2.3;
  wallRun(kit, axis, at, from, to, 0, sill, color);
  wallRun(kit, axis, at, from, to, head, HOUSE.wall, color);
  let cursor = from;
  for (const [a, b] of windows) {
    wallRun(kit, axis, at, cursor, a, sill, head, color);
    cursor = b;
    const mid = (a + b) / 2;
    for (let y = sill + 0.1; y < head; y += 0.135) {
      if (axis === 'x') kit.box('satin', '#e8dcc0', b - a, 0.05, 0.07, mid, y, at + 0.04, { rx: 0.5 });
      else kit.box('satin', '#e8dcc0', 0.07, 0.05, b - a, at + 0.04, y, mid, { rz: -0.5 });
    }
    const frame = '#f4eee2';
    if (axis === 'x') {
      for (const x of [a, mid, b]) kit.box('satin', frame, 0.06, head - sill, 0.22, x, (sill + head) / 2, at);
      kit.box('satin', frame, b - a + 0.14, 0.07, 0.3, mid, sill, at + 0.04);
    } else {
      for (const z of [a, mid, b]) kit.box('satin', frame, 0.22, head - sill, 0.06, at, (sill + head) / 2, z);
      kit.box('satin', frame, 0.3, 0.07, b - a + 0.14, at + 0.04, sill, mid);
    }
  }
  wallRun(kit, axis, at, cursor, to, sill, head, color);
}

/** The house's own paint. */
const HOUSE_PAINT = { back: '#d9c6a0', kitchen: '#dfe3d3', left: '#b98b5c', batten: '#9c7148', front: '#c9b08a', right: '#cfcac0', divider: '#d9c6a0', kitchenDivider: '#cfcac0' };

/** `pied-piper` (the app's default setting) and `default` keep the house's own paint, floor and light. */
export function restylesHouse(skin: SkinPalette): boolean {
  return skin !== SKINS.default.palette && skin !== SKINS['pied-piper'].palette;
}

function paintOf(skin: SkinPalette): typeof HOUSE_PAINT {
  if (!restylesHouse(skin)) return HOUSE_PAINT;
  const { wall, wallSide, trim } = skin;
  return { back: wall, kitchen: wall, left: wallSide, batten: trim, front: wall, right: wallSide, divider: wallSide, kitchenDivider: wall };
}

/** One of the two full-height walls, kept apart so the scene can cut it away (see cutaway.ts). */
export function buildWall(kit: Kit, side: WallSide, skin: SkinPalette): void {
  const { minX, maxX, minZ, maxZ } = HOUSE;
  const paint = paintOf(skin);
  if (side === 'back') {
    // wood panelling on the living room, pale paint on the kitchen
    windowWall(kit, 'x', minZ - 0.09, minX - 0.18, SPLIT_X, [[-5.9, -4.3], [-2.3, -0.7]], paint.back);
    windowWall(kit, 'x', minZ - 0.09, SPLIT_X, maxX, [[3.9, 5.3]], paint.kitchen);
    return;
  }
  windowWall(kit, 'z', minX - 0.09, minZ, maxZ, [[-3.6, -1.6], [1.2, 4.0]], paint.left);
  for (let z = minZ + 0.3; z < maxZ; z += 0.32) {
    const inWindow = (z > -3.7 && z < -1.5) || (z > 1.1 && z < 4.1);
    kit.box('matte', paint.batten, 0.02, inWindow ? 0.8 : HOUSE.wall - 0.1, 0.03, minX + 0.005, (inWindow ? 0.8 : HOUSE.wall - 0.1) / 2, z, { cast: false, detail: true });
  }
}

/** What is left standing of a cut-away wall. */
export function buildStub(kit: Kit, side: WallSide, skin: SkinPalette): void {
  const { minX, maxX, minZ, maxZ } = HOUSE;
  const paint = paintOf(skin);
  if (side === 'back') wallRun(kit, 'x', minZ - 0.09, minX - 0.18, maxX, 0, 0.32, paint.back);
  else wallRun(kit, 'z', minX - 0.09, minZ, maxZ, 0, 0.32, paint.left);
}

function shell(kit: Kit, skin: SkinPalette): void {
  const { minX, maxX, minZ, maxZ } = HOUSE;
  const paint = paintOf(skin);
  // low cut-away walls on the camera side, with the front door gap
  wallRun(kit, 'x', maxZ + 0.09, minX - 0.18, PLACES.door.from, 0, 0.32, paint.front);
  wallRun(kit, 'x', maxZ + 0.09, PLACES.door.to, SPLIT_X, 0, 0.32, paint.front);
  wallRun(kit, 'z', maxX + 0.09, minZ, maxZ, 0, 0.32, paint.right);
  // living room / garage divider with a doorway, kitchen / garage divider
  wallRun(kit, 'z', SPLIT_X, SPLIT_Z, 0.2, 0, 1.15, paint.divider);
  wallRun(kit, 'z', SPLIT_X, 1.6, maxZ, 0, 1.15, paint.divider);
  wallRun(kit, 'x', SPLIT_Z, 4.0, maxX, 0, 1.15, paint.kitchenDivider);
  // garage door, cut away like the other camera-side walls: short posts and the lowest door panels
  for (const x of [SPLIT_X + 0.1, maxX]) kit.box('satin', '#f4eee2', 0.16, 1.15, 0.16, x, 0.575, maxZ + 0.09);
  for (let i = 0; i < 2; i++) kit.box('satin', i ? '#dcdfda' : '#c9ccc8', maxX - SPLIT_X - 0.26, 0.15, 0.08, (SPLIT_X + maxX) / 2 + 0.05, 0.08 + i * 0.165, maxZ + 0.09);
}

function can(kit: Kit, x: number, y: number, z: number, i: number): void {
  const color = ['#d84b3b', '#2a9d8f', '#e9c46a', '#3b7dd8', '#c9ccc8'][i % 5];
  if (i % 4 === 3) kit.cyl('metal', color, 0.033, 0.033, 0.12, x, y + 0.033, z, { rz: Math.PI / 2, ry: rand(i) * 6, seg: 10 });
  else kit.cyl('metal', color, 0.033, 0.033, 0.12, x, y + 0.06, z, { seg: 10 });
}

function pizza(kit: Kit, x: number, y: number, z: number, n: number): void {
  for (let i = 0; i < n; i++) kit.box('matte', i % 2 ? '#dccfae' : '#e9dcc0', 0.42, 0.045, 0.42, x, y + 0.023 + i * 0.046, z, { ry: rand(i + x * 9) - 0.5 });
  kit.box('matte', '#b8402f', 0.14, 0.004, 0.14, x, y + n * 0.046 + 0.004, z, { cast: false });
}

function desk(kit: Kit, d: HouseDesk, i: number): void {
  kit.push(d.x, 0, d.z, d.yaw + Math.PI);
  kit.rbox('satin', d.top, DESK_SIZE.w, 0.05, DESK_SIZE.d, 0.012, 0, DESK_H - 0.025, 0);
  for (const x of [-0.6, 0.6]) for (const z of [-0.28, 0.28]) kit.box('metal', '#3b403c', 0.04, DESK_H - 0.05, 0.04, x, (DESK_H - 0.05) / 2, z);
  // main monitor (screen drawn separately) and an odd second screen
  kit.rbox('satin', '#1d201e', 0.66, 0.42, 0.04, 0.012, 0, DESK_H + 0.29, -0.11);
  kit.box('satin', '#1d201e', 0.06, 0.1, 0.05, 0, DESK_H + 0.05, -0.13);
  kit.box('satin', '#1d201e', 0.22, 0.015, 0.16, 0, DESK_H + 0.008, -0.13);
  if (i % 2 === 0) {
    kit.rbox('satin', '#cfc7b4', 0.34, 0.27, 0.04, 0.01, -0.52, DESK_H + 0.19, -0.06, { ry: 0.45 });
    kit.box('glow', '#2f7f5a', 0.29, 0.21, 0.004, -0.51, DESK_H + 0.19, -0.035, { ry: 0.45, cast: false });
  }
  kit.rbox('satin', i % 3 ? '#2b2f2c' : '#e9e6dc', 0.42, 0.025, 0.14, 0.008, -0.02, DESK_H + 0.013, 0.16);
  kit.rbox('satin', '#2b2f2c', 0.06, 0.028, 0.09, 0.02, 0.3, DESK_H + 0.014, 0.17);
  for (let c = 0; c < 2 + (i % 3); c++) can(kit, 0.42 + (c % 2) * 0.1, DESK_H, -0.2 + c * 0.11, i * 5 + c);
  if (i % 3 === 1) pizza(kit, -0.45, DESK_H, 0.14, 1);
  // tower under the desk
  kit.rbox('satin', i % 2 ? '#1d201e' : '#cfc7b4', 0.2, 0.42, 0.44, 0.012, -0.46, 0.22, -0.04);
  kit.box('glow', '#7fd48c', 0.02, 0.014, 0.004, -0.46, 0.38, 0.182, { cast: false });
  kit.pop();
  kit.push(d.seat.x, 0, d.seat.z, d.yaw);
  officeChair(kit, d.chair);
  kit.pop();
}

function living(kit: Kit): void {
  DESKS.forEach((d, i) => desk(kit, d, i));
  const { sofa, coffeeTable: table, tv, beanbag, floorLamp, bookshelf, whiteboard, cushion, boxesLiving, plant } = PLACES;
  // worn couch facing the TV
  kit.push(sofa.x, 0, sofa.z, Math.PI);
  kit.rbox('fabric', '#7b5138', 2.3, 0.28, 0.9, 0.08, 0, 0.22, 0);
  for (const x of [-0.56, 0.56]) kit.rbox('fabric', '#94664a', 1.06, 0.15, 0.72, 0.07, x, 0.4, 0.07);
  kit.rbox('fabric', '#7b5138', 2.3, 0.6, 0.22, 0.1, 0, 0.62, -0.36, { rx: -0.1 });
  for (const x of [-1.14, 1.14]) kit.rbox('fabric', '#7b5138', 0.22, 0.5, 0.9, 0.1, x, 0.42, 0);
  kit.rbox('fabric', PALETTE.mustard, 0.4, 0.36, 0.14, 0.07, -0.85, 0.66, -0.16, { rz: 0.3 });
  kit.pop();
  // coffee table with leftovers
  kit.rbox('satin', '#6b4328', table.w, 0.07, table.d, 0.02, table.x, 0.36, table.z);
  for (const x of [-0.5, 0.5]) for (const z of [-0.22, 0.22]) kit.box('satin', '#3a2a1e', 0.07, 0.33, 0.07, table.x + x, 0.165, table.z + z);
  pizza(kit, table.x - 0.25, 0.4, table.z, 3);
  for (let i = 0; i < 5; i++) can(kit, table.x + 0.15 + rand(i) * 0.4, 0.4, table.z - 0.2 + rand(i + 9) * 0.4, i);
  // TV stand, TV facing the couch, console
  kit.rbox('satin', '#3a2a1e', tv.w, 0.4, tv.d, 0.02, tv.x, 0.2, tv.z);
  kit.rbox('satin', '#111312', 1.05, 0.62, 0.05, 0.015, tv.x, 0.74, tv.z);
  kit.box('glow', '#3f6fb0', 0.97, 0.54, 0.004, tv.x, 0.74, tv.z + 0.03, { cast: false });
  kit.rbox('gloss', '#f2f1ec', 0.09, 0.34, 0.26, 0.02, tv.x + 0.75, 0.57, tv.z);
  // rug
  kit.box('fabric', '#8d3f34', 3.4, 0.012, 2.8, table.x, 0.006, 2.0, { cast: false });
  kit.box('fabric', '#c9a477', 2.9, 0.014, 2.3, table.x, 0.007, 2.0, { cast: false });
  // bean bag, meditation cushion, floor lamp, bookshelf, a dying plant, cardboard boxes
  kit.sphere('fabric', '#3b625d', 0.48, 0.3, 0.48, beanbag.x, 0.24, beanbag.z);
  kit.cyl('fabric', '#6a5b70', 0.34, 0.36, 0.12, cushion.x, 0.06, cushion.z);
  kit.cyl('metal', '#2b2f2c', 0.015, 0.015, 1.5, floorLamp.x, 0.75, floorLamp.z);
  kit.cyl('glow', '#ffd9a0', 0.14, 0.24, 0.26, floorLamp.x, 1.55, floorLamp.z);
  kit.box('matte', '#6b4328', bookshelf.w, 1.9, bookshelf.d, bookshelf.x, 0.95, bookshelf.z);
  for (let s = 0; s < 4; s++) for (let b = 0; b < 8; b++) kit.box('matte', PALETTE.books[(s * 5 + b) % PALETTE.books.length], 0.24, 0.24 + rand(s * 11 + b) * 0.12, 0.09, bookshelf.x + 0.18, 0.28 + s * 0.45, bookshelf.z - 0.52 + b * 0.14, { cast: false });
  for (let i = 0; i < 5; i++) kit.box('matte', i % 2 ? '#b08a5a' : '#c29c6a', 0.5, 0.36, 0.45, boxesLiving.x - 0.15 + (i % 2) * 0.3, 0.18 + Math.floor(i / 2) * 0.37, boxesLiving.z, { ry: rand(i) * 0.5 - 0.25 });
  kit.cyl('ceramic', PALETTE.terracotta, 0.18, 0.13, 0.3, plant.x, 0.15, plant.z);
  for (let i = 0; i < 9; i++) kit.ico('foliage', '#7d8a4a', 0.11, plant.x + rand(i) * 0.3 - 0.15, 0.4 + rand(i + 3) * 0.3, plant.z + rand(i + 7) * 0.3 - 0.15);
  // rolling whiteboard (writing face is a textured plane in the scene)
  kit.rbox('satin', PALETTE.metal, whiteboard.w, 1.24, 0.05, 0.015, whiteboard.x, 1.25, whiteboard.z);
  for (const x of [-whiteboard.w / 2 + 0.08, whiteboard.w / 2 - 0.08]) {
    kit.box('metal', PALETTE.metal, 0.04, 1.8, 0.04, whiteboard.x + x, 0.9, whiteboard.z - 0.04);
    kit.box('satin', '#2b2f2c', 0.05, 0.04, whiteboard.d, whiteboard.x + x, 0.02, whiteboard.z);
  }
}

function kitchen(kit: Kit): void {
  const { counter, fridge, table, stools } = PLACES;
  const z = counter.z;
  for (let x = 3.2; x < 6.0; x += 0.62) {
    kit.rbox('satin', '#7d5a3c', 0.6, 0.86, 0.62, 0.012, x, 0.43, z);
    kit.box('metal', '#c9ccc8', 0.16, 0.02, 0.02, x, 0.72, z + 0.32, { cast: false });
    if (x < 3.9 || x > 5.3) kit.rbox('satin', '#7d5a3c', 0.6, 0.62, 0.34, 0.012, x, 2.15, z - 0.14);
  }
  kit.rbox('gloss', '#d9d4c7', counter.w, 0.06, counter.d, 0.01, counter.x, 0.89, z);
  kit.cyl('metal', '#c9ccc8', 0.09, 0.09, 0.2, 3.45, 1.02, z);
  kit.cyl('ceramic', '#f4eee2', 0.05, 0.05, 0.1, 3.8, 0.97, z + 0.1);
  for (let i = 0; i < 4; i++) can(kit, 4.8 + i * 0.13, 0.92, z + 0.08, i);
  // talking smart fridge
  kit.rbox('metal', '#d7dcda', fridge.w, 1.95, fridge.d, 0.04, fridge.x, 0.98, fridge.z);
  kit.box('matte', '#1d201e', 0.02, 1.9, 0.01, fridge.x, 0.98, fridge.z + fridge.d / 2 + 0.003, { cast: false });
  kit.box('glow', '#4aa3ff', 0.3, 0.36, 0.005, fridge.x - 0.22, 1.35, fridge.z + fridge.d / 2 + 0.008, { cast: false });
  // round table with stools
  kit.cyl('satin', '#c99a62', table.r, table.r, 0.05, table.x, 0.9, table.z, { seg: 28 });
  kit.cyl('metal', '#3b403c', 0.05, 0.09, 0.88, table.x, 0.44, table.z);
  for (const s of stools) {
    kit.cyl('fabric', '#a5473a', 0.19, 0.19, 0.08, s.x, 0.62, s.z);
    kit.cyl('metal', '#c9ccc8', 0.025, 0.05, 0.6, s.x, 0.3, s.z);
  }
  pizza(kit, table.x - 0.1, 0.93, table.z, 2);
}

/** Home-made open rack with blinking lights and far too many cables. */
function rack(kit: Kit, x: number, z: number): void {
  kit.push(x, 0, z, 0);
  for (const sx of [-0.46, 0.46]) for (const sz of [-0.3, 0.3]) kit.box('metal', '#8a2f2a', 0.06, 1.9, 0.06, sx, 0.95, sz);
  for (let u = 0; u < 9; u++) {
    const y = 0.18 + u * 0.19;
    kit.rbox('satin', u % 3 === 2 ? '#3b403c' : '#15171a', 0.86, 0.15, 0.56, 0.012, 0, y, 0);
    for (let l = 0; l < 5; l++) kit.box('glow', rand(u * 7 + l) > 0.75 ? '#ff5a4a' : '#5fffa0', 0.025, 0.02, 0.004, -0.33 + l * 0.07, y, 0.283, { cast: false });
  }
  kit.box('matte', '#f4eee2', 0.4, 0.13, 0.01, 0.18, 1.96, 0.32);
  kit.pop();
}

function garage(kit: Kit): void {
  for (const r of PLACES.racks) rack(kit, r.x, r.z);
  const { heater, boxesGarage, bike } = PLACES;
  kit.cyl('satin', '#e9e6dc', 0.34, 0.34, 1.5, heater.x, 0.75, heater.z, { seg: 20 });
  for (let i = 0; i < 7; i++) kit.box('matte', i % 2 ? '#b08a5a' : '#c29c6a', 0.55, 0.4, 0.5, boxesGarage.x - (i % 3) * 0.04, 0.2 + Math.floor(i / 3) * 0.41, boxesGarage.z + 0.55 - (i % 3) * 0.55, { ry: rand(i) * 0.4 - 0.2 });
  for (const wx of [-0.43, 0.43]) kit.torus('satin', '#1d201e', 0.31, 0.03, bike.x + wx, 0.34, bike.z);
  kit.box('metal', '#3b7dd8', 0.85, 0.05, 0.05, bike.x, 0.5, bike.z, { rz: 0.12 });
  kit.box('metal', '#3b7dd8', 0.55, 0.05, 0.05, bike.x - 0.12, 0.62, bike.z, { rz: -0.7 });
  for (let i = 0; i < 4; i++) can(kit, 4.6 + rand(i) * 1.4, 0, 1.6 + rand(i + 4) * 1.3, i + 2);
  pizza(kit, 7.2, 0, 2.7, 4);
}

/** Flashy parody sports car parked on the driveway. */
function car(kit: Kit): void {
  kit.push(PLACES.car.x, 0, PLACES.car.z, Math.PI / 2);
  kit.rbox('gloss', '#f0a818', 1.55, 0.36, 3.1, 0.16, 0, 0.48, 0);
  kit.rbox('gloss', '#f0a818', 1.34, 0.36, 1.35, 0.17, 0, 0.82, -0.25);
  kit.rbox('gloss', '#1c2630', 1.36, 0.22, 1.1, 0.08, 0, 0.87, -0.25);
  for (const x of [-0.24, 0.24]) kit.box('gloss', '#1d201e', 0.16, 0.012, 1.05, x, 0.667, 1.0, { cast: false });
  for (const x of [-0.78, 0.78]) for (const z of [-1.0, 1.05]) {
    kit.cyl('matte', '#15171a', 0.31, 0.31, 0.22, x, 0.31, z, { rz: Math.PI / 2, seg: 20 });
    kit.cyl('metal', '#e0e3e0', 0.15, 0.15, 0.24, x, 0.31, z, { rz: Math.PI / 2, seg: 12 });
  }
  for (const x of [-0.5, 0.5]) kit.box('glow', '#fff1c0', 0.28, 0.08, 0.02, x, 0.52, 1.555, { cast: false });
  kit.cyl('metal', '#c9ccc8', 0.012, 0.012, 0.9, -0.6, 1.1, -1.35);
  kit.box('matte', '#c7362f', 0.012, 0.28, 0.45, -0.6, 1.4, -1.58);
  kit.pop();
}

function palm(kit: Kit, x: number, z: number, h: number): void {
  for (let i = 0; i < 9; i++) kit.cyl('matte', i % 2 ? '#8a6a45' : '#7a5c3b', 0.11, 0.13, h / 9, x + Math.sin(i * 0.3) * 0.06, (i + 0.5) * (h / 9), z, { seg: 8 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.box('foliage', i % 2 ? '#4f8a45' : '#629a50', 0.34, 0.04, 1.5, x + Math.sin(a) * 0.68, h - 0.1, z + Math.cos(a) * 0.68, { ry: a, rx: 0.32 });
  }
  kit.sphere('matte', '#6b4a2a', 0.18, 0.18, 0.18, x, h, z);
}

function yard(kit: Kit): void {
  kit.box('matte', '#6f9a4e', 30, 0.2, 24, 0, -0.16, 0, { cast: false });
  kit.box('matte', '#b9b4a8', 4.8, 0.05, 4.4, PLACES.car.x, -0.035, 8.3, { cast: false });
  kit.box('matte', '#b9b4a8', 1.4, 0.05, 4.4, -0.7, -0.035, 8.3, { cast: false });
  kit.box('matte', '#d9d4c7', 30, 0.05, 1.6, 0, -0.03, 11.2, { cast: false });
  // kiddie pool
  const pool = PLACES.pool;
  kit.torus('gloss', '#3b9bd8', pool.r - 0.15, 0.17, pool.x, 0.12, pool.z, { rx: Math.PI / 2 });
  kit.cyl('gloss', '#8fd0e8', pool.r - 0.2, pool.r - 0.2, 0.06, pool.x, 0.04, pool.z, { seg: 32, cast: false });
  // mailbox, fence
  kit.box('matte', '#6b4328', 0.08, 0.9, 0.08, 1.2, 0.45, 10.1);
  kit.rbox('satin', '#3b403c', 0.26, 0.24, 0.45, 0.08, 1.2, 1.0, 10.1);
  for (let x = -12; x <= 13; x += 0.34) kit.box('matte', '#d8b58a', 0.28, 1.25, 0.06, x, 0.55, -9.0);
  palm(kit, -10.2, -4, 4.4);
  palm(kit, -10, 7.4, 3.6);
  palm(kit, 10.4, -6.6, 4.8);
  palm(kit, 12.8, 0.5, 3.9);
  for (let i = 0; i < 26; i++) kit.ico('foliage', i % 2 ? '#4f7d4f' : '#6f9e5f', 0.32 + rand(i) * 0.2, -9.2 - rand(i + 2) * 0.4, 0.2, -5 + i * 0.4);
}

export function buildHouse(kit: Kit, skin: SkinPalette): void {
  yard(kit);
  shell(kit, skin);
  living(kit);
  kitchen(kit);
  garage(kit);
  car(kit);
}

/** Cables snaking from the racks and desks across the floor. */
export function cableCurves(): { curve: THREE.CatmullRomCurve3; color: string }[] {
  const make = (pts: [number, number, number][], color: string) => ({ color, curve: new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))) });
  return [
    make([[5.5, 0.4, -0.65], [5.3, 0.03, -0.1], [4.2, 0.03, 0.6], [2.9, 0.03, 0.8], [2.4, 0.03, 0.75], [1.2, 0.03, 0.3], [0.3, 0.03, -1.1]], '#15171a'),
    make([[6.7, 0.3, -0.65], [6.4, 0.03, 0.9], [4.6, 0.03, 1.9], [3.9, 0.03, 2.9], [3.0, 0.03, 4.2]], '#3b7dd8'),
    make([[2.4, 0.03, 0.55], [1.6, 0.03, -2.4], [0.2, 0.03, -4.6], [-2.4, 0.03, -5.2], [-4.3, 0.03, -5.1], [-6.2, 0.03, -5.2]], '#15171a'),
    make([[-7.2, 0.03, -0.3], [-6.4, 0.03, -1.6], [-7.0, 0.03, -3.4], [-6.3, 0.05, -5.2]], '#c7362f'),
    make([[-0.3, 0.03, -1.4], [-1.2, 0.03, -0.2], [-2.2, 0.03, 0.2], [-2.9, 0.1, 0.7]], '#e9c46a'),
  ];
}
