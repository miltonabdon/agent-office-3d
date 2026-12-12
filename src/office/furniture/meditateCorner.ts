/**
 * Meditation spot (right wall): a woven mat, a round zafu cushion, a candle on a low walnut tray
 * and a small singing bowl. The candle flame and the soft floor glow live in <MeditateCorner/>.
 * Placements come from PLACES.meditate.
 */
import { PLACES } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import type { Kit } from './kit.ts';

const M = PLACES.meditate;

export function buildMeditateCorner(kit: Kit): void {
  const m = M.mat;
  kit.box('fabric', '#b9a98a', m.w, 0.014, m.d, m.x, 0.007, m.z, { cast: false });
  kit.box('fabric', '#8fa98c', m.w - 0.16, 0.016, m.d - 0.16, m.x, 0.008, m.z, { cast: false });
  kit.box('fabric', '#b9a98a', m.w - 0.5, 0.018, m.d - 0.5, m.x, 0.009, m.z, { cast: false, detail: true });
  // zafu cushion: squashed round pillow + button on top
  const c = M.cushion;
  kit.sphere('fabric', PALETTE.mustard, c.r, c.h * 0.6, c.r, c.x, c.h * 0.55, c.z, { seg: 18 });
  kit.sphere('fabric', PALETTE.clay, 0.045, 0.025, 0.045, c.x, c.h * 1.1, c.z, { seg: 8, cast: false, detail: true });
  // candle on a low tray
  const k = M.candle;
  kit.rbox('satin', PALETTE.walnut, 0.4, 0.03, 0.3, 0.01, k.x, 0.03, k.z);
  kit.cyl('ceramic', PALETTE.cream, 0.04, 0.045, 0.1, k.x, 0.095, k.z, { seg: 12 });
  kit.cyl('matte', '#2b2f2c', 0.004, 0.004, 0.02, k.x, 0.16, k.z, { seg: 4, cast: false, detail: true });
  // singing bowl + pebbles
  kit.cyl('metal', '#c8a25a', 0.07, 0.04, 0.05, k.x + 0.55, 0.03, k.z + 0.1, { seg: 16, cast: false });
  for (const [dx, dz, r] of [[-0.55, 0.05, 0.045], [-0.64, -0.04, 0.03], [-0.5, -0.07, 0.025]] as const) {
    kit.sphere('matte', PALETTE.graphiteSoft, r, r * 0.6, r, k.x + dx, r * 0.5, k.z + dz, { seg: 8, cast: false, detail: true });
  }
}
