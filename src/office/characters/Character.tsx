/**
 * A stylized procedural character (rounded body, big head, blinking eyes, hair/accessory
 * variants) animated from its AgentSim every frame. Never re-created on store upserts:
 * the component is keyed by agent.key and only its props (latest snapshot) change.
 *
 * Animation map (T2.1). Every frame, in useFrame:
 *   1. P (walk pose): leg/arm swing from `sim.walk` / `sim.walkPhase`.
 *   2. Q (activity pose): a `switch (sim.activity)` fills the base pose for idle, type/laptop, tap, puzzled, celebrate,
 *      slump, relax, eat, mug/drink, look, read, play, vr and meditate; props (mug, slice, laptop...) are toggled there too.
 *   3. Archetype layer (T2): `poses/` adds a pure per-role delta to Q (`archetypeDelta` = idle + work + reactions),
 *      only when the `archetypes` setting is on. Extension point: add a module under `poses/` and sum it in `poses/index.ts`.
 *   4. Blend: P = lerp(P, Q, w), w = 1 once the sim phase is idle/settling; then `sim.sit` folds the legs and lowers the body.
 *   5. Apply: body/torso/legs/arms/head rotations, blink, props visibility, fade/grey, rings, badges and typing glyphs.
 * Which activity an agent gets (and where) lives in crowd.ts (`desiredSpot`): working -> type/laptop, error -> slump,
 * waiting -> tap, unknown -> puzzled, done -> celebrate then relax, available -> wander (look/mug/read/play/vr/...).
 */
import { createRef, forwardRef, memo, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { GlbBody } from './GlbBody.tsx';
import * as THREE from 'three';
import type { AgentSnapshot } from '../../../shared/protocol.ts';
import { ROLES } from '../../state/roles.ts';
import { roleIdOf, useOfficeStore } from '../../state/store.ts';
import { pingPongPhase } from '../furniture/Animated.tsx';
import { hitPhase, paddleSwing, PLAY_LEFT_ARM_X, playArm, vrArms } from './gamePoses.ts';
import { animationsOn, animSpeed, useScene } from '../runtime.ts';
import { badgeTexture, type BadgeKind } from '../textures.ts';
import { approach, clamp } from '../util/random.ts';
import { AgentLabel } from './AgentLabel.tsx';
import { QuoteBubble } from './QuoteBubble.tsx';
import { expressionOf } from './parts/expression.ts';
import { Confetti } from './Confetti.tsx';
import type { AgentSim } from './crowd.ts';
import { ARM_LEN, charGeo, HEAD_OFFSET, HEAD_R, HIP_Y, LEG_X, NECK_Y, SHOULDER_X, SHOULDER_Y } from './geometry.ts';
import { portraitSpec } from './portrait.ts';
import { slotFor } from './cast/variants.ts';
import { claimToon } from './toons/roster.ts';
import { presentationOf } from './presentation.ts';
import { ToonBody } from './toons/ToonBody.tsx';
import { createMats, disposeMats, GLYPH_COUNT } from './mats.ts';
import { addDelta, archetypeDelta, neutralPose as neutral, type Pose } from './poses/index.ts';
import { Beard, Eyewear, Feminine } from './parts/Face.tsx';
import { Outfit, outfitBody } from './parts/Outfit.tsx';
import { Hair } from './parts/Hair.tsx';
import { HeadGear } from './parts/HeadGear.tsx';
import { TorsoGear } from './parts/TorsoGear.tsx';
import type { CharMats } from './mats.ts';

const SUBAGENT_SCALE = 0.86;
/** Stylized proportions: characters are a bit oversized relative to furniture for readability. */
const CHARACTER_SCALE = 1.32;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function badgeFor(state: AgentSnapshot['state']): BadgeKind | null {
  switch (state) {
    case 'waiting':
      return 'waiting';
    case 'error':
      return 'error';
    case 'unknown':
      return 'unknown';
    case 'done':
      return 'done';
    default:
      return null;
  }
}

interface Props {
  sim: AgentSim<AgentSnapshot>;
  agent: AgentSnapshot;
  showLabels: boolean;
  shadows: boolean;
}

export const Character = memo(function Character({ sim, agent, showLabels, shadows }: Props) {
  const key = agent.key;
  const selected = useOfficeStore((s) => s.selectedKey === key);
  const hovered = useOfficeStore((s) => s.hoveredKey === key);
  const { crowd } = useScene();
  const archetypesOn = useOfficeStore((st) => st.settings.archetypes);
  const g = charGeo();
  const roleId = useOfficeStore((st) => roleIdOf(st, key));
  const role = ROLES[roleId];
  // Single source of truth for how a role dresses (shared with the cast-card portrait).
  // Tells apart agents that share a role, so they never look like clones.
  const slot = slotFor(key, roleId, agent.name, new Set(Object.keys(useOfficeStore.getState().agents)));
  const spec = useMemo(() => portraitSpec(key, roleId, archetypesOn, agent.name, slot), [key, roleId, archetypesOn, agent.name, slot]);
  const { look, gear, hairLook, accessory } = spec;
  // An original sculpted character replaces the role look for the first agents on screen; the name stays.
  const caricatures = useOfficeStore((st) => st.settings.caricatures);
  const toon = caricatures && agent.kind !== 'subagent'
    ? claimToon(key, new Set(Object.keys(useOfficeStore.getState().agents)), presentationOf(agent.name))
    : undefined;
  const dressed = useMemo(() => (toon ? { ...look, ...toon.colors } : look), [look, toon]);
  const mats = useMemo(() => createMats(agent.color, dressed, role.color), [agent.color, dressed, role.color]);
  const body = useMemo(() => outfitBody(look, mats), [look, mats]);
  useEffect(() => () => disposeMats(mats), [mats]);
  const baseScale = CHARACTER_SCALE * look.height * (agent.kind === 'subagent' ? SUBAGENT_SCALE : 1);
  const build = crowd.map.builds?.[roleId];
  const wide = toon?.w ?? build?.w ?? 1;
  const tall = toon?.h ?? build?.h ?? 1;
  // House map only: bigger eyes with whites, and brows / mouth that follow the role and the state.
  const mood = build ? expressionOf(roleId, agent.state) : null;
  // House map only: ready-made models, unless the setting asks for the procedural characters.
  const readyModels = useOfficeStore((st) => st.settings.readyModels);
  const glb = !toon && build !== undefined && readyModels;

  const rig = useMemo(
    () => ({
      root: createRef<THREE.Group>(),
      figure: createRef<THREE.Group>(),
      body: createRef<THREE.Group>(),
      emblems: createRef<THREE.Group>(),
      torso: createRef<THREE.Group>(),
      legL: createRef<THREE.Group>(),
      legR: createRef<THREE.Group>(),
      armL: createRef<THREE.Group>(),
      armR: createRef<THREE.Group>(),
      head: createRef<THREE.Group>(),
      eyeL: createRef<THREE.Group>(),
      eyeR: createRef<THREE.Group>(),
      mug: createRef<THREE.Group>(),
      cup: createRef<THREE.Group>(),
      slice: createRef<THREE.Group>(),
      paddle: createRef<THREE.Group>(),
      book: createRef<THREE.Group>(),
      laptop: createRef<THREE.Group>(),
      vrHeadset: createRef<THREE.Group>(),
      vrPadL: createRef<THREE.Group>(),
      vrPadR: createRef<THREE.Group>(),
      aura: createRef<THREE.Group>(),
      badge: createRef<THREE.Sprite>(),
      toolBadge: createRef<THREE.Sprite>(),
      glyphs: Array.from({ length: GLYPH_COUNT }, () => createRef<THREE.Sprite>()),
      shadow: createRef<THREE.Mesh>(),
      ringSel: createRef<THREE.Mesh>(),
      ringHover: createRef<THREE.Mesh>(),
      ringErr: createRef<THREE.Mesh>(),
    }),
    [],
  );

  const anim = useRef({
    t: Math.random() * 10,
    w: 0,
    blinkIn: 1 + Math.random() * 3,
    blinkT: -1,
    fade: -1,
    grey: -1,
    transparent: false,
    badge: null as BadgeKind | null,
    cross: 0,
    aurak: 0,
    p: neutral({} as Pose),
    q: neutral({} as Pose),
  });

  // New materials start fully opaque: force the fade/grey pass to run again.
  useEffect(() => {
    anim.current.fade = -1;
    anim.current.grey = -1;
  }, [mats]);

  // Selection glow on the shirt.
  useEffect(() => {
    mats.shirt.emissive.set(selected ? agent.color : '#000000');
    mats.shirt.emissiveIntensity = selected ? 0.22 : 0;
  }, [selected, agent.color, mats]);

  // Reset the hover cursor if we unmount while hovered.
  useEffect(
    () => () => {
      const st = useOfficeStore.getState();
      if (st.hoveredKey === key) {
        st.hover(null);
        document.body.style.cursor = '';
      }
    },
    [key],
  );

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    useOfficeStore.getState().select(key);
  };
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    useOfficeStore.getState().hover(key);
    document.body.style.cursor = 'pointer';
  };
  const onOut = () => {
    const st = useOfficeStore.getState();
    if (st.hoveredKey === key) st.hover(null);
    document.body.style.cursor = '';
  };

  useFrame((_, deltaRaw) => {
    const root = rig.root.current;
    const figure = rig.figure.current;
    const body = rig.body.current;
    if (!root || !figure || !body) return;
    const s = sim;
    const st = anim.current;
    const animate = animationsOn();
    const delta = Math.min(deltaRaw, 0.1);
    const dt = animate ? delta * animSpeed() : 0;
    st.t += dt;
    const t = st.t;

    root.position.set(s.x, 0, s.z);
    root.rotation.y = s.yaw;
    const ap = animate ? easeOutBack(clamp(s.appear, 0, 1)) : 1;
    const grow = baseScale * (0.55 + 0.45 * ap);
    figure.scale.set(grow * wide, grow * tall, grow * wide);

    // ---- walk pose (P) ---------------------------------------------------------
    const P = neutral(st.p);
    const a = s.walk;
    const ph = s.walkPhase;
    const sw = Math.sin(ph);
    P.legL = sw * 0.62 * a;
    P.legR = -P.legL;
    P.armLx = -sw * 0.5 * a;
    P.armRx = sw * 0.5 * a;
    P.bodyY = Math.abs(Math.cos(ph)) * 0.04 * a;
    P.bodyRx = 0.07 * a;
    P.bodyRz = sw * 0.03 * a;

    // ---- activity pose (Q), blended in once settled ---------------------------
    st.w = approach(st.w, s.phase === 'idle' || s.phase === 'settling' ? 1 : 0, animate ? delta * 4 : 1);
    const Q = neutral(st.q);
    const at = s.activityTime;
    const breath = animate ? Math.sin(t * 2.1) * 0.012 : 0;
    let showMug = false;
    let showCup = false;
    let showSlice = false;
    let showBook = false;
    let showPaddle = false;
    let showLaptop = false;
    let showVr = false;
    let meditate = 0;
    let typing = false;
    switch (s.activity) {
      case 'type':
      case 'laptop': {
        const lap = s.activity === 'laptop';
        showLaptop = lap;
        typing = true;
        const k = animate ? 0.08 : 0;
        Q.armLx = (lap ? -0.6 : -1.15) + Math.sin(t * 17) * k; // lower on the laptop, so the hands reach the keys
        Q.armRx = (lap ? -0.6 : -1.15) + Math.sin(t * 17 + 1.7) * k;
        Q.armLz = -0.22;
        Q.armRz = 0.22;
        Q.headRx = (lap ? 0.25 : 0.1) + Math.sin(t * 1.3) * 0.03;
        Q.bodyRx = 0.08;
        break;
      }
      case 'tap':
        Q.legR = animate ? -0.16 * Math.max(0, Math.sin(t * 9)) : 0;
        Q.armLz = 0.6;
        Q.armRz = -0.6;
        Q.armLx = Q.armRx = 0.35;
        Q.headRy = Math.sin(t * 0.9) * 0.35;
        Q.bodyRz = Math.sin(t * 0.6) * 0.03;
        break;
      case 'puzzled':
        Q.headRz = 0.28 + Math.sin(t * 1.2) * 0.05;
        Q.armRx = -2.55;
        Q.armRz = 0.42 + (animate ? Math.sin(t * 10) * 0.08 : 0);
        Q.headRy = Math.sin(t * 0.5) * 0.2;
        break;
      case 'celebrate': {
        Q.eyes = 0.35;
        if (animate && at < 2.6) {
          const u = (at / 0.55) % 1;
          Q.bodyY = Math.max(0, Math.sin(Math.PI * u)) * 0.32;
          if (at < 0.9) Q.bodyRy = smooth(at / 0.9) * Math.PI * 2;
          Q.armLz = 2.5 + Math.sin(t * 12) * 0.25;
          Q.armRz = -(2.5 + Math.sin(t * 12 + 1) * 0.25);
        } else {
          Q.armLz = 2.3 + (animate ? Math.sin(t * 5) * 0.2 : 0);
          Q.armRz = -2.3 - (animate ? Math.sin(t * 5 + 1) * 0.2 : 0);
        }
        Q.armLx = Q.armRx = -0.2;
        break;
      }
      case 'slump':
        Q.bodyRx = 0.38;
        Q.headRx = 0.5;
        Q.armLx = Q.armRx = -0.75;
        Q.armLz = -0.1;
        Q.armRz = 0.1;
        Q.eyes = 0.45;
        Q.bodyY = Math.sin(t * 0.8) * 0.01;
        break;
      case 'relax':
        Q.bodyRx = -0.12;
        Q.armLx = Q.armRx = 2.55;
        Q.armLz = 0.45;
        Q.armRz = -0.45;
        Q.headRx = -0.12;
        Q.eyes = 0.75;
        break;
      case 'eat': {
        // Bite cycle: slice up to the mouth, a pause, back down.
        const p = at % 5;
        const bite = animate && p < 1.4 ? Math.sin((Math.PI * p) / 1.4) : 0;
        showSlice = true;
        Q.armRx = -1.1 - bite * (toon ? 1.15 : 0.9); // the sculpted mouth sits higher above the chin
        Q.armRz = 0.25;
        Q.headRx = -0.12 * bite;
        Q.armLx = 0.05;
        Q.headRy = Math.sin(t * 0.4) * 0.12;
        break;
      }
      case 'mug':
      case 'drink': {
        const period = s.activity === 'mug' ? 4.5 : 3.5;
        const p = at % period;
        const sip = animate && p < 1 ? Math.sin(Math.PI * p) : 0;
        showMug = s.activity === 'mug';
        showCup = s.activity === 'drink';
        Q.armRx = -1.25 - sip * (toon ? 1 : 0.75);
        Q.armRz = 0.25;
        Q.headRx = -0.18 * sip;
        Q.armLx = 0.05;
        Q.headRy = Math.sin(t * 0.4) * 0.15;
        break;
      }
      case 'look':
        Q.armLx = Q.armRx = 0.4;
        Q.armLz = -0.12;
        Q.armRz = 0.12;
        Q.headRy = Math.sin(t * 0.45) * 0.3;
        Q.headRx = -0.05;
        Q.bodyRz = Math.sin(t * 0.5) * 0.025;
        break;
      case 'read':
        showBook = true;
        Q.armLx = Q.armRx = -1.05;
        Q.armLz = -0.3;
        Q.armRz = 0.3;
        Q.headRx = 0.32;
        break;
      case 'play': {
        showPaddle = true;
        const pp = pingPongPhase(crowd.time);
        const swing = animate ? paddleSwing(pp, hitPhase(s.spot?.id)) : null;
        const arm = playArm(swing);
        Q.armRx = arm.x;
        Q.armRz = arm.z;
        if (swing !== null) {
          Q.bodyRy = -swing * 0.4;
          Q.bodyY = -0.02 + Math.abs(Math.sin(pp * Math.PI * 2)) * 0.015;
        }
        Q.armLx = PLAY_LEFT_ARM_X;
        Q.legL = 0.12;
        Q.legR = -0.12;
        break;
      }
      case 'vr': {
        showVr = true;
        const k = animate ? 1 : 0;
        // dodge: a quick duck every few seconds
        const dodge = animate ? Math.pow(Math.max(0, Math.sin(t * 0.9 + s.seed * 6)), 10) : 0;
        const arms = vrArms(t, k);
        Q.armLx = arms.lx;
        Q.armRx = arms.rx;
        Q.armLz = arms.lz;
        Q.armRz = arms.rz;
        Q.bodyRy = Math.sin(t * 0.8) * 0.24 * k;
        Q.bodyRz = Math.sin(t * 1.1) * 0.06 * k;
        Q.headRy = Math.sin(t * 0.8 + 0.5) * 0.4 * k;
        Q.headRx = -0.05 + Math.sin(t * 1.9) * 0.06 * k + dodge * 0.15;
        Q.legL = 0.1;
        Q.legR = -0.1;
        Q.bodyY = -0.02 + Math.abs(Math.sin(t * 1.7)) * 0.03 * k - dodge * 0.1;
        Q.bodyRx = 0.05 + dodge * 0.22;
        break;
      }
      case 'meditate': {
        // Cross-legged, eyes closed, hands resting on the knees, slow breathing.
        meditate = 1;
        const br = animate ? Math.sin(t * 0.9) : 0;
        Q.eyes = 0.04;
        Q.armLx = -0.55;
        Q.armRx = -0.55;
        Q.armLz = -0.12;
        Q.armRz = 0.12;
        Q.headRx = 0.1 + br * 0.015;
        Q.bodyRx = -0.02 + br * 0.015;
        Q.bodyY = br * 0.008;
        break;
      }
      default:
        Q.armLx = Math.sin(t * 0.9) * 0.04;
        Q.armRx = -Q.armLx;
        Q.headRy = Math.sin(t * 0.37) * 0.25;
        Q.bodyRz = Math.sin(t * 0.6) * 0.015;
    }
    // Archetype flavor (T2): additive per-role offsets on top of the base activity pose.
    if (archetypesOn) addDelta(Q, archetypeDelta({ role: roleId, activity: s.activity, state: s.state, t, at, seed: s.seed, animate }));
    const w = smooth(clamp(st.w, 0, 1));
    P.legL = lerp(P.legL, Q.legL, w);
    P.legR = lerp(P.legR, Q.legR, w);
    P.armLx = lerp(P.armLx, Q.armLx, w);
    P.armRx = lerp(P.armRx, Q.armRx, w);
    P.armLz = lerp(P.armLz, Q.armLz, w);
    P.armRz = lerp(P.armRz, Q.armRz, w);
    P.bodyY = lerp(P.bodyY, Q.bodyY, w);
    P.bodyRx = lerp(P.bodyRx, Q.bodyRx, w);
    P.bodyRy = lerp(P.bodyRy, Q.bodyRy, w);
    P.bodyRz = lerp(P.bodyRz, Q.bodyRz, w);
    P.headRx = lerp(P.headRx, Q.headRx, w);
    P.headRy = lerp(P.headRy, Q.headRy, w);
    P.headRz = lerp(P.headRz, Q.headRz, w);
    P.eyes = lerp(P.eyes, Q.eyes, w);

    // ---- sitting ----------------------------------------------------------------
    const sit = smooth(clamp(s.sit, 0, 1));
    const seatOffset = (s.seatY + 0.05) / (baseScale * tall) - HIP_Y;
    P.legL = lerp(P.legL, -1.45, sit);
    P.legR = lerp(P.legR, -1.45, sit);
    P.bodyY += sit * seatOffset;

    // ---- apply ----------------------------------------------------------------
    body.position.y = P.bodyY;
    if (rig.emblems.current) rig.emblems.current.position.y = P.bodyY;
    body.rotation.set(P.bodyRx, P.bodyRy, P.bodyRz);
    rig.torso.current?.scale.set(1, 1 + breath, 1);
    // Cross-legged: tilt the (already forward-folded) legs inward so the ankles cross.
    st.cross = approach(st.cross, meditate && sit > 0.5 ? 1 : 0, animate ? delta * 3 : 1);
    const cross = smooth(clamp(st.cross, 0, 1)) * 0.75;
    rig.legL.current?.rotation.set(P.legL, 0, -cross);
    rig.legR.current?.rotation.set(P.legR, 0, cross);
    rig.armL.current?.rotation.set(P.armLx, 0, P.armLz);
    rig.armR.current?.rotation.set(P.armRx, 0, P.armRz);
    rig.head.current?.rotation.set(P.headRx, P.headRy, P.headRz);

    // blink
    let eyes = P.eyes;
    if (animate) {
      st.blinkIn -= delta;
      if (st.blinkIn <= 0 && st.blinkT < 0) {
        st.blinkT = 0;
        st.blinkIn = 2.2 + Math.random() * 3.5;
      }
      if (st.blinkT >= 0) {
        st.blinkT += delta;
        if (st.blinkT > 0.14) st.blinkT = -1;
        else eyes = Math.min(eyes, 0.1);
      }
    }
    rig.eyeL.current?.scale.set(1, eyes, 1);
    rig.eyeR.current?.scale.set(1, eyes, 1);

    const fadeNow = clamp(s.fade, 0, 1);
    // props
    const settledEnough = st.w > 0.5;
    if (rig.mug.current) rig.mug.current.visible = showMug && settledEnough;
    if (rig.cup.current) rig.cup.current.visible = showCup && settledEnough;
    if (rig.slice.current) rig.slice.current.visible = showSlice && settledEnough;
    if (rig.book.current) rig.book.current.visible = showBook && settledEnough;
    if (rig.paddle.current) rig.paddle.current.visible = showPaddle && settledEnough;
    if (rig.laptop.current) rig.laptop.current.visible = showLaptop && sit > 0.6;
    // soft aura while meditating (fades in/out, gently pulsing)
    st.aurak = approach(st.aurak, meditate && settledEnough ? 1 : 0, animate ? delta * 1.2 : 1);
    if (rig.aura.current) {
      rig.aura.current.visible = st.aurak > 0.01;
      const k = 1 + (animate ? Math.sin(t * 0.9) * 0.05 : 0);
      rig.aura.current.scale.set(k, k, k);
      mats.aura.opacity = st.aurak * 0.16 * fadeNow;
    }
    const vrOn = showVr && settledEnough;
    if (rig.vrHeadset.current) rig.vrHeadset.current.visible = vrOn;
    if (rig.vrPadL.current) rig.vrPadL.current.visible = vrOn;
    if (rig.vrPadR.current) rig.vrPadR.current.visible = vrOn;

    // ---- fade / grey (only when changed) ------------------------------------
    const fade = clamp(s.fade, 0, 1);
    if (Math.abs(fade - st.fade) > 0.004 || Math.abs(s.grey - st.grey) > 0.004) {
      st.fade = fade;
      st.grey = s.grey;
      const transparent = fade < 0.995;
      for (let i = 0; i < mats.list.length; i++) {
        const m = mats.list[i];
        const c = mats.base[i];
        const lum = (0.3 * c.r + 0.59 * c.g + 0.11 * c.b) * 0.85;
        m.color.setRGB(lerp(c.r, lum, s.grey), lerp(c.g, lum, s.grey), lerp(c.b, lum, s.grey));
        m.opacity = fade;
        if (m.transparent !== transparent) {
          m.transparent = transparent;
          m.depthWrite = !transparent;
          m.needsUpdate = true;
        }
      }
      root.visible = fade > 0.01;
    }

    // ---- shadow + rings ----------------------------------------------------------
    const jump = Math.max(0, P.bodyY - sit * seatOffset);
    if (rig.shadow.current) {
      const k = 1 - Math.min(0.6, jump * 1.6);
      rig.shadow.current.scale.set(0.95 * k * baseScale, 0.95 * k * baseScale, 1);
      mats.shadow.opacity = (shadows ? 0.22 : 0.34) * fade * k;
    }
    const pulse = animate ? Math.sin(t * 4) : 0;
    if (rig.ringSel.current) {
      rig.ringSel.current.visible = selected;
      const k = 1.25 + pulse * 0.05;
      rig.ringSel.current.scale.set(k, k, 1);
      mats.ringSel.opacity = (0.85 + pulse * 0.15) * Math.max(0.4, fade);
    }
    if (rig.ringHover.current) rig.ringHover.current.visible = hovered && !selected;
    if (rig.ringErr.current) {
      const err = s.state === 'error';
      rig.ringErr.current.visible = err;
      if (err) {
        const k = 1.05 + (animate ? (Math.sin(t * 5) * 0.5 + 0.5) * 0.25 : 0.1);
        rig.ringErr.current.scale.set(k, k, 1);
        mats.ringErr.opacity = 0.55 + (animate ? Math.sin(t * 5) * 0.35 : 0.3);
      }
    }

    // ---- emblems ----------------------------------------------------------------
    const kind = badgeFor(s.state);
    const badge = rig.badge.current;
    if (badge) {
      if (kind !== st.badge) {
        st.badge = kind;
        if (kind) {
          mats.badge.map = badgeTexture(kind);
          mats.badge.needsUpdate = true;
        }
      }
      badge.visible = kind !== null;
      if (kind) {
        let y = 1.68;
        let sc = 0.34;
        let op = 1;
        if (kind === 'waiting') y += Math.sin(t * 3) * 0.05;
        else if (kind === 'error') sc *= 1 + (animate ? Math.sin(t * 6) * 0.12 : 0);
        else if (kind === 'unknown') {
          y += Math.sin(t * 1.6) * 0.03;
          op = 0.85;
        } else if (kind === 'done') {
          sc *= s.activity === 'celebrate' && animate ? 1 + Math.max(0, 1 - s.activityTime * 2) * 0.4 : 1;
        }
        badge.position.y = y;
        badge.scale.set(sc, sc, 1);
        mats.badge.opacity = op * fade;
      }
    }
    const tb = rig.toolBadge.current;
    if (tb) {
      const on = s.state !== 'error' && agent.toolErrorUntil !== undefined && agent.toolErrorUntil > Date.now();
      tb.visible = on;
      if (on) {
        const k = 0.2 * (1 + (animate ? Math.sin(t * 7) * 0.1 : 0));
        tb.scale.set(k, k, 1);
        mats.toolBadge.opacity = fade;
      }
    }
    // typing particles
    const glyphsOn = typing && animate && st.w > 0.8 && s.state === 'working';
    for (let i = 0; i < rig.glyphs.length; i++) {
      const sp = rig.glyphs[i].current;
      if (!sp) continue;
      sp.visible = glyphsOn;
      if (!glyphsOn) continue;
      const life = 1.7;
      const p = ((t + i * (life / rig.glyphs.length)) % life) / life;
      const lap = s.activity === 'laptop';
      const side = ((i * 37) % 7) / 7 - 0.5;
      sp.position.set(side * 0.4 + Math.sin(p * 4 + i) * 0.04, (lap ? 0.95 : 1.05) + p * 0.55, lap ? 0.3 : 0.42);
      sp.scale.set(0.2, 0.1, 1);
      mats.glyphs[i].opacity = Math.sin(Math.PI * p) * 0.9 * fade;
    }
  });

  const hairCapRot: [number, number, number] = [-0.5, 0, 0];
  const headY = HEAD_OFFSET;

  // Props are placed by whoever wears them: the procedural body, or the ready-made model's hands.
  const handProps = (
    <>
      <group ref={rig.mug} position={[0, -0.02, 0.06]} rotation={[1.25, 0, 0]} visible={false}>
        <mesh geometry={g.mug} material={mats.prop} />
      </group>
      <group ref={rig.cup} position={[0, -0.02, 0.05]} rotation={[1.25, 0, 0]} visible={false}>
        <mesh geometry={g.mug} material={mats.paper} scale={[0.8, 0.9, 0.8]} />
      </group>
      <group ref={rig.slice} position={[0, -0.02, 0.06]} rotation={[1.25, 0, 0]} visible={false}>
        <mesh geometry={g.box} material={mats.vest} scale={[0.07, 0.015, 0.09]} />
        <mesh geometry={g.sphere} material={mats.prop} position={[0, 0.011, 0.01]} scale={0.014} />
      </group>
      {/* The models' props already hang from the palm; the procedural hand is at the wrist. */}
      <group ref={rig.paddle} position={glb ? [0, -0.02, 0] : [0, -0.08, 0.02]} visible={false}>
        <mesh geometry={g.paddle} material={mats.paddle} rotation={[0, 0, Math.PI / 2]} position={[0, -0.06, 0]} />
        <mesh geometry={g.box} material={mats.book} scale={[0.02, 0.08, 0.03]} />
      </group>
    </>
  );
  const bookProp = (
    <group ref={rig.book} rotation={[-0.6, 0, 0]} visible={false}>
      <mesh geometry={g.box} material={mats.book} scale={[0.22, 0.02, 0.16]} />
      <mesh geometry={g.box} material={mats.paper} position={[0, 0.012, 0]} scale={[0.2, 0.006, 0.15]} />
    </group>
  );
  const laptopProp = (
    <group ref={rig.laptop} visible={false}>
      <mesh geometry={g.box} material={mats.laptop} scale={[0.32, 0.016, 0.22]} />
      <group position={[0, 0.008, 0.11]} rotation={[0.3, 0, 0]}>
        <mesh geometry={g.box} material={mats.laptop} position={[0, 0.1, 0]} scale={[0.32, 0.2, 0.012]} />
        <mesh geometry={g.box} material={mats.laptopScreen} position={[0, 0.1, -0.007]} scale={[0.29, 0.17, 0.002]} />
      </group>
    </group>
  );

  const vrHeadset = (
    <group ref={rig.vrHeadset} position={[0, headY + 0.03, 0]} visible={false}>
      <mesh geometry={g.box} material={mats.vrWhite} position={[0, 0, HEAD_R * 0.95]} scale={[0.34, 0.15, 0.13]} />
      <mesh geometry={g.box} material={mats.vrDark} position={[0, 0, HEAD_R * 0.95 + 0.07]} scale={[0.3, 0.11, 0.01]} />
      <mesh geometry={g.box} material={mats.vrGlow} position={[0.1, 0.075, HEAD_R * 0.95 + 0.07]} scale={[0.02, 0.012, 0.004]} />
      {[1, -1].map((sx) => (
        <mesh key={sx} geometry={g.box} material={mats.vrDark} position={[sx * (HEAD_R + 0.005), 0.0, 0.02]} scale={[0.03, 0.07, 0.3]} />
      ))}
      <mesh geometry={g.box} material={mats.vrDark} position={[0, 0, -HEAD_R - 0.005]} scale={[0.36, 0.07, 0.03]} />
    </group>
  );

  const headProps = (
    <>
      {gear.has('earpiece') && (
        <group position={[0, headY, 0]}>
          {/* wireless earpiece on the right ear + a thin boom mic toward the mouth */}
          <mesh geometry={g.sphere} material={mats.dark} position={[-HEAD_R - 0.015, -0.01, 0.0]} scale={[0.03, 0.05, 0.035]} />
          <mesh geometry={g.sphere} material={mats.roleAccent} position={[-HEAD_R - 0.04, -0.01, 0.0]} scale={0.014} />
          <mesh geometry={g.box} material={mats.dark} position={[-HEAD_R + 0.0, -0.08, 0.1]} rotation={[0.2, 0.9, 0]} scale={[0.01, 0.01, 0.2]} />
          <mesh geometry={g.sphere} material={mats.dark} position={[-0.05, -0.115, HEAD_R * 0.97]} scale={0.016} />
        </group>
      )}
      {accessory === 'headset' && (
        <group position={[0, headY, 0]}>
          <mesh geometry={g.band} material={mats.accent} />
          <mesh geometry={g.cup} material={mats.accent} position={[HEAD_R + 0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
          <mesh geometry={g.cup} material={mats.accent} position={[-HEAD_R - 0.01, 0, 0]} rotation={[0, 0, Math.PI / 2]} />
          <mesh geometry={g.box} material={mats.accent} position={[HEAD_R - 0.02, -0.1, 0.12]} rotation={[0.5, -0.5, 0]} scale={[0.012, 0.012, 0.2]} />
          <mesh geometry={g.sphere} material={mats.shirt} position={[HEAD_R - 0.08, -0.15, 0.2]} scale={0.022} />
        </group>
      )}
      {vrHeadset}
      <HeadGear gear={gear} mats={mats} headY={headY} />
    </>
  );

  return (
    <group ref={rig.root} name={`agent:${key}`}>
      {/* floor decals */}
      <mesh ref={rig.shadow} geometry={g.ring} material={mats.shadow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={1} />
      <mesh ref={rig.ringErr} geometry={g.ring} material={mats.ringErr} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]} visible={false} renderOrder={2} />
      <mesh ref={rig.ringHover} geometry={g.ring} material={mats.ringHover} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} scale={[1.15, 1.15, 1]} visible={false} renderOrder={2} />
      <mesh ref={rig.ringSel} geometry={g.ring} material={mats.ringSel} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} visible={false} renderOrder={3} />

      {/* invisible hit volume for pointer events */}
      <mesh geometry={g.hit} visible={false} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut} />

      <group ref={rig.figure}>
        {glb && (
          <Suspense fallback={null}>
            <GlbBody sim={sim} role={roleId} state={agent.state} agentKey={key} name={agent.name} color={agent.color} selected={selected} hand={handProps} book={bookProp} lap={laptopProp} headGear={vrHeadset}
              padL={<group position={[0, ARM_LEN, 0]}><VrPad ref={rig.vrPadL} mats={mats} /></group>} padR={<group position={[0, ARM_LEN, 0]}><VrPad ref={rig.vrPadR} mats={mats} /></group>} />
          </Suspense>
        )}
        <group ref={rig.body}>
          {toon && (
            <ToonBody toon={toon} mats={mats} shadows={shadows} joints={rig} hand={handProps} book={bookProp} lap={laptopProp} headGear={vrHeadset}
              padL={<VrPad ref={rig.vrPadL} mats={mats} />} padR={<VrPad ref={rig.vrPadR} mats={mats} />} />
          )}
          {!glb && !toon && (
            <>
          {/* legs */}
          <group ref={rig.legL} position={[LEG_X, HIP_Y, 0]}>
            <mesh geometry={g.leg} material={mats.pants} castShadow={shadows} />
            <mesh geometry={g.sphere} material={mats.shoes} position={[0, -0.33, 0.035]} scale={[0.075, 0.05, 0.11]} castShadow={shadows} />
          </group>
          <group ref={rig.legR} position={[-LEG_X, HIP_Y, 0]}>
            <mesh geometry={g.leg} material={mats.pants} castShadow={shadows} />
            <mesh geometry={g.sphere} material={mats.shoes} position={[0, -0.33, 0.035]} scale={[0.075, 0.05, 0.11]} castShadow={shadows} />
          </group>
          {/* torso */}
          <group ref={rig.torso} position={[0, 0.37, 0]}>
            <mesh geometry={g.torso} material={body.torso} position={[0, 0.29, 0]} scale={[1, 1, 0.86]} castShadow={shadows} />
            <mesh geometry={g.belt} material={mats.pants} position={[0, 0.06, 0]} scale={[1, 1, 0.86]} />
            {/* little ID badge */}
            <mesh geometry={g.box} material={mats.white} position={[0.09, 0.4, 0.176]} scale={[0.05, 0.065, 0.012]} />
            <Outfit look={look} mats={mats} />
            <TorsoGear gear={gear} mats={mats} />
          </group>
          {/* arms */}
          <group ref={rig.armL} position={[SHOULDER_X, SHOULDER_Y, 0]}>
            <mesh geometry={g.arm} material={body.sleeve} castShadow={shadows} />
            <mesh geometry={g.sphere} material={mats.skin} position={[0, -ARM_LEN, 0]} scale={0.06} />
            <VrPad ref={rig.vrPadL} mats={mats} />
          </group>
          <group ref={rig.armR} position={[-SHOULDER_X, SHOULDER_Y, 0]}>
            <mesh geometry={g.arm} material={body.sleeve} castShadow={shadows} />
            <mesh geometry={g.sphere} material={mats.skin} position={[0, -ARM_LEN, 0]} scale={0.06} />
            <VrPad ref={rig.vrPadR} mats={mats} />
            <group position={[0, -ARM_LEN, 0]}>{handProps}</group>
          </group>
          <group position={[0, 0.7, 0.27]}>{bookProp}</group>
          <group position={[0, HIP_Y + 0.09, 0.24]}>{laptopProp}</group>
          {/* head */}
          <group ref={rig.head} position={[0, NECK_Y, 0]} scale={build ? [build.head / build.w, build.head / build.h, build.head / build.w] : 1}>
            <mesh geometry={g.head} material={mats.skin} position={[0, headY, 0]} scale={[1, 0.95, 0.96]} castShadow={shadows} />
            {/* face */}
            {[1, -1].map((side) => (
              <group key={side} ref={side === 1 ? rig.eyeL : rig.eyeR} position={[side * 0.09, headY + 0.035, HEAD_R * 0.93]}>
                <group scale={mood ? [mood.eyes[0], mood.eyes[1], 1] : 1}>
                  {mood && <mesh geometry={g.sphere} material={mats.white} position={[0, 0, -0.006]} scale={[0.058, 0.066, 0.02]} />}
                  <mesh geometry={g.sphere} material={mats.dark} position={[0, 0, mood ? 0.006 : 0]} scale={[0.036, 0.05, 0.02]} />
                  <mesh geometry={g.sphere} material={mats.white} position={[0.011, 0.018, mood ? 0.024 : 0.016]} scale={0.011} />
                </group>
              </group>
            ))}
            <mesh geometry={g.sphere} material={mats.cheek} position={[0.15, headY - 0.04, HEAD_R * 0.84]} scale={[0.04, 0.024, 0.012]} />
            <mesh geometry={g.sphere} material={mats.cheek} position={[-0.15, headY - 0.04, HEAD_R * 0.84]} scale={[0.04, 0.024, 0.012]} />
            {mood ? (
              <>
                {[1, -1].map((side, i) => (
                  <mesh
                    key={side}
                    geometry={g.box}
                    material={mats.dark}
                    position={[side * 0.09, headY + 0.118 + mood.lift[i], HEAD_R * 0.91]}
                    rotation={[0, side * 0.3, side * mood.tilt[i]]}
                    scale={[0.09, mood.thick, 0.022]}
                  />
                ))}
                <mesh geometry={g.sphere} material={mats.skin} position={[0, headY - 0.015, HEAD_R * 0.98]} scale={[0.032, 0.045, 0.035]} />
                {mood.mouth === 'flat' && <mesh geometry={g.box} material={mats.dark} position={[0, headY - 0.085, HEAD_R * 0.95]} scale={[0.085, 0.016, 0.02]} />}
                {mood.mouth === 'open' && <mesh geometry={g.sphere} material={mats.dark} position={[0, headY - 0.085, HEAD_R * 0.93]} scale={[0.045, 0.036, 0.02]} />}
                {(mood.mouth === 'smile' || mood.mouth === 'smirk' || mood.mouth === 'frown') && (
                  <mesh
                    geometry={g.smile}
                    material={mats.dark}
                    position={[mood.mouth === 'smirk' ? 0.015 : 0, headY - (mood.mouth === 'frown' ? 0.1 : 0.07), HEAD_R * 0.95]}
                    rotation={[0, 0, mood.mouth === 'frown' ? 0 : mood.mouth === 'smirk' ? Math.PI + 0.4 : Math.PI]}
                    scale={1.35}
                  />
                )}
              </>
            ) : (
              <mesh geometry={g.smile} material={mats.dark} position={[0, headY - 0.06, HEAD_R * 0.95]} rotation={[0, 0, Math.PI]} />
            )}
            <Hair look={hairLook} mats={mats} headY={headY} capRot={hairCapRot} />
            {headProps}
            <Eyewear accessory={accessory} look={look} mats={mats} headY={headY} />
            <Beard look={look} mats={mats} headY={headY} />
            <Feminine look={look} mats={mats} headY={headY} />
          </group>
            </>
          )}
        </group>
        {/* outside the procedural body so ready-made models get them too; follows its height */}
        <group ref={rig.emblems}>
          {/* meditation aura (hidden unless meditating) */}
          <group ref={rig.aura} position={[0, 0.55, 0]} visible={false}>
            <mesh geometry={g.sphere} material={mats.aura} scale={[0.5, 0.6, 0.5]} />
            <mesh geometry={g.sphere} material={mats.aura} scale={[0.38, 0.48, 0.38]} />
          </group>
          {/* emblems (sprites face the camera) */}
          <sprite ref={rig.badge} material={mats.badge} position={[0, 1.68, 0]} scale={[0.34, 0.34, 1]} visible={false} renderOrder={10} />
          <sprite ref={rig.toolBadge} material={mats.toolBadge} position={[0.24, 1.5, 0]} scale={[0.2, 0.2, 1]} visible={false} renderOrder={10} />
          {rig.glyphs.map((r, i) => (
            <sprite key={i} ref={r} material={mats.glyphs[i]} visible={false} renderOrder={9} />
          ))}
        </group>
      </group>
      <Confetti sim={sim} height={1.5 * baseScale * tall} />
      <QuoteBubble agentKey={agent.key} y={2.0 * baseScale * tall + 0.04} />
      {showLabels && <AgentLabel agent={agent} sim={sim} selected={selected} hovered={hovered} y={2.0 * baseScale * tall + 0.04} />}
    </group>
  );
});

/** PS VR2 Sense controller held in a hand (only shown while playing VR). */
const VrPad = forwardRef<THREE.Group, { mats: CharMats }>(function VrPad({ mats }, ref) {
  const g = charGeo();
  return (
    <group ref={ref} position={[0, -ARM_LEN - 0.01, 0.04]} rotation={[0.5, 0, 0]} visible={false}>
      <mesh geometry={g.box} material={mats.vrWhite} scale={[0.04, 0.04, 0.14]} />
      <mesh geometry={g.box} material={mats.vrDark} position={[0, 0.0, 0.07]} scale={[0.03, 0.03, 0.015]} />
      <mesh geometry={g.sphere} material={mats.vrGlow} position={[0, 0.03, 0.09]} scale={0.022} />
    </group>
  );
});
