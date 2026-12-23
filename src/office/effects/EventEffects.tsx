import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { parseForcedEffect, hashIsDemo } from '../../data/debug.ts';
import { anyAgentInError, scoreBurstSignal, shouldBurst } from '../../state/effects.ts';
import { useOfficeStore } from '../../state/store.ts';
import { WeissmanMeter, displayScore } from '../../state/weissman.ts';
import { DATACENTER, PLACES } from '../layout.ts';
import { animationsOn, animSpeed } from '../runtime.ts';
import { softDotTexture } from '../textures.ts';
import { damp, mulberry32 } from '../util/random.ts';

function forced(): 'error' | 'score' | null {
  if (typeof window === 'undefined') return null;
  return parseForcedEffect(window.location.hash, hashIsDemo(window.location.hash) ? 'demo' : 'live');
}

/* ------------------------- Datacenter smoke and sparks ------------------------- */

const PUFFS = 10;
const SPARKS = 8;
const AISLE_X = (DATACENTER.minX + DATACENTER.maxX) / 2 - 0.2;
const OFFICE_SMOKE = { x: AISLE_X, z: DATACENTER.aisleZ, y: 2.05 };

/** Dark smoke puffs plus a few orange sparks above the racks while any agent is in `error`; fades out otherwise. */
export function DatacenterSmoke({ at = OFFICE_SMOKE }: { at?: { x: number; z: number; y: number } }) {
  const enabled = useOfficeStore((s) => s.settings.eventEffects);
  const anyError = useOfficeStore((s) => anyAgentInError(Object.values(s.agents)));
  const force = useMemo(forced, []);
  const active = (enabled && anyError) || force === 'error';

  const puffs = useRef<(THREE.Sprite | null)[]>([]);
  const mats = useMemo(() => {
    const map = softDotTexture();
    return Array.from({ length: PUFFS + 1 }, (_, i) => new THREE.SpriteMaterial({ map, color: i === PUFFS ? '#ff5a3c' : '#8a8a92', transparent: true, opacity: 0, depthWrite: false }));
  }, []);
  const sparks = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false }), SPARKS);
    m.frustumCulled = false;
    m.visible = false;
    return m;
  }, []);
  useEffect(
    () => () => {
      mats.forEach((m) => m.dispose());
      sparks.geometry.dispose();
      (sparks.material as THREE.Material).dispose();
      sparks.dispose();
    },
    [mats, sparks],
  );

  const st = useRef({ t: 0, level: 0, dummy: new THREE.Object3D(), seed: Float32Array.from({ length: SPARKS * 2 }, (_, i) => mulberry32(i + 1)()) });

  useFrame((_, delta) => {
    const s = st.current;
    const on = animationsOn();
    s.level = damp(s.level, active ? 1 : 0, 2.5, Math.min(delta, 0.1));
    const lv = s.level < 0.01 ? 0 : s.level;
    const anim = on && lv > 0;
    s.t += Math.min(delta, 0.1) * animSpeed();
    sparks.visible = anim;
    for (let i = 0; i <= PUFFS; i++) {
      const sp = puffs.current[i];
      if (!sp) continue;
      if (i === PUFFS) {
        // static faint glow: the only thing shown under reduced motion
        sp.visible = lv > 0;
        sp.position.set(at.x, at.y - 0.1, at.z);
        sp.scale.setScalar(1.4);
        mats[i].opacity = lv * (on ? 0.35 : 0.3);
        continue;
      }
      sp.visible = anim;
      if (!anim) continue;
      const life = 3.2;
      const p = ((s.t + (i * life) / PUFFS) % life) / life;
      sp.position.set(at.x + Math.sin(i * 2.3) * 0.7 + Math.sin(p * 5 + i) * 0.08, at.y + p * 0.9, at.z + Math.cos(i * 1.7) * 0.5);
      sp.scale.setScalar(0.4 + p * 0.8);
      mats[i].opacity = Math.min(1, Math.sin(p * Math.PI) * 1.1) * 0.85 * lv;
    }
    if (!anim) return;
    for (let i = 0; i < SPARKS; i++) {
      const life = 0.9;
      const p = ((s.t * 1.3 + (i * life) / SPARKS) % life) / life;
      const a = s.seed[i * 2]! * Math.PI * 2;
      const r = 0.15 + p * 0.5 * s.seed[i * 2 + 1]!;
      s.dummy.position.set(at.x + Math.sin(i * 2.3) * 0.7 + Math.cos(a) * r, at.y - 0.1 + p * 0.5 - p * p * 0.7, at.z + Math.cos(i * 1.7) * 0.5 + Math.sin(a) * r);
      s.dummy.scale.setScalar(p > 0.8 ? (1 - p) / 0.2 : 1);
      s.dummy.updateMatrix();
      sparks.setMatrixAt(i, s.dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="datacenter-smoke">
      {mats.map((m, i) => (
        <sprite
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
          material={m}
          visible={false}
        />
      ))}
      <primitive object={sparks} />
    </group>
  );
}

/* ------------------------------ Weissman sparks ------------------------------ */

const N = 24;
const LIFE = 1.4;
const COLORS = ['#ffe07a', '#77DD77', '#7FB8FF', '#ffffff'];

/**
 * Live (parody) Weissman score: sampled at 1 Hz, reported when the displayed one-decimal value changes, and
 * a rise triggers a burst. `onScore` must be stable (it is read once).
 */
export function useScoreBursts(onScore?: (score: number) => void): void {
  useEffect(() => {
    const meter = new WeissmanMeter();
    let shown = -1;
    let lastBurst: number | null = null;
    const tick = () => {
      const agents = Object.values(useOfficeStore.getState().agents);
      const total = agents.reduce((n, a) => n + (a.toolCount || 0), 0);
      const next = displayScore(meter.update(Date.now(), total, agents.length));
      if (next !== shown) {
        const now = Date.now();
        if (shown >= 0 && useOfficeStore.getState().settings.eventEffects && shouldBurst(shown, next, now, lastBurst)) {
          lastBurst = now;
          scoreBurstSignal.count++;
        }
        shown = next;
        onScore?.(next);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

const BOARD = PLACES.rollingBoard;
const OFFICE_BOARD = { x: BOARD.x, y: 1.38, z: BOARD.z, yaw: BOARD.yaw };

/** Small sparkle burst in front of the middle-out board whenever `scoreBurstSignal` increments. */
export function ScoreSparks({ at = OFFICE_BOARD }: { at?: { x: number; y: number; z: number; yaw: number } }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), N);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) m.setColorAt(i, c.set(COLORS[i % COLORS.length]!));
    m.visible = false;
    m.frustumCulled = false;
    return m;
  }, []);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    },
    [mesh],
  );
  const st = useRef({ seen: scoreBurstSignal.count, t: -1, vel: new Float32Array(N * 3), pos: new Float32Array(N * 3), dummy: new THREE.Object3D(), nextForced: 0 });
  const force = useMemo(forced, []);

  useFrame((_, delta) => {
    const s = st.current;
    if (force === 'score') {
      s.nextForced -= delta;
      if (s.nextForced <= 0) {
        s.nextForced = 2.5;
        scoreBurstSignal.count++;
      }
    }
    if (scoreBurstSignal.count !== s.seen) {
      s.seen = scoreBurstSignal.count;
      if (animationsOn()) {
        s.t = 0;
        for (let i = 0; i < N; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 0.4 + Math.random() * 0.9;
          s.pos[i * 3] = 0.45 + (Math.random() - 0.5) * 0.2;
          s.pos[i * 3 + 1] = 0.35;
          s.pos[i * 3 + 2] = 0.06;
          s.vel[i * 3] = Math.cos(a) * sp;
          s.vel[i * 3 + 1] = Math.sin(a) * sp + 0.5;
          s.vel[i * 3 + 2] = 0.2 + Math.random() * 0.4;
        }
      }
    }
    if (s.t < 0) {
      mesh.visible = false;
      return;
    }
    const dt = Math.min(delta, 0.05) * animSpeed();
    s.t += dt;
    if (s.t > LIFE || !animationsOn()) {
      s.t = -1;
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const k = s.t > LIFE - 0.4 ? (LIFE - s.t) / 0.4 : 1;
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      s.vel[j + 1] -= 1.6 * dt;
      s.pos[j] += s.vel[j]! * dt;
      s.pos[j + 1] += s.vel[j + 1]! * dt;
      s.pos[j + 2] += s.vel[j + 2]! * dt;
      s.dummy.position.set(s.pos[j]!, s.pos[j + 1]!, s.pos[j + 2]!);
      s.dummy.rotation.set(0, 0, s.t * 6 + i);
      s.dummy.scale.setScalar(k);
      s.dummy.updateMatrix();
      mesh.setMatrixAt(i, s.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  // Same frame as the whiteboard: local +z is the writing face.
  return (
    <group position={[at.x, at.y, at.z]} rotation={[0, at.yaw, 0]}>
      <primitive object={mesh} />
    </group>
  );
}
