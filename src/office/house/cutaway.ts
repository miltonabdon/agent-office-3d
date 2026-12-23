/**
 * Dollhouse cut-away: the back (z = minZ) and left (x = minX) walls are full height, so they are cut down to a low
 * stub whenever the camera orbits behind them.
 */
export type WallSide = 'back' | 'left';

/** Slack so a wall seen edge-on does not flicker. */
const EDGE = 0.05;

/** `view` is the camera's viewing direction (camera → scene) projected on the floor. */
export function hiddenWalls(view: { x: number; z: number }): Record<WallSide, boolean> {
  return { back: view.z > EDGE, left: view.x > EDGE };
}
