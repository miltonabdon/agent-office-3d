/**
 * Games corner of the incubator house: ping-pong in the front yard, an arcade cabinet and a VR space in the
 * living room. The animated ball and TV picture are <PingPongBall/> and <VrCorner/>. Coordinates from ./layout.ts.
 */
import { arcade } from '../furniture/frontArea.ts';
import type { Kit } from '../furniture/kit.ts';
import { pingPong } from '../furniture/zones.ts';
import { PALETTE } from '../materials.ts';
import { PLACES, POIS } from './layout.ts';

const approachZ = (id: string) => POIS.find((p) => p.id === id)!.approach.z;

/** Where each player meets the ball, along the table's long axis. */
export const PING_PONG_ENDS: [number, number] = [approachZ('pingpong-1') + 0.38, approachZ('pingpong-2') - 0.38];

/** VR rug, low console and the TV on it (screen faces +x). */
function vrSpace(kit: Kit): void {
  const { rug, console: c, tv } = PLACES.vr;
  kit.box('fabric', '#2c3340', rug.w, 0.012, rug.d, rug.x, 0.006, rug.z, { cast: false });
  kit.box('fabric', '#394254', rug.w - 0.24, 0.014, rug.d - 0.24, rug.x, 0.007, rug.z, { cast: false });
  kit.push(c.x, 0, c.z, Math.PI / 2);
  // local frame: length along x, the screen faces +z
  kit.rbox('satin', PALETTE.walnut, c.d, c.h, c.w, 0.015, 0, c.h / 2, 0);
  kit.box('metal', PALETTE.chrome, 0.4, 0.02, 0.2, 0, c.h + 0.01, 0, { cast: false });
  kit.box('metal', PALETTE.chrome, 0.05, tv.y - tv.h / 2 - c.h, 0.04, 0, (c.h + tv.y - tv.h / 2) / 2, -0.02, { cast: false });
  kit.rbox('satin', PALETTE.charcoal, tv.w, tv.h, 0.045, 0.012, 0, tv.y, 0);
  kit.box('glow', '#0d1b3a', tv.w - 0.05, tv.h - 0.05, 0.004, 0, tv.y, 0.024, { cast: false });
  kit.pop();
}

export function buildGames(kit: Kit): void {
  const table = PLACES.pingPong;
  // the office table runs along x: turn it so its long side runs along z
  kit.push(table.x, 0, table.z, Math.PI / 2);
  pingPong(kit, { x: 0, z: 0, w: table.d, d: table.w });
  kit.pop();
  arcade(kit, PLACES.arcade.x, PLACES.arcade.z, 0);
  vrSpace(kit);
}
