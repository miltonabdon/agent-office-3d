/**
 * Mini 3D canvas for the cast card (agent editor): one static PortraitFigure on a slow turntable.
 * Lazy-loaded (see CastCard) so three.js never weighs on the editor's first paint. Light on purpose:
 * low dpr, no shadows, no post-processing, a handful of lights, and no frame loop at all under
 * prefers-reduced-motion (the canvas then re-renders only when the props change).
 */
import { useCallback, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PortraitFigure } from '../office/characters/PortraitFigure.tsx';
import { portraitYaw, PORTRAIT_BASE_YAW, type PortraitSpec } from '../office/characters/portrait.ts';
import { useReducedMotion } from '../office/runtime.ts';

const LOOK_AT_Y = 0.74;

function Turntable({ spec, color, reduced }: { spec: PortraitSpec; color: string; reduced: boolean }) {
  const group = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (group.current) group.current.rotation.y = portraitYaw(state.clock.elapsedTime, reduced);
  });
  return (
    <group ref={group} rotation={[0, PORTRAIT_BASE_YAW, 0]}>
      <PortraitFigure spec={spec} color={color} />
    </group>
  );
}

export default function CastPortrait({ spec, color, label, onUnavailable }: { spec: PortraitSpec; color: string; label: string; onUnavailable: () => void }) {
  const reduced = useReducedMotion();
  // Listener attached through the canvas ref so React removes it in the commit that unmounts the Canvas,
  // before R3F's deferred teardown forces a context loss (which would otherwise report a false failure).
  const watchCanvas = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      const onLost = (e: Event) => {
        e.preventDefault();
        onUnavailable();
      };
      canvas.addEventListener('webglcontextlost', onLost);
      return () => canvas.removeEventListener('webglcontextlost', onLost);
    },
    [onUnavailable],
  );

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={reduced ? 'demand' : 'always'}
      camera={{ position: [0, 0.95, 3.7], fov: 28, near: 0.1, far: 20 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power', stencil: false }}
      ref={watchCanvas}
      role="img"
      aria-label={label}
      tabIndex={-1}
      style={{ touchAction: 'pan-y' }}
      onCreated={({ camera }) => camera.lookAt(0, LOOK_AT_Y, 0)}
    >
      <ambientLight intensity={1.15} />
      <hemisphereLight args={['#dfe8ff', '#4a4038', 0.7]} />
      <directionalLight position={[2.5, 3.5, 4]} intensity={2.1} />
      <directionalLight position={[-3, 2, -2.5]} intensity={0.9} color="#9fc4ff" />
      <Turntable spec={spec} color={color} reduced={reduced} />
    </Canvas>
  );
}
