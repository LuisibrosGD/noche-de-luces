import * as THREE from 'three';
import { seeded } from '../core/random';

export interface Hills {
  /** Dónde empiezan y dónde acaban, en metros desde el centro. */
  near: number; far: number;
  /** De qué ángulo a qué ángulo; el cero mira hacia -z y crece hacia +x. */
  from: number; to: number;
  /** Altura de la falda. */
  y: number;
  /** Altura de la cumbre en cada ángulo. */
  peak: (a: number) => number;
  grass: string; rock: string;
  /** Desde qué altura hay nieve todo el año. */
  snow?: number;
  /** Andenes de cultivo hasta esta altura. */
  steps?: number;
}

/** Valor entre 0 y 1 que cambia suave de un punto a otro. */
function relief(seed: number) {
  const r = seeded(seed), grid = Array.from({ length: 64 * 64 }, () => r());
  const at = (x: number, y: number) => grid[(((y % 64) + 64) % 64) * 64 + (((x % 64) + 64) % 64)];
  const one = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
  // Doblado por la mitad deja filos, como los de una cumbre de verdad.
  const edge = (v: number) => 1 - Math.abs(v * 2 - 1);
  return (x: number, y: number) => edge(one(x, y)) * 0.55 + edge(one(x * 2.3 + 9, y * 2.3)) * 0.28 + one(x * 5.1, y * 5.1 + 7) * 0.17;
}

/** Cerros alrededor de un lugar. `at` dice dónde queda un punto de la falda, para ponerle luces. */
export function createHills(seed: number, h: Hills) {
  const noise = relief(seed), span = h.to - h.from, cols = Math.ceil(span * 70), rows = 30;
  const at = (a: number, k: number) => {
    const x = Math.sin(a), z = -Math.cos(a), d = h.near + (h.far - h.near) * k;
    const n = noise(x * d * 0.045 + 20, z * d * 0.045 + 20), top = h.peak(a);
    // Suben hasta tres cuartos del camino y de ahí bajan por detrás, donde nadie los ve.
    const rise = k < 0.78 ? (k / 0.78) ** 1.35 : 1 - (k - 0.78) * 1.6;
    let y = top * rise * (0.72 + 0.56 * n) + (n - 0.5) * 5 * Math.min(1, k * 6);
    if (h.steps && y < h.steps) y = (Math.floor(y / 2.4) + Math.min(1, ((y / 2.4) % 1) * 3.2)) * 2.4;
    return new THREE.Vector3(x * d, h.y + Math.max(k === 0 ? -1 : -0.4, y * Math.min(1, k * 9)), z * d);
  };
  const pos: number[] = [], col: number[] = [], index: number[] = [];
  const grass = new THREE.Color(h.grass), rock = new THREE.Color(h.rock), white = new THREE.Color('#dfe6f2'), c = new THREE.Color();
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
    const a = h.from + (span * i) / cols, p = at(a, j / rows), n = noise(p.x * 0.11, p.z * 0.11), y = p.y - h.y;
    pos.push(p.x, p.y, p.z);
    c.copy(grass).lerp(rock, Math.min(1, Math.max(0, (y - 14) / 26 + (n - 0.5) * 0.8))).multiplyScalar(0.72 + 0.5 * n);
    if (h.snow) c.lerp(white, Math.min(1, Math.max(0, (y - h.snow + (n - 0.5) * 34) / 9)));
    col.push(c.r, c.g, c.b);
    if (i < cols && j < rows) {
      const q = i * (rows + 1) + j, s = q + rows + 1;
      index.push(q, s, q + 1, q + 1, s, s + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  return { mesh, at };
}
