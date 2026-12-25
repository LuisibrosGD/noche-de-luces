import * as THREE from 'three';
import { Obstacles } from '../core/obstacles';
import { pick, range, seeded, type Rng } from '../core/random';
import type { RGB } from '../engine/sparks';
import { Batch } from './batch';
import { FAIRY, FairyLights } from './fairyLights';
import { asphalt, concrete, pool, stucco } from './textures';

export const ROAD = 4.6;
const CURB = 7.4;
const END = 34;
const WALK_H = 0.15;

export interface Box { x0: number; x1: number; z0: number; z1: number }
export interface Street {
  group: THREE.Group;
  solids: Box[];
  obstacles: Obstacles;
  cars: { x: number; z: number; yaw: number }[];
  height(x: number, z: number): number;
  update(time: number, scale: number): void;
}

const T = (x: number, y: number, z: number, ry = 0) =>
  new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const WALLS = ['#c8643c', '#3f8f8a', '#d9a13b', '#c97a86', '#d8cdb4', '#6f8f5a', '#5b7fa8', '#b8503f', '#e0b98a'];
const DOORS = ['#5a2f1c', '#234a3a', '#6b1f1f', '#2b3550', '#6b4a2a'];

/** Casa con el frente hacia +z y el origen al centro de la fachada, a ras de piso. Devuelve su altura. */
function house(b: Batch, fairy: FairyLights, r: Rng, w: number, floors: number, wall: string) {
  const fh = 3.05;
  const h = floors * fh + 0.25;
  const depth = 9;
  const trim = new THREE.Color(wall).lerp(new THREE.Color('#fff4e0'), 0.65);
  const door = pick(r, DOORS);
  b.box('wall', wall, w, h, depth, 0, h / 2, -depth / 2);
  b.box('wall', new THREE.Color(wall).multiplyScalar(0.45), w + 0.04, 0.75, 0.1, 0, 0.375, 0.02);

  const gable = floors === 1 && r() < 0.55;
  if (gable) {
    const rise = 1.5;
    const over = 0.45;
    const slope = Math.atan2(rise, depth / 2 + over);
    const len = Math.hypot(rise, depth / 2 + over);
    for (const s of [1, -1]) {
      const m = new THREE.Matrix4().makeRotationX(s * slope)
        .setPosition(0, h + rise / 2 - 0.02, -depth / 2 + (s * (depth / 2 + over)) / 2);
      b.add('plain', new THREE.BoxGeometry(w + 0.4, 0.12, len), '#8a3d24', m);
      // Lomos de teja: dan relieve al techo cuando lo barre la luz de un estallido.
      for (let x = -w / 2; x <= w / 2; x += 0.34) {
        const ridge = new THREE.CylinderGeometry(0.09, 0.09, len, 6, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
        ridge.rotateZ(Math.PI / 2);
        b.add('plain', ridge.translate(x, 0.06, 0), '#a04a2c', m);
      }
    }
    const tri = new THREE.Shape([new THREE.Vector2(-depth / 2, 0), new THREE.Vector2(depth / 2, 0), new THREE.Vector2(0, rise)]);
    b.add('wall', new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }), wall,
      new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-w / 2, h, -depth / 2));
  } else {
    b.box('wall', trim, w + 0.24, 0.22, 0.34, 0, h - 0.02, 0.08);
    b.box('wall', wall, w, 0.75, 0.2, 0, h + 0.4, -0.1);
    b.box('wall', trim, w + 0.1, 0.09, 0.3, 0, h + 0.8, -0.1);
    if (r() < 0.75) {
      const x = range(r, -w / 3, w / 3);
      b.cylinder('plain', '#17181c', 0.62, 0.62, 1.25, x, h + 1.15, -4, 18);
      b.cylinder('plain', '#17181c', 0.62, 0.25, 0.28, x, h + 1.9, -4, 18);
      b.box('plain', '#777', 1.5, 0.5, 1.5, x, h + 0.25, -4);
    }
    if (r() < 0.6) {
      const x = range(r, -w / 3, w / 3);
      b.rod('plain', '#8a8a8a', V(x, h, -2.4), V(x, h + 2.9, -2.4), 0.02);
      for (let i = 0; i < 4; i++) b.rod('plain', '#8a8a8a', V(x - 0.45 + i * 0.08, h + 2.2 + i * 0.2, -2.4), V(x + 0.45 - i * 0.08, h + 2.2 + i * 0.2, -2.4), 0.012);
    }
  }

  const colors = pick(r, Object.values(FAIRY)) as RGB[];
  const eaveY = h - (gable ? 0.12 : 0.14);
  const eaveZ = gable ? 0.5 : 0.28;
  const bays = 3;
  for (let i = 0; i < bays; i++) {
    const x0 = -w / 2 + (w * i) / bays;
    fairy.string(b.toWorld(x0, eaveY, eaveZ), b.toWorld(x0 + w / bays, eaveY, eaveZ), colors, 0.22);
  }

  const side = r() < 0.5 ? -1 : 1;
  const doorX = side * w * 0.27;
  // Puerta con marco, tablero, chapa, corona y foco.
  b.box('wall', trim, 1.36, 2.4, 0.12, doorX, 1.2, 0.04);
  b.box('plain', door, 1.06, 2.2, 0.08, doorX, 1.12, 0.09);
  for (const y of [0.62, 1.62]) for (const x of [-0.25, 0.25]) {
    b.box('plain', new THREE.Color(door).multiplyScalar(1.5), 0.36, 0.72, 0.03, doorX + x, y, 0.14);
  }
  b.add('plain', new THREE.SphereGeometry(0.04, 8, 6), '#c9a54a', T(doorX + 0.43, 1.1, 0.17));
  b.box('wall', '#8d8880', 1.7, 0.16, 0.6, doorX, 0.08, 0.3);
  b.add('plain', new THREE.TorusGeometry(0.2, 0.065, 8, 20), '#1f5a2c', T(doorX, 1.72, 0.2));
  b.add('plain', new THREE.SphereGeometry(0.055, 8, 6), '#c01818', T(doorX, 1.53, 0.26));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    fairy.bulb(b.toWorld(doorX + Math.cos(a) * 0.2, 1.72 + Math.sin(a) * 0.2, 0.28), pick(r, FAIRY.navidad));
  }
  b.cylinder('plain', '#222', 0.05, 0.09, 0.12, doorX, 2.62, 0.16);
  b.add('glow', new THREE.SphereGeometry(0.07, 10, 8), '#ffb45e', T(doorX, 2.53, 0.16), 2.6);
  b.add('halo', new THREE.PlaneGeometry(3.2, 3.2), '#ff9a45', T(doorX, 2.3, 0.115), 0.24);

  const window_ = (x: number, y: number, ww: number, wh: number) => {
    b.box('wall', trim, ww + 0.26, wh + 0.26, 0.1, x, y, 0.03);
    const lit = r() < 0.68;
    if (lit) {
      const warm = pick(r, ['#ff9d47', '#ffb866', '#ffd59a', '#7fa8ff']);
      b.box('glow', warm, ww, wh, 0.04, x, y, 0.075, warm === '#7fa8ff' ? 0.3 : range(r, 0.4, 0.75));
      // Cortinas a contraluz.
      for (const s of [-1, 1]) b.box('glow', '#7a2f1c', ww * 0.24, wh, 0.02, x + s * ww * 0.38, y, 0.1, 0.35);
      b.add('halo', new THREE.PlaneGeometry(ww + 1.6, wh + 1.6), warm, T(x, y, 0.092), 0.07);
    } else {
      b.box('glass', '#0b1018', ww, wh, 0.04, x, y, 0.075);
    }
    b.box('plain', '#e9e0d0', 0.05, wh, 0.05, x, y, 0.11);
    b.box('plain', '#e9e0d0', ww, 0.05, 0.05, x, y + wh * 0.12, 0.11);
    b.box('wall', trim, ww + 0.4, 0.09, 0.26, x, y - wh / 2 - 0.13, 0.12);
    if (y < 3) {
      for (let k = 0; k <= 7; k++) {
        const gx = x - ww / 2 + (ww * k) / 7;
        b.rod('metal', '#14140f', V(gx, y - wh / 2 - 0.05, 0.2), V(gx, y + wh / 2 + 0.05, 0.2), 0.012, 5);
      }
      for (const gy of [-0.45, 0.45]) b.box('metal', '#14140f', ww + 0.1, 0.03, 0.03, x, y + wh * gy, 0.2);
    }
    if (r() < 0.55) {
      const c = pick(r, Object.values(FAIRY)) as RGB[];
      const x0 = x - ww / 2 - 0.13, x1 = x + ww / 2 + 0.13, y0 = y - wh / 2 - 0.1, y1 = y + wh / 2 + 0.13;
      fairy.string(b.toWorld(x0, y0, 0.24), b.toWorld(x0, y1, 0.24), c, 0, 0.16);
      fairy.string(b.toWorld(x0, y1, 0.24), b.toWorld(x1, y1, 0.24), c, 0, 0.16);
      fairy.string(b.toWorld(x1, y1, 0.24), b.toWorld(x1, y0, 0.24), c, 0, 0.16);
    }
  };
  window_(-side * w * 0.2, 1.6, Math.min(2.1, w * 0.26), 1.35);
  for (let f = 1; f < floors; f++) {
    const y = f * fh + 1.65;
    if (f === 1 && r() < 0.6) {
      b.box('wall', trim, 3, 0.16, 1.05, doorX * 0.9, y - 1.42, 0.52);
      b.box('glow', '#ffb866', 1.3, 2.05, 0.04, doorX * 0.9, y - 0.32, 0.03, 0.5);
      b.box('plain', '#e9e0d0', 0.06, 2.05, 0.05, doorX * 0.9, y - 0.32, 0.06);
      const x0 = doorX * 0.9 - 1.45, x1 = doorX * 0.9 + 1.45;
      for (let k = 0; k <= 16; k++) {
        const gx = x0 + ((x1 - x0) * k) / 16;
        b.rod('metal', '#14140f', V(gx, y - 1.34, 1), V(gx, y - 0.4, 1), 0.012, 5);
      }
      b.box('metal', '#14140f', 2.95, 0.05, 0.05, doorX * 0.9, y - 0.4, 1);
      for (const gx of [x0, x1]) b.box('metal', '#14140f', 0.05, 0.05, 1, gx, y - 0.4, 0.5);
      fairy.string(b.toWorld(x0, y - 0.4, 1.04), b.toWorld(x1, y - 0.4, 1.04), colors, 0.3, 0.16);
    } else {
      window_(doorX, y, 1.5, 1.35);
    }
    window_(-side * w * 0.2, y, 1.5, 1.35);
  }

  // Macetas junto a la puerta.
  for (const dx of [-1.05, 1.05]) {
    if (r() < 0.35) continue;
    b.cylinder('plain', '#9a4a2a', 0.15, 0.21, 0.36, doorX + dx, 0.18, 0.32, 12);
    for (let i = 0; i < 12; i++) {
      const a = r() * 7;
      const s = range(r, 0.1, 0.34);
      b.add('plain', new THREE.ConeGeometry(0.035, 0.55, 4), pick(r, ['#2f6a34', '#3f7d3a', '#24542b']),
        T(doorX + dx, 0.55, 0.32).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * s * 2, 0, Math.cos(a) * s * 2))));
    }
  }
  return h + (gable ? 0.8 : 0.85);
}

function lamp(b: Batch, side: number) {
  b.cylinder('metal', '#33383a', 0.09, 0.055, 5.6, 0, 2.8, 0, 10);
  b.cylinder('metal', '#33383a', 0.17, 0.12, 0.4, 0, 0.2, 0, 10);
  b.rod('metal', '#33383a', V(0, 5.5, 0), V(-side * 1.35, 5.85, 0), 0.04);
  b.box('metal', '#33383a', 0.62, 0.12, 0.24, -side * 1.5, 5.86, 0);
  b.box('glow', '#ffa64d', 0.48, 0.05, 0.18, -side * 1.5, 5.79, 0, 4);
}

function car(b: Batch, color: string) {
  const body = new THREE.Shape();
  body.moveTo(-2.05, 0.32);
  body.lineTo(2.05, 0.32);
  body.quadraticCurveTo(2.14, 0.6, 2.02, 0.82);
  body.lineTo(1.1, 0.93);
  body.lineTo(-1.75, 0.95);
  body.quadraticCurveTo(-2.12, 0.92, -2.12, 0.6);
  const cabin = new THREE.Shape();
  cabin.moveTo(1.08, 0.92);
  cabin.quadraticCurveTo(0.55, 1.4, 0.32, 1.42);
  cabin.lineTo(-0.95, 1.42);
  cabin.quadraticCurveTo(-1.35, 1.38, -1.62, 0.92);
  const bevel = { bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 8 };
  b.add('paint', new THREE.ExtrudeGeometry(body, { depth: 1.52, ...bevel }), color, T(0, 0, -0.76));
  b.add('glass', new THREE.ExtrudeGeometry(cabin, { depth: 1.26, ...bevel }), '#0a0e14', T(0, 0, -0.63));
  b.box('paint', color, 1.35, 0.05, 1.32, -0.32, 1.475, 0);
  for (const z of [-0.72, 0.72]) {
    for (const x of [-0.35, 0.5]) b.rod('paint', color, V(x + 0.08, 0.95, z * 0.99), V(x - 0.08, 1.45, z * 0.92), 0.035);
    for (const x of [-1.3, 1.3]) {
      const wheel = new THREE.CylinderGeometry(0.33, 0.33, 0.2, 20).rotateX(Math.PI / 2);
      b.add('plain', wheel, '#0c0c0d', T(x, 0.33, z * 1.06));
      b.add('metal', new THREE.CylinderGeometry(0.19, 0.19, 0.22, 10).rotateX(Math.PI / 2), '#9a9ea3', T(x, 0.33, z * 1.07));
    }
    b.box('glass', '#d8dde2', 0.06, 0.15, 0.36, 2.09, 0.68, z * 0.72);
    b.box('plain', '#7a0d0d', 0.06, 0.15, 0.34, -2.14, 0.76, z * 0.74);
  }
  b.box('plain', '#e6e0c8', 0.03, 0.13, 0.42, 2.17, 0.46, 0);
}

function tree(b: Batch, fairy: FairyLights, r: Rng, lights: RGB[]) {
  const top = range(r, 2.5, 3);
  b.cylinder('plain', '#3a2a1e', 0.15, 0.09, top, 0, top / 2, 0, 8);
  for (let i = 0; i < 9; i++) {
    const a = r() * 7;
    const d = range(r, 0, 0.95);
    const g = new THREE.IcosahedronGeometry(range(r, 0.55, 0.95), 2);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const s = 1 + 0.16 * Math.sin(p.getX(k) * 9 + i) * Math.cos(p.getY(k) * 11) * Math.sin(p.getZ(k) * 10);
      p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.85, p.getZ(k) * s);
    }
    // Las normales redondas originales suavizan la copa; recalcularlas la volvería de facetas.
    b.add('plain', g, pick(r, ['#1d3d22', '#25492a', '#2d5530']), T(Math.cos(a) * d, top + range(r, 0.1, 1.2), Math.sin(a) * d));
  }
  for (let i = 0; i < 60; i++) {
    const a = i * 0.55;
    fairy.bulb(b.toWorld(Math.cos(a) * 0.17, 0.25 + (i / 60) * (top - 0.4), Math.sin(a) * 0.17), lights[i % lights.length], (i % 4) / 4);
  }
}

function christmasTree(b: Batch, fairy: FairyLights, r: Rng) {
  b.cylinder('wall', '#a59a8a', 2.1, 2, 0.4, 0, 0.2, 0, 24);
  b.cylinder('plain', '#3a2a1e', 0.22, 0.18, 1.2, 0, 0.9, 0, 10);
  const H = 6.4;
  const radius = (y: number) => 1.95 * (1 - y / H) + 0.05;
  for (let i = 0; i < 9; i++) {
    const y = (i / 9) * H * 0.93;
    const g = new THREE.ConeGeometry(radius(y) * 1.1, 1.35, 26, 1, true);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) p.setY(k, p.getY(k) - (k % 2) * 0.16);
    g.computeVertexNormals();
    b.add('plain', g, i % 2 ? '#1c4a27' : '#173f22', T(0, 1.75 + y, 0));
  }
  const all: RGB[] = [...FAIRY.fiesta, ...FAIRY.calida];
  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * H;
    const a = i * 0.31;
    const d = radius(y) * 1.07 + 0.06;
    fairy.bulb(b.toWorld(Math.cos(a) * d, 1.2 + y, Math.sin(a) * d), all[i % all.length], (i % 4) / 4);
  }
  for (let i = 0; i < 46; i++) {
    const y = range(r, 0.1, H * 0.85);
    const a = r() * 7;
    b.add('paint', new THREE.SphereGeometry(0.1, 10, 8), pick(r, ['#c4161c', '#d9a521', '#c9ccd4']),
      T(Math.cos(a) * radius(y) * 1.1, 1.22 + y, Math.sin(a) * radius(y) * 1.1));
  }
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const d = i % 2 ? 0.17 : 0.42;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
  }
  b.add('glow', new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: false }), '#ffd36b', T(0, 1.4 + H, -0.04), 2.4);
  const gifts = ['#b3202a', '#1f6b45', '#d8b04a', '#3a56a8'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = range(r, 0.28, 0.5);
    b.within(T(Math.cos(a) * 1.35, 0.4, Math.sin(a) * 1.35, r() * 3), () => {
      b.box('plain', gifts[i % 4], s, s * 0.8, s, 0, s * 0.4, 0);
      b.box('plain', '#efe3bd', s + 0.01, s * 0.81, 0.06, 0, s * 0.4, 0);
      b.box('plain', '#efe3bd', 0.06, s * 0.81, s + 0.01, 0, s * 0.4, 0);
    });
  }
}

export function createStreet(): Street {
  const r = seeded(24);
  const b = new Batch();
  const fairy = new FairyLights(r);
  const group = new THREE.Group();
  const solids: Box[] = [];
  const obstacles = new Obstacles();
  const cable = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
    const at = (t: number) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t);
    for (let i = 0; i < 8; i++) obstacles.cable(at(i / 8), at((i + 1) / 8), 0.12);
  };
  for (const s of [-1, 1]) {
    obstacles.box({ x0: Math.min(s * ROAD, s * CURB), x1: Math.max(s * ROAD, s * CURB), y0: -1, y1: WALK_H, z0: -46, z1: 46 });
  }

  // Calle y banquetas
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(CURB * 2, 100).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: asphalt(), roughness: 0.86, color: 0x9a9aa2 }),
  );
  const uv = road.geometry.attributes.uv;
  const rp = road.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, rp.getX(i), rp.getZ(i));
  road.receiveShadow = true;
  group.add(road);
  for (const s of [-1, 1]) {
    b.box('walk', '#b9b4aa', CURB - ROAD, WALK_H, 92, (s * (CURB + ROAD)) / 2, WALK_H / 2, 0);
    b.box('wall', '#8f8a82', 0.16, WALK_H + 0.012, 92, s * (ROAD + 0.08), (WALK_H + 0.012) / 2, 0);
  }
  for (let z = -30; z < 40; z += 5) b.box('plain', '#b5ab86', 0.1, 0.006, 1.9, 0, 0.004, z);

  // Casas a los lados y cerrando los extremos
  let last = -1;
  const wallColor = () => {
    let i: number;
    do i = Math.floor(r() * WALLS.length); while (i === last);
    last = i;
    return WALLS[i];
  };
  for (const s of [-1, 1]) {
    let z = -43;
    while (z < 40) {
      const w = range(r, 7.4, 9.6);
      b.within(T(s * CURB, WALK_H, z + w / 2, (-s * Math.PI) / 2), () => {
        const top = house(b, fairy, r, w, r() < 0.42 ? 2 : 1, wallColor());
        obstacles.box({ x0: Math.min(s * CURB, s * 17), x1: Math.max(s * CURB, s * 17), y0: 0, y1: WALK_H + top, z0: z, z1: z + w + 0.05 });
      });
      z += w + 0.05;
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [-4.2, 4.2]) {
      b.within(T(x, 0, s * 44, s < 0 ? 0 : Math.PI), () => {
        const top = house(b, fairy, r, 8.35, x * s > 0 ? 2 : 1, wallColor());
        obstacles.box({ x0: x - 4.2, x1: x + 4.2, y0: 0, y1: top, z0: Math.min(s * 44, s * 53), z1: Math.max(s * 44, s * 53) });
      });
    }
  }

  // Faroles, cables y series cruzando la calle
  const poolMap = pool();
  const lampSpots: [number, number][] = [[-1, -24], [1, -8], [-1, 8], [1, 24]];
  for (const [s, z] of lampSpots) {
    const x = s * (ROAD + 0.45);
    b.within(T(x, WALK_H, z), () => lamp(b, s));
    solids.push({ x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12 });
    obstacles.box({ x0: x - 0.08, x1: x + 0.08, y0: 0, y1: 5.7, z0: z - 0.08, z1: z + 0.08 });
    const lx = x - s * 1.5;
    const spot = new THREE.PointLight(0xffa45a, 95, 26, 1.8);
    spot.position.set(lx, 5.6, z);
    group.add(spot);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: poolMap, color: 0xff9a45, blending: THREE.AdditiveBlending, opacity: 0.3, depthWrite: false, transparent: true,
    }));
    halo.scale.setScalar(3);
    halo.position.set(lx, 5.8, z);
    group.add(halo);
  }
  for (let i = 0; i < lampSpots.length - 1; i++) {
    const [s0, z0] = lampSpots[i];
    const [s1, z1] = lampSpots[i + 1];
    cable(V(s0 * (ROAD + 0.45), 5.5, z0), V(s1 * (ROAD + 0.45), 5.5, z1), 0.9);
    fairy.string(V(s0 * (ROAD + 0.45), 5.5, z0), V(s1 * (ROAD + 0.45), 5.5, z1), i % 2 ? FAIRY.fiesta : FAIRY.calida, 0.9, 0.34);
  }

  // Autos, árboles y el gran árbol del fondo
  const cars: [number, number, string][] = [[-3.55, -17, '#8e1b1b'], [3.55, 2.5, '#23456e'], [-3.55, 20, '#c9c4b8']];
  for (const [x, z, color] of cars) {
    b.within(T(x, 0, z, x > 0 ? Math.PI / 2 : -Math.PI / 2), () => car(b, color));
    solids.push({ x0: x - 0.95, x1: x + 0.95, z0: z - 2.25, z1: z + 2.25 });
    obstacles.box({ x0: x - 0.84, x1: x + 0.84, y0: 0, y1: 0.95, z0: z - 2.15, z1: z + 2.15 });
    obstacles.box({ x0: x - 0.7, x1: x + 0.7, y0: 0.9, y1: 1.5, z0: z - 1.2, z1: z + 1.2 });
  }
  for (const [s, z] of [[1, -20], [-1, -9], [1, 13], [-1, 27]] as const) {
    const x = s * (ROAD + 0.75);
    b.within(T(x, WALK_H, z), () => tree(b, fairy, r, pick(r, [FAIRY.calida, FAIRY.hielo, FAIRY.navidad])));
    solids.push({ x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2 });
    obstacles.box({ x0: x - 0.12, x1: x + 0.12, y0: 0, y1: 2.6, z0: z - 0.12, z1: z + 0.12 });
    obstacles.sphere({ x, y: 3.5, z, r: 1.25 });
  }
  b.within(T(0, 0, -36), () => christmasTree(b, fairy, r));
  solids.push({ x0: -2.1, x1: 2.1, z0: -38.1, z1: -33.9 });
  obstacles.box({ x0: -1.9, x1: 1.9, y0: 0, y1: 0.4, z0: -37.9, z1: -34.1 });
  for (const [y, rad] of [[2.1, 1.65], [3.5, 1.25], [4.9, 0.85], [6.2, 0.5], [7.2, 0.3]]) obstacles.sphere({ x: 0, y, z: -36, r: rad });
  const treeLight = new THREE.PointLight(0xffb070, 45, 20, 1.8);
  treeLight.position.set(0, 3.2, -32.8);
  group.add(treeLight);

  // Límites
  const far = 60;
  solids.push(
    { x0: -far, x1: -CURB + 0.35, z0: -far, z1: far }, { x0: CURB - 0.35, x1: far, z0: -far, z1: far },
    { x0: -far, x1: far, z0: -far, z1: -43.6 }, { x0: -far, x1: far, z0: END, z1: far },
  );

  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  const dim = new THREE.Color(0.62, 0.62, 0.62);
  group.add(b.build({
    wall: std({ map: stucco(), roughness: 0.95, color: dim }),
    walk: std({ map: concrete(), roughness: 0.92, color: dim }),
    plain: std({ roughness: 0.8, color: dim, side: THREE.DoubleSide }),
    metal: std({ roughness: 0.5, metalness: 0.5 }),
    paint: std({ roughness: 0.42, metalness: 0.1, color: dim }),
    glass: std({ roughness: 0.38, metalness: 0 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    halo: new THREE.MeshBasicMaterial(), // se sustituye abajo
  }));
  // Los halos necesitan coordenadas de textura propias, de 0 a 1 en cada plano.
  for (const m of group.children[group.children.length - 1].children as THREE.Mesh[]) {
    if (!(m.material instanceof THREE.MeshBasicMaterial) || m.material.vertexColors) continue;
    const t = m.geometry.attributes.uv;
    const corner = [[0, 1], [0, 0], [1, 1], [0, 0], [1, 0], [1, 1]];
    for (let i = 0; i < t.count; i++) t.setXY(i, corner[i % 6][0], corner[i % 6][1]);
    m.material = new THREE.MeshBasicMaterial({
      map: poolMap, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2,
    });
    m.castShadow = m.receiveShadow = false;
  }
  group.add(fairy.build());

  // Luz general de la noche
  group.add(new THREE.HemisphereLight(0x7485c0, 0x4a3a34, 0.95));
  const moon = new THREE.DirectionalLight(0x9db2ea, 0.75);
  moon.position.set(55, 62, 42);
  group.add(moon);

  return {
    group,
    solids,
    obstacles,
    cars: cars.map(([x, z]) => ({ x, z, yaw: x > 0 ? Math.PI / 2 : -Math.PI / 2 })),
    height: (x) => (Math.abs(x) > ROAD ? WALK_H : 0),
    update(time, scale) {
      fairy.uniforms.uTime.value = time;
      fairy.uniforms.uScale.value = scale;
    },
  };
}
