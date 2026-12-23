/**
 * Ready-made rigged models in place of the procedural body, worn in the incubator house.
 * Models: Quaternius' Ultimate Modular Men Pack (CC0), see public/models/README.md.
 * The pack has no sitting or typing clip, so both are posed here by turning bones on top of the idle clip.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AgentSnapshot } from '../../../shared/protocol.ts';
import { animationsOn, animSpeed } from '../runtime.ts';
import { approach, clamp } from '../util/random.ts';
import type { AgentSim } from './crowd.ts';
import { MODEL_FOR, partColor, type ModelName, type Part } from './glbLook.ts';
import type { Look } from './look.ts';
import type { RoleId } from '../../state/roles.ts';

const url = (name: ModelName) => `${import.meta.env.BASE_URL}models/${name}.glb`;
/** Height in the figure's local units, close to the procedural character. */
const HEIGHT = 1.55;
/** How far thighs fold to sit (same angle as the procedural legs). */
const FOLD = 1.45;

const X = new THREE.Vector3(1, 0, 0);
const axis = new THREE.Vector3();
const qParent = new THREE.Quaternion();
const qDelta = new THREE.Quaternion();
const qFigure = new THREE.Quaternion();
const v = new THREE.Vector3();

/** Turn a bone around a world-space axis, whatever its own local axes are. */
function turn(bone: THREE.Object3D, worldAxis: THREE.Vector3, angle: number) {
  bone.parent!.getWorldQuaternion(qParent);
  qDelta.setFromAxisAngle(worldAxis, angle);
  bone.quaternion.premultiply(qParent.clone().invert().multiply(qDelta).multiply(qParent));
  bone.updateWorldMatrix(false, true);
}

/** Glasses and beard, placed from where the model's eyes are, then hung on the head bone. */
function addFace(scene: THREE.Group, eyes: THREE.Box3, mats: THREE.MeshStandardMaterial[], glasses: boolean, look: Look) {
  const head = scene.getObjectByName('Head');
  if (!head || eyes.isEmpty()) return;
  const c = eyes.getCenter(new THREE.Vector3());
  const w = eyes.max.x - eyes.min.x;
  const face = new THREE.Group();
  const paint = (color: string) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0 });
    mats.push(m);
    return m;
  };
  if (glasses) {
    const frame = paint(look.frameColor);
    const rim = new THREE.TorusGeometry(w * 0.24, w * 0.035, 6, 16);
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(rim, frame);
      lens.position.set(c.x + side * w * 0.33, c.y, eyes.max.z + w * 0.08);
      face.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, w * 0.05, w * 0.05), frame);
    bridge.position.set(c.x, c.y, eyes.max.z + w * 0.08);
    face.add(bridge);
  }
  if (look.beard !== 'none') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), paint(look.beardColor));
    const full = look.beard === 'full';
    beard.scale.set(w * (full ? 0.55 : 0.3), w * (full ? 0.4 : 0.22), w * 0.22);
    beard.position.set(c.x, c.y - w * (full ? 1.05 : 1.1), eyes.max.z - w * 0.1);
    face.add(beard);
  }
  scene.add(face);
  face.updateMatrixWorld(true);
  head.attach(face);
}

interface Style {
  look: Look;
  color: string;
  glasses: boolean;
}

function build(source: THREE.Group, clips: THREE.AnimationClip[], { look, color, glasses }: Style) {
  const scene = clone(source) as THREE.Group;
  scene.updateMatrixWorld(true);
  const mats: THREE.MeshStandardMaterial[] = [];
  const garment: THREE.MeshStandardMaterial[] = [];
  const eyes = new THREE.Box3();
  scene.traverse((o) => {
    if (o.name === 'Backpack') o.visible = false;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    const found = /_(Head|Body|Legs|Pants|Feet)$/.exec(mesh.parent?.name ?? '') ?? /_(Head|Body|Legs|Pants|Feet)$/.exec(mesh.name);
    const part = (found?.[1] === 'Pants' ? 'Legs' : (found?.[1] ?? 'Body')) as Part;
    const from = mesh.material as THREE.MeshStandardMaterial;
    if (from.name === 'Eye') eyes.union(new THREE.Box3().setFromObject(mesh, true));
    // Same matte finish as the procedural characters: the pack's materials read very dark in this light.
    const paint = partColor(part, from.name, look, color);
    const to = new THREE.MeshStandardMaterial({ color: paint ?? from.color, roughness: 0.75, metalness: 0 });
    mats.push(to);
    if (part === 'Body' && paint !== null && paint !== look.skin) garment.push(to);
    mesh.material = to;
  });
  addFace(scene, eyes, mats, glasses, look);
  const base = mats.map((m) => m.color.clone());
  const box = new THREE.Box3().setFromObject(scene, true);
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
  const mixer = new THREE.AnimationMixer(scene);
  const action = (name: string) => {
    const clip = clips.find((c) => c.name.endsWith(`|${name}`));
    const a = mixer.clipAction(clip!);
    a.play();
    a.setEffectiveWeight(0);
    return a;
  };
  const actions = { idle: action('Idle_Neutral'), walk: action('Walk'), wave: action('Wave') };
  actions.idle.setEffectiveWeight(1);
  const posed = sides.flatMap((s) => [s.upper, s.lower, s.foot, s.arm, s.fore]);
  return { scene, scale, minY: box.min.y, hipY, sides, mixer, actions, posed, mats, base, garment };
}

interface Props extends Style {
  sim: AgentSim<AgentSnapshot>;
  role: RoleId;
  selected: boolean;
  /** Props owned by the character (it toggles their visibility); this body only places them. */
  hand: ReactNode;
  book: ReactNode;
  lap: ReactNode;
}

/** How high the right hand is (0..1) along the bite or sip cycle, same timing as the procedural body. */
function toMouth(activity: string, at: number): number {
  const [period, length] = activity === 'eat' ? [5, 1.4] : activity === 'mug' ? [4.5, 1] : [3.5, 1];
  const p = at % period;
  return p < length ? Math.sin((Math.PI * p) / length) : 0;
}

export function GlbBody({ sim, role, look, color, glasses, selected, hand, book, lap }: Props) {
  const gltf = useGLTF(url(MODEL_FOR[role]), false, false);
  const model = useMemo(() => build(gltf.scene, gltf.animations, { look, color, glasses }), [gltf, look, color, glasses]);
  const ref = useRef<THREE.Group>(null);
  const handRef = useRef<THREE.Group>(null);
  const bookRef = useRef<THREE.Group>(null);
  const lapRef = useRef<THREE.Group>(null);
  const st = useRef({ walk: 0, wave: 0, hold: 0, t: 0, fade: -1, grey: -1, saved: null as null | { q: THREE.Quaternion; p: THREE.Vector3 }[] });

  useEffect(() => {
    // A rebuilt model starts from scratch: no saved pose, and the fade/grey pass must run again.
    Object.assign(st.current, { saved: null, fade: -1, grey: -1 });
    return () => {
      model.mixer.stopAllAction();
      model.mats.forEach((m) => m.dispose());
    };
  }, [model]);

  // Selection glow on the clothes, as on the procedural shirt.
  useEffect(() => {
    model.garment.forEach((m) => {
      m.emissive.set(selected ? color : '#000000');
      m.emissiveIntensity = selected ? 0.22 : 0;
    });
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
    actions.walk.setEffectiveWeight(s.walk);
    actions.wave.setEffectiveWeight(s.wave * (1 - s.walk));
    actions.idle.setEffectiveWeight(Math.max(0, (1 - s.walk) * (1 - s.wave)));
    mixer.update(animate ? delta * animSpeed() : 0);
    s.saved ??= posed.map(() => ({ q: new THREE.Quaternion(), p: new THREE.Vector3() }));
    posed.forEach((b, i) => (s.saved![i].q.copy(b.quaternion), s.saved![i].p.copy(b.position)));

    const fade = clamp(sim.fade, 0, 1);
    if (Math.abs(fade - s.fade) > 0.004 || Math.abs(sim.grey - s.grey) > 0.004) {
      s.fade = fade;
      s.grey = sim.grey;
      const transparent = fade < 0.995;
      model.mats.forEach((m, i) => {
        const c = model.base[i];
        const lum = (0.3 * c.r + 0.59 * c.g + 0.11 * c.b) * 0.85;
        m.color.setRGB(c.r + (lum - c.r) * sim.grey, c.g + (lum - c.g) * sim.grey, c.b + (lum - c.b) * sim.grey);
        m.opacity = fade;
        if (m.transparent !== transparent) {
          m.transparent = transparent;
          m.depthWrite = !transparent;
          m.needsUpdate = true;
        }
      });
    }

    const sit = clamp(sim.sit, 0, 1);
    group.position.y = sit * ((sim.seatY + 0.05) / Math.max(figure.scale.y, 1e-3) - model.hipY);
    group.updateWorldMatrix(true, true);

    axis.copy(X).applyQuaternion(figure.getWorldQuaternion(qFigure));
    const { activity } = sim;
    const typing = activity === 'type' || activity === 'laptop';
    const sipping = activity === 'mug' || activity === 'drink' || activity === 'eat';
    const reading = activity === 'read';
    s.hold = approach(s.hold, (sipping || reading || activity === 'play') && sim.walk < 0.2 ? 1 : 0, animate ? delta * 4 : 1);
    sides.forEach((side, i) => {
      if (sit >= 0.01) {
        turn(side.upper, axis, -FOLD * sit);
        turn(side.lower, axis, FOLD * sit);
        v.copy(side.footAt);
        side.lower.localToWorld(v);
        side.foot.parent!.worldToLocal(v);
        side.foot.position.lerp(v, sit);
        if (typing) {
          const tap = animate ? Math.sin(s.t * 17 + i * 1.7) * 0.08 : 0;
          turn(side.arm, axis, -0.2 * sit);
          turn(side.fore, axis, (-0.9 + tap) * sit);
        }
      }
      if (s.hold < 0.01) return;
      const isRight = i === 1;
      if (reading) {
        turn(side.arm, axis, -0.3 * s.hold);
        turn(side.fore, axis, -1.2 * s.hold);
      } else if (sipping && isRight) {
        const up = animate ? toMouth(activity, sim.activityTime) : 0;
        turn(side.arm, axis, (-0.3 - up * 0.45) * s.hold);
        turn(side.fore, axis, (-1.2 - up * 0.8) * s.hold);
      } else if (activity === 'play' && isRight) {
        turn(side.fore, axis, -0.9 * s.hold);
      }
    });

    // Props follow the bones, upright, in the body's own frame.
    group.updateWorldMatrix(true, true);
    const [left, right] = sides;
    if (handRef.current) group.worldToLocal(right.wrist.getWorldPosition(handRef.current.position));
    if (bookRef.current) {
      const at = bookRef.current.position;
      group.worldToLocal(at.copy(left.wrist.getWorldPosition(v).add(right.wrist.getWorldPosition(at)).multiplyScalar(0.5)));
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
    </group>
  );
}
