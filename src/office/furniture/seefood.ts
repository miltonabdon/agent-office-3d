/**
 * "Seefood" prop (original parody art): a small tablet on a stand on the kitchen island, next to the
 * pizza. This file builds the static body; the animated screen is `<SeefoodScreen/>` (Seefood.tsx).
 * Placement comes from PLACES.seefood; the island is already the nav obstacle.
 */
import { PLACES } from '../layout.ts';
import { PALETTE } from '../materials.ts';
import type { Kit } from './kit.ts';

/** Tablet geometry shared by the body (kit) and the screen plane (component). */
export const SEEFOOD = {
  w: 0.38,
  h: 0.285,
  tilt: 0.25,
  /** Height of the tablet center above the island top. */
  lift: 0.17,
} as const;

export function seefoodCenter(): { x: number; y: number; z: number } {
  return { x: PLACES.seefood.x, y: PLACES.island.h + 0.002 + SEEFOOD.lift, z: PLACES.seefood.z };
}

export function buildSeefood(kit: Kit): void {
  const { x, z } = PLACES.seefood;
  const top = PLACES.island.h + 0.002;
  const c = seefoodCenter();
  kit.rbox('satin', PALETTE.graphite, 0.24, 0.014, 0.16, 0.006, x, top + 0.007, z - 0.03);
  kit.box('satin', PALETTE.graphite, 0.05, 0.16, 0.014, x, top + 0.09, z - 0.085, { rx: -0.18 });
  kit.rbox('satin', '#20262a', SEEFOOD.w, SEEFOOD.h, 0.018, 0.008, x, c.y, c.z, { rx: -SEEFOOD.tilt });
}
