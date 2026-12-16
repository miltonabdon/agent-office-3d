/**
 * Procedural CanvasTextures (no downloaded assets, no network).
 * Textures are cached module-level and created lazily in the browser.
 * Text textures draw immediately with fallback fonts and redraw once the page fonts
 * ('Space Grotesk Variable' / 'JetBrains Mono Variable', bundled via @fontsource) are ready.
 */
import * as THREE from 'three';
import { BRAND, PALETTE } from './materials.ts';
import { SKINS, type Skin } from './skins.ts';
import { mulberry32 } from './util/random.ts';

export const SANS = '"Space Grotesk Variable", "Space Grotesk", ui-sans-serif, system-ui, sans-serif';
export const MONO = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, Consolas, monospace';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

const cache = new Map<string, THREE.CanvasTexture>();

let fontsPromise: Promise<void> | null = null;
/** Resolves when the bundled web fonts are usable in canvas (never rejects). */
export function fontsReady(): Promise<void> {
  if (fontsPromise) return fontsPromise;
  if (typeof document === 'undefined' || !document.fonts) {
    fontsPromise = Promise.resolve();
    return fontsPromise;
  }
  const loads = [
    document.fonts.load('700 64px "Space Grotesk Variable"'),
    document.fonts.load('500 64px "Space Grotesk Variable"'),
    document.fonts.load('500 32px "JetBrains Mono Variable"'),
    document.fonts.load('700 32px "JetBrains Mono Variable"'),
  ];
  fontsPromise = Promise.allSettled(loads)
    .then(() => document.fonts.ready)
    .then(
      () => undefined,
      () => undefined,
    );
  return fontsPromise;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Create (or reuse) a cached canvas texture. `text` textures redraw after fonts load. */
export function canvasTexture(key: string, w: number, h: number, draw: Draw, opts: { text?: boolean; repeat?: [number, number]; anisotropy?: number; srgb?: boolean } = {}): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = opts.anisotropy ?? 4;
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  if (opts.text) {
    void fontsReady().then(() => {
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h);
      tex.needsUpdate = true;
    });
  }
  cache.set(key, tex);
  return tex;
}

/** Cache key per skin; the default skin keeps the original key. */
function skinKey(base: string, skin: Skin): string {
  return skin.id === 'default' ? base : `${base}:${skin.id}`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)));
  return `#${c.getHexString()}`;
}

/* --------------------------------- Floors --------------------------------- */

/** Warm wood planks. One tile = 1.92 m × 1.92 m (8 rows of 0.24 m planks). */
export function woodFloorTexture(skin: Skin = SKINS.default): THREE.CanvasTexture {
  return canvasTexture(
    skinKey('floor-wood', skin),
    1024,
    1024,
    (ctx, w, h) => {
      const rng = mulberry32(7);
      const rows = 8;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rng() * 400;
        while (x < w) {
          const len = 380 + rng() * 420;
          const tone = shade(skin.palette.floor, (rng() - 0.5) * 0.09);
          ctx.fillStyle = tone;
          ctx.fillRect(x, r * rh, len, rh);
          // grain
          ctx.globalAlpha = 0.08;
          ctx.strokeStyle = PALETTE.walnutDark;
          ctx.lineWidth = 1.2;
          for (let g = 0; g < 7; g++) {
            const gy = r * rh + 8 + rng() * (rh - 16);
            ctx.beginPath();
            ctx.moveTo(x, gy);
            for (let gx = 0; gx <= len; gx += 40) ctx.lineTo(x + gx, gy + Math.sin((gx + g * 17) * 0.02) * 3);
            ctx.stroke();
          }
          // knot
          if (rng() < 0.25) {
            ctx.globalAlpha = 0.12;
            ctx.beginPath();
            ctx.ellipse(x + len * rng(), r * rh + rh / 2, 10, 5, 0, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.walnutDark;
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          // end gap
          ctx.fillStyle = 'rgba(60,38,22,0.45)';
          ctx.fillRect(x + len - 2, r * rh, 2, rh);
          x += len;
        }
        ctx.fillStyle = 'rgba(60,38,22,0.5)';
        ctx.fillRect(0, r * rh, w, 2);
      }
    },
    { repeat: [26 / 1.92, 18 / 1.92], anisotropy: 8 },
  );
}

/** Kitchen tiles: one tile 0.4 m, texture = 4×4 tiles (1.6 m). */
export function tileTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'floor-tile',
    512,
    512,
    (ctx, w, h) => {
      const n = 4;
      const s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          ctx.fillStyle = (i + j) % 2 === 0 ? '#e9e3d7' : '#d9d2c4';
          ctx.fillRect(i * s, j * s, s, s);
        }
      ctx.strokeStyle = '#b9b0a0';
      ctx.lineWidth = 4;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo(i * s, 0);
        ctx.lineTo(i * s, h);
        ctx.moveTo(0, i * s);
        ctx.lineTo(w, i * s);
        ctx.stroke();
      }
    },
    { repeat: [7 / 1.6, 4.8 / 1.6] },
  );
}

/** Data center raised floor: 60 cm anti-static tiles, every other tile perforated. */
export function serverFloorTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'floor-datacenter',
    512,
    512,
    (ctx, w, h) => {
      const n = 2;
      const s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          ctx.fillStyle = (i + j) % 2 === 0 ? '#c9cfd1' : '#bcc3c6';
          ctx.fillRect(i * s, j * s, s, s);
          if ((i + j) % 2 === 1) {
            ctx.fillStyle = 'rgba(40,48,52,0.55)';
            for (let a = 0; a < 12; a++)
              for (let b = 0; b < 12; b++) {
                ctx.beginPath();
                ctx.arc(i * s + 22 + a * ((s - 44) / 11), j * s + 22 + b * ((s - 44) / 11), 3.4, 0, Math.PI * 2);
                ctx.fill();
              }
          }
        }
      ctx.strokeStyle = '#8c9598';
      ctx.lineWidth = 5;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo(i * s, 0);
        ctx.lineTo(i * s, h);
        ctx.moveTo(0, i * s);
        ctx.lineTo(w, i * s);
        ctx.stroke();
      }
    },
    { repeat: [(2.97 + 0.3) / 1.2, 3.8 / 1.2] },
  );
}

/** Meeting room carpet (soft sage noise). */
export function carpetTexture(skin: Skin = SKINS.default): THREE.CanvasTexture {
  return canvasTexture(
    skinKey('floor-carpet', skin),
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = skin.palette.carpet;
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(3);
      for (let i = 0; i < 2600; i++) {
        ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    },
    { repeat: [7, 5.6] },
  );
}

/** Workspace rug under a desk cluster: muted teal low pile, cream pinstripe border. */
export function workspaceRugTexture(skin: Skin = SKINS.default): THREE.CanvasTexture {
  return canvasTexture(skinKey('rug-workspace', skin), 768, 512, (ctx, w, h) => {
    ctx.fillStyle = skin.palette.rugBorder;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = skin.palette.rug;
    ctx.fillRect(26, 26, w - 52, h - 52);
    ctx.strokeStyle = PALETTE.cream;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 5;
    ctx.strokeRect(44, 44, w - 88, h - 88);
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#ffffff';
    for (let y = 60; y < h - 60; y += 22) ctx.fillRect(60, y, w - 120, 6);
    ctx.globalAlpha = 1;
    const rng = mulberry32(21);
    for (let i = 0; i < 7000; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
  });
}

/** Lounge rug: cream field, sage border, terracotta & mustard diamonds. */
export function loungeRugTexture(): THREE.CanvasTexture {
  return canvasTexture('rug-lounge', 1024, 812, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = PALETTE.sageDark;
    ctx.lineWidth = 34;
    ctx.strokeRect(30, 30, w - 60, h - 60);
    ctx.strokeStyle = PALETTE.mustard;
    ctx.lineWidth = 8;
    ctx.strokeRect(70, 70, w - 140, h - 140);
    const cols = 5;
    const rows = 3;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const cx = 150 + (i * (w - 300)) / (cols - 1);
        const cy = 190 + (j * (h - 380)) / (rows - 1);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = (i + j) % 2 === 0 ? PALETTE.terracotta : PALETTE.teal;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(-36, -36, 72, 72);
        ctx.fillStyle = PALETTE.cream;
        ctx.fillRect(-14, -14, 28, 28);
        ctx.restore();
      }
    ctx.globalAlpha = 1;
    const rng = mulberry32(11);
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
  });
}

export function doorMatTexture(): THREE.CanvasTexture {
  return canvasTexture('rug-door', 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#3b3530';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4a433c';
    for (let y = 14; y < h; y += 16) ctx.fillRect(14, y, w - 28, 7);
    ctx.strokeStyle = BRAND;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.globalAlpha = 1;
  });
}

/* ------------------------------ Soft sprites ------------------------------ */

export function blobShadowTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'blob-shadow',
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.85)');
      g.addColorStop(0.45, 'rgba(0,0,0,0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { srgb: false },
  );
}

export function softDotTexture(): THREE.CanvasTexture {
  return canvasTexture('soft-dot', 64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Ring gradient for selection / status rings on the floor. */
export function ringTexture(): THREE.CanvasTexture {
  return canvasTexture('ring', 256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.25)');
    g.addColorStop(0.78, 'rgba(255,255,255,1)');
    g.addColorStop(0.86, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Daylight seen through the windows: sky gradient, soft clouds, distant skyline. */
export function skyTexture(): THREE.CanvasTexture {
  return canvasTexture('sky', 512, 384, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#9fcdf2');
    g.addColorStop(0.55, '#d9ecf7');
    g.addColorStop(1, '#fff1dc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(5);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 6; i++) {
      const cx = rng() * w;
      const cy = 40 + rng() * 120;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.ellipse(cx + k * 22 - 30, cy + Math.sin(k) * 6, 34, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // distant skyline
    let x = 0;
    while (x < w) {
      const bw = 24 + rng() * 46;
      const bh = 40 + rng() * 110;
      ctx.fillStyle = rng() < 0.5 ? 'rgba(150,175,195,0.55)' : 'rgba(170,192,208,0.5)';
      ctx.fillRect(x, h - bh, bw, bh);
      x += bw + 2;
    }
    // trees
    ctx.fillStyle = 'rgba(110,150,110,0.75)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc(rng() * w, h - 8 + rng() * 10, 18 + rng() * 22, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/* --------------------------------- Badges --------------------------------- */

export type BadgeKind = 'waiting' | 'error' | 'unknown' | 'done' | 'toolError';

const BADGE_STYLE: Record<BadgeKind, { bg: string; fg: string }> = {
  waiting: { bg: '#ffc84a', fg: '#3a2a00' },
  error: { bg: '#ff5f5f', fg: '#ffffff' },
  unknown: { bg: '#b39dff', fg: '#1f1440' },
  done: { bg: '#77dd77', fg: '#0d2a0d' },
  toolError: { bg: '#ff7a59', fg: '#ffffff' },
};

/** Round status badge (sprite) with a symbol. */
export function badgeTexture(kind: BadgeKind): THREE.CanvasTexture {
  return canvasTexture(
    `badge-${kind}`,
    160,
    160,
    (ctx, w, h) => {
      const { bg, fg } = BADGE_STYLE[kind];
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);
      // glow
      const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, 80);
      g.addColorStop(0, bg);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.strokeStyle = fg;
      if (kind === 'done') {
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 26, cy + 2);
        ctx.lineTo(cx - 6, cy + 22);
        ctx.lineTo(cx + 28, cy - 20);
        ctx.stroke();
      } else if (kind === 'waiting') {
        // hourglass
        ctx.lineWidth = 7;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 22, cy - 30);
        ctx.lineTo(cx + 22, cy - 30);
        ctx.lineTo(cx + 3, cy);
        ctx.lineTo(cx + 22, cy + 30);
        ctx.lineTo(cx - 22, cy + 30);
        ctx.lineTo(cx - 3, cy);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 13, cy + 24);
        ctx.lineTo(cx + 13, cy + 24);
        ctx.lineTo(cx, cy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 22);
        ctx.lineTo(cx + 12, cy - 22);
        ctx.lineTo(cx, cy - 10);
        ctx.closePath();
        ctx.fill();
      } else {
        const sym = kind === 'unknown' ? '?' : '!';
        ctx.font = `700 78px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sym, cx, cy + 4);
      }
    },
    { text: true },
  );
}

/** Small white code glyph (tinted by sprite color) for typing particles. */
export function glyphTexture(glyph: string): THREE.CanvasTexture {
  return canvasTexture(
    `glyph-${glyph}`,
    128,
    64,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = `700 40px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(glyph, w / 2, h / 2 + 2);
    },
    { text: true },
  );
}

/* ------------------------------- Wall decor ------------------------------- */

/** "Agent Office 3D" logo panel: brand green on a dark panel. */
export function logoTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'logo',
    1280,
    392,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      roundRect(ctx, 6, 6, w - 12, h - 12, 46);
      ctx.fillStyle = '#111311';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(119,221,119,0.35)';
      ctx.stroke();
      // prompt glyph
      ctx.textBaseline = 'middle';
      ctx.font = `700 128px ${MONO}`;
      ctx.fillStyle = BRAND;
      ctx.fillText('>', 70, h / 2 - 34);
      ctx.font = `700 120px ${SANS}`;
      ctx.fillStyle = BRAND;
      ctx.fillText('Agent Office', 180, h / 2 - 34);
      const tw = ctx.measureText('Agent Office').width;
      ctx.fillStyle = '#e7eae7';
      ctx.fillText(' 3D', 180 + tw, h / 2 - 34);
      ctx.font = `500 40px ${MONO}`;
      ctx.fillStyle = '#9aa29a';
      ctx.fillText('your ai agents · your virtual office', 184, h / 2 + 82);
      // blinking-cursor block (static)
      ctx.fillStyle = BRAND;
      ctx.fillRect(w - 140, h / 2 + 64, 42, 40);
    },
    { text: true },
  );
}

export function posterTexture(variant: number): THREE.CanvasTexture {
  return canvasTexture(
    `poster-${variant}`,
    512,
    704,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      switch (variant % 4) {
        case 0: {
          ctx.fillStyle = '#1c1f1c';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = BRAND;
          ctx.beginPath();
          ctx.moveTo(w / 2, 120);
          ctx.lineTo(w / 2 + 80, 330);
          ctx.lineTo(w / 2 - 80, 330);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = PALETTE.mustard;
          ctx.beginPath();
          ctx.moveTo(w / 2 - 40, 340);
          ctx.lineTo(w / 2 + 40, 340);
          ctx.lineTo(w / 2, 420);
          ctx.closePath();
          ctx.fill();
          ctx.font = `700 92px ${SANS}`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#e7eae7';
          ctx.fillText('SHIP IT', w / 2, 560);
          ctx.font = `500 26px ${MONO}`;
          ctx.fillStyle = '#9aa29a';
          ctx.fillText('git push --tags', w / 2, 620);
          break;
        }
        case 1: {
          ctx.fillStyle = PALETTE.cream;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = PALETTE.terracotta;
          ctx.beginPath();
          ctx.arc(190, 240, 130, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = PALETTE.teal;
          ctx.fillRect(250, 300, 200, 200);
          ctx.fillStyle = PALETTE.mustard;
          ctx.beginPath();
          ctx.moveTo(80, 620);
          ctx.lineTo(280, 420);
          ctx.lineTo(380, 620);
          ctx.closePath();
          ctx.fill();
          ctx.font = `700 34px ${SANS}`;
          ctx.fillStyle = PALETTE.graphite;
          ctx.fillText('form · function', 60, 675);
          break;
        }
        case 2: {
          ctx.fillStyle = '#26302a';
          ctx.fillRect(0, 0, w, h);
          ctx.font = `700 54px ${MONO}`;
          ctx.fillStyle = BRAND;
          ctx.fillText('{', 56, 180);
          ctx.fillStyle = '#e7eae7';
          ctx.fillText('  hello,', 56, 260);
          ctx.fillText('  world', 56, 340);
          ctx.fillStyle = BRAND;
          ctx.fillText('}', 56, 420);
          ctx.font = `500 24px ${MONO}`;
          ctx.fillStyle = '#9aa29a';
          ctx.fillText('// it compiles', 56, 560);
          ctx.fillText('// on my machine', 56, 600);
          break;
        }
        default: {
          const g = ctx.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#f6d8b8');
          g.addColorStop(1, '#e9a98b');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#fff3d6';
          ctx.beginPath();
          ctx.arc(w / 2, 280, 80, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = PALETTE.sageDark;
          ctx.beginPath();
          ctx.moveTo(0, 520);
          ctx.lineTo(160, 340);
          ctx.lineTo(300, 500);
          ctx.lineTo(400, 390);
          ctx.lineTo(w, 520);
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = PALETTE.tealDark;
          ctx.fillRect(0, 590, w, h - 590);
          ctx.font = `700 30px ${SANS}`;
          ctx.fillStyle = PALETTE.cream;
          ctx.textAlign = 'center';
          ctx.fillText('touch grass', w / 2, 660);
        }
      }
      // frame inner border
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.strokeRect(7, 7, w - 14, h - 14);
    },
    { text: true },
  );
}

export function clockFaceTexture(): THREE.CanvasTexture {
  return canvasTexture('clock-face', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.cream;
    ctx.fill();
    ctx.strokeStyle = PALETTE.graphite;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r0 = i % 3 === 0 ? 88 : 98;
      ctx.lineWidth = i % 3 === 0 ? 8 : 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      ctx.lineTo(cx + Math.sin(a) * 112, cy - Math.cos(a) * 112);
      ctx.stroke();
    }
  });
}

/** Meeting room TV: a tiny dashboard (bars + line in brand colors). */
export function tvTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'tv',
    512,
    292,
    (ctx, w, h) => {
      ctx.fillStyle = '#0f1210';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1c201d';
      ctx.fillRect(0, 0, w, 40);
      ctx.font = `600 20px ${SANS}`;
      ctx.fillStyle = '#e7eae7';
      ctx.fillText('Sprint board', 18, 27);
      ctx.fillStyle = BRAND;
      ctx.beginPath();
      ctx.arc(w - 24, 20, 7, 0, Math.PI * 2);
      ctx.fill();
      const colors = ['#77DD77', '#7FB8FF', '#FFB36B', '#E58CFF', '#6EE7D8', '#FFE07A'];
      const vals = [0.55, 0.8, 0.4, 0.68, 0.9, 0.6];
      vals.forEach((v, i) => {
        const bh = v * 150;
        ctx.fillStyle = colors[i];
        ctx.fillRect(30 + i * 42, 250 - bh, 28, bh);
      });
      ctx.strokeStyle = BRAND;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const pts = [0.3, 0.42, 0.38, 0.6, 0.55, 0.72, 0.85];
      pts.forEach((v, i) => {
        const x = 300 + i * 32;
        const y = 250 - v * 160;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = '#9aa29a';
      ctx.font = `500 14px ${MONO}`;
      ctx.fillText('velocity ↑ 12%', 300, 272);
    },
    { text: true },
  );
}

/* ------------------------- Pied Piper / Hooli homages ------------------------- */
// Parody props (original drawings, no official logos or assets).

/** Neon-style "Pied Piper" sign: a little piper's hat + a rounded wordmark. */
export function piedPiperTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'pied-piper',
    1024,
    384,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      roundRect(ctx, 6, 6, w - 12, h - 12, 40);
      ctx.fillStyle = '#0d1410';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(86,224,120,0.55)';
      ctx.stroke();
      // piper hat / "P" glyph made of two arcs
      ctx.save();
      ctx.shadowColor = '#3ddc6c';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = '#56e078';
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(130, 300);
      ctx.lineTo(130, 90);
      ctx.arc(190, 150, 60, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(130, 210);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(190, 150, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#d9ffe3';
      ctx.font = `700 104px ${SANS}`;
      ctx.fillText('Pied Piper', 300, h / 2 - 28);
      ctx.restore();
      ctx.font = `500 34px ${MONO}`;
      ctx.fillStyle = '#7fcf95';
      ctx.fillText('middle-out compression since 2014', 304, h / 2 + 70);
    },
    { text: true },
  );
}

/** "Hooli" banner: parody corporate wordmark with a feel-good slogan. */
export function hooliTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'hooli',
    768,
    288,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      roundRect(ctx, 4, 4, w - 8, h - 8, 28);
      ctx.fillStyle = '#f4f6fb';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#c9d2e6';
      ctx.stroke();
      ctx.textBaseline = 'middle';
      const letters: [string, string][] = [['H', '#4285f4'], ['o', '#ea4335'], ['o', '#fbbc05'], ['l', '#4285f4'], ['i', '#34a853']];
      ctx.font = `800 128px ${SANS}`;
      let x = 70;
      for (const [ch, col] of letters) {
        ctx.fillStyle = col;
        ctx.fillText(ch, x, h / 2 - 22);
        x += ctx.measureText(ch).width + 4;
      }
      ctx.font = `500 30px ${SANS}`;
      ctx.fillStyle = '#5b6578';
      ctx.fillText('Making the office a slightly better place™', 74, h / 2 + 82);
    },
    { text: true },
  );
}

/** Score drawn on the board; updated live via setMiddleOutBoardScore (also used by the font-ready redraw). */
let boardScore = 1.0;

/** Redraws the middle-out board with a new (parody) Weissman score. Cheap no-op until the texture exists. */
export function setMiddleOutBoardScore(score: number): void {
  if (!Number.isFinite(score) || score === boardScore) return;
  boardScore = score;
  const tex = cache.get('middle-out-board');
  const canvas = tex?.image as HTMLCanvasElement | undefined;
  const ctx = canvas?.getContext('2d');
  if (!tex || !canvas || !ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMiddleOutBoard(ctx);
  tex.needsUpdate = true;
}

/** Seefood screen size (px) and the painter for one result: a hot dog ("Hotdog") or a pizza slice ("Not hotdog"). */
export const SEEFOOD_SIZE = { w: 288, h: 208 } as const;

export function drawSeefood(ctx: CanvasRenderingContext2D, w: number, h: number, hotdog: boolean): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0b1210';
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'middle';
  ctx.font = `700 22px ${MONO}`;
  ctx.fillStyle = '#7fcf95';
  ctx.fillText('SEEFOOD', 14, 20);
  ctx.fillStyle = '#e8b84a';
  ctx.beginPath();
  ctx.arc(w - 22, 20, 6, 0, Math.PI * 2);
  ctx.fill();
  // viewfinder with corner brackets
  const fx = 28, fy = 42, fw = w - 56, fh = 92, k = 18;
  ctx.fillStyle = '#16201b';
  ctx.fillRect(fx, fy, fw, fh);
  ctx.strokeStyle = '#d9ffe3';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const [cx, cy, dx, dy] of [[fx, fy, 1, 1], [fx + fw, fy, -1, 1], [fx, fy + fh, 1, -1], [fx + fw, fy + fh, -1, -1]] as const) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * k, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * k);
    ctx.stroke();
  }
  const mx = w / 2, my = fy + fh / 2;
  if (hotdog) {
    // bun, sausage, mustard zigzag
    roundRect(ctx, mx - 70, my - 22, 140, 44, 22);
    ctx.fillStyle = '#d9a35a';
    ctx.fill();
    roundRect(ctx, mx - 76, my - 11, 152, 22, 11);
    ctx.fillStyle = '#b8402f';
    ctx.fill();
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const x = mx - 64 + i * 16;
      const y = my - 3 + (i % 2 === 0 ? -5 : 5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    // pizza slice: cheese triangle, crust arc, pepperoni
    ctx.beginPath();
    ctx.moveTo(mx - 44, my - 30);
    ctx.lineTo(mx + 44, my - 30);
    ctx.lineTo(mx, my + 38);
    ctx.closePath();
    ctx.fillStyle = '#e8b84a';
    ctx.fill();
    roundRect(ctx, mx - 48, my - 38, 96, 12, 6);
    ctx.fillStyle = '#c98a3c';
    ctx.fill();
    ctx.fillStyle = '#b8402f';
    for (const [dx, dy, r] of [[-16, -10, 8], [14, -12, 8], [0, 10, 7]] as const) {
      ctx.beginPath();
      ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // result banner
  const col = hotdog ? '#2fbf62' : '#d6453d';
  roundRect(ctx, 14, 146, w - 28, 48, 12);
  ctx.fillStyle = col;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${hotdog ? 34 : 30}px ${SANS}`;
  ctx.fillText(hotdog ? 'Hotdog' : 'Not hotdog', 62, 171);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  if (hotdog) {
    ctx.moveTo(28, 171);
    ctx.lineTo(36, 180);
    ctx.lineTo(50, 160);
  } else {
    ctx.moveTo(30, 160);
    ctx.lineTo(48, 180);
    ctx.moveTo(48, 160);
    ctx.lineTo(30, 180);
  }
  ctx.stroke();
}

/** Whiteboard face: the "middle-out" diagram and a live (parody) Weissman-score curve. */
export function middleOutBoardTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'middle-out-board',
    640,
    430,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      drawMiddleOutBoard(ctx);
    },
    { text: true },
  );
}

function drawMiddleOutBoard(ctx: CanvasRenderingContext2D) {
  ctx.font = `700 34px ${MONO}`;
  ctx.fillStyle = '#2459c7';
  ctx.fillText('MIDDLE-OUT', 24, 46);
  // data blocks, left/right of the middle, with arrows pointing outwards
  const mid = 320;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#d84b3b';
  for (let i = 0; i < 6; i++) {
    const dx = 30 + i * 34;
    ctx.strokeRect(mid - dx - 24, 96, 24, 24);
    ctx.strokeRect(mid + dx, 96, 24, 24);
  }
  ctx.strokeStyle = '#2459c7';
  ctx.beginPath();
  ctx.moveTo(mid - 14, 170);
  ctx.lineTo(mid - 170, 170);
  ctx.moveTo(mid + 14, 170);
  ctx.lineTo(mid + 170, 170);
  ctx.moveTo(mid - 170, 170);
  ctx.lineTo(mid - 148, 154);
  ctx.moveTo(mid - 170, 170);
  ctx.lineTo(mid - 148, 186);
  ctx.moveTo(mid + 170, 170);
  ctx.lineTo(mid + 148, 154);
  ctx.moveTo(mid + 170, 170);
  ctx.lineTo(mid + 148, 186);
  ctx.stroke();
  // Weissman curve
  ctx.strokeStyle = '#2f9e44';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(40, 395);
  ctx.lineTo(40, 240);
  ctx.moveTo(40, 395);
  ctx.lineTo(300, 395);
  ctx.stroke();
  ctx.beginPath();
  const frac = Math.min(1, Math.max(0, (boardScore - 1) / 4.2));
  const endY = 372 - frac * 117; // 372 at the baseline up to 255 at the maximum
  ctx.moveTo(48, 380);
  ctx.bezierCurveTo(110, 376 - frac * 6, 170, 366 - frac * 36, 285, endY);
  ctx.stroke();
  ctx.font = `600 22px ${MONO}`;
  ctx.fillStyle = '#2f9e44';
  ctx.fillText('weissman score', 56, 232);
  ctx.fillStyle = '#d84b3b';
  ctx.font = `700 52px ${MONO}`;
  ctx.fillText(boardScore.toFixed(1), 400, 322);
  ctx.font = `600 20px ${MONO}`;
  ctx.fillStyle = '#5b6578';
  ctx.fillText('(pls don’t tell Hooli)', 340, 360);
  ctx.font = `600 16px ${MONO}`;
  ctx.fillText('parody gauge · live tool pace', 340, 392);
}

/* ------------------------------ T4: themed zones ------------------------------ */

/** Pied Piper garage floor: stained concrete with a painted yellow edge line. */
export function garageFloorTexture(): THREE.CanvasTexture {
  return canvasTexture('floor-garage', 512, 512, (ctx, w, h) => {
    const rng = mulberry32(4242);
    ctx.fillStyle = '#8d918f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const g = 120 + Math.floor(rng() * 60);
      ctx.fillStyle = `rgba(${g},${g + 2},${g},0.18)`;
      ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 5, 2 + rng() * 5);
    }
    // oil stains
    for (const [x, y, r] of [[120, 340, 46], [380, 150, 34], [300, 400, 26]] as const) {
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, 'rgba(30,32,30,0.38)');
      grad.addColorStop(1, 'rgba(30,32,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // expansion joints
    ctx.strokeStyle = 'rgba(60,64,62,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    // painted safety line along the edge
    ctx.strokeStyle = '#d9b43a';
    ctx.lineWidth = 8;
    ctx.setLineDash([46, 26]);
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.setLineDash([]);
  });
}

/** Doodles on the garage whiteboard (no text, so nothing to translate): boxes, arrows and a smiley. */
export function garageBoardTexture(): THREE.CanvasTexture {
  return canvasTexture('garage-board', 512, 336, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2459c7';
    ctx.strokeRect(36, 40, 120, 70);
    ctx.strokeRect(196, 40, 120, 70);
    ctx.strokeRect(356, 40, 120, 70);
    ctx.beginPath();
    for (const [a, b] of [[156, 196], [316, 356]] as const) {
      ctx.moveTo(a + 4, 75);
      ctx.lineTo(b - 6, 75);
      ctx.moveTo(b - 22, 62);
      ctx.lineTo(b - 6, 75);
      ctx.lineTo(b - 22, 88);
    }
    ctx.stroke();
    ctx.strokeStyle = '#d84b3b';
    ctx.beginPath();
    ctx.moveTo(60, 270);
    ctx.bezierCurveTo(130, 160, 200, 300, 270, 200);
    ctx.bezierCurveTo(320, 140, 380, 230, 450, 150);
    ctx.stroke();
    ctx.strokeStyle = '#2f9e44';
    ctx.beginPath();
    ctx.arc(400, 262, 34, 0, Math.PI * 2);
    ctx.moveTo(388, 252);
    ctx.lineTo(388, 252.1);
    ctx.moveTo(412, 252);
    ctx.lineTo(412, 252.1);
    ctx.moveTo(384, 270);
    ctx.quadraticCurveTo(400, 288, 416, 270);
    ctx.stroke();
  });
}

/** Polished slate tiles for the Hooli room (repeats over the zone). */
export function hooliFloorTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'floor-hooli',
    512,
    512,
    (ctx, w, h) => {
      const rng = mulberry32(9090);
      const n = 2;
      const s = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const grad = ctx.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s);
          grad.addColorStop(0, (i + j) % 2 ? '#323a4a' : '#3a4356');
          grad.addColorStop(1, (i + j) % 2 ? '#2a3140' : '#313a4b');
          ctx.fillStyle = grad;
          ctx.fillRect(i * s, j * s, s, s);
        }
      // faint veining
      ctx.strokeStyle = 'rgba(190,210,240,0.07)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        const x = rng() * w;
        const y = rng() * h;
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 60 * rng(), y + 80 * rng(), x + 120 * rng(), y + 40 * rng(), x + 170 * rng(), y + 160 * rng());
        ctx.stroke();
      }
      // grout
      ctx.strokeStyle = '#161a22';
      ctx.lineWidth = 4;
      for (let i = 0; i <= n; i++) {
        ctx.beginPath();
        ctx.moveTo(i * s, 0);
        ctx.lineTo(i * s, h);
        ctx.moveTo(0, i * s);
        ctx.lineTo(w, i * s);
        ctx.stroke();
      }
    },
    { repeat: [2, 1.5] },
  );
}

/** Small brass-style plaque on the Nucleus plinth (a proper noun: identical in every locale). */
export function nucleusPlaqueTexture(): THREE.CanvasTexture {
  return canvasTexture(
    'nucleus-plaque',
    384,
    96,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      roundRect(ctx, 2, 2, w - 4, h - 4, 14);
      ctx.fillStyle = '#1d2230';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#7fd4ff';
      ctx.stroke();
      ctx.fillStyle = '#e9f6ff';
      ctx.font = `700 46px ${SANS}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillText('NUCLEUS', w / 2, h / 2 + 2);
      ctx.textAlign = 'left';
    },
    { text: true },
  );
}
