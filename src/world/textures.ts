import * as THREE from 'three';
import { seeded, type Rng } from '../core/random';

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, color = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function grain(g: CanvasRenderingContext2D, w: number, h: number, r: Rng, amount: number) {
  const im = g.getImageData(0, 0, w, h);
  for (let i = 0; i < im.data.length; i += 4) {
    const n = (r() - 0.5) * amount;
    im.data[i] += n;
    im.data[i + 1] += n;
    im.data[i + 2] += n;
  }
  g.putImageData(im, 0, 0);
}

function blotches(g: CanvasRenderingContext2D, w: number, h: number, r: Rng, count: number, color: string, max: number) {
  for (let i = 0; i < count; i++) {
    const x = r() * w, y = r() * h, s = (0.2 + r()) * max;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s);
      gr.addColorStop(0, color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x + dx - s, y + dy - s, s * 2, s * 2);
    }
  }
}

export function asphalt() {
  const r = seeded(4);
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#75757a';
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 26, 'rgba(30,30,36,0.35)', 170);
    blotches(g, w, h, r, 18, 'rgba(170,165,160,0.16)', 150);
    g.strokeStyle = 'rgba(20,20,24,0.75)';
    for (let i = 0; i < 9; i++) {
      let x = r() * w, y = r() * h, a = r() * 7;
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(x, y);
      for (let j = 0; j < 22; j++) {
        a += (r() - 0.5) * 1.1;
        g.lineTo((x += Math.cos(a) * 15), (y += Math.sin(a) * 15));
      }
      g.stroke();
    }
    grain(g, w, h, r, 74);
  });
  t.repeat.set(1 / 6, 1 / 6);
  return t;
}

export function stucco() {
  const r = seeded(9);
  const t = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#e2e2e2';
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 22, 'rgba(120,115,110,0.2)', 120);
    blotches(g, w, h, r, 14, 'rgba(255,255,255,0.3)', 90);
    grain(g, w, h, r, 34);
  });
  t.repeat.set(1 / 3, 1 / 3);
  return t;
}

export function concrete() {
  const r = seeded(12);
  const t = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#bdbab4';
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 18, 'rgba(70,66,62,0.25)', 110);
    grain(g, w, h, r, 44);
    g.strokeStyle = 'rgba(45,43,40,0.85)';
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
  });
  t.repeat.set(1 / 1.25, 1 / 1.25);
  return t;
}

/** Mancha de luz para el suelo bajo los faroles. */
export function pool() {
  return canvasTexture(256, 256, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.4})`);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
  });
}
