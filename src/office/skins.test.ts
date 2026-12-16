import { describe, expect, it } from 'vitest';
import { BRAND, PALETTE } from './materials.ts';
import { SKINS, SKIN_IDS, isSkinId, sanitizeSkinId, skinOf, type SkinPalette } from './skins.ts';

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};

describe('skins table', () => {
  it('has one entry per id, with matching ids', () => {
    expect(Object.keys(SKINS).sort()).toEqual([...SKIN_IDS].sort());
    for (const id of SKIN_IDS) expect(SKINS[id].id).toBe(id);
  });

  it('default skin equals the constants the scene used before (pixel-identical)', () => {
    const p = SKINS.default.palette;
    expect(p.floor).toBe(PALETTE.floorWood);
    expect(p.wall).toBe(PALETTE.wall);
    expect(p.wallSide).toBe(PALETTE.wallSage);
    expect(p.accent).toBe(BRAND);
    expect(p.frame).toBe(PALETTE.graphite);
    expect(p.trim).toBe(PALETTE.walnut);
    expect(p.partition).toBe(PALETTE.sage);
    expect(p.rug).toBe(PALETTE.teal);
    expect(p.rugBorder).toBe(PALETTE.tealDark);
    expect(SKINS.default.light).toEqual({
      ambient: { color: '#fff4e6', intensity: 0.32 },
      hemisphere: { sky: '#eef3ff', ground: '#7a6450', intensity: 1.05 },
      sun: { color: '#ffe2c2', intensity: 3.3 },
      fill: { color: '#d6e4ff', intensity: 0.55 },
      environment: 0.55,
    });
  });

  it('every colour is a #rrggbb string and every light value is sane', () => {
    for (const id of SKIN_IDS) {
      const { palette, light } = SKINS[id];
      for (const v of Object.values(palette)) expect(v).toMatch(/^#[0-9a-fA-F]{6}$/);
      for (const c of [light.ambient.color, light.hemisphere.sky, light.hemisphere.ground, light.sun.color, light.fill.color]) expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
      for (const n of [light.ambient.intensity, light.hemisphere.intensity, light.sun.intensity, light.fill.intensity, light.environment]) {
        expect(n).toBeGreaterThan(0.1);
        expect(n).toBeLessThan(5);
      }
    }
  });

  it('non-default skins really differ from default in palette and light', () => {
    for (const id of SKIN_IDS.filter((i) => i !== 'default')) {
      const keys = Object.keys(SKINS.default.palette) as (keyof SkinPalette)[];
      expect(keys.filter((k) => SKINS[id].palette[k] !== SKINS.default.palette[k]).length).toBeGreaterThanOrEqual(8);
      expect(SKINS[id].light).not.toEqual(SKINS.default.light);
    }
  });

  it('keeps the scene readable: walls stay mid/light, frames stay darker than walls, accent is bright', () => {
    for (const id of SKIN_IDS) {
      const p = SKINS[id].palette;
      expect(lum(p.wall)).toBeGreaterThan(0.25);
      expect(lum(p.wallSide)).toBeGreaterThan(0.15);
      expect(lum(p.frame)).toBeLessThan(0.08);
      expect(lum(p.frame)).toBeLessThan(lum(p.wall));
      expect(lum(p.accent)).toBeGreaterThan(0.12);
      expect(lum(p.floor)).toBeGreaterThan(0.08);
    }
  });

  it('sanitises unknown ids to default', () => {
    expect(sanitizeSkinId('hooli')).toBe('hooli');
    for (const bad of ['', 'nope', 'Hooli', null, undefined, 3, {}, []]) {
      expect(sanitizeSkinId(bad)).toBe('default');
      expect(skinOf(bad)).toBe(SKINS.default);
      expect(isSkinId(bad)).toBe(false);
    }
  });
});
