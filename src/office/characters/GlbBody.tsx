/**
 * Ready-made rigged models in place of the procedural body, worn in the incubator house.
 * Base models: Quaternius' Ultimate Modular Men Pack (CC0), see public/models/README.md; each role's costume is
 * built on top of them (cast/). The pack has no sitting or typing clip, so both are posed here by turning bones.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AgentSnapshot } from '../../../shared/protocol.ts';
import { pingPongPhase } from '../furniture/Animated.tsx';
import { animationsOn, animSpeed, useScene } from '../runtime.ts';
import { approach, clamp } from '../util/random.ts';
import type { AgentSim } from './crowd.ts';
import { armBlend, typingWeight } from './armBlend.ts';
import { acquireGeometry, buildGeometry, characterMaterial, dress, readBase, releaseGeometry } from './cast/build.ts';
import type { ModelName } from './cast/costumes.ts';
import { costumeFor, slotFor, variantKey } from './cast/variants.ts';
import { presentationOf } from './presentation.ts';
import { useOfficeStore } from '../../state/store.ts';
import { hitPhase, paddleSwing, PLAY_LEFT_ARM_X, playArm, vrArms } from './gamePoses.ts';
import { MeshoptDecoder } from '../../vendor/meshoptDecoder.js';
import { HEAD_OFFSET, HEAD_R } from './geometry.ts';
import { expressionOf } from './parts/expression.ts';
import type { RoleId } from '../../state/roles.ts';

const url = (name: ModelName) => `${import.meta.env.BASE_URL}models/${name}.glb`;
/** Height in the figure's local units, close to the procedural character. */
const HEIGHT = 1.55;
/** How far thighs fold to sit (same angle as the procedural legs). */
const FOLD = 1.45;
/** The pack has no finger bones: the palm is this far past the wrist, as a fraction of the forearm. */
const PALM = 0.4;

const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const axis = new THREE.Vector3();
const axisZ = new THREE.Vector3();
const qParent = new THREE.Quaternion();
const qDelta = new THREE.Quaternion();
const qFigure = new THREE.Quaternion();
const v = new THREE.Vector3();
const elbow = new THREE.Vector3();

/** World position of the palm, where a held prop sits. */
function palm(fore: THREE.Object3D, wrist: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  wrist.getWorldPosition(out);
  fore.getWorldPosition(elbow);
  return out.addScaledVector(elbow.sub(out), -PALM);
}

/** Turn a bone around a world-space axis, whatever its own local axes are. */
function turn(bone: THREE.Object3D, worldAxis: THREE.Vector3, angle: number) {
  bone.parent!.getWorldQuaternion(qParent);
  qDelta.setFromAxisAngle(worldAxis, angle);
  bone.quaternion.premultiply(qParent.clone().invert().multiply(qDelta).multiply(qParent));
  bone.updateWorldMatrix(false, true);
}

/** An empty node on a bone, placed and scaled so the procedural accessories fit the model. */
function anchor(scene: THREE.Object3D, boneName: string, at: THREE.Vector3, scale: number) {
  const node = new THREE.Group();
  node.position.copy(at);
  node.scale.setScalar(scale);
  scene.add(node);
  node.updateMatrixWorld(true);
  (scene.getObjectByName(boneName) ?? scene).attach(node);
  return node;
}

function build(source: THREE.Group, clips: THREE.AnimationClip[]) {
  const base = readBase(source);
  const scene = clone(source) as THREE.Group;
  scene.updateMatrixWorld(true);
  const material = characterMaterial();
  const box = new THREE.Box3();
  for (const v of base.verts) box.expandByPoint(v.p);
  const scale = HEIGHT / Math.max(box.max.y - box.min.y, 1e-3);
  // GLTFLoader strips dots from node names: "UpperLeg.L" becomes "UpperLegL".
  const bone = (name: string) => scene.getObjectByName(name)!;
  const sides = ['L', 'R'].map((s) => {
    const lower = bone(`LowerLeg${s}`);
    const foot = bone(`Foot${s}`);
    return {
      upper: bone(`UpperLeg${s}`),
      lower,
      foot,
      // The feet hang off the root (IK rig), so they are re-attached to the shin while sitting.
      footAt: lower.worldToLocal(foot.getWorldPosition(new THREE.Vector3())),
      arm: bone(`UpperArm${s}`),
      fore: bone(`LowerArm${s}`),
      wrist: bone(`Wrist${s}`),
    };
  });
  const hipY = (sides[0].upper.getWorldPosition(new THREE.Vector3()).y - box.min.y) * scale;
  // Procedural head: a sphere of radius HEAD_R centered at HEAD_OFFSET.
  const { c, r } = base.skull;
  const headScale = (r.x / HEAD_R) * 1.1;
  const head = anchor(scene, 'Head', c.clone().setY(c.y + r.y - HEAD_R * 0.95 * headScale), headScale);
  const mixer = new THREE.AnimationMixer(scene);
  const action = (name: string) => {
    const a = mixer.clipAction(clips.find((clip) => clip.name === name)!);
    a.play();
    a.setEffectiveWeight(0);
    return a;
  };
  const actions = { idle: action('Idle_Neutral'), walk: action('Walk'), wave: action('Wave') };
  actions.idle.setEffectiveWeight(1);
  const posed = sides.flatMap((s) => [s.upper, s.lower, s.foot, s.arm, s.fore]);
  return { base, scene, material, scale, minY: box.min.y, hipY, sides, mixer, actions, posed, head };
}

interface Props {
  sim: AgentSim<AgentSnapshot>;
  role: RoleId;
  state: AgentSnapshot['state'];
  /** Agent identity: the name sets the gender of the costume, the key its variation. */
  agentKey: string;
  name: string;
  /** Agent color, used for the selection glow. */
  color: string;
  selected: boolean;
  /** Props owned by the character (it toggles their visibility); this body only places them. */
  hand: ReactNode;
  book: ReactNode;
  lap: ReactNode;
  /** VR headset (in procedural head space) and controllers. */
  headGear: ReactNode;
  padL: ReactNode;
  padR: ReactNode;
}

/** How high the right hand is (0..1) along the bite or sip cycle, same timing as the procedural body. */
function toMouth(activity: string, at: number): number {
  const [period, length] = activity === 'eat' ? [5, 1.4] : activity === 'mug' ? [4.5, 1] : [3.5, 1];
  const p = at % period;
  return p < length ? Math.sin((Math.PI * p) / length) : 0;
}

export function GlbBody({ sim, role, state, agentKey, name, color, selected, hand, book, lap, headGear, padL, padR }: Props) {
  const { crowd } = useScene();
  const slot = slotFor(agentKey, role, name, new Set(Object.keys(useOfficeStore.getState().agents)));
  const costume = costumeFor(role, name, slot);
  // The models are meshopt-compressed (scripts/optimize-models.mjs). drei's own decoder is WebAssembly, which the
  // service's Content-Security-Policy blocks, so it is off and the plain-JavaScript one is plugged in.
  const gltf = useGLTF(url(costume.model), false, false, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const model = useMemo(() => build(gltf.scene, gltf.animations), [gltf]);
  const ref = useRef<THREE.Group>(null);
  const handRef = useRef<THREE.Group>(null);
  const bookRef = useRef<THREE.Group>(null);
  const lapRef = useRef<THREE.Group>(null);
  const padLRef = useRef<THREE.Group>(null);
  const padRRef = useRef<THREE.Group>(null);
  const st = useRef({ walk: 0, wave: 0, hold: 0, typing: 0, held: '', t: 0, fade: -1, grey: -1, saved: null as null | { q: THREE.Quaternion; p: THREE.Vector3 }[] });

  useEffect(() => {
    // A new model starts from scratch: no saved pose, and the fade/grey pass must run again.
    Object.assign(st.current, { saved: null, fade: -1, grey: -1 });
    return () => {
      model.mixer.stopAllAction();
      model.material.dispose();
    };
  }, [model]);

  // Outfit, hair and face are baked into one geometry, shared by agents in the same costume and mood.
  useLayoutEffect(() => {
    const mood = expressionOf(role, state);
    const key = `${variantKey(role, presentationOf(name), slot)}|${mood.mouth}|${mood.lift}|${mood.tilt}`;
    dress(model.scene, model.base, acquireGeometry(key, () => buildGeometry(model.base, costume, mood)), model.material);
    return () => releaseGeometry(key);
  }, [model, costume, role, state, name, slot]);

  // Selection glow on the clothes, as on the procedural shirt.
  useEffect(() => {
    model.material.emissive.set(selected ? color : '#000000');
    model.material.emissiveIntensity = selected ? 0.22 : 0;
  }, [model, selected, color]);

  useFrame((_, deltaRaw) => {
    const group = ref.current;
    const figure = group?.parent;
    if (!group || !figure) return;
    const animate = animationsOn();
    const delta = Math.min(deltaRaw, 0.1);
    const s = st.current;
    const { actions, mixer, sides, posed } = model;
    s.t += animate ? delta * animSpeed() : 0;

    // The mixer skips bones whose value did not change, so undo last frame's posing first.
    if (s.saved) posed.forEach((b, i) => (b.quaternion.copy(s.saved![i].q), b.position.copy(s.saved![i].p)));
    s.walk = approach(s.walk, sim.walk > 0.3 ? 1 : 0, delta * 5);
    s.wave = approach(s.wave, sim.activity === 'celebrate' && sim.walk < 0.3 ? 1 : 0, delta * 5);
    // An action with no weight is switched off, so the mixer does not even sample its tracks.
    for (const [action, weight] of [
      [actions.walk, s.walk],
      [actions.wave, s.wave * (1 - s.walk)],
      [actions.idle, Math.max(0, (1 - s.walk) * (1 - s.wave))],
    ] as const) {
      action.enabled = weight > 0;
      action.setEffectiveWeight(weight);
    }
    mixer.update(animate ? delta * animSpeed() : 0);
    s.saved ??= posed.map(() => ({ q: new THREE.Quaternion(), p: new THREE.Vector3() }));
    posed.forEach((b, i) => (s.saved![i].q.copy(b.quaternion), s.saved![i].p.copy(b.position)));

    const fade = clamp(sim.fade, 0, 1);
    if (Math.abs(fade - s.fade) > 0.004 || Math.abs(sim.grey - s.grey) > 0.004) {
      s.fade = fade;
      s.grey = sim.grey;
      const { material } = model;
      const transparent = fade < 0.995;
      material.grey.value = sim.grey;
      material.opacity = fade;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.depthWrite = !transparent;
        material.needsUpdate = true;
      }
    }

    const sit = clamp(sim.sit, 0, 1);
    group.position.y = sit * ((sim.seatY + 0.05) / Math.max(figure.scale.y, 1e-3) - model.hipY);
    group.updateWorldMatrix(true, true);

    axis.copy(X).applyQuaternion(figure.getWorldQuaternion(qFigure));
    axisZ.copy(Z).applyQuaternion(qFigure);
    const { activity } = sim;
    const typing = activity === 'type' || activity === 'laptop';
    // The arcade cabinet is 'type' on foot.
    const arcade = typing && !!sim.spot?.id.startsWith('poi:arcade-');
    const holding = ['mug', 'drink', 'eat', 'read', 'play', 'vr'].includes(activity) || arcade;
    // Keep the last arm pose while it eases out, so the arms do not snap when the activity changes.
    if (holding && sim.phase === 'idle') s.held = arcade ? 'arcade' : activity;
    const { held } = s;
    const sipping = held === 'mug' || held === 'drink' || held === 'eat';
    const reading = held === 'read';
    const playing = held === 'play';
    Object.assign(s, armBlend(s, { phase: sim.phase, walk: sim.walk, holding, typing }, animate ? delta * 4 : 1));
    const seatedTyping = typingWeight(s) * sit;
    const swing = activity === 'play' && animate ? paddleSwing(pingPongPhase(crowd.time), hitPhase(sim.spot?.id)) : null;
    const vrPose = held === 'vr' ? vrArms(s.t, animate ? 1 : 0) : null;
    sides.forEach((side, i) => {
      if (sit >= 0.01) {
        turn(side.upper, axis, -FOLD * sit);
        turn(side.lower, axis, FOLD * sit);
        v.copy(side.footAt);
        side.lower.localToWorld(v);
        side.foot.parent!.worldToLocal(v);
        side.foot.position.lerp(v, sit);
        if (seatedTyping > 0) {
          const tap = animate ? Math.sin(s.t * 17 + i * 1.7) * 0.08 : 0;
          turn(side.arm, axis, -0.2 * seatedTyping);
          turn(side.fore, axis, (-0.9 + tap) * seatedTyping);
        }
      }
      if (s.hold < 0.01) return;
      const isRight = i === 1;
      if (reading) {
        turn(side.arm, axis, -0.3 * s.hold);
        turn(side.fore, axis, -1.2 * s.hold);
      } else if (sipping && isRight) {
        const up = animate && activity === held ? toMouth(activity, sim.activityTime) : 0;
        turn(side.arm, axis, (-0.3 - up * 0.45) * s.hold);
        turn(side.fore, axis, (-1.2 - up * 0.8) * s.hold);
      } else if (playing) {
        // sideways first, then forwards: the order of the procedural arm's Euler rotation
        const arm = isRight ? playArm(swing) : { x: PLAY_LEFT_ARM_X, z: 0 };
        turn(side.arm, axisZ, arm.z * s.hold);
        turn(side.arm, axis, arm.x * s.hold);
        if (isRight) turn(side.fore, axis, -0.9 * s.hold);
      } else if (vrPose) {
        turn(side.arm, axisZ, (isRight ? vrPose.rz : vrPose.lz) * s.hold);
        turn(side.arm, axis, (isRight ? vrPose.rx : vrPose.lx) * s.hold);
      } else if (held === 'arcade') {
        const tap = animate ? Math.sin(s.t * 17 + i * 1.7) * 0.08 : 0;
        turn(side.arm, axis, -0.2 * s.hold);
        turn(side.fore, axis, (-0.9 + tap) * s.hold);
        turn(side.arm, axisZ, (isRight ? 0.22 : -0.22) * s.hold);
      }
    });

    // Props follow the bones, upright, in the body's own frame.
    group.updateWorldMatrix(true, true);
    const [left, right] = sides;
    if (handRef.current) group.worldToLocal(palm(right.fore, right.wrist, handRef.current.position));
    if (padLRef.current) group.worldToLocal(left.wrist.getWorldPosition(padLRef.current.position));
    if (padRRef.current) group.worldToLocal(right.wrist.getWorldPosition(padRRef.current.position));
    if (bookRef.current) {
      const at = bookRef.current.position;
      group.worldToLocal(palm(left.fore, left.wrist, v).add(palm(right.fore, right.wrist, at)).multiplyScalar(0.5));
      at.copy(v);
      at.y += 0.05;
    }
    if (lapRef.current) {
      const at = lapRef.current.position;
      group.worldToLocal(at.copy(left.upper.getWorldPosition(v).add(right.upper.getWorldPosition(at)).multiplyScalar(0.5)));
      at.y += 0.09;
      at.z += 0.24;
    }
  });

  return (
    <group ref={ref}>
      <group scale={model.scale} position={[0, -model.minY * model.scale, 0]}>
        <primitive object={model.scene} />
      </group>
      {/* -1.25 undoes the tilt the props carry to sit upright in a raised procedural arm. */}
      <group ref={handRef} rotation={[-1.25, 0, 0]}>
        {hand}
      </group>
      <group ref={bookRef}>{book}</group>
      <group ref={lapRef}>{lap}</group>
      <group ref={padLRef}>{padL}</group>
      <group ref={padRRef}>{padR}</group>
      {createPortal(<group position={[0, -HEAD_OFFSET, 0]}>{headGear}</group>, model.head)}
    </group>
  );
}
