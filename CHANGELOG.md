# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Incubator house on par with the office: error smoke/sparks and score bursts, animated front door, skins, the
  `cast`, `props` and `vr` debug scenes, and a games corner (ping-pong, arcade, VR) with matching poses on the
  ready-made characters.
- Second place to work: the incubator house (Settings → Place). Agents walk, sit, wander (house and front yard)
  and are selectable as in the office. Original parody scenery.
- Ready-made 3D characters in the incubator house: CC0 rigged models (Quaternius, `public/models/`), one per role,
  each with its own parody look (hair, beard, glasses, clothes, build). On by default; Settings → "Ready-made
  3D characters".

### Fixed

- Ready-made characters no longer snap their arms when an activity ends.

### Changed

- Incubator house performance: models compressed to about a tenth of their size, one mesh and one draw call per
  character, pixel ratio capped at 1.25 with post effects, shadows redrawn every other frame, lighter ambient occlusion.
- Default name of the architect is now "Erlich" (was "Peter").

### Added

- **Summary mode (`"shareCommands": "summary"`)**: sends only the program and up to two subcommand words (`git commit …`, `npm run test …`), never arguments, so it does not rely on masking secrets. `commandSummary` in `hook.mjs`.
- **Opt-in command sharing (`shareCommands`)**: with `"shareCommands": true` in `config.json` (off by default) the hook sends the first line of each `Bash`/`PowerShell` command (max 160 chars, likely secrets masked as `***`, best effort) on `PreToolUse`, and the agent panel's Matrix terminal shows the real commands. `redactCommand` in `hook.mjs`, `command` on `NormalizedEvent`, kept in memory only. Docs: privacy, README (EN/pt-BR), integration guide, example config.
- **Matrix terminal in the agent panel**: a green terminal with falling glyphs and the agent's latest actions (`$ Using Bash`, errors in red), newest line typing in. Uses only activity the service already exposes (tool names, states); command lines are still never sent. Static under reduced motion or with animations off. Pure helpers + tests in `src/app/matrix.ts`.
- **Name/look coherence**: default female series names never get a beard or a male-coded cut, male names never get a bun or long straight hair (`src/office/characters/presentation.ts`). Default agent names now come from the Silicon Valley cast.
- **Character names (opt-in)**: Settings toggle "Character names" (off by default, persisted and sanitised, EN + pt-BR) shows a character first name per role next to the role in the cast card and in the expanded name tag. Pure table + `castNameFor` in `src/state/castNames.ts`, with tests.
- **Event effects (T6, opt-in)**: one Settings toggle "Event effects" (off by default, persisted and sanitised like the
  others, EN + pt-BR). Dark smoke puffs and a few sparks above the data center racks while at least one agent is in
  `error`, fading out when none is (a faint static glow only under reduced motion / animations off); and a small
  sparkle burst on the middle-out board when the live Weissman score rises. Pure triggers `anyAgentInError` and
  `shouldBurst(prev, next, now, lastBurstAt)` (min rise + cooldown) in `src/state/effects.ts`; instanced/sprite
  particles in `src/office/effects/EventEffects.tsx`, no per-frame allocation. Debug presets (demo only):
  `#/office?demo=1&debug=props&focus=datacenter&state=error` and `...&focus=whiteboard&fx=score` force the effect.
- **Office skins (T7)**: Settings selector *Office skin* (EN/pt-BR): Default, Pied Piper (garage, warm wood), Hooli
  (cool glass, corporate blues) and Raviga (original deep teal/violet). One pure table in `src/office/skins.ts`
  (palette + light parameters + a few prop colours: partitions, rugs, LED accents, trim) consumed by `room.ts`,
  `textures.ts` (per-skin cached textures), `Floor.tsx` and `Lights.tsx`. The default skin is pixel-identical to before,
  the choice persists in settings (unknown stored values sanitise to `default`) and the light/dark UI theme is untouched.
  Debug: `#/office?demo=1&skin=hooli` previews a skin without persisting it (inert in live mode).
- **Documentary mode (opt-in)**: Settings toggle (off by default) that, while following or selecting an agent, shows
  cinematic letterbox bars and a short nature-documentary-style caption (EN/pt-BR, original wording, derived from the
  agent's role and state). Pure, deterministic caption picker in `src/state/documentary.ts`; DOM overlay with an
  `aria-live="polite"` caption, no focus stealing, no slide animation under `prefers-reduced-motion`.
- **Title-card opening (opt-in)**: Settings toggle (off by default) that shows a short "Pied Piper — a parody" title
  card when the office loads. Skippable by click or any key (including Escape), auto-dismisses after ~4 s, shown at
  most once per page load, and skipped under `prefers-reduced-motion` and in debug scenes. Logic in `src/state/titleCard.ts`.
- **Themed scenery (T4, original parody art, no official assets)**: a *Pied Piper garage* zone (worn couch, pallet
  coffee table and floor with pizza boxes, two dev tables back to back, a small doodle whiteboard, string lights and a
  warm glow) and a polished *Hooli* room (slate floor, glass wall with a doorway, the existing Hooli banner, and
  "Nucleus", a glass cube on a plinth with a slow-spinning core that respects reduced motion). New obstacles and
  POIs (couch, dev seats, board, Nucleus viewing spots, executive chairs) are in `layout.ts`; `nav.test.ts` checks
  reachability and that the new furniture overlaps nothing. Debug presets:
  `#/office?demo=1&debug=props&focus=garage` and `&focus=nucleus`.

- **Per-archetype poses and reactions**: with archetypes on, each role layers its own idle posture (crossed arms,
  open chest, slumped...), work gesture (aggressive typing, pointing at an idea, clipboard...), and reactions to
  `error` (facepalm, looking up, panic; peaks during the Son of Anton window), `waiting` (impatience) and `done`
  (celebration flavor). Pure, additive offsets in `src/office/characters/poses/` (`idle`, `work`, `reactions`); static
  under `prefers-reduced-motion`. Debug: `#/office?demo=1&debug=cast&state=error|waiting|done|working|unknown`.
- **Cast archetypes (parody silhouettes)**: each role now has its own outfit (hoodie, cardigan, suit, tee, vest),
  hair (new `longStraight`, `swept`, `buzz`), facial hair (stubble, full beard, goatee) and glasses (round, square,
  wire), so roles read at a distance. Original generic archetypes only (no character names or assets). Pure table and
  overlay in `src/office/characters/archetypes.ts`; Settings toggle "Series cast archetypes" (on by default; off restores
  the random look). Debug scene `#/office?demo=1&debug=cast` (optional `&archetypes=0|1`).
- **Cast card in the agent editor**: a slowly turning 3D portrait of the selected role (lazy-loaded, still under
  `prefers-reduced-motion`, text fallback without WebGL) with the role's signature line.
- **Son of Anton error gag (opt-in)**: Settings toggle (off by default) that shows a brief parody speech
  bubble (EN/pt-BR, original wording) with a red glitch above an agent's name tag when it enters
  `error`. DOM-only: no layout or navigation changes; static under `prefers-reduced-motion`.
  Debug scene `#/office?demo=1&debug=anton`.
- **Live Weissman score (parody)**: the middle-out whiteboard now shows a score derived from the tool-event
  pace across all agents (60 s sliding window, smoothed, 1.0–5.2, baseline with no agents); redrawn at most
  once per second and only when the displayed value changes. Pure mapping in `src/state/weissman.ts`.
- **Seefood** (parody hotdog detector): a small tablet on the kitchen island that flips between a green
  "Hotdog" and a red "Not hotdog" verdict every few seconds (original art, canvas texture, redrawn
  only on a flip). Debug preset: `#/office?demo=1&debug=props&focus=seefood`.
- **Role quote bubbles (opt-in)**: Settings toggle (off by default) that makes characters occasionally show a short
  original, parody-style one-liner for their role (EN/PT-BR), every 25-60 s per agent, ~4 s visible, at most
  two at once, never for agents in `error`. Selection/scheduling is a pure, unit-tested module (`src/state/quotes.ts`).
- **Waiting notifications (opt-in)**: Settings toggle that shows a browser notification when an agent
  transitions into `waiting` in live mode, only while the tab is unfocused, with a 20 s per-agent
  cooldown. Content is limited to agent name, project folder and a generic line; clicking focuses
  the agent. Permission is requested only from the toggle click.
- **Editable agents**: rename an agent and set its role and optional job title from the detail
  panel (`AgentEditor`); names are sanitized and edits are persisted in `localStorage` per agent.
- **Roles**: eight roles (dev, QA, architect, designer, devops, PM, security, analyst), each with
  an accent color and character gear. Resolution order: role picked by the user, then specific
  role/subagent-type text, then live detection from the tool in use (4 s hold).
- **PS5 + VR corner**: TV with animated game, PS5, rug and beanbags; new `vr` leisure activity in
  the crowd simulation with headset/controller pose.
- **Data center**: glass-walled room with two rows of racks (compute, network, storage, cooling,
  UPS), blinking LEDs, cable trays, raised floor and two aisle points of interest.
- **Silicon Valley homages** (original parody art, no official assets): a neon "Pied Piper" sign
  above the data center, a "Hooli" banner above the meeting room TV, and the rolling whiteboard
  now shows the "middle-out" diagram and a Weissman-score curve (replacing the kanban sticky notes).
- **Project-level profiles**: an optional "apply to future sessions of this project" checkbox in the
  editor saves name/role/title per project; new main agents inherit it (own profile wins, subagents
  never inherit, capped at 200 entries).
- **Role `gavin` ("Visionary")** with earpiece and quarter-zip, picked in the editor or via role text.
- **Meditation corner** (mat, cushion, candle) and a `meditate` leisure activity.
- **Debug scenes** for visual checks: `#/office?demo=1&debug=vr|roles|meditate` (demo mode only).
- **More Silicon Valley props and activities**: pizza box on the kitchen island with an `eat`
  activity, a gold trophy on the credenza, seven local-only parody achievements (settings panel,
  optional toast, off by default) and rotating footer phrases in the agent panel (toggle in settings).
- **Debug scene `props`**: `#/office?demo=1&debug=props&focus=pizza|trophy|datacenter|whiteboard|sign|banner`
  starts with no agents and frames one prop with the camera, for visual checks (demo mode only).
- Tests for roles, profiles, the VR flow and data center layout (21 new).

### Fixed
- Agents running a long tool call (builds, test suites, waiting on subagents) no longer flip to "unknown" after 5 minutes of silence; the limit is 30 minutes while a tool call is in flight (`staleToolMs`).

- The Pied Piper sign and the Hooli banner sit higher so they no longer collide with the data center cable
  trays or the meeting room TV; the meditation aura is smaller and no longer crosses the floor.

### Changed

- The single server rack was replaced by the data center; `layout.ts` gained the new obstacles,
  places and POIs.

## [0.1.0] — 2026-12-05

First public release.

### Added

- **3D office**: isometric, fully procedural office with 10 desks and a lounge, built with
  React Three Fiber; one stylized character per agent and per subagent, with deterministic colors.
- **Agent states**: available, working, waiting, done, error, disconnected and unknown, derived by
  the shared `OfficeEngine` state machine. Errors only come from real failure events; inactivity
  becomes `unknown`.
- **Claude Code integration** through official async command hooks (14 events, including
  `SubagentStart` / `SubagentStop`), with a zero-dependency, privacy-preserving hook script.
- **Local service** (`node:http` + `ws`) on `127.0.0.1:4317`: token-protected ingest
  (`POST /api/events/:provider`), Host/Origin checks, rate and size limits, WebSocket stream at
  `/ws`, `GET /api/health` and `GET /api/state`.
- **Provider adapter interface** with the Claude Code adapter; Codex, OpenCode, Gemini CLI and
  OpenClaw registered as planned stubs.
- **Guided setup** (`npm run setup`): Node check, build, local config with a random token, Claude
  Code detection and hook installation for all projects, one project or skip — with backups.
- **Hook management**: `hooks:install`, `hooks:uninstall`, `hooks:status` with `--scope`,
  `--project`, `--yes` and `--dry-run`; `npm run uninstall` with optional `--purge-data`.
- **Demo mode**: in-browser simulator using the same engine, always labeled
  "DEMO MODE — SIMULATED DATA"; `npm run simulate` for simulated traffic to a running service.
- **Office UI**: sidebar with agents grouped by project/session, filters, agent detail panel with
  recent activity, follow camera, camera controls, settings (quality, animations, labels, language),
  offline overlay with automatic reconnect.
- **Landing page** with an interactive demo preview, install tutorial and Claude Code integration
  guide; GitHub Pages build (`npm run build:pages`, demo only).
- **Internationalization**: English and Brazilian Portuguese.
- **Documentation**: installation, troubleshooting, architecture, privacy, uninstall, Claude Code
  integration, adapters, release checklist.
- **CI** (Ubuntu Node 22/24, Windows Node 22) and GitHub Pages deployment workflows, issue and PR
  templates, Dependabot.

[Unreleased]: https://github.com/vitormenoli/agent-office-3d/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/vitormenoli/agent-office-3d/releases/tag/v0.1.0
