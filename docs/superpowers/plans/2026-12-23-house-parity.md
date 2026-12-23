# House Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The incubator house gets the features the office already has: event effects, skins, animated door, debug scenes and a games corner.

**Architecture:** Office components receive their coordinates as props (defaults = today's office values, so the office does not change). House coordinates live only in `src/office/house/layout.ts`.

**Tech Stack:** React, @react-three/fiber, three, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-house-parity-design.md`

## Global Constraints

- The office map must look and behave exactly as today.
- `house/layout.ts` is the single source of coordinates; every new piece of furniture adds an obstacle and its POIs.
- Procedural geometry only; no official logos or assets.
- Motion respects `animationsOn()`.
- Checks per task: `npm run lint && npm run typecheck && npx vitest run --no-file-parallelism`.

## Review Focus

- New furniture blocks a path: every house desk, POI and exit spot stays reachable.
- One ping-pong player alone: no ball, player still poses.
- Animations off: door stays closed, no smoke motion (static glow only), VR/arcade poses static.
- Switching maps and back: no leftover materials/geometry, office effects unchanged.
- Unknown `skin=` value: falls back to `default`.

---

### Task 1: Event effects, door and skins in the house

**Files:** Modify `src/office/effects/EventEffects.tsx`, `src/office/furniture/Animated.tsx`, `src/office/house/{layout.ts,HouseScene.tsx,build.ts}`. Test `src/office/house/layout.test.ts`, `src/office/house/cutaway.test.ts`.

**Interfaces (produces):**
- `DatacenterSmoke({ at?: { x: number; z: number; y: number } })`, `ScoreSparks({ at?: { x: number; y: number; z: number; yaw: number } })`
- `Door({ hinge?: { x: number; z: number; yaw: number }; near?: Vec2; size?: { width: number; height: number } })`
- `house/layout.ts`: `SMOKE` (centre of the two racks, y 2.05), `SCORE_BOARD` (whiteboard face, y 1.25), `FRONT_DOOR` (hinge at `PLACES.door.from`, z `HOUSE.maxZ + 0.09`)
- `buildHouse(kit, skin: SkinPalette)`, `buildWall(kit, side, skin)`, `buildStub(kit, side, skin)`

- [ ] Test: `SMOKE.x` equals the mean of `PLACES.racks` x; `FRONT_DOOR.x === PLACES.door.from`. Run, expect FAIL.
- [ ] Add the constants and props; render the three components in `HouseScene`.
- [ ] Skins: `HouseScene` reads `settings.skin` through `skinOf`; wood floor uses `skin.palette.floor`, walls `wall`/`wallSide`, lights `skin.light`. Skin `default` keeps the house's current paint and light (the look the user approved).
- [ ] Run checks, expect PASS.

### Task 2: House debug scenes `cast` and `props`

**Files:** Modify `src/data/debug.ts`, `src/office/OfficeCanvas.tsx`, `src/office/camera/CameraRig.tsx` (only if it reads the preset itself). Test `src/data/debug.test.ts`.

**Interfaces (produces):** `castSlots(map?: 'office' | 'house')`, `castPins(scene, map?)`, `parseDebugCamera(hash, mode, map?)`, `HOUSE_PROP_FOCUS` with keys `datacenter | whiteboard | sign | garage | pizza`. Office-only keys return null in the house.

- [ ] Test: the 9 house cast slots lie on free cells of the house nav grid; `parseDebugCamera('#/office?demo=1&debug=props&focus=datacenter','demo','house')` targets the racks; `focus=banner` in the house is null. Run, expect FAIL.
- [ ] Implement; `OfficeCanvas` passes `map.id` and stops skipping debug scenes for the house.
- [ ] Run checks, expect PASS.

### Task 3: Games corner furniture, POIs and poses

**Files:** Create `src/office/house/games.ts`. Modify `house/{layout.ts,HouseScene.tsx}`, `furniture/{Animated.tsx,VrCorner.tsx}`, `characters/GlbBody.tsx`. Test `house/layout.test.ts`.

**Interfaces (produces):** POI ids `pingpong-1`, `pingpong-2` (activity `play`, ids must match the office so `Character` picks the hitter), `arcade-1` (`arcade`), `vr-play` (`vr`); `PLACES.pingPong` (front yard), `PLACES.arcade`, `PLACES.vr` (living room); `buildGames(kit: Kit): void`; `PingPongBall({ table?, ends? })` with office defaults.

- [ ] Test: the four POIs exist with those activities and every desk, POI and exit spot is reachable from the door. Run, expect FAIL.
- [ ] Place furniture and obstacles; `buildGames` draws table, net, cabinet and VR rug/screen.
- [ ] `GlbBody`: pose both arms for `vr` and `arcade`, and swing the right arm on `play` using `pingPongPhase`, matching the procedural angles in `Character.tsx` cases `play`/`vr`.
- [ ] Run checks, expect PASS.

### Task 4: Visual check and handoff

- [ ] `npm run build`; view `#/office?demo=1&map=house` with `debug=cast`, `debug=props&focus=datacenter&state=error`, `focus=whiteboard&fx=score`, `debug=vr`, and `&skin=hooli`.
- [ ] Frame benchmark (`scripts/bench-frame.js`): median within 10% of ~21 ms in the `debug=roles` scene.
- [ ] Update `HANDOFF.md` and `CHANGELOG.md`.
