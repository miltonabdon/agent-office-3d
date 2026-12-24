/**
 * Per-character materials (one set per character, disposed with it). `list` holds the tintable
 * materials whose base colors the animation loop dims/brightens.
 */
import * as THREE from 'three';
import { BRAND } from '../materials.ts';
import { badgeTexture, blobShadowTexture, glyphTexture, ringTexture } from '../textures.ts';
import type { Look } from './look.ts';

const GLYPHS = ['</>', '{ }', '01', '=>'];
export const GLYPH_COUNT = GLYPHS.length;

export interface CharMats {
  shirt: THREE.MeshStandardMaterial;
  list: THREE.MeshStandardMaterial[];
  base: THREE.Color[];
  pants: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  hat: THREE.MeshStandardMaterial;
  shoes: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  cheek: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  prop: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  book: THREE.MeshStandardMaterial;
  paddle: THREE.MeshStandardMaterial;
  laptop: THREE.MeshStandardMaterial;
  laptopScreen: THREE.MeshBasicMaterial;
  roleAccent: THREE.MeshStandardMaterial;
  hardhat: THREE.MeshStandardMaterial;
  vest: THREE.MeshStandardMaterial;
  reflect: THREE.MeshStandardMaterial;
  blazer: THREE.MeshStandardMaterial;
  coat: THREE.MeshStandardMaterial;
  tube: THREE.MeshStandardMaterial;
  /** Archetype materials (look.beardColor / frameColor / outfitColor / outfitColor2). Parts must reuse these (they take part in fade/grey). */
  beard: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  outfit: THREE.MeshStandardMaterial;
  outfit2: THREE.MeshStandardMaterial;
  lip: THREE.MeshStandardMaterial;
  iris: THREE.MeshStandardMaterial;
  /** Soft warm aura shown around someone meditating. */
  aura: THREE.MeshBasicMaterial;
  vrWhite: THREE.MeshStandardMaterial;
  vrDark: THREE.MeshStandardMaterial;
  vrGlow: THREE.MeshBasicMaterial;
  shadow: THREE.MeshBasicMaterial;
  ringSel: THREE.MeshBasicMaterial;
  ringHover: THREE.MeshBasicMaterial;
  ringErr: THREE.MeshBasicMaterial;
  badge: THREE.SpriteMaterial;
  toolBadge: THREE.SpriteMaterial;
  glyphs: THREE.SpriteMaterial[];
}

export function createMats(color: string, look: Look, roleColor: string): CharMats {
  const std = (c: string, rough = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });
  const shirt = std(color, 0.75);
  const pants = std(look.pants, 0.85);
  const skin = std(look.skin, 0.6);
  const hair = std(look.hairColor, 0.8);
  const hat = std(look.hatColor, 0.9);
  const shoes = std(look.shoes, 0.6);
  const dark = std('#1b1d1c', 0.35);
  const white = std('#ffffff', 0.3);
  const cheek = std('#f0968a', 0.8);
  const accent = std('#2b2f2c', 0.5);
  const prop = std('#c7714d', 0.35);
  const paper = std('#f2f1ec', 0.8);
  const book = std('#4e7f78', 0.8);
  const paddle = std('#d84b3b', 0.6);
  const laptop = std('#a9b0ad', 0.35);
  const roleAccent = std(roleColor, 0.55);
  const hardhat = std('#ffcf33', 0.45);
  const vest = std('#ff8a1f', 0.7);
  const reflect = std('#dfe9f5', 0.4);
  const blazer = std('#2f3542', 0.8);
  const coat = std('#f5f7f9', 0.75);
  const tube = std('#c9a66b', 0.6);
  const beard = std(look.beardColor, 0.85);
  const frame = std(look.frameColor, 0.4);
  const outfit = std(look.outfitColor, 0.8);
  const outfit2 = std(look.outfitColor2, 0.8);
  const lip = std(`#${new THREE.Color(look.skin).lerp(new THREE.Color('#a8433f'), 0.6).getHexString()}`, 0.55);
  const iris = std(look.irisColor ?? '#4a3426', 0.25);
  const vrWhite = std('#eef0f4', 0.3);
  const vrDark = std('#12151b', 0.25);
  const list = [shirt, pants, skin, hair, hat, shoes, dark, white, cheek, accent, prop, paper, book, paddle, laptop, vrWhite, vrDark, roleAccent, hardhat, vest, reflect, blazer, coat, tube, beard, frame, outfit, outfit2, lip, iris];
  const laptopScreen = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const flat = (c: string, map: THREE.Texture, opacity: number) =>
    new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity, depthWrite: false, toneMapped: false });
  return {
    shirt,
    list,
    base: list.map((m) => m.color.clone()),
    pants,
    skin,
    hair,
    hat,
    shoes,
    dark,
    white,
    cheek,
    accent,
    prop,
    paper,
    book,
    paddle,
    laptop,
    laptopScreen,
    roleAccent,
    hardhat,
    vest,
    reflect,
    blazer,
    coat,
    tube,
    beard,
    frame,
    outfit,
    outfit2,
    lip,
    iris,
    vrWhite,
    vrDark,
    aura: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    vrGlow: new THREE.MeshBasicMaterial({ color: '#6ee7d8', toneMapped: false, transparent: true, depthWrite: false }),
    shadow: new THREE.MeshBasicMaterial({ color: '#000000', map: blobShadowTexture(), transparent: true, opacity: 0.3, depthWrite: false }),
    ringSel: flat(BRAND, ringTexture(), 0.95),
    ringHover: flat('#ffffff', ringTexture(), 0.5),
    ringErr: flat('#ff4d4d', ringTexture(), 0.9),
    badge: new THREE.SpriteMaterial({ map: badgeTexture('waiting'), transparent: true, depthWrite: false, toneMapped: false }),
    toolBadge: new THREE.SpriteMaterial({ map: badgeTexture('toolError'), transparent: true, depthWrite: false, toneMapped: false }),
    glyphs: GLYPHS.map((g) => new THREE.SpriteMaterial({ map: glyphTexture(g), color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })),
  };
}

export function disposeMats(m: CharMats) {
  m.list.forEach((x) => x.dispose());
  [m.laptopScreen, m.vrGlow, m.aura, m.shadow, m.ringSel, m.ringHover, m.ringErr, m.badge, m.toolBadge, ...m.glyphs].forEach((x) => x.dispose());
}
