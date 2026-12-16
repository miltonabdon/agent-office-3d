/**
 * Lighting: warm late-afternoon sun through the left-wall windows (soft PCF shadows),
 * hemisphere + ambient fill, a cool front fill light, a couple of warm practical lights and a
 * Lightformer-based environment (no presets / no network).
 */
import { useEffect, useRef } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { useOfficeStore } from '../state/store.ts';
import { skinOf } from './skins.ts';
import { DATACENTER, PLACES } from './layout.ts';
import type { QualityConfig } from './runtime.ts';

export function Lights({ config }: { config: QualityConfig }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const { light } = skinOf(useOfficeStore((s) => s.settings.skin));

  useEffect(() => {
    const l = sun.current;
    if (!l) return;
    l.target.position.set(0, 0, 0);
    l.target.updateMatrixWorld();
    const cam = l.shadow.camera as THREE.OrthographicCamera;
    cam.left = -22;
    cam.right = 22;
    cam.top = 18;
    cam.bottom = -18;
    cam.near = 1;
    cam.far = 70;
    cam.updateProjectionMatrix();
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.03;
    l.shadow.radius = config.quality === 'high' ? 5 : 3;
    l.shadow.mapSize.set(config.shadowMapSize, config.shadowMapSize);
    l.shadow.map?.dispose();
    l.shadow.map = null;
    l.shadow.needsUpdate = true;
  }, [config]);

  const lamp = PLACES.floorLamp;
  const island = PLACES.island;

  return (
    <>
      <ambientLight intensity={light.ambient.intensity} color={light.ambient.color} />
      <hemisphereLight args={[light.hemisphere.sky, light.hemisphere.ground, light.hemisphere.intensity]} />
      <directionalLight ref={sun} position={[-15, 13, 6]} intensity={light.sun.intensity} color={light.sun.color} castShadow={config.shadows} />
      <directionalLight position={[14, 10, 16]} intensity={light.fill.intensity} color={light.fill.color} />
      {config.pointLights && (
        <>
          <pointLight position={[lamp.x, 1.5, lamp.z]} intensity={2.6} distance={5.5} decay={2} color="#ffc98a" />
          <pointLight position={[-4.4, 1.7, DATACENTER.aisleZ]} intensity={1.6} distance={4.2} decay={2} color="#6fc7ff" />
          <pointLight position={[PLACES.vr.player.x, 1.6, PLACES.vr.player.z]} intensity={1.2} distance={4} decay={2} color="#b57bff" />
          <pointLight position={[island.x, 2.0, island.z]} intensity={2.2} distance={5} decay={2} color="#ffd9a0" />
          <pointLight position={[PLACES.garage.glowCenter.x, 2.0, PLACES.garage.glowCenter.z]} intensity={2.0} distance={4.8} decay={2} color="#ffb870" />
        </>
      )}
      <Environment resolution={64} frames={1} environmentIntensity={light.environment}>
        <color attach="background" args={['#2a2723']} />
        <Lightformer form="rect" intensity={2.2} color="#fff1dc" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[20, 14, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffd9b0" position={[-10, 3, 0]} rotation-y={Math.PI / 2} scale={[14, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#cfe0ff" position={[10, 4, 6]} rotation-y={-Math.PI / 2} scale={[12, 5, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#77dd77" position={[0, 4, -10]} scale={3} />
      </Environment>
    </>
  );
}
