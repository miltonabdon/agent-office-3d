/**
 * VR corner (front right): rug, TV + PS5 on a low console facing +x, a side table with the spare
 * headset and controllers, and two beanbags for spectators. The animated TV picture and the
 * glowing play-area ring live in <VrCorner/> (VrCorner.tsx). Placements come from PLACES.vr.
 */
import { PLACES } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import type { Kit } from './kit.ts';

const V = PLACES.vr;

function rug(kit: Kit): void {
  const r = V.rug;
  kit.box('fabric', '#2c3340', r.w, 0.012, r.d, r.x, 0.006, r.z, { cast: false });
  kit.box('fabric', '#394254', r.w - 0.24, 0.014, r.d - 0.24, r.x, 0.007, r.z, { cast: false });
  kit.box('fabric', '#2c3340', r.w - 0.9, 0.016, r.d - 0.9, r.x, 0.008, r.z, { cast: false, detail: true });
}

/** Console + 55" TV on a stand + PS5. Local frame: screen faces +z, rotated so +z → world +x. */
function tvStation(kit: Kit): void {
  const c = V.console;
  const tv = V.tv;
  kit.push(c.x, 0, c.z, Math.PI / 2);
  const len = c.d; // along local x
  const dep = c.w; // along local z
  // low console (walnut, two open shelves)
  kit.rbox('satin', PALETTE.walnut, len, 0.05, dep, 0.015, 0, c.h - 0.025, 0);
  kit.box('satin', PALETTE.walnutDark, len - 0.06, 0.03, dep - 0.06, 0, 0.04, 0, { cast: false });
  for (const s of [-1, 1]) kit.box('satin', PALETTE.walnutDark, 0.04, c.h - 0.06, dep - 0.04, s * (len / 2 - 0.03), (c.h - 0.06) / 2 + 0.03, 0);
  kit.box('satin', PALETTE.walnutDark, 0.03, c.h - 0.08, dep - 0.04, 0, (c.h - 0.08) / 2 + 0.04, 0, { cast: false });
  // TV: stand foot, neck, panel, bezel
  kit.box('metal', PALETTE.chrome, 0.5, 0.02, 0.22, 0, c.h + 0.01, 0.0, { cast: false });
  kit.box('metal', PALETTE.chrome, 0.05, 0.14, 0.04, 0, c.h + 0.08, -0.02, { cast: false });
  kit.rbox('satin', PALETTE.charcoal, tv.w, tv.h, 0.045, 0.012, 0, tv.y, 0);
  kit.box('glow', '#0d1b3a', tv.w - 0.05, tv.h - 0.05, 0.004, 0, tv.y, 0.024, { cast: false });
  // PS5: white tower with a black center and a blue light bar
  const pz = V.ps5.z - c.z; // local x offset (+z world → local -x)
  kit.push(-pz, c.h, 0.0, 0);
  kit.rbox('gloss', '#f2f4f8', 0.1, 0.38, 0.26, 0.035, 0, 0.19, 0);
  kit.box('gloss', '#141820', 0.06, 0.37, 0.24, 0, 0.19, 0, { cast: false });
  kit.box('glow', '#4aa8ff', 0.006, 0.34, 0.2, 0.0, 0.19, 0.0, { cast: false });
  kit.box('satin', PALETTE.charcoal, 0.12, 0.012, 0.28, 0, 0.006, 0, { cast: false });
  kit.pop();
  // sound bar under the TV + a game on the shelf
  kit.rbox('satin', PALETTE.charcoal, 0.9, 0.06, 0.1, 0.02, 0, c.h - 0.2, 0.0, { cast: false, detail: true });
  kit.box('glow', '#4aa8ff', 0.012, 0.012, 0.004, 0.4, c.h - 0.2, 0.054, { cast: false, detail: true });
  kit.pop();
}

function sideTable(kit: Kit): void {
  const t = V.table;
  kit.cyl('satin', PALETTE.walnut, t.r, t.r, 0.04, t.x, t.h - 0.02, t.z, { seg: 20 });
  kit.cyl('metal', PALETTE.metal, 0.025, 0.025, t.h - 0.04, t.x, (t.h - 0.04) / 2, t.z, { seg: 8 });
  kit.cyl('satin', PALETTE.graphite, 0.15, 0.17, 0.02, t.x, 0.01, t.z, { seg: 16, cast: false });
  // spare VR headset (visor + strap) + two motion controllers + a can
  kit.rbox('satin', '#eef0f4', 0.2, 0.1, 0.12, 0.035, t.x - 0.04, t.h + 0.05, t.z + 0.02, { ry: 0.4 });
  kit.rbox('gloss', '#141820', 0.17, 0.07, 0.02, 0.012, t.x - 0.01, t.h + 0.055, t.z + 0.07, { ry: 0.4, cast: false });
  kit.torus('satin', '#2b2f2c', 0.07, 0.014, t.x - 0.08, t.h + 0.05, t.z - 0.01, { arc: Math.PI * 1.4, ry: 0.4, rx: Math.PI / 2, cast: false, detail: true });
  for (const [dx, dz, ry] of [[0.14, -0.06, 0.8], [0.12, 0.08, -0.6]] as const) {
    kit.rbox('gloss', '#f2f4f8', 0.04, 0.035, 0.12, 0.015, t.x + dx, t.h + 0.018, t.z + dz, { ry, cast: false, detail: true });
    kit.torus('gloss', '#f2f4f8', 0.035, 0.008, t.x + dx, t.h + 0.04, t.z + dz - 0.05, { ry, cast: false, detail: true });
  }
  kit.cyl('metal', '#c7714d', 0.03, 0.03, 0.11, t.x + 0.1, t.h + 0.055, t.z + 0.16, { seg: 12, detail: true });
}

function beanbags(kit: Kit): void {
  const r = PLACES.beanbag.r;
  for (const b of V.beanbags) {
    const c = PALETTE[b.color];
    kit.sphere('fabric', c, r, r * 0.62, r, b.x, r * 0.55, b.z, { seg: 18 });
    kit.sphere('fabric', c, r * 0.55, r * 0.5, r * 0.75, b.x + 0.12, r * 0.95, b.z, { seg: 14 });
  }
}

export function buildVrCorner(kit: Kit): void {
  rug(kit);
  tvStation(kit);
  sideTable(kit);
  beanbags(kit);
}
