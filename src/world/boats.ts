import * as THREE from 'three';
import type { Batch } from './batch';
import { FAIRY, type FairyLights } from './fairyLights';
import { T, V } from './kit';

export interface Hull { /** Largo, medio ancho y altura de la borda. */ L: number; W: number; H: number }
/** Medio ancho a la fracción `t` del largo, contando desde la popa. */
const beam = (h: Hull, t: number) => h.W * Math.min(1, (1 - t) * 2.4 + 0.02) ** 0.6;
const RIBS = 12;

function rib(h: Hull, t: number) {
  const w = beam(h, t), lift = 0.35 * Math.max(0, t - 0.5) ** 1.5, z = h.L / 2 - t * h.L, y = (v: number) => (v / 0.75) * h.H;
  return [V(-w, y(0.75 + lift), z), V(-w * 0.72, y(0.18 + lift * 0.8), z), V(0, y(0.02 + lift), z), V(w * 0.72, y(0.18 + lift * 0.8), z), V(w, y(0.75 + lift), z)];
}

/** Casco abierto con la proa hacia -z y la quilla en y = 0. */
export function hull(b: Batch, h: Hull, color: string, trim: string) {
  const pos: number[] = [];
  const quad = (p: THREE.Vector3[], q: THREE.Vector3[], i: number) => {
    for (const v of [p[i], p[i + 1], q[i], q[i], p[i + 1], q[i + 1]]) pos.push(v.x, v.y, v.z);
  };
  for (let i = 0; i < RIBS; i++) for (let j = 0; j < 4; j++) quad(rib(h, i / RIBS), rib(h, (i + 1) / RIBS), j);
  const s = rib(h, 0);
  for (const v of [s[0], s[2], s[1], s[0], s[4], s[2], s[4], s[3], s[2]]) pos.push(v.x, v.y, v.z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  b.add('plain', g, color);
  for (let i = 0; i < RIBS; i++) for (const j of [0, 4]) b.rod('plain', trim, rib(h, i / RIBS)[j], rib(h, (i + 1) / RIBS)[j], 0.045 * Math.sqrt(h.H / 0.75));
}

const SKIFF: Hull = { L: 4.6, W: 0.85, H: 0.75 };

/** Lancha de pescadores. */
export function skiff(b: Batch, color: string, trim: string) {
  hull(b, SKIFF, color, trim);
  for (const z of [1.4, 0.2, -0.9]) b.box('plain', '#b08a58', 1.35, 0.05, 0.3, 0, 0.55, z);
  b.box('metal', '#2b2f33', 0.26, 0.5, 0.3, 0, 0.95, 2.35);
  b.rod('metal', '#2b2f33', V(0, 0.8, 2.4), V(0, 0.1, 2.5), 0.04);
}

export const LANCHA: Hull = { L: 12, W: 2.1, H: 1.5 };
/** Altura de la cubierta sobre la quilla. */
export const DECK = 1.02;
/** Parte libre de la cubierta, vista con la proa hacia -z. */
export const OPEN = { x: 1.65, z0: -2.7, z1: 2.9 };

/** Lancha grande de pesca con cubierta despejada, caseta en la popa y mástil con luces. */
export function lancha(b: Batch, fairy: FairyLights, color: string, trim: string, colors = FAIRY.calida) {
  const h = LANCHA;
  hull(b, h, color, trim);
  for (let i = 0; i < 34; i++) {
    const z = h.L / 2 - 0.15 - i * 0.3, t = (h.L / 2 - z) / h.L;
    b.box('plain', i % 3 ? '#8d6a47' : '#7b5a3b', beam(h, t) * 1.86, 0.06, 0.285, 0, DECK - 0.03, z);
  }
  // Franja de color a lo largo del casco.
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) {
    const a = i / 12, c = (i + 1) / 12;
    b.rod('plain', trim, V(s * beam(h, a) * 0.95, 1.18, h.L / 2 - a * h.L), V(s * beam(h, c) * 0.95, 1.18, h.L / 2 - c * h.L), 0.05);
  }
  b.within(T(0, DECK, 4.35), () => {
    b.box('wall', '#e9e4d6', 2.6, 2, 2.3, 0, 1, 0);
    b.box('plain', trim, 3, 0.12, 2.9, 0, 2.06, -0.1);
    b.box('plain', trim, 2.64, 0.12, 2.34, 0, 0.5, 0);
    for (const x of [-0.8, 0, 0.8]) b.box('glow', '#ffc27a', 0.62, 0.6, 0.04, x, 1.42, -1.17, 0.7);
    for (const s of [-1, 1]) b.box('glow', '#ffc27a', 0.04, 0.6, 0.9, s * 1.31, 1.42, -0.1, 0.55);
    b.add('halo', new THREE.PlaneGeometry(3.4, 2.6).rotateY(Math.PI), '#ff9a45', T(0, 1.3, -1.2), 0.2);
    b.cylinder('metal', '#c9ccd0', 0.07, 0.05, 3.6, 0, 3.8, 0.4, 10);
    b.rod('metal', '#c9ccd0', V(-1.1, 4.6, 0.4), V(1.1, 4.6, 0.4), 0.03);
    b.add('glow', new THREE.SphereGeometry(0.1, 10, 8), '#fff0d0', T(0, 5.68, 0.4), 3);
    b.add('glow', new THREE.SphereGeometry(0.07, 8, 6), '#ff3020', T(-1.34, 1.9, -1), 3);
    b.add('glow', new THREE.SphereGeometry(0.07, 8, 6), '#30ff60', T(1.34, 1.9, -1), 3);
  });
  const tip = V(0, DECK + 5.5, 4.75), bow = rib(h, 0.97)[4].setX(0);
  fairy.string(b.toWorld(tip.x, tip.y, tip.z), b.toWorld(bow.x, bow.y + 0.2, bow.z), colors, 0.35, 0.3);
  fairy.string(b.toWorld(tip.x, tip.y, tip.z), b.toWorld(0, 1.7, h.L / 2 - 0.1), colors, 0.1, 0.3);
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
    const p = rib(h, i / RIBS)[s < 0 ? 0 : 4], q = rib(h, (i + 1) / RIBS)[s < 0 ? 0 : 4];
    fairy.string(b.toWorld(p.x + s * 0.06, p.y + 0.04, p.z), b.toWorld(q.x + s * 0.06, q.y + 0.04, q.z), colors, 0, 0.33);
  }
  for (const s of [-1, 1]) b.add('plain', new THREE.TorusGeometry(0.24, 0.09, 8, 16).rotateY(Math.PI / 2), '#1c1c20', T(s * 2.14, 0.95, 1.4));
}
