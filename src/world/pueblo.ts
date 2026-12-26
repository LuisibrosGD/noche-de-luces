import * as THREE from 'three';
import { pick, range } from '../core/random';
import { CAROLS, turn } from '../core/villancicos';
import type { LoopHandle } from '../engine/audio';
import { rnd } from '../items/palette';
import type { Show } from '../items/show';
import { FAIRY } from './fairyLights';
import { createHills } from './hills';
import { gableWall, Kit, T, tileRoof, V } from './kit';
import { createBand, RISER } from './musicians';
import type { Place } from './place';
import { stall } from './plaza';
import { cobble } from './textures';
import { createTown } from './town';

const SIDE = 17;
const BACK = 21;
const FRONT = -22;
const LIME = ['#ece5d6', '#e3d8c2', '#efe9dd', '#d9cbb0'];
const PAINT = ['#2f6fa8', '#2f7f62', '#8a3a2a', '#356a8f'];
const BAND = { x: -10.4, z: -2.5, yaw: 0.72 };
const POOL = { x: 9.4, z: -2.5 };

/** Casa de adobe encalado: zócalo de piedra, balcón de madera y teja. Mira hacia +z. */
function casona(k: Kit, w: number, floors: number) {
  const { b, r, fairy } = k;
  const h = floors * 2.85 + 0.2, depth = 8, wall = pick(r, LIME), wood = pick(r, PAINT);
  b.box('wall', wall, w, h, depth, 0, h / 2, -depth / 2);
  // Zócalo de piedras desiguales.
  b.box('wall', '#6d665c', w + 0.04, 0.85, 0.14, 0, 0.425, 0.03);
  for (let x = -w / 2; x < w / 2 - 0.3;) for (const row of [0, 1]) {
    const s = Math.min(range(r, 0.34, 0.6), w / 2 - x);
    b.box('wall', pick(r, ['#857d71', '#77706a', '#948a7b', '#6f6860']), s - 0.035, 0.38, 0.1, x + s / 2, 0.22 + row * 0.41, 0.09);
    if (row) x += s;
  }
  tileRoof(b, w, h, depth, 1.7, 0.8);
  gableWall(b, w, h, depth, 1.7, wall);
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.75) b.box('plain', '#4a3020', 0.1, 0.12, 1, x, h - 0.12, 0.35);

  const side = r() < 0.5 ? -1 : 1, door = side * w * 0.24;
  // Portón de dos hojas con dintel de piedra.
  b.box('wall', '#8a8175', 1.9, 0.32, 0.22, door, 2.42, 0.1);
  for (const s of [-1, 1]) b.box('wall', '#7b7368', 0.24, 2.3, 0.2, door + s * 0.8, 1.15, 0.1);
  b.box('plain', wood, 1.36, 2.24, 0.08, door, 1.12, 0.1);
  b.box('plain', '#1a1210', 0.03, 2.24, 0.02, door, 1.12, 0.15);
  for (const s of [-1, 1]) for (const y of [0.5, 1.1, 1.7]) b.box('plain', new THREE.Color(wood).multiplyScalar(1.35), 0.5, 0.42, 0.03, door + s * 0.33, y, 0.15);
  b.cylinder('metal', '#23201c', 0.07, 0.1, 0.16, door + side * 1.15, 2.62, 0.26, 6);
  b.add('glow', new THREE.SphereGeometry(0.075, 10, 8), '#ffb45e', T(door + side * 1.15, 2.5, 0.26), 2.4);
  b.add('halo', new THREE.PlaneGeometry(3, 3), '#ff9a45', T(door + side * 1.15, 2.3, 0.145), 0.24);

  const pane = (x: number, y: number, ww: number, wh: number) => {
    b.box('plain', wood, ww + 0.2, wh + 0.2, 0.1, x, y, 0.04);
    if (r() < 0.7) b.box('glow', pick(r, ['#ffb866', '#ff9d47', '#ffcf8a']), ww, wh, 0.04, x, y, 0.08, range(r, 0.35, 0.65));
    else b.box('glass', '#0b1018', ww, wh, 0.04, x, y, 0.08);
    for (let i = 1; i < 3; i++) b.box('plain', wood, 0.04, wh, 0.04, x - ww / 2 + (ww * i) / 3, y, 0.11);
    b.box('plain', wood, ww, 0.04, 0.04, x, y + wh * 0.16, 0.11);
  };
  pane(-side * w * 0.22, 1.6, 0.95, 1.05);
  if (floors > 1) {
    const y = 2.95, bw = Math.min(w - 1.2, range(r, 3, 4.4)), bx = range(r, -1, 1) * (w - 1.2 - bw) * 0.5;
    b.box('plain', '#5a3b26', bw, 0.12, 1.05, bx, y, 0.52);
    for (let x = 0; x <= bw + 0.01; x += bw / 4) {
      b.box('plain', wood, 0.09, 2.2, 0.09, bx - bw / 2 + x, y + 1.1, 1);
      b.box('plain', '#5a3b26', 0.09, 0.1, 0.9, bx - bw / 2 + x, y - 0.14, 0.45);
    }
    // Barandal calado.
    b.box('plain', wood, bw, 0.07, 0.09, bx, y + 0.92, 1);
    b.box('plain', wood, bw, 0.07, 0.09, bx, y + 0.12, 1);
    for (let x = 0.12; x < bw; x += 0.17) b.box('plain', wood, 0.045, 0.75, 0.04, bx - bw / 2 + x, y + 0.52, 1);
    b.box('plain', wood, bw + 0.1, 0.1, 0.12, bx, y + 2.2, 1);
    pane(bx - bw * 0.24, y + 1.12, 0.9, 1.9);
    pane(bx + bw * 0.24, y + 1.12, 0.9, 1.9);
    // Mantas de fiesta colgadas del balcón.
    if (r() < 0.7) {
      const c = pick(r, [['#c2203a', '#f0c63c'], ['#7d2f8f', '#f08a2c'], ['#1f8a6a', '#f0e3c4']]), mw = 1.1, mx = bx + range(r, -0.3, 0.3) * bw;
      for (let i = 0; i < 6; i++) b.box('plain', c[i % 2], mw, 0.12, 0.03, mx, y + 0.84 - i * 0.12, 1.07);
    }
    fairy.string(b.toWorld(bx - bw / 2, y + 0.98, 1.06), b.toWorld(bx + bw / 2, y + 0.98, 1.06), FAIRY.calida, 0.05, 0.24);
  }
  fairy.string(b.toWorld(-w / 2, h - 0.2, 0.85), b.toWorld(w / 2, h - 0.2, 0.85), pick(r, [FAIRY.calida, FAIRY.fiesta]), 0.12, 0.3);
  return h + 0.4;
}

/** Casonas en fila desde `z0` hasta `z1`, en los lados de la plaza. */
function wing(k: Kit, s: number, z0: number, z1: number) {
  let z = z0, two = s > 0;
  while (z < z1 - 3) {
    const w = Math.min(range(k.r, 6.4, 8.6), z1 - z);
    k.b.within(T(s * SIDE, 0, z + w / 2, (-s * Math.PI) / 2), () => {
      const h = casona(k, w, two ? 2 : 1);
      k.obstacles.box({ x0: Math.min(s * SIDE, s * (SIDE + 8)), x1: Math.max(s * SIDE, s * (SIDE + 8)), y0: 0, y1: h, z0: z, z1: z + w });
    });
    two = !two || k.r() < 0.4;
    z += w + 0.04;
  }
}

/** Iglesia colonial de adobe sobre muros incas: portada de piedra, balcón y campanario aparte. */
function church(k: Kit) {
  const { b, r, fairy } = k;
  const W = 10.4, H = 7.6, D = 20, rise = 3.6, wall = '#ece4d2', stone = '#8b8073', pale = '#a89b88';
  b.box('wall', wall, W, H, D, 0, H / 2, -D / 2);
  // Aquí la punta del techo mira a la plaza, no a los lados.
  const front = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, rise)]);
  b.add('wall', new THREE.ExtrudeGeometry(front, { depth: D, bevelEnabled: false }), wall, T(0, H, -D));
  b.within(T(W / 2, 0, -D / 2 + 0.75, Math.PI / 2), () => tileRoof(b, D + 1.5, H, W, rise, 0.9));
  // Muro inca al pie: bloques grandes, cada hilera más angosta.
  for (let row = 0; row < 3; row++) for (let x = -W / 2 - 0.3; x < W / 2 + 0.2;) {
    const s = Math.min(range(r, 0.7, 1.25), W / 2 + 0.3 - x);
    b.box('wall', pick(r, ['#8d8479', '#7f776d', '#988e80', '#756e66']), s - 0.03, 0.5, 0.36 - row * 0.06, x + s / 2, 0.26 + row * 0.53, 0.12);
    x += s;
  }

  // Portada de piedra
  const arch = (w: number, h: number) => {
    const a = new THREE.Shape();
    a.moveTo(-w, 0);
    a.lineTo(-w, h);
    a.absarc(0, h, w, Math.PI, 0, true);
    a.lineTo(w, 0);
    return a;
  };
  b.box('wall', stone, 4.9, 5.2, 0.5, 0, 2.6, 0.2);
  b.box('wall', pale, 5.4, 0.3, 0.8, 0, 5.25, 0.3);
  b.add('wall', new THREE.ExtrudeGeometry(arch(1.55, 2.7), { depth: 0.16, bevelEnabled: false, curveSegments: 20 }), pale, T(0, 0, 0.44));
  b.add('plain', new THREE.ExtrudeGeometry(arch(1.22, 2.6), { depth: 0.05, bevelEnabled: false, curveSegments: 20 }), '#4d2a18', T(0, 0, 0.6));
  b.box('plain', '#20110a', 0.05, 3.8, 0.03, 0, 1.9, 0.66);
  for (const s of [-1, 1]) for (const x of [0.35, 0.85]) for (const y of [0.6, 1.3, 2, 2.7]) b.add('metal', new THREE.SphereGeometry(0.05, 8, 6), '#c9a54a', T(s * x, y, 0.67));
  for (const s of [-1, 1]) {
    b.cylinder('wall', pale, 0.24, 0.2, 4.3, s * 2.05, 2.5, 0.62, 14);
    b.box('wall', stone, 0.66, 0.5, 0.66, s * 2.05, 0.25, 0.62);
    b.box('wall', pale, 0.58, 0.3, 0.58, s * 2.05, 4.75, 0.62);
  }
  // Balcón del coro, desde donde se canta en la fiesta.
  b.box('plain', '#5a3b26', 3.6, 0.14, 1.1, 0, 5.5, 0.6);
  for (let i = 0; i <= 18; i++) b.box('plain', '#2f7f62', 0.05, 0.8, 0.05, -1.75 + i * 0.1944, 5.97, 1.1);
  b.box('plain', '#2f7f62', 3.6, 0.08, 0.1, 0, 6.4, 1.1);
  for (const s of [-1, 1]) b.box('plain', '#2f7f62', 0.1, 2.3, 0.1, s * 1.75, 6.7, 1.1);
  b.box('plain', '#8a3d24', 4, 0.1, 1.5, 0, 7.9, 0.6);
  b.box('glow', '#ffb866', 1.3, 1.9, 0.05, 0, 6.6, 0.04, 0.8);
  b.box('plain', '#2f7f62', 0.07, 1.9, 0.06, 0, 6.6, 0.08);
  // Franjas pintadas bajo el alero, como en Andahuaylillas.
  const ink = ['#a8322a', '#d99a2c', '#2f5f8f'];
  for (let i = 0; i < 26; i++) {
    const x = -W / 2 + 0.2 + i * 0.4;
    if (Math.abs(x) < 2.2) continue;
    b.add('plain', new THREE.CircleGeometry(0.15, 4), ink[i % 3], T(x, H - 0.45, 0.02));
    b.box('plain', ink[0], 0.38, 0.05, 0.02, x, H - 0.72, 0.01);
    b.box('plain', ink[0], 0.38, 0.05, 0.02, x, H - 0.18, 0.01);
  }
  b.add('plain', new THREE.TorusGeometry(0.72, 0.09, 8, 28), '#8b8073', T(0, H + 1.5, 0.03));
  b.add('glow', new THREE.CircleGeometry(0.66, 8), '#ff9d47', T(0, H + 1.5, 0.03), 0.8);
  for (let i = 0; i < 4; i++) b.add('plain', new THREE.BoxGeometry(1.32, 0.05, 0.03), '#3a2a20', new THREE.Matrix4().makeRotationZ((i * Math.PI) / 4).setPosition(0, H + 1.5, 0.05));
  b.box('wall', stone, 0.5, 0.5, 0.5, 0, H + rise + 0.25, -0.1);
  b.box('metal', '#d8b45a', 0.1, 1.3, 0.1, 0, H + rise + 1.1, -0.1);
  b.box('metal', '#d8b45a', 0.75, 0.1, 0.1, 0, H + rise + 1.3, -0.1);
  for (const s of [-1, 1]) fairy.string(b.toWorld(s * (W / 2 + 0.8), H - 0.6, 0.85), b.toWorld(0, H + rise + 0.1, 0.85), FAIRY.calida, 0, 0.24);
  fairy.string(b.toWorld(-2.7, 5.35, 0.75), b.toWorld(2.7, 5.35, 0.75), FAIRY.calida, 0, 0.2);

  // Campanario de dos cuerpos, separado de la nave.
  b.within(T(-8.4, 0, -1.4), () => {
    for (let row = 0; row < 10; row++) for (const [dx, dz, along] of [[0, 1, 'x'], [1, 0, 'z'], [-1, 0, 'z']] as const) for (let u = -2; u < 1.95;) {
      const s = Math.min(range(r, 0.55, 1), 2 - u), c = pick(r, ['#8d8479', '#7f776d', '#988e80', '#756e66']), m = u + s / 2, y = 0.3 + row * 0.6;
      if (along === 'x') b.box('wall', c, s - 0.03, 0.57, 0.1, m, y, dz * 2.02);
      else b.box('wall', c, 0.1, 0.57, s - 0.03, dx * 2.02, y, m);
      u += s;
    }
    b.box('wall', '#6d665c', 4, 6, 4, 0, 3, 0);
    b.box('wall', pale, 4.4, 0.25, 4.4, 0, 6.1, 0);
    for (const [y, s] of [[6.2, 1], [9.4, 0.84]] as const) {
      const w = 3.7 * s;
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('wall', wall, w * 0.24, 2.7, w * 0.24, x * w * 0.38, y + 1.35, z * w * 0.38);
      b.box('wall', wall, w, 0.5, w, 0, y + 2.75, 0);
      b.box('wall', pale, w + 0.35, 0.18, w + 0.35, 0, y + 3.08, 0);
      b.box('plain', '#4a2f1a', w * 0.8, 0.12, 0.12, 0, y + 2.4, 0);
      const bell = new THREE.LatheGeometry([[0, 0.9], [0.18, 0.88], [0.3, 0.7], [0.36, 0.32], [0.52, 0.05], [0.56, 0]].map(([p, q]) => new THREE.Vector2(p * s, q * s)), 18);
      b.add('metal', bell, '#a8803a', T(0, y + 1.5, 0));
      b.add('glow', new THREE.SphereGeometry(0.1, 10, 8), '#ffb45e', T(0, y + 2.2, 0), 2.2);
      fairy.string(b.toWorld(-w / 2, y + 3.2, w / 2 + 0.2), b.toWorld(w / 2, y + 3.2, w / 2 + 0.2), FAIRY.calida, 0, 0.24);
      fairy.string(b.toWorld(w / 2 + 0.2, y + 3.2, w / 2), b.toWorld(w / 2 + 0.2, y + 3.2, -w / 2), FAIRY.calida, 0, 0.24);
    }
    b.add('plain', new THREE.ConeGeometry(2.6, 1.7, 4).rotateY(Math.PI / 4), '#8a3d24', T(0, 13.4, 0));
    b.box('metal', '#d8b45a', 0.09, 1, 0.09, 0, 14.6, 0);
    b.box('metal', '#d8b45a', 0.55, 0.09, 0.09, 0, 14.75, 0);
  });

  // Muro inca de nichos trapezoidales a la derecha, con una vela en cada uno.
  b.within(T(11.6, 0, 0.1), () => {
    const L = 11.4;
    b.box('wall', '#6d665c', L, 3.3, 1, 0, 1.65, -0.5);
    for (let row = 0; row < 6; row++) for (let x = -L / 2; x < L / 2 - 0.05;) {
      const s = Math.min(range(r, 0.6, 1.2), L / 2 - x), y = 0.28 + row * 0.55;
      b.box('wall', pick(r, ['#8d8479', '#7f776d', '#988e80', '#756e66']), s - 0.03, 0.52, 0.1, x + s / 2, y, 0.03 - row * 0.012);
      x += s;
    }
    for (let i = 0; i < 5; i++) {
      const x = -4.4 + i * 2.2;
      const hole = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.38, 1.35), new THREE.Vector2(-0.38, 1.35)]);
      const frame = new THREE.Shape([new THREE.Vector2(-0.66, -0.1), new THREE.Vector2(0.66, -0.1), new THREE.Vector2(0.5, 1.52), new THREE.Vector2(-0.5, 1.52)]);
      b.add('wall', new THREE.ShapeGeometry(frame), pale, T(x, 1.05, 0.09));
      b.add('plain', new THREE.ShapeGeometry(hole), '#1b1512', T(x, 1.05, 0.1));
      b.add('halo', new THREE.PlaneGeometry(0.9, 1.1), '#ff9a45', T(x, 1.5, 0.12), 0.5);
      b.cylinder('plain', '#efe3c8', 0.035, 0.035, 0.2, x, 1.17, 0.14, 8);
      b.add('glow', new THREE.SphereGeometry(0.032, 8, 6).scale(1, 1.8, 1), '#ffb45e', T(x, 1.33, 0.14), 3);
    }
  });
  k.solid(5.6, 17.4, FRONT - 1, FRONT + 0.4, 3.4);
}

/** Farol de hierro sobre pedestal de piedra. */
function lantern(k: Kit, x: number, z: number) {
  const { b } = k;
  b.box('wall', '#857d71', 0.6, 0.7, 0.6, x, 0.35, z);
  b.box('wall', '#a89b88', 0.7, 0.1, 0.7, x, 0.74, z);
  b.cylinder('metal', '#1c1a18', 0.06, 0.04, 2.7, x, 2.1, z, 10);
  b.add('metal', new THREE.ConeGeometry(0.3, 0.24, 4).rotateY(Math.PI / 4), '#1c1a18', T(x, 4.12, z));
  b.add('glow', new THREE.CylinderGeometry(0.19, 0.12, 0.42, 4).rotateY(Math.PI / 4), '#ffb868', T(x, 3.76, z), 1.8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.rod('metal', '#1c1a18', V(x + sx * 0.09, 3.54, z + sz * 0.09), V(x + sx * 0.14, 3.98, z + sz * 0.14), 0.012, 4);
  k.solid(x - 0.32, x + 0.32, z - 0.32, z + 0.32, 0.78);
  k.obstacles.box({ x0: x - 0.15, x1: x + 0.15, y0: 0.7, y1: 4.1, z0: z - 0.15, z1: z + 0.15 });
  k.bulb(x, 3.8, z, 0xffa45a, 66, 25, 2.4);
}

/** Pileta de piedra de dos tazas. */
function fountain(k: Kit, x: number, z: number) {
  const { b } = k;
  b.within(T(x, 0, z), () => {
    b.add('wall', new THREE.CylinderGeometry(2.3, 2.4, 0.18, 8), '#8d8479', T(0, 0.09, 0));
    b.add('wall', new THREE.CylinderGeometry(1.85, 1.8, 0.62, 8, 1, true), '#988e80', T(0, 0.46, 0));
    b.add('wall', new THREE.TorusGeometry(1.8, 0.12, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), '#a89b88', T(0, 0.78, 0));
    b.add('glass', new THREE.CircleGeometry(1.74, 24).rotateX(-Math.PI / 2), '#14323c', T(0, 0.62, 0));
    b.cylinder('wall', '#988e80', 0.32, 0.2, 1.2, 0, 1.1, 0, 12);
    for (const [y, s] of [[1.62, 0.85], [2.36, 0.45]]) {
      b.add('wall', new THREE.LatheGeometry([[0.1, 0], [0.5, 0.06], [0.95, 0.22], [1, 0.3], [0.9, 0.3], [0, 0.22]].map(([p, q]) => new THREE.Vector2(p * s, q)), 22), '#a89b88', T(0, y, 0));
      b.add('glass', new THREE.CircleGeometry(0.88 * s, 20).rotateX(-Math.PI / 2), '#14323c', T(0, y + 0.27, 0));
    }
    b.cylinder('wall', '#988e80', 0.14, 0.1, 0.6, 0, 2.1, 0, 10);
    b.cylinder('wall', '#a89b88', 0.09, 0.05, 0.5, 0, 2.8, 0, 10);
  });
  k.solid(x - 1.8, x + 1.8, z - 1.8, z + 1.8, 0.8);
  k.obstacles.box({ x0: x - 0.6, x1: x + 0.6, y0: 0.8, y1: 2.7, z0: z - 0.6, z1: z + 0.6 });
}

/** Maguey en su macetón de piedra. */
function maguey(k: Kit, x: number, z: number) {
  const { b, r } = k;
  b.cylinder('wall', '#857d71', 0.85, 0.95, 0.5, x, 0.25, z, 8);
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, lean = 0.25 + (i / 22) * 0.85, len = range(r, 1, 1.4);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, a, lean, 'YXZ')).setPosition(x, 0.5, z);
    b.add('plain', new THREE.ConeGeometry(0.1, len, 5).scale(1, 1, 0.4).rotateY(Math.PI / 2).translate(0, len / 2, 0), pick(r, ['#54745a', '#6a8a62', '#486a55']), m);
  }
  k.solid(x - 0.95, x + 0.95, z - 0.95, z + 0.95, 0.6);
}

export function createPueblo(): Place {
  const k = new Kit(87);
  const { b, r, fairy, group, solids, obstacles } = k;

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIDE * 2 + 4, BACK - FRONT + 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cobble(), roughness: 0.92, color: 0x8d857a }));
  const uv = ground.geometry.attributes.uv, gp = ground.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, gp.getX(i) * 1.3, gp.getZ(i) * 1.3);
  ground.receiveShadow = true;
  group.add(ground);

  b.within(T(0, 0, FRONT), () => church(k));
  for (let i = 0; i < 3; i++) b.box('walk', '#8f8678', 12 - i * 1.4, 0.14, 2.8 - i * 0.75, 0, 0.07 + i * 0.14, FRONT + 1.4 - i * 0.37);
  obstacles.box({ x0: -5.2, x1: 5.2, y0: 0, y1: 8.4, z0: FRONT - 20, z1: FRONT + 0.3 });
  obstacles.box({ x0: -2.6, x1: 2.6, y0: 8.4, y1: 10.4, z0: FRONT - 20, z1: FRONT + 0.3 });
  obstacles.box({ x0: -10.4, x1: -6.4, y0: 0, y1: 13, z0: FRONT - 3.4, z1: FRONT + 0.6 });
  b.within(T(-15, 0, FRONT - 1), () => casona(k, 5.6, 2));
  obstacles.box({ x0: -18, x1: -12, y0: 0, y1: 6, z0: FRONT - 9, z1: FRONT - 1 });
  for (const s of [-1, 1]) wing(k, s, FRONT + 0.6, BACK);
  for (let x = -SIDE - 7; x < SIDE + 5;) {
    const w = range(r, 6.6, 8.6), cx = x + w / 2, floors = r() < 0.5 ? 2 : 1;
    b.within(T(cx, 0, BACK, Math.PI), () => {
      const h = casona(k, w, floors);
      obstacles.box({ x0: x, x1: x + w, y0: 0, y1: h, z0: BACK, z1: BACK + 8 });
    });
    x += w + 0.04;
  }

  for (const x of [-7.4, 7.4]) for (const z of [-13.4, 8]) lantern(k, x, z);
  k.bulb(0, 5.2, FRONT + 5, 0xffb46a, 130, 28, 0);
  fountain(k, POOL.x, POOL.z);
  stall(k, 13.4, 4.4, -Math.PI / 2);
  stall(k, 13.4, 8.4, -Math.PI / 2);
  for (const [x, z] of [[-13.6, 14.6], [13.6, 14.6], [-13.6, -14.6], [13.6, -15.6]]) maguey(k, x, z);
  // Bancas de piedra junto a la pileta.
  for (const [x, z, sx, sz] of [[POOL.x, 1.2, 1.9, 0.44], [POOL.x - 3.4, POOL.z, 0.44, 1.9], [-13.8, 5.4, 0.44, 1.9]]) {
    b.box('wall', '#857d71', sx * 0.86, 0.4, sz * 0.86, x, 0.2, z);
    b.box('wall', '#a89b88', sx, 0.1, sz, x, 0.45, z);
    k.solid(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, 0.5);
  }
  // Banderines rojos y blancos de balcón a balcón.
  const flags = ['#c8202c', '#f2ece0', '#c8202c', '#f0b93a'];
  for (const [z, y] of [[4.6, 5.3], [9.2, 5.5], [13.8, 5.3], [17.6, 5.4]]) k.papel(V(-SIDE + 0.9, y, z), V(SIDE - 0.9, y, z + 0.7), 1, flags);
  for (const [a, c] of [[-7.4, -13.4], [7.4, -13.4]]) k.lights(V(a, 4.2, c), V(Math.sign(a) * (SIDE - 0.9), 5, c + 4), FAIRY.calida, 0.5);

  // Tablado de la banda
  const band = createBand(r);
  band.group.position.set(BAND.x, 0.26, BAND.z);
  band.group.rotation.y = BAND.yaw;
  group.add(band.group);
  b.within(T(BAND.x, 0, BAND.z, BAND.yaw), () => {
    b.box('plain', '#6b4a30', 5, 0.24, 3.4, 0, 0.12, 0.1);
    for (let i = 0; i < 12; i++) b.box('plain', i % 2 ? '#8a6342' : '#7a5538', 0.4, 0.03, 3.4, -2.3 + i * 0.418, 0.25, 0.1);
    b.box('plain', '#5a3b26', 4.7, RISER, 1.2, 0, 0.26 + RISER / 2, -0.7);
    b.box('plain', '#c2203a', 4.7, 0.1, 0.03, 0, 0.26 + RISER - 0.05, -0.08);
    for (const s of [-1, 1]) {
      for (const z of [-1.5, 1.7]) b.cylinder('plain', '#5e3b22', 0.06, 0.05, 3.3, s * 2.4, 1.65, z, 8);
      fairy.string(b.toWorld(s * 2.4, 3.2, -1.5), b.toWorld(s * 2.4, 3.2, 1.7), FAIRY.calida, 0.12, 0.2);
    }
    for (const z of [-1.5, 1.7]) fairy.string(b.toWorld(-2.4, 3.2, z), b.toWorld(2.4, 3.2, z), FAIRY.fiesta, 0.25, 0.2);
    b.add('glow', new THREE.SphereGeometry(0.09, 10, 8), '#ffd08a', T(0, 2.95, 0.1), 2.4);
    b.rod('plain', '#222', V(-2.4, 3.2, 0.1), V(2.4, 3.2, 0.1), 0.012, 4);
  });
  solids.push({ x0: BAND.x - 2.9, x1: BAND.x + 2.5, z0: BAND.z - 2.6, z1: BAND.z + 2.8 });
  obstacles.box({ x0: BAND.x - 2, x1: BAND.x + 2, y0: 0, y1: 1.9, z0: BAND.z - 1.8, z1: BAND.z + 1.8 });

  // Cerros con andenes y, detrás, los nevados.
  const bump = (a: number, at: number, w: number) => Math.exp(-((Math.atan2(Math.sin(a - at), Math.cos(a - at)) / w) ** 2));
  const near = createHills(5, { near: 104, far: 205, from: -Math.PI, to: Math.PI, y: -0.4, grass: '#4c5a3a', rock: '#6a5a48', steps: 17, peak: (a) => 30 + 8 * Math.sin(a * 3 + 1) + 6 * Math.sin(a * 7) });
  const snowy = createHills(12, {
    near: 200, far: 345, from: -Math.PI, to: Math.PI, y: -2, grass: '#4d4a44', rock: '#6b6660', snow: 66,
    peak: (a) => 52 + 78 * bump(a, -0.62, 0.17) + 56 * bump(a, -0.28, 0.12) + 92 * bump(a, 0.52, 0.2) + 48 * bump(a, 0.95, 0.16) + 60 * bump(a, -1.35, 0.22) + 66 * bump(a, 1.75, 0.25) + 70 * bump(a, 2.9, 0.3),
  });
  group.add(near.mesh, snowy.mesh);
  // Casitas prendidas en la falda.
  for (let i = 0; i < 190; i++) {
    const p = near.at(r() * Math.PI * 2, 0.04 + r() ** 2 * 0.34);
    fairy.bulb(p.setY(p.y + 1.4), pick(r, [[1, 0.62, 0.26], [1, 0.72, 0.4], [0.85, 0.9, 1]]));
  }

  const far = 60;
  solids.push(
    { x0: -far, x1: -SIDE + 0.4, z0: -far, z1: far }, { x0: SIDE - 0.4, x1: far, z0: -far, z1: far },
    { x0: -far, x1: far, z0: -far, z1: FRONT + 2.8 }, { x0: -far, x1: far, z0: BACK - 0.4, z1: far },
  );

  let since: number | null = null, music: LoopHandle | null = null, round = -1, ending = false;
  /** Con cuál empiezan; cambia en cada visita para no oír siempre el mismo. */
  let first = 0;
  const hush = () => {
    music?.stop();
    music = null;
  };
  return k.finish({
    id: 'pueblo',
    town: createTown(87, [{ x0: -SIDE - 9, x1: SIDE + 9, z0: FRONT - 21, z1: BACK + 9 }], { x0: -112, x1: 112, z0: -112, z1: 112 }, 0, { walls: LIME, roofs: ['#8a3d24', '#96452a', '#7d3620'], tanks: false }),
    cars: [],
    height: () => 0,
    spawn: { x: 0.4, z: 11.5, yaw: 0 },
    cover: { x: 2.6, y: 1.8, z: 14.5, yaw: 0.1, pitch: 0.24 },
    homes: [
      [-6.4, 4.2, false], [-5.6, 5.2, true], [-7.4, 5.4, false], [-9.6, 4.6, false], [5.8, 5.6, false], [6.6, 6.6, true], [11.8, 4.2, false], [11.8, 6, false], [11.6, 8.4, true],
      [-8.6, 10.6, false], [-7.8, 11.6, true], [9, 11.4, false], [9.8, 10.6, false], [-3.4, -17.2, false], [-2.4, -17.6, true], [3.6, -17.4, false], [2.2, 17, false], [1.4, 17.6, true],
    ],
    dogs: [[-4.8, 9.4], [10.4, 1.9]],
    spots: [[-2.6, 3.6], [2.8, 3], [-3.6, -4.8], [4, -4.6], [0.4, -1], [-3, 14.6], [4.4, 14]],
    standing: [{ type: 'castillon', x: -4.4, z: -10.6, yaw: 0.12 }, { type: 'castillon', x: 4.6, z: -10.6, yaw: -0.12 }],
    floor: 0.03,
    puddles: { x0: -SIDE + 0.1, x1: SIDE - 0.1, z0: FRONT + 0.3, z1: BACK },
    sea: null,
    hills: true,
    beds: [['crickets', 0.006]],
    echo: 1.05,
    bell: { x: -8.4, y: 9, z: FRONT - 1.4 },
    update(time) {
      const t = since === null ? null : turn(time - since, first);
      band.update(t && t.beat, time, t !== null && CAROLS[t.carol].meter === 3);
    },
    tick(show: Show) {
      const { audio, now } = show;
      since ??= now + 2;
      const t = turn(now - since, first), at = { x: BAND.x, y: 1.8, z: BAND.z };
      // El que sigue se prepara desde antes, para que entre a tiempo.
      const ready = audio.ready(`banda-${t.carol}`);
      if (ready) audio.ready(`banda-${t.next}`);
      if (t.beat === null) {
        // Se acabó la pieza: la gente aplaude.
        if (ending) {
          ending = false;
          for (const [x, z] of [[-6.4, 4.6], [8, 6]]) show.timeline.at(now + rnd(0.1, 0.5), () => audio.play('clap', { x, y: 1.5, z }, { gain: 0.6, reach: 14, echo: 0.35 }));
        }
        hush();
        return;
      }
      ending = true;
      if (t.round !== round && ready) {
        hush();
        // Si llegó tarde a la cita, entra en el compás en que van los músicos.
        music = audio.loop(`banda-${t.carol}`, at, 0.62, 1, 13, 0, t.at);
        round = t.round;
      }
      // Con canción puesta en el show, la banda se calla para no encimarse.
      music?.level(audio.playing ? 0 : 1);
    },
    leave() {
      hush();
      first++;
      since = null;
      round = -1;
      ending = false;
    },
  });
}
