import { lazy, Suspense } from 'react';
import { useOfficeStore } from '../state/store.ts';
import { CameraRig } from './camera/CameraRig.tsx';
import { Characters } from './characters/Characters.tsx';
import { DatacenterSmoke, ScoreSparks } from './effects/EventEffects.tsx';
import { PostFX } from './effects/PostFX.tsx';
import { Door, PingPongBall, ServerLeds, Steam } from './furniture/Animated.tsx';
import { Floor } from './furniture/Floor.tsx';
import { Screens } from './furniture/Screens.tsx';
import { SeefoodScreen } from './furniture/Seefood.tsx';
import { StaticFurniture } from './furniture/StaticFurniture.tsx';
import { ThemedZones } from './furniture/ThemedZones.tsx';
import { WallDecor } from './furniture/WallDecor.tsx';
import { MeditateCorner } from './furniture/MeditateCorner.tsx';
import { VrCorner } from './furniture/VrCorner.tsx';
import { Windows } from './furniture/Windows.tsx';
import { Lights } from './Lights.tsx';
import { BACKGROUND } from './materials.ts';
import { useScene } from './runtime.ts';

// Loaded only when the house map is chosen.
const HouseScene = lazy(() => import('./house/HouseScene.tsx').then((m) => ({ default: m.HouseScene })));

/** The whole office diorama. Must be rendered inside <Canvas> with a SceneContext provider. */
export function Scene() {
  const { crowd, config, variant } = useScene();
  const deselect = () => useOfficeStore.getState().select(null);
  if (crowd.map.id === 'house')
    return (
      <Suspense fallback={null}>
        <HouseScene />
      </Suspense>
    );
  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <Lights config={config} />
      <CameraRig />
      <StaticFurniture detail={config.detail} glow={config.glow} />
      <Floor onEmptyClick={deselect} />
      <Windows glow={config.glow} />
      <WallDecor glow={config.glow} />
      <Screens glow={config.glow} />
      <SeefoodScreen glow={config.glow} />
      <ServerLeds glow={config.glow} />
      <DatacenterSmoke />
      <ScoreSparks />
      <VrCorner glow={config.glow} />
      <MeditateCorner glow={config.glow} />
      <ThemedZones glow={config.glow} />
      <Steam />
      <Door />
      <PingPongBall />
      <Characters />
      {config.postFx && <PostFX vignette={variant === 'app'} />}
    </>
  );
}
