/**
 * Animated face of the "Seefood" tablet (parody hotdog detector): flips between "Hotdog" and
 * "Not hotdog" every few seconds. One tiny canvas texture, redrawn only on a flip (well under 1 Hz).
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { animationsOn, animSpeed } from '../runtime.ts';
import { drawSeefood, fontsReady, SEEFOOD_SIZE } from '../textures.ts';
import { SEEFOOD, seefoodCenter } from './seefood.ts';

/** Seconds each verdict stays on screen (at animation speed 1). */
export const SEEFOOD_PERIOD = 3.4;

export function SeefoodScreen({ glow }: { glow: number }) {
  const rig = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = SEEFOOD_SIZE.w;
    canvas.height = SEEFOOD_SIZE.h;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    material.color.setScalar(glow > 1 ? 1.2 : 1);
    const geometry = new THREE.PlaneGeometry(SEEFOOD.w - 0.03, (SEEFOOD.w - 0.03) * (SEEFOOD_SIZE.h / SEEFOOD_SIZE.w));
    return { canvas, ctx, texture, material, geometry };
  }, [glow]);

  const hotdog = useRef(true);
  const t = useRef(0);

  useEffect(() => {
    let alive = true;
    const paint = () => {
      if (!rig.ctx) return;
      drawSeefood(rig.ctx, SEEFOOD_SIZE.w, SEEFOOD_SIZE.h, hotdog.current);
      rig.texture.needsUpdate = true;
    };
    paint();
    // redraw once the bundled fonts are ready so the label uses them
    void fontsReady().then(() => {
      if (alive) paint();
    });
    const flip = () => paint();
    rig.canvas.addEventListener('seefood-flip', flip);
    return () => {
      alive = false;
      rig.canvas.removeEventListener('seefood-flip', flip);
      rig.texture.dispose();
      rig.material.dispose();
      rig.geometry.dispose();
    };
  }, [rig]);

  useFrame((_, delta) => {
    if (!animationsOn()) return;
    t.current += delta * animSpeed();
    if (t.current < SEEFOOD_PERIOD) return;
    t.current = 0;
    hotdog.current = !hotdog.current;
    rig.canvas.dispatchEvent(new Event('seefood-flip'));
  });

  const c = seefoodCenter();
  const n = SEEFOOD.tilt;
  // sit just in front of the tablet body, along its (tilted) normal
  return <mesh geometry={rig.geometry} material={rig.material} position={[c.x, c.y + Math.sin(n) * 0.0105, c.z + Math.cos(n) * 0.0105]} rotation={[-n, 0, 0]} />;
}
