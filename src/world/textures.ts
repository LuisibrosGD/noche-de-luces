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

/** Adoquín de cantera en hiladas. */
export function cobble() {
  const r = seeded(31);
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#4a4540';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) {
      const bw = w / 10, bh = h / 16, off = (y % 2) * bw * 0.5;
      const v = 120 + r() * 58;
      g.fillStyle = `rgb(${v},${v * (0.92 + r() * 0.04)},${v * (0.84 + r() * 0.06)})`;
      for (const dx of [0, -w]) {
        g.beginPath();
        g.roundRect(x * bw + off + 3 + dx, y * bh + 3, bw - 6, bh - 6, 9);
        g.fill();
      }
    }
    blotches(g, w, h, r, 20, 'rgba(30,28,26,0.26)', 150);
    grain(g, w, h, r, 40);
  });
  t.repeat.set(1 / 3.2, 1 / 3.2);
  return t;
}

/** Arena con pisadas y ondas suaves. */
export function sand() {
  const r = seeded(37);
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c9ad84';
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 46, 'rgba(120,92,60,0.2)', 90);
    blotches(g, w, h, r, 40, 'rgba(255,236,200,0.2)', 80);
    for (let i = 0; i < 210; i++) {
      const x = r() * w, y = r() * h, s = 7 + r() * 9, a = r() * 7;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = 'rgba(84,62,40,.34)';
      g.beginPath();
      g.ellipse(0, 0, s, s * 0.5, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,240,210,.22)';
      g.beginPath();
      g.ellipse(0, s * 0.45, s, s * 0.24, 0, 0, 7);
      g.fill();
      g.restore();
    }
    grain(g, w, h, r, 52);
  });
  t.repeat.set(1 / 7, 1 / 7);
  return t;
}

/** Tierra apisonada con piedritas y paja. */
export function dirt() {
  const r = seeded(43);
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c4b8a8';
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 40, 'rgba(90,72,54,0.24)', 120);
    blotches(g, w, h, r, 34, 'rgba(255,244,222,0.2)', 90);
    for (let i = 0; i < 620; i++) {
      const s = 1 + r() * 4;
      g.fillStyle = r() < 0.5 ? 'rgba(70,58,46,.45)' : 'rgba(238,228,210,.5)';
      g.beginPath();
      g.ellipse(r() * w, r() * h, s, s * 0.7, r() * 7, 0, 7);
      g.fill();
    }
    g.strokeStyle = 'rgba(226,198,128,.5)';
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, a = r() * 7;
      g.lineWidth = 1 + r();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
      g.stroke();
    }
    grain(g, w, h, r, 48);
  });
  t.repeat.set(1 / 6, 1 / 6);
  return t;
}

/** Pasto de cancha, cortado en franjas claras y oscuras. */
export function turf() {
  const r = seeded(47);
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#5f9a4c';
    g.fillRect(0, 0, w / 2, h);
    g.fillStyle = '#4c843f';
    g.fillRect(w / 2, 0, w / 2, h);
    blotches(g, w, h, r, 30, 'rgba(30,60,20,0.16)', 110);
    for (let i = 0; i < 9000; i++) {
      const x = r() * w, y = r() * h;
      g.strokeStyle = r() < 0.5 ? 'rgba(20,50,16,.35)' : 'rgba(150,200,110,.3)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 5, y - 3 - r() * 6);
      g.stroke();
    }
    grain(g, w, h, r, 30);
  });
  t.repeat.set(1 / 11, 1 / 11);
  return t;
}
