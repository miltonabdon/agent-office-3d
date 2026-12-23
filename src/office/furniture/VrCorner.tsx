/**
 * Animated parts of the VR corner: the TV picture (PS5 home screen when nobody plays, a
 * synthwave "game" when someone is in VR) and the glowing play-area ring on the rug.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLACES } from '../layout.ts';
import { animationsOn, animSpeed, useScene } from '../runtime.ts';

const W = 320;
const H = 180;
const PLAY_POI = 'poi:vr-play';

type Mode = 'home' | 'game';

function drawHome(ctx: CanvasRenderingContext2D, t: number, title: string): void {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#0b2a6b');
  g.addColorStop(1, '#0a1230');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // soft waves
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = `rgba(120,180,255,${0.12 + i * 0.05})`;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = H * (0.55 + i * 0.09) + Math.sin(x / 38 + t * 0.8 + i) * 8;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // game tiles row
  const colors = ['#4aa8ff', '#ff6b9a', '#ffd166', '#77DD77', '#b39dff'];
  const sel = Math.floor(t * 0.35) % colors.length;
  for (let i = 0; i < colors.length; i++) {
    const x = 20 + i * 58;
    const y = 74 - (i === sel ? 4 : 0);
    ctx.fillStyle = colors[i];
    ctx.globalAlpha = i === sel ? 1 : 0.55;
    ctx.fillRect(x, y, 50, 50);
    if (i === sel) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 2, y - 2, 54, 54);
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(title, 20, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('Press  ◯  to start', 20, 150);
}

function drawGame(ctx: CanvasRenderingContext2D, t: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.6);
  sky.addColorStop(0, '#1a0b3d');
  sky.addColorStop(1, '#ff4fa0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // sun
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.5, 34, Math.PI, 0);
  ctx.fill();
  // ground + perspective grid
  ctx.fillStyle = '#12082b';
  ctx.fillRect(0, H * 0.5, W, H * 0.5);
  ctx.strokeStyle = '#6ee7d8';
  ctx.lineWidth = 1.5;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 6, H * 0.5);
    ctx.lineTo(W / 2 + i * 48, H);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const p = (i + ((t * 1.4) % 1)) / 8;
    const y = H * 0.5 + H * 0.5 * p * p;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // incoming "beats": cubes flying at the player
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.55 + i * 0.27) % 1;
    const s = 6 + p * 34;
    const x = W / 2 + Math.sin(i * 2.1 + Math.floor(t * 0.55 + i * 0.27)) * (30 + p * 90);
    const y = H * 0.5 + p * 36;
    ctx.fillStyle = i % 2 ? '#ff4d4d' : '#4aa8ff';
    ctx.fillRect(x - s / 2, y - s / 2, s, s);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`SCORE ${String(Math.floor(t * 137) % 100000).padStart(5, '0')}`, 12, 20);
}

interface VrCornerProps {
  glow: number;
  /** Console, TV and player placement. */
  place?: { console: { x: number; z: number }; tv: { w: number; h: number; y: number }; player: { x: number; z: number }; boundaryR: number };
  /** Heading of the idle screen. */
  title?: string;
}

export function VrCorner({ glow, place: V = PLACES.vr, title = 'PS VR2' }: VrCornerProps) {
  const { crowd } = useScene();
  const screen = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    material.color.setScalar(glow > 1 ? 1.6 : 1);
    return { canvas, ctx, texture, material };
  }, [glow]);
  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#6ee7d8').multiplyScalar(glow > 1 ? 2.2 : 1), transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }),
    [glow],
  );
  const st = useRef({ t: 0, wait: 0, mode: null as Mode | null });

  useEffect(
    () => () => {
      screen.texture.dispose();
      screen.material.dispose();
      ringMat.dispose();
    },
    [screen, ringMat],
  );

  useFrame((_, delta) => {
    const s = st.current;
    const owner = crowd.reservedBy(PLAY_POI);
    const sim = owner ? crowd.get(owner) : undefined;
    const playing = !!sim && sim.settled && sim.activity === 'vr';
    const mode: Mode = playing ? 'game' : 'home';
    const animate = animationsOn();
    const dt = Math.min(delta, 0.1) * animSpeed();
    if (animate) s.t += dt;
    s.wait -= dt;
    if (mode !== s.mode || (animate && s.wait <= 0)) {
      s.mode = mode;
      s.wait = 1 / (mode === 'game' ? 14 : 6);
      if (mode === 'game') drawGame(screen.ctx, s.t);
      else drawHome(screen.ctx, s.t, title);
      screen.texture.needsUpdate = true;
    }
    ringMat.opacity = playing ? 0.75 + (animate ? Math.sin(s.t * 3.2) * 0.2 : 0) : 0.25;
  });

  const c = V.console;
  return (
    <group name="vr-corner">
      <mesh position={[c.x + 0.0265, V.tv.y, c.z]} rotation={[0, Math.PI / 2, 0]} material={screen.material}>
        <planeGeometry args={[V.tv.w - 0.06, V.tv.h - 0.06]} />
      </mesh>
      <mesh position={[V.player.x, 0.022, V.player.z]} rotation={[-Math.PI / 2, 0, 0]} material={ringMat} renderOrder={2}>
        <ringGeometry args={[V.boundaryR - 0.025, V.boundaryR, 64]} />
      </mesh>
    </group>
  );
}
