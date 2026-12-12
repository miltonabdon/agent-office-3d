/**
 * Animated parts of the meditation spot: the candle flame and a soft warm glow on the mat that
 * brightens while somebody is meditating.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PLACES } from '../layout.ts';
import { animationsOn, animSpeed, useScene } from '../runtime.ts';

const M = PLACES.meditate;
const POI = 'poi:meditate-1';

export function MeditateCorner({ glow }: { glow: number }) {
  const { crowd } = useScene();
  const boost = glow > 1 ? 1.8 : 1;
  const flameMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc65a').multiplyScalar(boost), toneMapped: false }), [boost]);
  const haloMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb85c').multiplyScalar(boost), transparent: true, opacity: 0.12, toneMapped: false, depthWrite: false }),
    [boost],
  );
  const flame = useRef<THREE.Mesh>(null);
  const st = useRef({ t: 0 });

  useEffect(
    () => () => {
      flameMat.dispose();
      haloMat.dispose();
    },
    [flameMat, haloMat],
  );

  useFrame((_, delta) => {
    const animate = animationsOn();
    if (animate) st.current.t += Math.min(delta, 0.1) * animSpeed();
    const t = st.current.t;
    const owner = crowd.reservedBy(POI);
    const sim = owner ? crowd.get(owner) : undefined;
    const active = !!sim && sim.settled && sim.activity === 'meditate';
    const flick = animate ? 1 + Math.sin(t * 9) * 0.06 + Math.sin(t * 5.3) * 0.05 : 1;
    if (flame.current) flame.current.scale.set(0.014 * flick, 0.03 * flick, 0.014 * flick);
    haloMat.opacity = (active ? 0.24 : 0.1) * (animate ? 0.92 + Math.sin(t * 1.3) * 0.08 : 1);
  });

  return (
    <group name="meditate-corner">
      <mesh ref={flame} position={[M.candle.x, 0.19, M.candle.z]} material={flameMat}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
      <mesh position={[M.candle.x, 0.02, M.candle.z + 0.45]} rotation={[-Math.PI / 2, 0, 0]} material={haloMat} renderOrder={2}>
        <circleGeometry args={[1.05, 40]} />
      </mesh>
    </group>
  );
}
