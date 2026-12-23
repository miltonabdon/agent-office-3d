/**
 * Arm angles of the games-corner activities, shared by the procedural body (Character.tsx) and the ready-made
 * models (GlbBody.tsx). Negative `x` raises an arm forwards; `z` spreads it sideways.
 */

/** Right arm while playing ping-pong. `swing` goes 0..1 around the hit; `null` when animations are off. */
export function playArm(swing: number | null): { x: number; z: number } {
  return swing === null ? { x: -0.6, z: -0.35 } : { x: -0.5 - swing * 1.1, z: -0.35 - swing * 0.5 };
}

/** How hard the paddle swings at rally phase `phase` (0..1) for the player who hits at `hit`. */
export function paddleSwing(phase: number, hit: number): number {
  let d = Math.abs(phase - hit);
  d = Math.min(d, 1 - d);
  return Math.exp(-((d / 0.07) ** 2));
}

/** The first ping-pong player hits at phase 0, the second half a rally later. */
export const hitPhase = (spotId: string | undefined) => (spotId === 'poi:pingpong-1' ? 0 : 0.5);

export const PLAY_LEFT_ARM_X = -0.4;

/** Both arms in VR; `k` is 0 with animations off. */
export function vrArms(t: number, k: number) {
  return {
    lx: -1.25 + Math.sin(t * 1.7) * 0.38 * k,
    rx: -1.1 + Math.sin(t * 2.1 + 1.2) * 0.42 * k,
    lz: 0.28 + Math.sin(t * 1.3 + 1) * 0.16 * k,
    rz: -(0.3 + Math.sin(t * 1.5) * 0.2 * k),
  };
}
