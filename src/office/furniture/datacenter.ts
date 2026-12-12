/**
 * Data center (glass room on the back wall): two rows of racks around an aisle, a cooling unit,
 * a UPS, overhead cable trays, a badge reader and an emergency-off button. Everything static goes
 * through the Kit; the blinking LEDs are drawn by <ServerLeds/> from `rackLeds()` below.
 */
import { DATACENTER, DC_LED_RACKS, DC_RACKS, type RackPlacement } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import type { Kit } from './kit.ts';

export const RACK_UNITS = 8;
export const LEDS_PER_UNIT = 5;

export interface LedSlot {
  x: number;
  y: number;
  z: number;
  /** Rack local +x direction in world space (for yaw 0 → +1, for yaw π → -1). */
  yaw: number;
}

/** World positions of every blinking LED (RACK_UNITS × LEDS_PER_UNIT per LED rack). */
export function rackLeds(): LedSlot[] {
  const out: LedSlot[] = [];
  for (const r of DC_LED_RACKS) {
    const c = Math.cos(r.yaw);
    const s = Math.sin(r.yaw);
    for (let u = 0; u < RACK_UNITS; u++) {
      for (let k = 0; k < LEDS_PER_UNIT; k++) {
        const lx = 0.1 + k * 0.035 - 0.0;
        const lz = r.d / 2 + 0.024;
        out.push({ x: r.x + lx * c + lz * s, y: 0.2 + u * 0.21 + 0.03, z: r.z - lx * s + lz * c, yaw: r.yaw });
      }
    }
  }
  return out;
}

const CABLES = ['#3b7dd8', '#ffd166', '#77DD77', '#ff5f5f', '#b39dff', '#6ee7d8'];

function rackShell(kit: Kit, r: RackPlacement): void {
  const f = r.d / 2;
  kit.rbox('satin', PALETTE.charcoal, r.w, r.h, r.d, 0.02, 0, r.h / 2, 0);
  kit.box('satin', '#111311', r.w - 0.08, r.h - 0.12, 0.01, 0, r.h / 2, f + 0.002, { cast: false });
  kit.box('metal', PALETTE.metal, r.w, 0.025, r.d, 0, r.h + 0.0125, 0, { cast: false });
  // feet
  for (const sx of [-1, 1]) kit.box('satin', PALETTE.graphite, 0.05, 0.04, r.d - 0.1, sx * (r.w / 2 - 0.04), 0.02, 0, { cast: false });
}

function computeFront(kit: Kit, r: RackPlacement): void {
  const f = r.d / 2;
  for (let i = 0; i < RACK_UNITS; i++) {
    const y = 0.2 + i * 0.21;
    kit.box('satin', PALETTE.graphiteSoft, r.w - 0.12, 0.16, 0.02, 0, y, f + 0.01, { cast: false });
    for (let v = 0; v < 6; v++) kit.box('matte', '#202421', 0.012, 0.1, 0.004, -0.05 + v * 0.03, y, f + 0.021, { cast: false, detail: true });
    kit.box('metal', PALETTE.metal, 0.04, 0.012, 0.012, -r.w / 2 + 0.09, y + 0.05, f + 0.024, { cast: false, detail: true });
  }
}

function networkFront(kit: Kit, r: RackPlacement): void {
  const f = r.d / 2;
  // top: 3 switches with port rows, patch cables hanging below
  for (let i = 0; i < RACK_UNITS; i++) {
    const y = 0.2 + i * 0.21;
    const top = i >= 5;
    kit.box('satin', top ? PALETTE.graphite : PALETTE.graphiteSoft, r.w - 0.12, 0.16, 0.02, 0, y, f + 0.01, { cast: false });
    if (top) {
      for (let p = 0; p < 12; p++) kit.box('matte', '#0c0e0d', 0.026, 0.03, 0.012, -0.21 + p * 0.038, y + 0.03, f + 0.02, { cast: false, detail: true });
      for (let p = 0; p < 12; p++) kit.box('matte', '#0c0e0d', 0.026, 0.03, 0.012, -0.21 + p * 0.038, y - 0.03, f + 0.02, { cast: false, detail: true });
    } else {
      for (let v = 0; v < 6; v++) kit.box('matte', '#202421', 0.012, 0.1, 0.004, -0.05 + v * 0.03, y, f + 0.021, { cast: false, detail: true });
    }
  }
  // patch cables looping down the left side of the front
  for (let i = 0; i < 6; i++) {
    const x = -0.22 + i * 0.075;
    kit.cyl('satin', CABLES[i % CABLES.length], 0.008, 0.008, 0.5 + (i % 3) * 0.08, x, 1.32 - (i % 3) * 0.04, f + 0.045, { seg: 6, cast: false, detail: true });
  }
}

function storageFront(kit: Kit, r: RackPlacement): void {
  const f = r.d / 2;
  for (let i = 0; i < RACK_UNITS; i++) {
    const y = 0.2 + i * 0.21;
    kit.box('satin', PALETTE.graphiteSoft, r.w - 0.12, 0.16, 0.02, 0, y, f + 0.01, { cast: false });
    // drive bays (2 rows × 6)
    for (let row = 0; row < 2; row++)
      for (let d = 0; d < 6; d++) kit.box('matte', '#242826', 0.062, 0.05, 0.008, -0.19 + d * 0.076, y - 0.04 + row * 0.068, f + 0.022, { cast: false, detail: true });
  }
}

function coolingFront(kit: Kit, r: RackPlacement): void {
  const f = r.d / 2;
  kit.box('satin', '#d9dedb', r.w - 0.06, r.h - 0.2, 0.02, 0, r.h / 2, f + 0.012, { cast: false });
  // louvered grille + two fans
  for (let i = 0; i < 9; i++) kit.box('satin', '#aab1ae', r.w - 0.14, 0.012, 0.012, 0, 0.35 + i * 0.11, f + 0.026, { cast: false, detail: true });
  for (const y of [0.55, 1.15]) {
    kit.cyl('satin', PALETTE.graphiteSoft, 0.2, 0.2, 0.014, 0, y, f + 0.028, { rx: Math.PI / 2, seg: 24, cast: false });
    kit.cyl('satin', PALETTE.charcoal, 0.05, 0.05, 0.02, 0, y, f + 0.032, { rx: Math.PI / 2, seg: 12, cast: false });
  }
  // status display
  kit.box('satin', PALETTE.charcoal, 0.3, 0.1, 0.012, 0, 1.65, f + 0.03, { cast: false });
  kit.box('glow', '#7FB8FF', 0.26, 0.06, 0.004, 0, 1.65, f + 0.038, { cast: false });
  kit.box('glow', '#ffffff', 0.08, 0.012, 0.004, -0.06, 1.66, f + 0.042, { cast: false, detail: true });
}

function upsUnit(kit: Kit, r: RackPlacement): void {
  const f = r.d / 2;
  kit.rbox('satin', PALETTE.graphiteSoft, r.w, r.h, r.d, 0.02, 0, r.h / 2, 0);
  kit.box('satin', PALETTE.charcoal, r.w - 0.08, 0.3, 0.01, 0, r.h - 0.35, f + 0.004, { cast: false });
  kit.box('glow', '#77DD77', 0.2, 0.12, 0.004, 0, r.h - 0.35, f + 0.012, { cast: false });
  // battery level bars
  for (let i = 0; i < 5; i++) kit.box('glow', i < 4 ? '#77DD77' : '#2b2f2c', 0.03, 0.05, 0.004, -0.09 + i * 0.045, r.h - 0.5, f + 0.012, { cast: false, detail: true });
  kit.box('satin', PALETTE.charcoal, r.w - 0.1, 0.9, 0.01, 0, 0.6, f + 0.004, { cast: false });
  for (let i = 0; i < 8; i++) kit.box('matte', '#0c0e0d', r.w - 0.18, 0.012, 0.006, 0, 0.3 + i * 0.09, f + 0.012, { cast: false, detail: true });
  kit.box('metal', PALETTE.metal, r.w, 0.02, r.d, 0, r.h + 0.01, 0, { cast: false });
}

function drawRack(kit: Kit, r: RackPlacement): void {
  kit.push(r.x, 0, r.z, r.yaw);
  if (r.kind === 'ups') {
    upsUnit(kit, r);
  } else {
    rackShell(kit, r);
    if (r.kind === 'compute') computeFront(kit, r);
    else if (r.kind === 'network') networkFront(kit, r);
    else if (r.kind === 'storage') storageFront(kit, r);
    else coolingFront(kit, r);
  }
  kit.pop();
}

/** Ladder-style cable trays on top of the rack rows + a cross tray, with cable bundles. */
function cableTrays(kit: Kit): void {
  const y = 2.07;
  const rows = [
    { z: -8.5, x0: -5.78, x1: -3.2 },
    { z: -6.4, x0: -5.78, x1: -3.82 },
  ];
  for (const row of rows) {
    const len = row.x1 - row.x0;
    const cx = (row.x0 + row.x1) / 2;
    for (const dz of [-0.12, 0.12]) kit.box('metal', PALETTE.metal, len, 0.04, 0.02, cx, y, row.z + dz, { cast: false });
    for (let i = 0; i * 0.22 <= len; i++) kit.box('metal', PALETTE.metal, 0.015, 0.012, 0.26, row.x0 + i * 0.22, y, row.z, { cast: false, detail: true });
    kit.box('matte', '#202421', len - 0.1, 0.05, 0.14, cx, y + 0.045, row.z, { cast: false });
    for (let i = 0; i < 4; i++) kit.cyl('satin', CABLES[i], 0.012, 0.012, len - 0.15, cx, y + 0.075, row.z - 0.04 + i * 0.027, { rz: Math.PI / 2, seg: 6, cast: false, detail: true });
  }
  // cross tray over the aisle (between the two rows)
  kit.box('metal', PALETTE.metal, 0.02, 0.04, 2.1, -5.0, y, -7.45, { cast: false });
  kit.box('metal', PALETTE.metal, 0.02, 0.04, 2.1, -4.74, y, -7.45, { cast: false });
  for (let i = 0; i < 9; i++) kit.box('metal', PALETTE.metal, 0.28, 0.012, 0.015, -4.87, y, -8.45 + i * 0.25, { cast: false, detail: true });
  kit.box('matte', '#202421', 0.14, 0.05, 2.0, -4.87, y + 0.045, -7.45, { cast: false });
}

/** Door frame details: header with a status light, badge reader, emergency-off button, extinguisher. */
function doorGear(kit: Kit): void {
  const d = DATACENTER;
  const z = d.maxZ;
  const mid = (d.doorway.from + d.doorway.to) / 2;
  const gy = 2.4;
  kit.box('satin', PALETTE.graphite, d.doorway.to - d.doorway.from, 0.05, 0.07, mid, gy, z);
  // sign bar above the doorway (cyan) + red status dot
  kit.rbox('satin', PALETTE.charcoal, 0.9, 0.16, 0.04, 0.015, mid, gy + 0.16, z + 0.02);
  kit.box('glow', '#6ee7d8', 0.7, 0.045, 0.008, mid, gy + 0.18, z + 0.044, { cast: false });
  kit.box('glow', '#6ee7d8', 0.4, 0.02, 0.008, mid, gy + 0.125, z + 0.044, { cast: false, detail: true });
  kit.box('glow', '#ff5f5f', 0.04, 0.04, 0.008, mid + 0.36, gy + 0.18, z + 0.044, { cast: false });
  // door posts
  for (const x of [d.doorway.from, d.doorway.to]) kit.box('satin', PALETTE.graphite, 0.06, gy, 0.07, x, gy / 2, z);
  // badge reader + EPO on the camera side of the west post
  const bx = d.doorway.from - 0.14;
  kit.rbox('satin', PALETTE.charcoal, 0.1, 0.16, 0.03, 0.01, bx, 1.2, z + 0.05);
  kit.box('glow', '#77DD77', 0.04, 0.012, 0.006, bx, 1.24, z + 0.067, { cast: false });
  kit.box('matte', '#2b2f2c', 0.06, 0.04, 0.006, bx, 1.17, z + 0.067, { cast: false, detail: true });
  kit.box('satin', '#ffd166', 0.09, 0.09, 0.025, bx, 1.5, z + 0.05, { cast: false });
  kit.cyl('gloss', '#e03b3b', 0.025, 0.025, 0.03, bx, 1.5, z + 0.075, { rx: Math.PI / 2, seg: 14, cast: false });
  // fire extinguisher beside the door (inside, against the east wall)
  const ex = DATACENTER.maxX - 0.14;
  kit.cyl('gloss', '#d83b3b', 0.065, 0.065, 0.36, ex, 0.2, DATACENTER.maxZ - 0.3, { seg: 12 });
  kit.cyl('metal', PALETTE.metal, 0.02, 0.03, 0.06, ex, 0.4, DATACENTER.maxZ - 0.3, { seg: 8, cast: false, detail: true });
}

/** Wall-mounted extras on the back wall inside the room: network panel + a status light bar. */
function backWallGear(kit: Kit): void {
  const z = -9 + 0.03;
  kit.rbox('satin', PALETTE.charcoal, 0.9, 0.5, 0.04, 0.015, -4.6, 2.55, z - 0.0, { cast: false });
  for (let i = 0; i < 4; i++) {
    kit.box('glow', i % 2 ? '#7FB8FF' : '#77DD77', 0.1 + (i % 3) * 0.05, 0.02, 0.006, -4.85 + i * 0.01, 2.68 - i * 0.07, z + 0.024, { cast: false, detail: true });
  }
}

export function buildDatacenter(kit: Kit): void {
  for (const r of DC_RACKS) drawRack(kit, r);
  cableTrays(kit);
  doorGear(kit);
  backWallGear(kit);
}
