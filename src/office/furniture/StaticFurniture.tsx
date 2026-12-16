import { useEffect, useMemo } from 'react';
import { useOfficeStore } from '../../state/store.ts';
import { skinOf } from '../skins.ts';
import { Kit } from './kit.ts';
import { buildRoom } from './room.ts';
import { buildWorkspace } from './workspace.ts';
import { buildZones } from './zones.ts';

/** All static furniture, batched into a few dozen InstancedMeshes. */
export function StaticFurniture({ detail, glow }: { detail: boolean; glow: number }) {
  const skinId = useOfficeStore((s) => s.settings.skin);
  const meshes = useMemo(() => {
    const kit = new Kit({ detail, glow });
    buildRoom(kit, skinOf(skinId));
    buildWorkspace(kit);
    buildZones(kit);
    return kit.build();
  }, [detail, glow, skinId]);

  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes]);

  return (
    <group name="static-furniture">
      {meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </group>
  );
}
