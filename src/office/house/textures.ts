/** PROTOTYPE: procedural textures of the incubator-house map (original drawings, no assets). */
import { canvasTexture } from '../textures.ts';

export function concreteTexture() {
  return canvasTexture('house-concrete', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9d9a92';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect((i * 97) % w, (i * 211) % h, 2 + (i % 3), 2);
    }
    for (const [x, y, r] of [[150, 300, 60], [330, 130, 34], [390, 390, 46]]) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, 'rgba(30,24,18,0.55)');
      g.addColorStop(1, 'rgba(30,24,18,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

const CODE_COLORS = ['#7ee787', '#79c0ff', '#ffa657', '#d2a8ff', '#c9d1d9'];

/** Editor screen: `tone` tints the status bar (working / waiting / error). */
export function codeTexture(variant: number, tone: string) {
  return canvasTexture(`house-code-${variant}-${tone}`, 256, 160, (ctx, w, h) => {
    ctx.fillStyle = '#0d1117';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = tone;
    ctx.fillRect(0, 0, w, 14);
    for (let row = 0; row < 14; row++) {
      let x = 8 + ((row + variant) % 3) * 14;
      for (let t = 0; t < 4; t++) {
        const len = 12 + ((row * 31 + t * 17 + variant * 13) % 38);
        if (x + len > w - 8) break;
        ctx.fillStyle = CODE_COLORS[(row + t + variant) % CODE_COLORS.length];
        ctx.fillRect(x, 22 + row * 10, len, 5);
        x += len + 7;
      }
    }
  });
}

/** Big whiteboard with the two joined triangles diagram and a throughput curve. */
export function whiteboardTexture() {
  return canvasTexture(
    'house-board',
    1024,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#f6f6f2';
      ctx.fillRect(0, 0, w, h);
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      const tri = (pts: [number, number][], color: string) => {
        ctx.strokeStyle = color;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.stroke();
      };
      tri([[60, 400], [300, 400], [300, 110]], '#2458b8');
      tri([[300, 110], [300, 400], [540, 400]], '#c7362f');
      ctx.fillStyle = '#1d201e';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText('TRIÂNGULOS DO SUCESSO', 40, 62);
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('CRESCER', 130, 350);
      ctx.fillText('ADOÇÃO', 330, 350);
      ctx.fillText('ENGENHARIA', 80, 450);
      ctx.fillText('VENDAS', 380, 450);
      ctx.strokeStyle = '#2f8f4e';
      ctx.beginPath();
      ctx.moveTo(620, 420);
      ctx.bezierCurveTo(760, 410, 790, 180, 980, 110);
      ctx.stroke();
      ctx.strokeStyle = '#1d201e';
      ctx.lineWidth = 4;
      ctx.strokeRect(620, 110, 360, 310);
      ctx.fillText('compressão', 700, 460);
      ctx.fillStyle = '#c7362f';
      ctx.font = 'bold 56px sans-serif';
      ctx.fillText('5.2 !!!', 660, 190);
    },
    { text: true },
  );
}

export function signTexture(text: string, bg: string, fg: string) {
  return canvasTexture(
    `house-sign-${text}`,
    512,
    192,
    (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = fg;
      ctx.font = 'bold 76px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2, w - 60);
    },
    { text: true },
  );
}
