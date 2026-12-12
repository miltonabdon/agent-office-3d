/**
 * Parody props (original art): an open pizza box with a few slices on the kitchen island, and a
 * small golden "Disrupt" trophy on the credenza. Pure props; placements come from PLACES.
 */
import { PLACES } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import type { Kit } from './kit.ts';

function pizza(kit: Kit): void {
  const top = PLACES.island.h + 0.002;
  const { x, z } = PLACES.pizza;
  // open box: base + tilted lid at the back
  kit.box('matte', '#e9dcc0', 0.36, 0.035, 0.36, x, top + 0.0175, z, { ry: 0.12 });
  kit.box('matte', '#d9c9a5', 0.36, 0.01, 0.2, x - 0.02, top + 0.19, z - 0.27, { rx: -0.35, ry: 0.12, cast: false });
  // whole-ish pizza: round base + sauce + cheese, with one slice pulled out (gap at the front)
  kit.cyl('matte', '#d8a85a', 0.15, 0.15, 0.012, x, top + 0.041, z - 0.01, { seg: 20, cast: false });
  kit.cyl('matte', '#e8b84a', 0.135, 0.135, 0.008, x, top + 0.051, z - 0.01, { seg: 20, cast: false });
  for (const [dx, dz] of [[-0.06, -0.06], [0.05, -0.08], [0.07, 0.0], [-0.07, 0.03], [0.0, -0.02]] as const) {
    kit.cyl('matte', '#b8402f', 0.017, 0.017, 0.006, x + dx, top + 0.058, z + dz, { seg: 8, cast: false, detail: true });
  }
  // two loose slices on a plate beside the box
  kit.cyl('ceramic', PALETTE.cream, 0.1, 0.09, 0.012, x + 0.36, top + 0.006, z + 0.05, { seg: 18, cast: false });
  for (const [dx, dz, ry] of [[0.33, 0.04, 0.4], [0.4, 0.07, 2.4]] as const) {
    kit.cyl('matte', '#e8b84a', 0.07, 0.07, 0.012, x + dx, top + 0.02, z + dz, { seg: 3, ry, cast: false });
    kit.cyl('matte', '#b8402f', 0.012, 0.012, 0.005, x + dx, top + 0.03, z + dz, { seg: 8, cast: false, detail: true });
  }
}

function trophy(kit: Kit): void {
  const { x, z } = PLACES.trophy;
  const y = PLACES.credenza.h;
  kit.rbox('satin', PALETTE.walnutDark, 0.2, 0.05, 0.14, 0.01, x, y + 0.025, z);
  kit.cyl('metal', '#d6a93a', 0.05, 0.07, 0.04, x, y + 0.07, z, { seg: 14 });
  kit.cyl('metal', '#d6a93a', 0.015, 0.015, 0.14, x, y + 0.16, z, { seg: 8 });
  kit.cyl('metal', '#d6a93a', 0.1, 0.045, 0.14, x, y + 0.29, z, { seg: 16 });
  kit.torus('metal', '#d6a93a', 0.075, 0.009, x - 0.09, y + 0.29, z, { rx: 0, arc: Math.PI, rz: Math.PI / 2, cast: false, detail: true });
  kit.torus('metal', '#d6a93a', 0.075, 0.009, x + 0.09, y + 0.29, z, { rx: 0, arc: Math.PI, rz: -Math.PI / 2, cast: false, detail: true });
  // engraved plate on the base
  kit.box('metal', PALETTE.chrome, 0.12, 0.022, 0.004, x, y + 0.026, z + 0.072, { cast: false, detail: true });
}

export function buildPizzaAndTrophy(kit: Kit): void {
  pizza(kit);
  trophy(kit);
}
