import * as THREE from 'three';
import { Obstacles } from '../core/obstacles';
import { pick, range, seeded, type Rng } from '../core/random';
import type { RGB } from '../engine/sparks';
import { Batch } from './batch';
import { FAIRY, FairyLights } from './fairyLights';
import { PLACE_LIGHTS, type Box, type Place } from './place';
import { snowCover } from './snow';
import { concrete, pool, stucco } from './textures';

export const T = (x: number, y: number, z: number, ry = 0) =>
  new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const WALLS = ['#c8643c', '#3f8f8a', '#d9a13b', '#c97a86', '#d8cdb4', '#6f8f5a', '#5b7fa8', '#b8503f', '#e0b98a'];
const DOORS = ['#5a2f1c', '#234a3a', '#6b1f1f', '#2b3550', '#6b4a2a'];

/** Techo de teja a dos aguas sobre una casa de `w` por `depth`; `rise` es cuánto sube y `over`, cuánto vuela. */
export function tileRoof(b: Batch, w: number, h: number, depth: number, rise: number, over: number) {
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
}

/** Muro en triángulo que cierra ese techo por los lados. */
export function gableWall(b: Batch, w: number, h: number, depth: number, rise: number, wall: string) {
  const tri = new THREE.Shape([new THREE.Vector2(-depth / 2, 0), new THREE.Vector2(depth / 2, 0), new THREE.Vector2(0, rise)]);
  b.add('wall', new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }), wall,
    new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-w / 2, h, -depth / 2));
}

/** Casa con el frente hacia +z y el origen al centro de la fachada, a ras de piso. Devuelve su altura. */
export function house(b: Batch, fairy: FairyLights, r: Rng, w: number, floors: number, wall: string) {
  const fh = 3.05;
  const h = floors * fh + 0.25;
  const depth = 9;
  const trim = new THREE.Color(wall).lerp(new THREE.Color('#fff4e0'), 0.65);
  const door = pick(r, DOORS);
  b.box('wall', wall, w, h, depth, 0, h / 2, -depth / 2);
  b.box('wall', new THREE.Color(wall).multiplyScalar(0.45), w + 0.04, 0.75, 0.1, 0, 0.375, 0.02);

  const gable = floors === 1 && r() < 0.55;
  if (gable) {
    tileRoof(b, w, h, depth, 1.5, 0.45);
    gableWall(b, w, h, depth, 1.5, wall);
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

export function lamp(b: Batch, side: number) {
  b.cylinder('metal', '#33383a', 0.09, 0.055, 5.6, 0, 2.8, 0, 10);
  b.cylinder('metal', '#33383a', 0.17, 0.12, 0.4, 0, 0.2, 0, 10);
  b.rod('metal', '#33383a', V(0, 5.5, 0), V(-side * 1.35, 5.85, 0), 0.04);
  b.box('metal', '#33383a', 0.62, 0.12, 0.24, -side * 1.5, 5.86, 0);
  b.box('glow', '#ffa64d', 0.48, 0.05, 0.18, -side * 1.5, 5.79, 0, 4);
}

export function car(b: Batch, color: string) {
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

export function tree(b: Batch, fairy: FairyLights, r: Rng, lights: RGB[]) {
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

export function christmasTree(b: Batch, fairy: FairyLights, r: Rng) {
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


/** Balanceo por el viento para papel picado y ropa tendida según `aHang`, los metros que cuelga cada punto. */
const sway = { uTime: { value: 0 }, uWind: { value: 1 } };
/** Fuerza del viento, para lo que cuelga. */
export const setSway = (time: number, wind: number) => {
  sway.uTime.value = time;
  sway.uWind.value = wind;
};

function cloth() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, color: new THREE.Color(0.75, 0.75, 0.75) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, sway);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aHang;\nuniform float uTime, uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float f = sin(uTime * 2.3 + position.x * 1.7 + position.z * 1.3) + 0.5 * sin(uTime * 5.1 + position.x * 4.0);
        transformed.x += aHang * (0.12 * f + 0.35 * min(uWind, 5.0) * 0.12) * (0.5 + 0.25 * uWind);
        transformed.z += aHang * 0.12 * f * (0.5 + 0.25 * uWind);`);
  };
  return m;
}

/** Todo lo que se necesita para armar un lugar: piezas, series de luces, choques y materiales. */
export class Kit {
  readonly r: Rng;
  readonly b = new Batch();
  readonly fairy: FairyLights;
  readonly group = new THREE.Group();
  readonly solids: Box[] = [];
  readonly obstacles = new Obstacles();
  private hang: { a: THREE.Vector3; b: THREE.Vector3; h: number; color: string; drop: number }[] = [];
  private poolMap = pool();
  private lastWall = -1;
  /** Ventanas encendidas para el material 'city', el de los edificios lejanos. */
  windows: THREE.Texture | null = null;

  constructor(seed: number) {
    this.r = seeded(seed);
    this.fairy = new FairyLights(this.r);
  }

  /** Caja que detiene a las personas; con `y1` también a las chispas. */
  solid(x0: number, x1: number, z0: number, z1: number, y1?: number, y0 = 0) {
    this.solids.push({ x0, x1, z0, z1 });
    if (y1 !== undefined) this.obstacles.box({ x0, x1, y0, y1, z0, z1 });
  }

  cable(a: THREE.Vector3, b: THREE.Vector3, sag: number) {
    const at = (t: number) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t);
    for (let i = 0; i < 8; i++) this.obstacles.cable(at(i / 8), at((i + 1) / 8), 0.12);
  }

  /** Serie de focos con su cable, contra el que chocan los cohetes. */
  lights(a: THREE.Vector3, b: THREE.Vector3, colors: RGB[], sag: number, gap = 0.34) {
    this.cable(a, b, sag);
    this.fairy.string(a, b, colors, sag, gap);
  }

  /** Luz fija con su halo. Cada lugar debe tener PLACE_LIGHTS para no recompilar materiales al cambiar. */
  bulb(x: number, y: number, z: number, color = 0xffa45a, power = 95, reach = 26, halo = 3) {
    const spot = new THREE.PointLight(color, power, reach, 1.8);
    spot.position.set(x, y, z);
    this.group.add(spot);
    if (halo > 0) {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.poolMap, color, blending: THREE.AdditiveBlending, fog: false, opacity: 0.3, depthWrite: false, transparent: true,
      }));
      h.scale.setScalar(halo);
      h.position.set(x, y + 0.2, z);
      this.group.add(h);
    }
    return spot;
  }

  wallColor() {
    let i: number;
    do i = Math.floor(this.r() * WALLS.length); while (i === this.lastWall);
    this.lastWall = i;
    return WALLS[i];
  }

  /** Fila de casas con el frente hacia `ry`, repartidas entre x0 y x1 sobre la línea z. */
  row(x0: number, x1: number, z: number, y: number, ry: number) {
    let x = x0;
    while (x < x1 - 3) {
      const w = Math.min(range(this.r, 7.4, 9.6), x1 - x);
      this.b.within(T(x + w / 2, y, z, ry), () => {
        const top = house(this.b, this.fairy, this.r, w, this.r() < 0.45 ? 2 : 1, this.wallColor());
        const back = ry === 0 ? -9 : 9;
        this.obstacles.box({ x0: x, x1: x + w, y0: y, y1: y + top, z0: Math.min(z, z + back), z1: Math.max(z, z + back) });
      });
      x += w + 0.05;
    }
  }

  tree(x: number, z: number, y = 0) {
    this.b.within(T(x, y, z), () => tree(this.b, this.fairy, this.r, pick(this.r, [FAIRY.calida, FAIRY.hielo, FAIRY.navidad])));
    this.solid(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
    this.obstacles.box({ x0: x - 0.12, x1: x + 0.12, y0: 0, y1: y + 2.5, z0: z - 0.12, z1: z + 0.12 });
    this.obstacles.sphere({ x, y: y + 3.35, z, r: 1.25 });
  }

  /** Tela o papel colgado entre dos puntos, `drop` metros hacia abajo. */
  banner(a: THREE.Vector3, b: THREE.Vector3, color: string, drop: number) {
    this.hang.push({ a, b, h: 0, color, drop });
  }

  /** Papel picado de colores a lo largo de una cuerda. */
  papel(a: THREE.Vector3, b: THREE.Vector3, sag: number, colors = ['#e0267f', '#f3b41f', '#1fa892', '#7d38b8', '#e85a1f', '#e9e4d8']) {
    const n = Math.round(a.distanceTo(b) / 0.52);
    const at = (t: number) => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
    for (let i = 0; i < n; i++) {
      const p = at((i + 0.06) / n), q = at((i + 0.94) / n);
      this.b.rod('plain', '#d8d0c0', at(i / n), at((i + 1) / n), 0.006, 4);
      this.banner(p, q, colors[i % colors.length], 0.36);
    }
    this.cable(a, b, sag);
  }

  private buildHang() {
    if (!this.hang.length) return;
    const pos: number[] = [], col: number[] = [], hang: number[] = [];
    for (const h of this.hang) {
      const c = new THREE.Color(h.color);
      const N = 5;
      const at = (u: number, v: number) => h.a.clone().lerp(h.b, u).setY(h.a.y + (h.b.y - h.a.y) * u - v * h.drop);
      for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) {
        // El papel picado termina en picos y lleva huecos.
        const small = h.drop < 0.5;
        if (small && j === 1 && (i === 1 || i === 3)) continue;
        const u0 = i / N, u1 = (i + 1) / N, v0 = j / 3, v1 = (j + 1) / 3 - (small && j === 2 && i % 2 ? 0.16 : 0);
        for (const [u, v] of [[u0, v0], [u0, v1], [u1, v0], [u1, v0], [u0, v1], [u1, v1]]) {
          const p = at(u, v);
          pos.push(p.x, p.y, p.z);
          col.push(c.r, c.g, c.b);
          hang.push(v * h.drop);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aHang', new THREE.Float32BufferAttribute(hang, 1));
    g.computeVertexNormals();
    this.group.add(new THREE.Mesh(g, cloth()));
  }

  private cityMaterial() {
    const w = this.windows;
    if (!w) return new THREE.MeshStandardMaterial();
    w.repeat.set(1 / 24, 1 / 24);
    return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: new THREE.Color(0.55, 0.55, 0.55), emissive: 0xffffff, emissiveMap: w, emissiveIntensity: 0.8 });
  }

  /** Une las piezas, agrega la luz de la noche y entrega el lugar listo para usarse. */
  finish(place: Omit<Place, 'group' | 'solids' | 'obstacles' | 'update' | 'daylight'> & { update?: Place['update'] }): Place {
    const { b, group, fairy, poolMap } = this;
    let lamps = 0;
    group.traverse((o) => { if (o instanceof THREE.PointLight) lamps++; });
    if (lamps !== PLACE_LIGHTS) throw new Error(`${place.id} tiene ${lamps} luces fijas y deben ser ${PLACE_LIGHTS}`);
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
      city: this.cityMaterial(),
      halo: new THREE.MeshBasicMaterial(), // se sustituye abajo
    }));
    // Los halos necesitan coordenadas de textura propias, de 0 a 1 en cada plano.
    for (const m of group.children[group.children.length - 1].children as THREE.Mesh[]) {
      if (!(m.material instanceof THREE.MeshBasicMaterial) || m.material.vertexColors) continue;
      const t = m.geometry.attributes.uv;
      const corner = [[0, 1], [0, 0], [1, 1], [0, 0], [1, 0], [1, 1]];
      for (let i = 0; i < t.count; i++) t.setXY(i, corner[i % 6][0], corner[i % 6][1]);
      m.material = new THREE.MeshBasicMaterial({
        map: poolMap, vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        polygonOffset: true, polygonOffsetFactor: -2,
      });
      m.castShadow = m.receiveShadow = false;
    }
    group.add(fairy.build());

    // Su color y fuerza los pone la hora del día (hour.ts)
    const daylight = { fill: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight() };
    group.add(daylight.fill, daylight.sun);

    this.buildHang();
    if (place.town) group.add(place.town.group);
    snowCover(group);
    return {
      ...place, group, daylight, solids: this.solids, obstacles: this.obstacles,
      update(time, scale) {
        fairy.uniforms.uTime.value = time;
        fairy.uniforms.uScale.value = scale;
        place.update?.(time, scale);
      },
    };
  }
}
