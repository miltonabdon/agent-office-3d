/**
 * Hooli room (original corporate-parody scenery): a white gloss plinth carrying "Nucleus" (the glass
 * cube itself is a transparent mesh drawn by <ThemedZones/>), two low executive chairs facing it,
 * cool LED trim and the banner's hanging cords. Placements come from PLACES.hooli.
 */
import { PLACES } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import type { Kit } from './kit.ts';

const H = PLACES.hooli;
const CYAN = '#7fd4ff';

function plinth(kit: Kit): void {
  const n = H.nucleus;
  const s = n.plinth;
  kit.rbox('gloss', '#f2f4f7', s, n.plinthH, s, 0.03, n.x, n.plinthH / 2, n.z);
  kit.box('gloss', '#1d2230', s + 0.04, 0.05, s + 0.04, n.x, 0.025, n.z, { cast: false });
  // cool LED trim on the plinth top edge + a thin pedestal collar under the cube
  kit.box('glow', CYAN, s - 0.04, 0.012, 0.012, n.x, n.plinthH - 0.06, n.z + s / 2 + 0.002, { cast: false });
  kit.box('glow', CYAN, 0.012, 0.012, s - 0.04, n.x + s / 2 + 0.002, n.plinthH - 0.06, n.z, { cast: false });
  kit.box('metal', PALETTE.chrome, n.cube + 0.1, 0.02, n.cube + 0.1, n.x, n.plinthH + 0.01, n.z, { cast: false });
}

/** Low, boxy executive chair; seat faces local +z. */
function execChair(kit: Kit, x: number, z: number, yaw: number): void {
  kit.push(x, 0, z, yaw);
  kit.cyl('metal', PALETTE.chrome, 0.2, 0.22, 0.04, 0, 0.02, 0, { seg: 20, cast: false });
  kit.cyl('metal', PALETTE.chrome, 0.03, 0.03, 0.3, 0, 0.19, 0, { seg: 10 });
  kit.rbox('gloss', '#1d2230', 0.56, 0.12, 0.54, 0.05, 0, 0.36, 0);
  kit.rbox('gloss', '#2a3347', 0.52, 0.12, 0.5, 0.05, 0, 0.45, 0.01);
  kit.rbox('gloss', '#1d2230', 0.56, 0.5, 0.12, 0.05, 0, 0.7, -0.27, { rx: -0.08 });
  for (const s of [-1, 1]) kit.rbox('gloss', '#1d2230', 0.08, 0.2, 0.46, 0.03, s * 0.3, 0.55, 0.0);
  kit.pop();
}

export function buildHooliRoom(kit: Kit): void {
  plinth(kit);
  for (const c of H.chairs) execChair(kit, c.x, c.z, c.yaw);
  // banner cords + top bar (the banner plane is drawn by <ThemedZones/>)
  const b = H.banner;
  const top = 3.0;
  const half = b.w / 2;
  for (const dz of [-half + 0.1, half - 0.1]) kit.cyl('satin', PALETTE.charcoal, 0.005, 0.005, top - b.y - 0.28, b.x, (top + b.y + 0.28) / 2, b.z + dz, { seg: 4, cast: false });
  kit.box('satin', PALETTE.graphite, 0.04, 0.03, b.w + 0.12, b.x, b.y + 0.3, b.z, { cast: false });
  kit.box('satin', PALETTE.graphite, 0.04, 0.03, b.w + 0.12, b.x, b.y - 0.3, b.z, { cast: false });
}
