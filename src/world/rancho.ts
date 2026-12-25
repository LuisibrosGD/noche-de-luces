import * as THREE from 'three';
import { pick, range, type Rng } from '../core/random';
import { C, mul, rnd } from '../items/palette';
import { FAIRY } from './fairyLights';
import { car, Kit, T, V } from './kit';
import type { Box, Place } from './place';
import { canvasTexture, dirt } from './textures';

/** Hasta dónde se camina, y el corral. */
const YARD = { x0: -27, x1: 27, z0: -22, z1: 23 };
const PEN: Box = { x0: 9, x1: 25, z0: -7, z1: 8 };
const FIRE = { x: -6.5, z: 4 };
const HOUSE = { x: -11, z: -12 };
const BARN = { x: 14, z: -14 };

/** Techo a dos aguas de teja, con la cumbrera a lo largo de x. */
function gable(k: Kit, w: number, d: number, y: number, rise: number, color: string, eave = 0.5) {
  const { b } = k;
  const half = d / 2 + eave, slope = Math.hypot(half, rise), tilt = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().makeRotationX(s * tilt).setPosition(0, y + rise / 2, (s * half) / 2);
    b.add('wall', new THREE.BoxGeometry(w + eave * 2, 0.12, slope), color, m);
    for (let i = 0; i <= Math.round((w + eave * 2) / 0.42); i++) {
      const tile = new THREE.CylinderGeometry(0.1, 0.1, slope, 6, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
      b.add('wall', tile, color, m.clone().multiply(T(-w / 2 - eave + i * 0.42, 0.05, 0)));
    }
  }
  for (const s of [-1, 1]) {
    const g = new THREE.BufferGeometry();
    const x = (s * w) / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x, y, -d / 2, x, y, d / 2, x, y + rise * (d / 2 / half), 0], 3));
    g.computeVertexNormals();
    b.add('plain', g, '#c9b48c');
  }
}

/** Casa de adobe con corredor al frente (+z). */
function farmhouse(k: Kit) {
  const { b, r, fairy } = k;
  const W = 12, D = 6, H = 3.1;
  b.within(T(HOUSE.x, 0, HOUSE.z), () => {
    b.box('wall', '#e0c79a', W, H, D, 0, H / 2, -D / 2);
    b.box('wall', '#a34a2c', W + 0.04, 0.7, D + 0.04, 0, 0.35, -D / 2);
    b.within(T(0, 0, -D / 2), () => gable(k, W, D, H, 1.5, '#a4502f'));
    // Corredor: piso, postes y tejaban
    b.box('walk', '#b7aa96', W, 0.16, 2.6, 0, 0.08, 1.3);
    for (let i = 0; i < 5; i++) {
      const x = -W / 2 + 0.3 + (i * (W - 0.6)) / 4;
      b.cylinder('plain', '#5e3b22', 0.1, 0.085, 2.45, x, 1.38, 2.35, 10);
      b.box('wall', '#8d8375', 0.36, 0.24, 0.36, x, 0.26, 2.35);
    }
    b.box('plain', '#5e3b22', W, 0.16, 0.16, 0, 2.66, 2.35);
    b.add('wall', new THREE.BoxGeometry(W + 0.6, 0.1, 3), '#a4502f', new THREE.Matrix4().makeRotationX(0.2).setPosition(0, 2.98, 1.36));
    // Puerta y ventanas con luz
    b.box('plain', '#4a2c18', 1.3, 2.35, 0.1, 0, 1.33, 0.03);
    b.box('plain', '#2f6f6a', 1.08, 2.15, 0.08, 0, 1.23, 0.08);
    for (const x of [-3.7, 3.7]) {
      b.box('plain', '#4a2c18', 1.5, 1.35, 0.1, x, 1.75, 0.03);
      b.box('glow', '#ffac58', 1.26, 1.12, 0.05, x, 1.75, 0.07, 0.6);
      for (const s of [-1, 1]) b.box('plain', '#2f6f6a', 0.55, 1.2, 0.06, x + s * 1.05, 1.75, 0.09);
      b.box('plain', '#4a2c18', 0.05, 1.12, 0.06, x, 1.75, 0.1);
      b.box('plain', '#4a2c18', 1.26, 0.05, 0.06, x, 1.75, 0.1);
      b.add('halo', new THREE.PlaneGeometry(3.4, 3), '#ffac58', T(x, 1.75, 0.125), 0.09);
    }
    // Banca, macetas y ristras de chile colgadas
    b.box('plain', '#7a4e2b', 2, 0.07, 0.42, -1.9, 0.62, 0.45);
    for (const x of [-2.7, -1.1]) b.box('plain', '#7a4e2b', 0.09, 0.46, 0.38, x, 0.38, 0.45);
    for (const x of [-5.4, 1.4, 2.2, 5.5]) {
      b.cylinder('plain', '#a8512c', 0.13, 0.2, 0.34, x, 0.33, 1.95, 12);
      for (let i = 0; i < 9; i++) b.add('plain', new THREE.IcosahedronGeometry(0.09, 0), pick(r, ['#c2262c', '#3f7d3a', '#2f6a34', '#d9668a']), T(x + range(r, -0.15, 0.15), range(r, 0.55, 0.85), 1.95 + range(r, -0.15, 0.15)));
    }
    for (const x of [-4.6, 1.9, 4.6]) for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      b.add('plain', new THREE.ConeGeometry(0.028, 0.14, 5).rotateX(Math.PI), '#b01c16', T(x + Math.cos(a) * 0.06, 2.42 - i * 0.045, 2.2 + Math.sin(a) * 0.06));
    }
    fairy.string(b.toWorld(-W / 2, 2.62, 2.5), b.toWorld(W / 2, 2.62, 2.5), FAIRY.calida, 0.12, 0.2);
    b.box('wall', '#b98a5e', 0.8, 1.9, 0.8, 4, 4.1, -D / 2 - 0.8);
  });
  const { x, z } = HOUSE;
  k.solid(x - W / 2, x + W / 2, z - D, z + 0.15, H);
  k.obstacles.box({ x0: x - W / 2 - 0.5, x1: x + W / 2 + 0.5, y0: H, y1: H + 1.2, z0: z - D + 0.9, z1: z - 0.9 });
  k.obstacles.box({ x0: x - W / 2 - 0.3, x1: x + W / 2 + 0.3, y0: 2.66, y1: 3.2, z0: z, z1: z + 2.8 });
  for (let i = 0; i < 5; i++) {
    const px = x - W / 2 + 0.3 + (i * (W - 0.6)) / 4;
    k.solid(px - 0.15, px + 0.15, z + 2.2, z + 2.5, 2.6);
  }
}

/** Granero de madera pintada, con la puerta abierta y paja adentro. */
function barn(k: Kit) {
  const { b } = k;
  const W = 8.4, D = 9, H = 3.6;
  b.within(T(BARN.x, 0, BARN.z), () => {
    const red = '#8f2a20', trim = '#e6dcc8';
    for (const s of [-1, 1]) b.box('plain', red, 0.16, H, D, (s * W) / 2, H / 2, -D / 2);
    b.box('plain', red, W, H, 0.16, 0, H / 2, -D);
    for (const s of [-1, 1]) b.box('plain', red, (W - 3.4) / 2, H, 0.16, s * (1.7 + (W - 3.4) / 4), H / 2, 0);
    b.box('plain', red, 3.4, H - 2.9, 0.16, 0, 2.9 + (H - 2.9) / 2, 0);
    // Techo quebrado, en dos pendientes por lado
    const pts: [number, number][] = [[-W / 2 - 0.35, H - 0.2], [-W / 2 + 1.2, H + 1.75], [0, H + 2.75], [W / 2 - 1.2, H + 1.75], [W / 2 + 0.35, H - 0.2]];
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], a = Math.atan2(y1 - y0, x1 - x0);
      b.add('metal', new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0) + 0.06, 0.1, D + 0.8), '#6d7276', new THREE.Matrix4().makeRotationZ(a).setPosition((x0 + x1) / 2, (y0 + y1) / 2, -D / 2));
    }
    for (const z of [0.02, -D]) {
      const s = new THREE.Shape([[-W / 2, H], [-W / 2 + 1.2, H + 1.7], [0, H + 2.7], [W / 2 - 1.2, H + 1.7], [W / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
      b.add('plain', new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }), red, T(0, 0, z - 0.1));
    }
    // Tablas, marcos y cruces blancas
    for (let i = 0; i < 27; i++) b.box('plain', '#7a231a', 0.025, H, 0.02, -W / 2 + 0.16 + i * 0.31, H / 2, i > 7 && i < 19 ? -50 : 0.09);
    for (const x of [-1.76, 1.76]) b.box('plain', trim, 0.14, 2.96, 0.1, x, 1.48, 0.1);
    b.box('plain', trim, 3.66, 0.14, 0.1, 0, 2.96, 0.1);
    b.box('plain', trim, 1.1, 1, 0.1, 0, H + 1.05, 0.1);
    b.box('glow', '#ffac58', 0.9, 0.8, 0.05, 0, H + 1.05, 0.15, 0.5);
    for (const s of [-1, 1]) b.within(T(s * 2.62, 0, 0.16), () => {
      b.box('plain', '#a2352a', 1.7, 2.85, 0.08, 0, 1.45, 0);
      for (const y of [0.1, 2.8]) b.box('plain', trim, 1.7, 0.13, 0.05, 0, y, 0.06);
      for (const q of [-1, 1]) b.rod('plain', trim, V(-0.8 * q, 0.16, 0.07), V(0.8 * q, 2.75, 0.07), 0.05, 4);
    });
    b.box('plain', '#2a1a10', W - 0.3, 0.02, D - 0.2, 0, 0.012, -D / 2);
    for (const [x, y, z] of [[-2.6, 0.55, -4], [-2.6, 0.55, -5.6], [-2.6, 1.6, -4.8], [2.7, 0.55, -6], [2.2, 0.55, -7.6]]) bale(k, x, y, z);
  });
  const { x, z } = BARN;
  for (const s of [-1, 1]) {
    k.solid(x + (s * W) / 2 - 0.15, x + (s * W) / 2 + 0.15, z - D, z, H);
    k.solid(Math.min(x + s * 1.7, x + (s * W) / 2), Math.max(x + s * 1.7, x + (s * W) / 2), z - 0.12, z + 0.25, H);
    k.solid(x + s * 2.6 - 1, x + s * 2.6 + 1, z - 8.6, z - 3.2, 1.1);
  }
  k.solid(x - W / 2, x + W / 2, z - D - 0.1, z - D + 0.1, H);
  k.obstacles.box({ x0: x - W / 2, x1: x + W / 2, y0: H, y1: H + 1.6, z0: z - D, z1: z });
  k.obstacles.box({ x0: x - 2.2, x1: x + 2.2, y0: H + 1.6, y1: H + 2.7, z0: z - D, z1: z });
}

/** Paca redonda de paja, acostada. */
function bale(k: Kit, x: number, y: number, z: number) {
  k.b.add('plain', new THREE.CylinderGeometry(0.55, 0.55, 1.1, 18).rotateZ(Math.PI / 2), '#c9a24a', T(x, y, z));
  for (const s of [-0.3, 0.3]) k.b.add('plain', new THREE.TorusGeometry(0.555, 0.012, 5, 22).rotateY(Math.PI / 2), '#7d5f28', T(x + s, y, z));
}

function fence(k: Kit, pen: Box) {
  const { b, r } = k;
  const side = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.1);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      b.cylinder('plain', '#6b4d30', 0.075, 0.065, 1.4, x, 0.7, z, 7);
      if (i === n) continue;
      const nx = x0 + ((x1 - x0) * (i + 1)) / n, nz = z0 + ((z1 - z0) * (i + 1)) / n;
      for (const y of [0.45, 0.85, 1.22]) b.rod('plain', '#8a6a44', V(x, y + range(r, -0.04, 0.04), z), V(nx, y + range(r, -0.04, 0.04), nz), 0.045, 6);
    }
    k.solid(Math.min(x0, x1) - 0.08, Math.max(x0, x1) + 0.08, Math.min(z0, z1) - 0.08, Math.max(z0, z1) + 0.08);
  };
  side(pen.x0, pen.z0, pen.x1, pen.z0);
  side(pen.x0, pen.z1, pen.x1, pen.z1);
  side(pen.x0, pen.z0, pen.x0, pen.z1);
  side(pen.x1, pen.z0, pen.x1, pen.z1);
}

/** Barda de piedra acomodada, como las de los potreros. */
function stones(k: Kit, x0: number, z0: number, x1: number, z1: number) {
  const { b, r } = k;
  const L = Math.hypot(x1 - x0, z1 - z0);
  for (let row = 0; row < 3; row++) for (let d = row * 0.2; d < L; d += 0.5) {
    const g = new THREE.IcosahedronGeometry(range(r, 0.26, 0.36), 1).scale(1, 0.72, 0.85).rotateY(r() * 7);
    b.add('plain', g, pick(r, ['#7d766c', '#8b8377', '#6b655d', '#958a78']), T(x0 + ((x1 - x0) * d) / L + range(r, -0.08, 0.08), 0.16 + row * 0.3, z0 + ((z1 - z0) * d) / L + range(r, -0.08, 0.08)));
  }
  k.solid(Math.min(x0, x1) - 0.3, Math.max(x0, x1) + 0.3, Math.min(z0, z1) - 0.3, Math.max(z0, z1) + 0.3, 0.95);
}

function nopal(k: Kit, x: number, z: number) {
  const { b, r } = k;
  const pad = (px: number, py: number, pz: number, s: number, lean: number, turn: number, depth: number) => {
    const m = T(px, py, pz).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, lean)));
    b.add('plain', new THREE.SphereGeometry(s, 12, 9).scale(0.72, 1, 0.2).translate(0, s, 0), pick(r, ['#3f7a42', '#4a8a4a', '#356b3a']), m);
    if (depth <= 0) return;
    const tip = V(0, s * 1.8, 0).applyMatrix4(m);
    for (const q of [-1, 1]) if (r() < 0.8) pad(tip.x, tip.y, tip.z, s * range(r, 0.72, 0.9), lean + q * range(r, 0.3, 0.65), turn + range(r, -0.6, 0.6), depth - 1);
    if (r() < 0.6) b.add('plain', new THREE.SphereGeometry(0.05, 7, 6), '#c22a4a', T(tip.x, tip.y + 0.03, tip.z));
  };
  for (let i = 0; i < 3; i++) pad(x + range(r, -0.4, 0.4), -0.05, z + range(r, -0.4, 0.4), range(r, 0.3, 0.4), range(r, -0.3, 0.3), r() * 3, 2);
  k.solid(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 1.4);
}

/** Papalote de agua: torre de fierro con su rueda, que gira aparte. */
function windmill(k: Kit, x: number, z: number) {
  const { b } = k, H = 10;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.rod('metal', '#8f959a', V(x + sx * 1.1, 0, z + sz * 1.1), V(x + sx * 0.18, H, z + sz * 0.18), 0.045);
  for (let i = 1; i < 6; i++) {
    const y = i * 1.65, w = 1.1 - (0.92 * y) / H, y2 = y - 1.65, w2 = 1.1 - (0.92 * y2) / H;
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let j = 0; j < 4; j++) {
      const [a, d] = [c[j], c[(j + 1) % 4]];
      b.rod('metal', '#8f959a', V(x + a[0] * w, y, z + a[1] * w), V(x + d[0] * w, y, z + d[1] * w), 0.022, 4);
      b.rod('metal', '#8f959a', V(x + a[0] * w2, y2, z + a[1] * w2), V(x + d[0] * w, y, z + d[1] * w), 0.016, 4);
    }
  }
  b.rod('metal', '#6d7276', V(x, H, z + 0.5), V(x, H, z - 1.6), 0.05);
  b.box('metal', '#a8412c', 0.03, 0.75, 0.9, x, H, z - 1.9);
  const wheel = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide });
  for (let i = 0; i < 18; i++) {
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.05).rotateY(0.6).translate(0, 1.05, 0), steel);
    blade.rotation.z = (i / 18) * Math.PI * 2;
    wheel.add(blade);
  }
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.025, 6, 40), steel), new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 9), steel));
  wheel.position.set(x, H, z + 0.62);
  k.group.add(wheel);
  k.solid(x - 1.2, x + 1.2, z - 1.2, z + 1.2);
  k.obstacles.box({ x0: x - 0.6, x1: x + 0.6, y0: 0, y1: H, z0: z - 0.6, z1: z + 0.6 });
  // Pila de agua
  b.add('wall', new THREE.CylinderGeometry(1.5, 1.5, 0.75, 28, 1, true), '#a59a8a', T(x + 3.1, 0.375, z));
  b.cylinder('glass', '#16303c', 1.42, 1.42, 0.02, x + 3.1, 0.62, z, 28);
  k.solid(x + 1.6, x + 4.6, z - 1.5, z + 1.5, 0.75);
  return wheel;
}

/** Magueyes en hileras hasta donde alcanza la vista. */
function field(r: Rng) {
  const leaves: number[] = [];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, up = 0.35 + (i / 13) * 0.95, l = 1.05 - i * 0.02, w = 0.085;
    const d = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)), s = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w);
    const mid = d.clone().multiplyScalar(l * 0.45), tip = d.clone().multiplyScalar(l);
    for (const v of [s.clone().multiplyScalar(-0.7), s.clone().multiplyScalar(0.7), mid.clone().add(s), s.clone().multiplyScalar(-0.7), mid.clone().add(s), mid.clone().sub(s), mid.clone().sub(s), mid.clone().add(s), tip]) leaves.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(leaves, 3));
  g.computeVertexNormals();
  const at: THREE.Matrix4[] = [];
  for (let x = -130; x < 130; x += 3.1) for (let z = -130; z < 130; z += 2.3) {
    // Fuera de la barda y de los caminos entre parcelas.
    if (x > YARD.x0 - 5 && x < YARD.x1 + 5 && z > YARD.z0 - 5 && z < YARD.z1 + 5) continue;
    if (Math.abs(x) < 4 && z > 0) continue;
    if (Math.abs((x + 200) % 44) < 4 || Math.abs((z + 200) % 52) < 4 || r() < 0.12) continue;
    const s = range(r, 0.85, 1.3), px = x + range(r, -0.2, 0.2), pz = z + range(r, -0.2, 0.2);
    at.push(new THREE.Matrix4().makeRotationY(r() * 7).scale(V(s, s, s)).setPosition(px, land(px, pz), pz));
  }
  const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x5f8f86, roughness: 0.85, side: THREE.DoubleSide }), at.length);
  at.forEach((v, i) => m.setMatrixAt(i, v));
  m.computeBoundingSphere();
  return m;
}

/** Lomas suaves más allá de la barda; adentro, plano. */
function land(x: number, z: number) {
  const out = Math.max(YARD.x0 - x, x - YARD.x1, YARD.z0 - z, z - YARD.z1, 0);
  const k = Math.min(1, out / 45);
  return k * k * (2.4 + 2.2 * Math.sin(x * 0.034 + 1) * Math.cos(z * 0.029) + 1.1 * Math.sin(x * 0.07 + z * 0.05));
}

export function createRancho(): Place {
  const k = new Kit(61);
  const { b, r, group, solids, obstacles } = k;

  const g = new THREE.PlaneGeometry(420, 420, 140, 140).rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, tone = new Float32Array(p.count * 3);
  const earth = new THREE.Color('#a98a66'), grass = new THREE.Color('#5c6b3c'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, land(x, z));
    uv.setXY(i, x, z);
    const out = Math.max(YARD.x0 - x, x - YARD.x1, YARD.z0 - z, z - YARD.z1);
    c.copy(earth).lerp(grass, THREE.MathUtils.smoothstep(out + 3 * Math.sin(x * 0.4) * Math.cos(z * 0.3), -3, 7) * 0.8);
    tone.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: dirt(), roughness: 1, vertexColors: true }));
  ground.receiveShadow = true;
  group.add(ground, field(r));

  farmhouse(k);
  barn(k);
  fence(k, PEN);
  const wheel = windmill(k, -22, 13);
  for (const [x0, z0, x1, z1] of [[YARD.x0, YARD.z0, YARD.x1, YARD.z0], [YARD.x0, YARD.z0, YARD.x0, YARD.z1], [YARD.x1, YARD.z0, YARD.x1, YARD.z1], [YARD.x0, YARD.z1, -3.2, YARD.z1], [3.2, YARD.z1, YARD.x1, YARD.z1]]) stones(k, x0, z0, x1, z1);

  // Abrevadero y paja en el corral
  b.box('plain', '#6b4a2c', 0.8, 0.5, 2.6, 23.8, 0.4, 0);
  b.box('glass', '#16303c', 0.62, 0.02, 2.4, 23.8, 0.6, 0);
  for (const [x, z] of [[8, -10.6], [8.3, -12.2], [21.4, -10.4], [22.7, -10.8]]) {
    bale(k, x, 0.55, z);
    k.solid(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 1.1);
  }
  bale(k, 8.15, 1.5, -11.4);

  // Fogata con troncos alrededor
  b.within(T(FIRE.x, 0, FIRE.z), () => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.add('plain', new THREE.IcosahedronGeometry(range(r, 0.12, 0.17), 1), '#6f6a66', T(Math.cos(a) * 0.68, 0.07, Math.sin(a) * 0.68));
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      b.rod('plain', i % 2 ? '#3a2314' : '#54341d', V(Math.cos(a) * 0.52, 0.05, Math.sin(a) * 0.52), V(-Math.cos(a) * 0.05, 0.66, -Math.sin(a) * 0.05), 0.055, 8);
    }
    for (const [x, z, ry] of [[-2.3, 0.2, Math.PI / 2], [0.2, -2.3, 0], [0.1, 2.4, 0.1]] as const) {
      b.within(T(x, 0.2, z, ry), () => b.add('plain', new THREE.CylinderGeometry(0.2, 0.22, 2, 12).rotateZ(Math.PI / 2), '#6a4a30'));
    }
  });
  k.solid(FIRE.x - 0.7, FIRE.x + 0.7, FIRE.z - 0.7, FIRE.z + 0.7, 0.3);
  const fire = k.bulb(FIRE.x, 0.95, FIRE.z, 0xff8a3a, 70, 26, 0);

  // Entrada con su letrero
  for (const s of [-1, 1]) {
    b.cylinder('plain', '#5e3b22', 0.16, 0.14, 4.6, s * 3, 2.3, 23, 10);
    k.solid(s * 3 - 0.18, s * 3 + 0.18, 22.8, 23.2, 4.6);
  }
  const sign = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.95, 0.1), new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(1024, 212, (q, w, h) => {
    q.fillStyle = '#6b4526';
    q.fillRect(0, 0, w, h);
    q.strokeStyle = 'rgba(40,20,8,.6)';
    for (let i = 1; i < 4; i++) { q.lineWidth = 4; q.beginPath(); q.moveTo(0, (i * h) / 4); q.lineTo(w, (i * h) / 4); q.stroke(); }
    q.fillStyle = '#ffe2a8';
    q.textAlign = 'center';
    q.textBaseline = 'middle';
    q.font = '700 118px Georgia, serif';
    q.fillText('Rancho La Chispa', w / 2, h / 2 + 6);
  }) }));
  sign.position.set(0, 3.7, 23);
  group.add(sign);
  b.add('plain', new THREE.CylinderGeometry(0.13, 0.13, 7.2, 10).rotateZ(Math.PI / 2), '#5e3b22', T(0, 4.55, 23));
  k.lights(V(-3, 4.4, 22.8), V(3, 4.4, 22.8), FAIRY.calida, 0.15, 0.25);

  // Postes con series que cruzan el patio
  const posts: [number, number][] = [[-3.4, -9.3], [6.6, -8.6], [6.8, 8.6], [-12.6, 9.4]];
  for (const [x, z] of posts) {
    b.cylinder('plain', '#6b4d30', 0.08, 0.065, 4.1, x, 2.05, z, 8);
    k.solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1, 4.1);
  }
  const top = (i: number) => V(posts[i][0], 4, posts[i][1]);
  for (let i = 0; i < 4; i++) k.lights(top(i), top((i + 1) % 4), i % 2 ? FAIRY.fiesta : FAIRY.calida, 0.7, 0.3);
  k.papel(top(0), top(2), 0.8);
  k.papel(V(-5.2, 3.2, -9.5), top(1), 0.6);

  k.bulb(HOUSE.x, 2.5, HOUSE.z + 1.4, 0xffb060, 44, 18, 1.8);
  k.bulb(BARN.x, 2.7, BARN.z - 2.4, 0xffb060, 60, 20, 2);
  k.bulb(6.6, 4.1, -8.6, 0xffc070, 80, 26, 2.4);
  k.bulb(0, 4.3, 21.5, 0xffb060, 60, 22, 2);
  b.add('glow', new THREE.SphereGeometry(0.13, 12, 9), '#ffb45e', T(6.6, 4.12, -8.6), 2.6);

  for (const [x, z] of [[-19.5, -6], [2, -19], [24, 14.5], [-24, 2]]) k.tree(x, z);
  for (const [x, z] of [[-24.5, -18], [-14, 19.5], [12, 19], [25, -20], [16.5, 12]]) nopal(k, x, z);
  b.within(T(-16.8, 0, 4.6, Math.PI / 2), () => car(b, '#3f7f86'));
  k.solid(-17.75, -15.85, 2.35, 6.85);
  obstacles.box({ x0: -17.64, x1: -15.96, y0: 0, y1: 0.95, z0: 2.45, z1: 6.75 });
  obstacles.box({ x0: -17.5, x1: -16.1, y0: 0.9, y1: 1.5, z0: 3.4, z1: 5.8 });

  const far = 90;
  solids.push(
    { x0: -far, x1: YARD.x0, z0: -far, z1: far }, { x0: YARD.x1, x1: far, z0: -far, z1: far },
    { x0: -far, x1: far, z0: -far, z1: YARD.z0 }, { x0: -far, x1: far, z0: YARD.z1, z1: far },
  );
  const coop: Box = { x0: -4.4, x1: 4.6, z0: -17.6, z1: -10.4 };
  let debt = 0;
  return k.finish({
    id: 'rancho',
    cars: [{ x: -16.8, z: 4.6 }],
    height: () => 0,
    spawn: { x: 0.6, z: 11, yaw: 0 },
    cover: { x: 0.5, y: 1.9, z: 13, yaw: 0.24, pitch: 0.14 },
    homes: [
      [-8.9, 5.4, false], [-8.9, 2.9, true], [-6.8, 1.5, false], [-5.4, 1.5, true], [-4.3, 6.2, false], [-7.7, 6.6, false], [-13.2, -9.3, false], [-9.4, -9.4, false],
      [7.6, 5.2, false], [7.8, 6.6, true], [7.8, -2.6, false], [7.7, -1.4, true], [2.8, 14.2, false], [-1.8, 15.4, false], [3.8, 15.2, true], [11.4, -11.6, false],
    ],
    dogs: [[-10.4, 6.4], [5.4, 12]],
    herd: [
      { kind: 'vaca', x: 13, z: -2, pen: PEN }, { kind: 'vaca', x: 17, z: 4, pen: PEN }, { kind: 'vaca', x: 21, z: -4, pen: PEN },
      { kind: 'caballo', x: 14, z: 5, pen: PEN }, { kind: 'caballo', x: 20, z: 1, pen: PEN },
      ...Array.from({ length: 7 }, (_, i) => ({ kind: 'gallina' as const, x: -3 + i, z: -14 + (i % 3), pen: coop })),
    ],
    spots: [[0.4, -4], [3.4, -6.4], [-3, -5.4], [2.6, 2], [-0.8, 6], [-15, 14], [3.6, 8.6]],
    floor: 0.03,
    puddles: YARD,
    sea: null,
    beds: [['crickets', 0.025]],
    echo: 0.35,
    bell: { x: -60, y: 14, z: -90 },
    update: (time) => {
      fire.intensity = 60 + 10 * Math.sin(time * 11) + 8 * Math.sin(time * 17.3) + 5 * Math.sin(time * 29);
      wheel.rotation.z = -time * 0.9;
    },
    tick(show, dt) {
      debt += 95 * dt;
      for (; debt >= 1; debt--) {
        const a = Math.random() * 7, d = Math.sqrt(Math.random()) * 0.36, tongue = Math.random() < 0.8;
        show.sparks.emit({
          p: { x: FIRE.x + Math.cos(a) * d, y: rnd(0.15, 0.5), z: FIRE.z + Math.sin(a) * d },
          v: { x: -Math.cos(a) * d * 0.8, y: tongue ? rnd(1.5, 2.7) : rnd(2, 4.4), z: -Math.sin(a) * d * 0.8 }, birth: show.now,
          life: tongue ? rnd(0.32, 0.7) : rnd(0.8, 1.9), color: tongue ? mul(C.naranja, 0.55) : mul(C.dorado, 2.4), color2: mul(C.brasa, tongue ? 0.4 : 1.4),
          size: tongue ? rnd(0.16, 0.28) : 0.012, drag: 1, gravity: tongue ? -1 : 0.4, solid: false,
        });
      }
      if (Math.random() < 6 * dt) show.smoke.emit({ p: { x: FIRE.x, y: 1.5, z: FIRE.z }, v: { x: 0, y: 1.2, z: 0 }, birth: show.now, life: 6, size: 0.3, grow: 0.38, alpha: 0.11 });
    },
  });
}
