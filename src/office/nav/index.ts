import type { CrowdLayout } from '../characters/crowd.ts';
import { NavGrid } from './grid.ts';

export { NavGrid } from './grid.ts';
export { astarCells, findPath, smoothPath, type PathResult } from './astar.ts';

const cache = new Map<CrowdLayout['id'], NavGrid>();

/** Lazily built shared grid per map (layouts are static). */
export function getNavGrid(map: CrowdLayout): NavGrid {
  let grid = cache.get(map.id);
  if (!grid) {
    grid = new NavGrid({ bounds: map.bounds, obstacles: map.obstacles });
    cache.set(map.id, grid);
  }
  return grid;
}
