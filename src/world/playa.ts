import * as THREE from 'three';
import { range } from '../core/random';
import { C, mul, rnd } from '../items/palette';
import { FAIRY } from './fairyLights';
import { Kit, lamp, T, V } from './kit';
import type { Place } from './place';
import { sand } from './textures';
import { createTown } from './town';

export const SEA_Y = -0.16;
/** Donde la arena empieza a bajar y donde la cubre el agua. */
const SLOPE = -7;
const SHORE = -9.4;
const FIRE = { x: -5.5, z: 1.5 };

const depth = (z: number) => (z > SLOPE ? 0 : (z - SLOPE) * 0.068);

function palm(k: Kit, x: number, z: number) {
  const { b, r, fairy } = k;
  const h = range(r, 4.6, 6.2), lean = range(r, 0.4, 1.3), a = r() * 7;
  const at = (t: number) => V(x + Math.cos(a) * lean * t * t, h * t, z + Math.sin(a) * lean * t * t);
  for (let i = 0; i < 12; i++) b.rod('plain', i % 2 ? '#6d5238' : '#7d6044', at(i / 12), at((i + 1.05) / 12), 0.17 - i * 0.007, 10);
  const top = at(1);
  for (let i = 0; i < 13; i++) {
    const ang = (i / 13) * Math.PI * 2 + r() * 0.3, rise = range(r, 0.15, 0.95), len = range(r, 1.9, 2.6);
    // Cada hoja es una tira que se arquea y se angosta hacia la punta, con flecos.
    const pos: number[] = [], dir = V(Math.cos(ang), 0, Math.sin(ang)), side = V(-Math.sin(ang), 0, Math.cos(ang));
    const spine = (t: number) => top.clone().addScaledVector(dir, len * t).add(V(0, rise * Math.sin(t * 2.1) - 1.35 * t * t, 0));
    for (let j = 0; j < 14; j++) {
      const t0 = j / 14, t1 = (j + 0.72) / 14, w = 0.42 * Math.sin(Math.min(1, t0 * 1.15 + 0.12) * Math.PI) + 0.05;
      for (const s of [-1, 1]) {
        const p = spine(t0), q = spine(t1), o = spine(Math.min(1, t0 + 0.1)).addScaledVector(side, s * w).add(V(0, -w * 0.45, 0));
        const tri = s > 0 ? [p, q, o] : [q, p, o];
        for (const v of tri) pos.push(v.x, v.y, v.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    b.add('plain', g, i % 3 ? '#2f6b38' : '#3f7f41');
  }
  for (let i = 0; i < 4; i++) b.add('plain', new THREE.SphereGeometry(0.13, 10, 8), '#5a3c22', T(top.x + Math.cos(i * 1.6) * 0.2, top.y - 0.18, top.z + Math.sin(i * 1.6) * 0.2));
  for (let i = 0; i < 50; i++) {
    const p = at(i / 62);
    fairy.bulb(p.add(V(Math.cos(i * 0.6) * 0.2, 0.1, Math.sin(i * 0.6) * 0.2)), FAIRY.calida[0], (i % 4) / 4);
  }
  k.solid(x - 0.22, x + 0.22, z - 0.22, z + 0.22, 1.6);
  k.obstacles.cable(at(0.2), at(0.98), 0.14);
  k.obstacles.sphere({ x: top.x, y: top.y, z: top.z, r: 0.9 });
}

/** Lancha de pescadores varada, con la proa hacia -z. */
function boat(k: Kit, x: number, z: number, ry: number, color: string, name: string) {
  const { b } = k;
  b.within(T(x, 0.02, z, ry), () => {
    const L = 4.6, N = 12;
    const pos: number[] = [];
    const rib = (t: number) => {
      const w = 0.85 * Math.min(1, (1 - t) * 2.4 + 0.02) ** 0.6, lift = 0.35 * Math.max(0, t - 0.5) ** 1.5;
      const zz = L / 2 - t * L;
      return [V(-w, 0.75 + lift, zz), V(-w * 0.72, 0.18 + lift * 0.8, zz), V(0, 0.02 + lift, zz), V(w * 0.72, 0.18 + lift * 0.8, zz), V(w, 0.75 + lift, zz)];
    };
    const quad = (p: THREE.Vector3[], q: THREE.Vector3[], i: number) => {
      for (const v of [p[i], p[i + 1], q[i], q[i], p[i + 1], q[i + 1]]) pos.push(v.x, v.y, v.z);
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) quad(rib(i / N), rib((i + 1) / N), j);
    const s = rib(0);
    for (const v of [s[0], s[2], s[1], s[0], s[4], s[2], s[4], s[3], s[2]]) pos.push(v.x, v.y, v.z);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    b.add('plain', g, color);
    for (let i = 0; i < N; i++) for (const j of [0, 4]) b.rod('plain', name, rib(i / N)[j], rib((i + 1) / N)[j], 0.045);
    for (const zz of [1.4, 0.2, -0.9]) b.box('plain', '#b08a58', 1.35, 0.05, 0.3, 0, 0.55, zz);
    b.box('metal', '#2b2f33', 0.26, 0.5, 0.3, 0, 0.95, 2.35);
    b.rod('metal', '#2b2f33', V(0, 0.8, 2.4), V(0, 0.1, 2.5), 0.04);
  });
  k.solid(x - 1.2, x + 1.2, z - 2, z + 2, 0.75);
}

function palapa(k: Kit, x: number, z: number) {
  const { b, r, fairy } = k;
  b.within(T(x, 0, z), () => {
    for (const px of [-2.6, 2.6]) for (const pz of [-1.9, 1.9]) b.cylinder('plain', '#6b4a2c', 0.1, 0.09, 2.9, px, 1.45, pz, 10);
    for (let i = 0; i < 3; i++) b.add('plain', new THREE.ConeGeometry(4.3 - i * 0.95, 1.15, 28, 1, true).scale(1, 1, 0.8), i % 2 ? '#8d7040' : '#a58550', T(0, 3 + i * 0.62, 0));
    b.box('plain', '#7a4e2b', 4.6, 1.05, 0.5, 0, 0.525, -1.5);
    b.box('plain', '#c79a62', 4.9, 0.08, 0.8, 0, 1.09, -1.5);
    b.box('plain', '#5a3a20', 4.2, 1.9, 0.12, 0, 0.95, 1.7);
    const glass = ['#3f8f5a', '#a8452a', '#c9a23a', '#8fb3c4', '#6a3f8a'];
    for (let y = 0; y < 2; y++) for (let i = 0; i < 13; i++) {
      b.cylinder('glass', glass[Math.floor(r() * 5)], 0.045, 0.045, 0.24, -1.8 + i * 0.3, 1.12 + y * 0.5, 1.5, 10);
      b.cylinder('glass', '#d9d2c2', 0.018, 0.015, 0.1, -1.8 + i * 0.3, 1.28 + y * 0.5, 1.5, 8);
    }
    for (const y of [0.98, 1.48]) b.box('plain', '#8a5d34', 4, 0.04, 0.24, 0, y, 1.5);
    for (const sx of [-1.7, -0.6, 0.5, 1.6]) {
      b.cylinder('plain', '#8a5d34', 0.19, 0.19, 0.06, sx, 0.74, -2.4, 14);
      for (let i = 0; i < 3; i++) b.rod('plain', '#6b4a2c', V(sx, 0.72, -2.4), V(sx + Math.cos(i * 2.1) * 0.2, 0, -2.4 + Math.sin(i * 2.1) * 0.2), 0.02, 5);
    }
    for (const lx of [-1.4, 1.4]) {
      b.rod('plain', '#222', V(lx, 3, -0.6), V(lx, 2.4, -0.6), 0.01, 4);
      b.add('glow', new THREE.SphereGeometry(0.14, 12, 9), '#ffb45e', T(lx, 2.3, -0.6), 2.2);
    }
    for (const [ax, az, bx, bz] of [[-2.7, -2, 2.7, -2], [-2.7, -2, -2.7, 2], [2.7, -2, 2.7, 2]]) {
      fairy.string(b.toWorld(ax, 2.75, az), b.toWorld(bx, 2.75, bz), FAIRY.fiesta, 0.15, 0.2);
    }
  });
  k.solid(x - 2.5, x + 2.5, z - 1.95, z - 1.1, 1.1);
  k.solid(x - 2.2, x + 2.2, z + 1.5, z + 1.85, 1.9);
  for (const px of [-2.6, 2.6]) for (const pz of [-1.9, 1.9]) k.solid(x + px - 0.12, x + px + 0.12, z + pz - 0.12, z + pz + 0.12, 2.9);
  k.obstacles.box({ x0: x - 3.4, x1: x + 3.4, y0: 2.6, y1: 3.4, z0: z - 2.7, z1: z + 2.7 });
  k.obstacles.box({ x0: x - 1.6, x1: x + 1.6, y0: 3.4, y1: 4.4, z0: z - 1.3, z1: z + 1.3 });
}

function lounger(k: Kit, x: number, z: number, ry: number, color: string) {
  const { b } = k;
  b.within(T(x, 0, z, ry), () => {
    for (const s of [-0.32, 0.32]) {
      b.rod('plain', '#d8cdb8', V(s, 0.3, 0.9), V(s, 0.3, -0.35), 0.025);
      b.rod('plain', '#d8cdb8', V(s, 0.3, -0.35), V(s, 0.85, -0.85), 0.025);
      for (const zz of [0.75, -0.3]) b.rod('plain', '#d8cdb8', V(s, 0.3, zz), V(s, 0, zz), 0.025);
    }
    b.box('plain', color, 0.6, 0.03, 1.2, 0, 0.32, 0.28);
    b.add('plain', new THREE.BoxGeometry(0.6, 0.03, 0.74), color, new THREE.Matrix4().makeRotationX(0.83).setPosition(0, 0.59, -0.6));
  });
  k.solid(x - 0.4, x + 0.4, z - 0.7, z + 0.7, 0.35);
}

export function createPlaya(): Place {
  const k = new Kit(73);
  const { b, r, group, solids, obstacles } = k;

  const g = new THREE.PlaneGeometry(260, 48, 130, 96).rotateX(-Math.PI / 2).translate(0, 0, -4);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    // Las ondulaciones solo bajan: el piso de los choques está en cero.
    p.setY(i, depth(z) - 0.02 * (1 + Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 1.1)));
    uv.setXY(i, x, z);
  }
  g.computeVertexNormals();
  const beach = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: sand(), roughness: 1, color: 0xa39a90 }));
  beach.receiveShadow = true;
  group.add(beach);

  // Fogata
  b.within(T(FIRE.x, 0, FIRE.z), () => {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      b.add('plain', new THREE.IcosahedronGeometry(range(r, 0.11, 0.16), 1), '#6f6a66', T(Math.cos(a) * 0.58, 0.06, Math.sin(a) * 0.58));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.rod('plain', i % 2 ? '#3a2314' : '#54341d', V(Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45), V(-Math.cos(a) * 0.05, 0.55, -Math.sin(a) * 0.05), 0.05, 8);
    }
    for (const [x, z, ry] of [[-1.9, 0.3, Math.PI / 2], [0.3, -1.9, 0]] as const) {
      b.within(T(x, 0.17, z, ry), () => b.add('plain', new THREE.CylinderGeometry(0.17, 0.19, 1.7, 12).rotateZ(Math.PI / 2), '#6a4a30'));
    }
  });
  k.solid(FIRE.x - 0.6, FIRE.x + 0.6, FIRE.z - 0.6, FIRE.z + 0.6, 0.3);
  const fire = k.bulb(FIRE.x, 0.9, FIRE.z, 0xff8a3a, 60, 22, 0);

  palapa(k, -14, 9.5);
  k.bulb(-14, 2.2, 8.6, 0xffb060, 45, 18, 0);
  for (const [x, z] of [[10.5, 5], [-9.4, 7], [16, -1.5], [6, 13], [-20, 2], [23, 8]]) palm(k, x, z);
  boat(k, 11.5, -5.2, 0.5, '#d9e4e8', '#2f6fb0');
  boat(k, -14.8, -4.6, -0.35, '#c9443a', '#f0e3c4');
  for (const [x, z, c] of [[5.6, 4.4, '#d94a3a'], [7.4, 4.2, '#2f8f9a']] as const) lounger(k, x, z, Math.PI, c);
  b.cylinder('plain', '#e8dcc2', 0.03, 0.03, 2.5, 6.5, 1.25, 4.9, 8);
  for (let i = 0; i < 8; i++) b.add('plain', new THREE.ConeGeometry(1.45, 0.5, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? '#f2ead8' : '#d94a3a', T(6.5, 2.5, 4.9));
  k.solid(6.42, 6.58, 4.82, 4.98, 2.4);
  obstacles.box({ x0: 5.5, x1: 7.5, y0: 2.3, y1: 2.7, z0: 3.9, z1: 5.9 });

  // Postes con series que van de la palapa a la fogata y al camino.
  const posts: [number, number][] = [[-10.6, 4.6], [-1.8, 5.2], [3.6, 9.4], [12.6, 11]];
  posts.forEach(([x, z], i) => {
    b.cylinder('plain', '#7d5c3a', 0.06, 0.05, 3.4, x, 1.7, z, 8);
    k.solid(x - 0.08, x + 0.08, z - 0.08, z + 0.08, 3.4);
    const from = i ? V(posts[i - 1][0], 3.35, posts[i - 1][1]) : V(-11.4, 2.75, 7.6);
    k.lights(from, V(x, 3.35, z), i % 2 ? FAIRY.fiesta : FAIRY.calida, 0.55, 0.28);
  });

  // Malecón
  b.box('wall', '#d9cdb4', 120, 1.1, 0.4, 0, 0.55, 17);
  b.box('wall', '#efe4cc', 120, 0.12, 0.6, 0, 1.14, 17);
  b.box('walk', '#b9b4aa', 120, 0.9, 8, 0, 0.45, 21.2);
  obstacles.box({ x0: -60, x1: 60, y0: 0, y1: 1.2, z0: 16.8, z1: 17.2 });
  for (const x of [-20, 2, 22]) {
    b.within(T(x, 0.9, 18, -Math.PI / 2), () => lamp(b, 1));
    k.bulb(x, 6.6, 16.6);
  }
  k.row(-44, 44, 25, 0.9, Math.PI);

  const far = 90;
  solids.push(
    { x0: -far, x1: -26, z0: -far, z1: far }, { x0: 26, x1: far, z0: -far, z1: far },
    { x0: -far, x1: far, z0: -far, z1: -10.6 }, { x0: -far, x1: far, z0: 16.8, z1: far },
  );
  obstacles.water = (_x, z) => z < SHORE;
  let debt = 0;
  return k.finish({
    id: 'playa',
    town: createTown(73, [{ x0: -45, x1: 45, z0: 0, z1: 34.5 }], { z0: 25.2 }, 0.9),
    cars: [],
    height: (_x, z) => depth(z),
    spawn: { x: 0.5, z: 7, yaw: 0 },
    cover: { x: 2.5, y: 1.7, z: 9.5, yaw: 0.16, pitch: 0.16 },
    homes: [
      [-7.8, 2.2, false], [-7.6, 0.8, true], [-5.2, -0.9, false], [-4, -0.4, true], [-3.4, 2.6, false], [-6.2, 4, false], [-12.8, 6.6, false], [-14.6, 6.5, false],
      [5.6, 5.9, false], [8.4, 5.5, false], [8.8, 0.6, true], [9.6, -0.2, true], [12.6, 0.8, false], [2.6, 12.8, false], [3.3, 12.2, false], [-1, 13.4, true],
    ],
    dogs: [[-3, 0.6], [7.2, -1.2]],
    spots: [[0.4, -4.6], [4.6, -3.4], [-3.8, -4.8], [-9.2, -2.6], [8, -4.4], [1.8, 1]],
    floor: SEA_Y + 0.02,
    puddles: null,
    sea: SEA_Y,
    beds: [['sea', 0.25]],
    echo: 0.3,
    bell: { x: 30, y: 14, z: 60 },
    update: (time) => {
      fire.intensity = 52 + 9 * Math.sin(time * 11) + 7 * Math.sin(time * 17.3) + 5 * Math.sin(time * 29);
    },
    tick(show, dt) {
      debt += 80 * dt;
      for (; debt >= 1; debt--) {
        const a = Math.random() * 7, d = Math.sqrt(Math.random()) * 0.3, tongue = Math.random() < 0.8;
        show.sparks.emit({
          p: { x: FIRE.x + Math.cos(a) * d, y: rnd(0.15, 0.4), z: FIRE.z + Math.sin(a) * d },
          v: { x: -Math.cos(a) * d * 0.8, y: tongue ? rnd(1.4, 2.4) : rnd(2, 4), z: -Math.sin(a) * d * 0.8 }, birth: show.now,
          life: tongue ? rnd(0.3, 0.65) : rnd(0.8, 1.8), color: tongue ? mul(C.naranja, 0.55) : mul(C.dorado, 2.4), color2: mul(C.brasa, tongue ? 0.4 : 1.4),
          size: tongue ? rnd(0.14, 0.24) : 0.012, drag: 1, gravity: tongue ? -1 : 0.4, solid: false,
        });
      }
      if (Math.random() < 5 * dt) show.smoke.emit({ p: { x: FIRE.x, y: 1.3, z: FIRE.z }, v: { x: 0, y: 1.1, z: 0 }, birth: show.now, life: 5, size: 0.25, grow: 0.35, alpha: 0.1 });
    },
  });
}
