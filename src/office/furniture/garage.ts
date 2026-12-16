/**
 * Pied Piper garage (original parody scenery): a worn couch, a pallet coffee table with pizza
 * boxes, two dev tables back to back with mismatched gear, a small whiteboard on legs and a string
 * of warm bulbs. Pure static props (Kit instancing); the board face, floor and the warm glow are
 * drawn by <ThemedZones/>. Placements come from PLACES.garage.
 */
import { PLACES } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import type { Kit } from './kit.ts';
import { officeChair } from './workspace.ts';

const G = PLACES.garage;
const BOX = '#e9dcc0';

/** Stack of `n` pizza boxes, `y` is the surface they rest on. */
function pizzaStack(kit: Kit, x: number, y: number, z: number, n: number, ry: number): void {
  for (let i = 0; i < n; i++) {
    kit.box('matte', i % 2 ? '#dccfae' : BOX, 0.36, 0.04, 0.36, x + (i % 2) * 0.012, y + 0.02 + i * 0.041, z, { ry: ry + i * 0.17 });
  }
  kit.box('matte', '#b8402f', 0.1, 0.004, 0.1, x, y + 0.04 + (n - 1) * 0.041 + 0.002, z, { ry, cast: false, detail: true });
}

/** Worn couch: mismatched cushions and a throw blanket. Seats face local +z. */
function couch(kit: Kit): void {
  const s = G.sofa;
  const w = s.w;
  const d = s.d;
  const fab = '#8a5a3c';
  const fabLight = '#a9724d';
  kit.push(s.x, 0, s.z, s.yaw);
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) kit.cyl('satin', PALETTE.walnutDark, 0.025, 0.03, 0.1, x, 0.05, z, { seg: 8, cast: false });
  kit.rbox('fabric', fab, w, 0.2, d, 0.05, 0, 0.2, 0);
  for (const x of [-0.5, 0.5]) {
    kit.rbox('fabric', fabLight, 0.92, 0.13, 0.7, 0.06, x, 0.36, 0.08);
    kit.rbox('fabric', fabLight, 0.9, 0.42, 0.2, 0.08, x, 0.58, -0.28, { rx: -0.14 });
  }
  kit.rbox('fabric', fab, w, 0.54, 0.18, 0.06, 0, 0.45, -d / 2 + 0.09);
  for (const x of [-w / 2 + 0.09, w / 2 - 0.09]) kit.rbox('fabric', fab, 0.18, 0.42, d, 0.07, x, 0.39, 0);
  // throw blanket (draped over the right arm) + two cushions
  kit.rbox('fabric', PALETTE.mustard, 0.5, 0.05, 0.62, 0.02, 0.74, 0.5, 0.0, { rz: -0.35, detail: true });
  kit.rbox('fabric', PALETTE.teal, 0.32, 0.3, 0.1, 0.05, -0.55, 0.6, -0.12, { rx: -0.25, rz: 0.2, detail: true });
  kit.rbox('fabric', PALETTE.blush, 0.3, 0.28, 0.1, 0.05, 0.1, 0.58, -0.14, { rx: -0.25, rz: -0.15, detail: true });
  kit.pop();
}

/** Pallet coffee table with pizza boxes, a soda can and a controller. */
function pallet(kit: Kit): void {
  const t = G.pallet;
  kit.push(t.x, 0, t.z, 0.08);
  for (const x of [-0.3, 0, 0.3]) kit.box('matte', '#b88a55', 0.12, 0.06, t.d, x, 0.03, 0, { cast: false });
  for (let i = 0; i < 5; i++) kit.box('matte', i % 2 ? '#c99a62' : '#b88a55', t.w, 0.03, 0.1, 0, 0.075 + 0.0, -t.d / 2 + 0.06 + i * 0.12, { cast: false });
  kit.box('matte', '#a07845', t.w, 0.05, 0.1, 0, 0.35, 0, { cast: false });
  for (let i = 0; i < 5; i++) kit.box('matte', i % 2 ? '#c99a62' : '#b88a55', t.w, 0.03, 0.1, 0, t.h - 0.015, -t.d / 2 + 0.06 + i * 0.12);
  for (const x of [-0.36, 0.36]) kit.box('matte', '#a07845', 0.08, t.h - 0.06, 0.08, x, (t.h - 0.06) / 2 + 0.03, 0, { cast: false });
  pizzaStack(kit, -0.12, t.h, 0.02, 3, 0.1);
  kit.cyl('metal', '#d84b3b', 0.03, 0.03, 0.12, 0.28, t.h + 0.06, -0.12, { seg: 10, cast: false, detail: true });
  kit.rbox('satin', PALETTE.graphiteSoft, 0.14, 0.03, 0.09, 0.012, 0.25, t.h + 0.015, 0.15, { ry: 0.5, cast: false, detail: true });
  kit.pop();
}

/** Dev table in its own frame: yaw 0 = user on the +z side, screens face +z. */
function devTable(kit: Kit, x: number, z: number, yaw: number, idx: number): void {
  const { w, d, h } = G.tableSize;
  kit.push(x, 0, z, yaw);
  // folding table: top + trestle legs
  kit.rbox('satin', '#d7d3c8', w, 0.04, d, 0.01, 0, h - 0.02, 0);
  kit.box('satin', PALETTE.graphiteSoft, w - 0.04, 0.03, d - 0.04, 0, h - 0.055, 0, { cast: false });
  for (const s of [-1, 1]) {
    kit.box('metal', PALETTE.metal, 0.035, h - 0.04, 0.035, s * (w / 2 - 0.12), (h - 0.04) / 2, -d / 2 + 0.1, { rz: s * 0.05 });
    kit.box('metal', PALETTE.metal, 0.035, h - 0.04, 0.035, s * (w / 2 - 0.12), (h - 0.04) / 2, d / 2 - 0.1, { rz: s * 0.05 });
    kit.box('metal', PALETTE.metal, 0.03, 0.03, d - 0.1, s * (w / 2 - 0.12), 0.2, 0, { cast: false });
  }
  // beige tower PC under the table + tangled cable
  kit.rbox('satin', '#cfc7b4', 0.22, 0.44, 0.46, 0.01, -w / 2 + 0.3, 0.22, -0.02);
  kit.box('glow', '#7fd48c', 0.02, 0.012, 0.004, -w / 2 + 0.34, 0.38, 0.215, { cast: false, detail: true });
  kit.box('matte', PALETTE.charcoal, 0.015, 0.012, 0.5, -w / 2 + 0.46, 0.006, 0.05, { ry: 0.4, cast: false, detail: true });
  // monitor (glowing terminal screen) on a stack of books + keyboard + mouse
  kit.box('matte', PALETTE.books[idx % 4], 0.3, 0.05, 0.22, -0.2, h + 0.025, -0.1);
  kit.rbox('satin', '#cfc7b4', 0.5, 0.36, 0.05, 0.015, -0.2, h + 0.25, -0.12);
  kit.box('glow', idx % 2 ? '#3a8a6a' : '#3f6fb0', 0.43, 0.28, 0.006, -0.2, h + 0.25, -0.09, { cast: false });
  kit.rbox('satin', PALETTE.plasticWhite, 0.4, 0.022, 0.13, 0.008, -0.2, h + 0.011, 0.16);
  kit.rbox('satin', PALETTE.plasticWhite, 0.06, 0.026, 0.09, 0.02, 0.1, h + 0.013, 0.16, { cast: false });
  // laptop (open, screen towards the user) with stickers
  kit.rbox('satin', PALETTE.metal, 0.34, 0.02, 0.24, 0.008, 0.38, h + 0.01, 0.0, { ry: -0.15 });
  kit.rbox('satin', PALETTE.graphite, 0.34, 0.22, 0.015, 0.006, 0.38, h + 0.13, -0.11, { rx: -0.12, ry: -0.15 });
  kit.box('glow', '#3b8a5a', 0.3, 0.18, 0.004, 0.38 - 0.01, h + 0.13, -0.1, { rx: -0.12, ry: -0.15, cast: false });
  // mugs, cans and a pizza box
  kit.cyl('ceramic', idx % 2 ? PALETTE.mustard : PALETTE.cream, 0.04, 0.038, 0.09, 0.66, h + 0.045, 0.22, { seg: 12 });
  kit.cyl('metal', '#2a9d8f', 0.03, 0.03, 0.12, 0.6, h + 0.06, -0.2, { seg: 10, cast: false, detail: true });
  kit.cyl('metal', '#e76f51', 0.03, 0.03, 0.12, 0.54, h + 0.06, -0.24, { seg: 10, cast: false, detail: true });
  if (idx === 0) pizzaStack(kit, -0.62, h, 0.12, 2, -0.2);
  kit.pop();
}

/** Small whiteboard on two legs; the writing face (a textured plane in <ThemedZones/>) faces local +z. */
function board(kit: Kit): void {
  const b = G.board;
  kit.push(b.x, 0, b.z, b.yaw);
  const half = b.w / 2;
  for (const s of [-1, 1]) {
    kit.box('metal', PALETTE.metal, 0.03, 1.1, 0.03, s * (half - 0.04), 0.55, 0, { rx: 0.0 });
    kit.box('satin', PALETTE.graphite, 0.04, 0.03, b.d - 0.1, s * (half - 0.04), 0.015, 0, { cast: false });
  }
  kit.rbox('satin', PALETTE.metal, b.w + 0.04, 0.78, 0.04, 0.012, 0, 1.2, 0);
  kit.box('gloss', '#f7f7f4', b.w - 0.04, 0.72, 0.046, 0, 1.2, 0, { cast: false });
  kit.box('metal', PALETTE.metal, b.w - 0.1, 0.02, 0.07, 0, 0.8, 0.05, { cast: false });
  kit.box('matte', '#3b7dd8', 0.1, 0.016, 0.016, -0.25, 0.82, 0.055, { ry: 0.2, cast: false, detail: true });
  kit.box('matte', '#d84b3b', 0.1, 0.016, 0.016, -0.1, 0.82, 0.055, { ry: -0.1, cast: false, detail: true });
  kit.pop();
}

/** String of warm bulbs along the north edge, between two thin poles (sagging wire). */
function stringLights(kit: Kit): void {
  const f = G.floor;
  const z = f.minZ + 0.05;
  const y0 = 2.55;
  for (const x of [f.minX + 0.1, f.maxX - 0.1]) kit.cyl('satin', PALETTE.charcoal, 0.018, 0.022, y0 + 0.05, x, (y0 + 0.05) / 2, z, { seg: 6, cast: false });
  const n = 9;
  const x0 = f.minX + 0.1;
  const x1 = f.maxX - 0.1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const sag = 0.28 * Math.sin(Math.PI * t);
    const x = x0 + (x1 - x0) * t;
    kit.box('matte', PALETTE.charcoal, (x1 - x0) / n + 0.02, 0.008, 0.008, x + (x1 - x0) / n / 2, y0 - sag, z, { cast: false, detail: true });
    kit.sphere('glow', i % 3 === 0 ? '#ffd08a' : '#ffe2b0', 0.045, 0.055, 0.045, x, y0 - sag - 0.06, z, { seg: 8, cast: false });
  }
}

export function buildGarage(kit: Kit): void {
  couch(kit);
  pallet(kit);
  G.tables.forEach((t, i) => devTable(kit, t.x, t.z, t.yaw, i));
  G.chairs.forEach((c, i) => {
    kit.push(c.x, 0, c.z, c.yaw);
    officeChair(kit, [PALETTE.sageDark, PALETTE.terracotta][i % 2]);
    kit.pop();
  });
  board(kit);
  stringLights(kit);
  // pizza boxes on the floor beside the pallet
  pizzaStack(kit, -2.0, 0, 1.95, 3, 0.4);
  pizzaStack(kit, -1.88, 0, 2.38, 2, -0.3);
}
