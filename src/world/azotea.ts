import * as THREE from 'three';
import { pick, range } from '../core/random';
import { FAIRY } from './fairyLights';
import { Kit, T, V } from './kit';
import type { Place } from './place';
import { canvasTexture, concrete } from './textures';

const HX = 8, HZ = 7;
const GROUND = -17;
/** Azoteas de enfrente donde también hay fiesta: x, z, medio ancho, medio fondo y altura. */
const ROOFS: [number, number, number, number, number][] = [[17.5, -3, 6, 7, -0.6], [-1, -21, 8, 5.5, -1.6]];

/** Ventanas de edificio: 8 × 8 departamentos, unos con la luz prendida. */
function windows(k: Kit) {
  return canvasTexture(512, 512, (g, w) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const lit = k.r() < 0.42;
      const tone = pick(k.r, ['255,176,96', '255,200,130', '255,226,180', '160,195,255']);
      g.fillStyle = lit ? `rgba(${tone},${range(k.r, 0.35, 1)})` : '#070a10';
      g.fillRect(i * 64 + 14, j * 64 + 14, 36, 34);
      g.fillStyle = '#000';
      g.fillRect(i * 64 + 31, j * 64 + 14, 2, 34);
    }
  });
}

function parapet(k: Kit, x: number, z: number, hx: number, hz: number, y: number, color: string) {
  const { b } = k;
  for (const [w, d, px, pz] of [[hx * 2 + 0.2, 0.2, 0, -hz], [hx * 2 + 0.2, 0.2, 0, hz], [0.2, hz * 2, -hx, 0], [0.2, hz * 2, hx, 0]]) {
    b.box('wall', color, w, 0.95, d, x + px, y + 0.475, z + pz);
    b.box('wall', '#d8cfbe', w + 0.12, 0.08, d + 0.12, x + px, y + 0.99, z + pz);
    k.solid(x + px - w / 2, x + px + w / 2, z + pz - d / 2, z + pz + d / 2, y + 1, y);
  }
}

function tank(k: Kit, x: number, z: number, y = 0) {
  const { b } = k;
  b.box('wall', '#9a938a', 1.5, 0.55, 1.5, x, y + 0.275, z);
  b.cylinder('plain', '#1b1c20', 0.66, 0.66, 1.35, x, y + 1.23, z, 26);
  for (const h of [0.75, 1.1, 1.45, 1.8]) b.add('plain', new THREE.TorusGeometry(0.665, 0.025, 6, 30).rotateX(Math.PI / 2), '#26282d', T(x, y + h, z));
  b.cylinder('plain', '#1b1c20', 0.66, 0.24, 0.3, x, y + 2.05, z, 26);
  b.cylinder('plain', '#26282d', 0.24, 0.24, 0.1, x, y + 2.24, z, 20);
  k.solid(x - 0.75, x + 0.75, z - 0.75, z + 0.75, y + 2.1, y);
}

export function createAzotea(): Place {
  const k = new Kit(88);
  const { b, r, group, solids, obstacles, fairy } = k;
  obstacles.deck = { x0: -HX, x1: HX, z0: -HZ, z1: HZ };

  const slab = concrete();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HX * 2, HZ * 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: slab, roughness: 0.9, color: 0x9c6a56 }),
  );
  const uv = floor.geometry.attributes.uv, fp = floor.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, fp.getX(i) * 0.42, fp.getZ(i) * 0.42);
  floor.receiveShadow = true;
  group.add(floor);
  b.box('wall', '#b8674a', HX * 2, -GROUND - 0.02, HZ * 2, 0, GROUND / 2 - 0.02, 0);
  parapet(k, 0, 0, HX, HZ, 0, '#c4744f');

  // Cuarto de la escalera
  b.box('wall', '#3f8f8a', 3.4, 2.6, 2.8, 5.9, 1.3, 5.2);
  b.box('wall', '#e9dfca', 3.8, 0.16, 3.2, 5.9, 2.66, 5.2);
  b.box('wall', '#e9dfca', 0.1, 2.25, 1.1, 4.18, 1.12, 5.2);
  b.box('plain', '#7a3a1e', 0.08, 2.1, 0.94, 4.13, 1.06, 5.2);
  b.add('plain', new THREE.SphereGeometry(0.04, 8, 6), '#c9a54a', T(4.07, 1.05, 5.55));
  b.add('glow', new THREE.SphereGeometry(0.08, 12, 9), '#ffb45e', T(4.05, 2.4, 5.2), 2.6);
  k.solid(4.2, HX, 3.8, HZ, 2.7);
  k.bulb(3.7, 2.4, 5.2, 0xffa45a, 34, 16, 1.6);
  tank(k, 6.7, 5.4, 2.74);

  tank(k, -6.7, 5.7);
  for (const x of [-5.1, -4.5]) {
    b.cylinder('metal', '#c9ccd0', 0.21, 0.21, 0.95, x, 0.5, 6.4, 18);
    b.add('metal', new THREE.SphereGeometry(0.21, 18, 8, 0, 7, 0, Math.PI / 2), '#c9ccd0', T(x, 0.97, 6.4));
  }
  k.solid(-5.4, -4.2, 6.1, 6.7, 1);

  // Tendedero
  for (const x of [-7.2, -1.8]) {
    b.cylinder('metal', '#8f9498', 0.035, 0.03, 2.3, x, 1.15, 3.9, 8);
    k.solid(x - 0.05, x + 0.05, 3.85, 3.95, 2.3);
  }
  b.rod('plain', '#d9d4c8', V(-7.2, 2.2, 3.9), V(-1.8, 2.2, 3.9), 0.006, 4);
  const clothes = ['#d8dfe6', '#c23a3f', '#3f6fb0', '#e8c25a', '#e6e0d4', '#3c8a6a'];
  let x = -6.9;
  for (let i = 0; i < 6; i++) {
    const w = range(r, 0.5, 0.85);
    k.banner(V(x, 2.2, 3.9), V(x + w, 2.2, 3.9), clothes[i], range(r, 0.65, 1.15));
    x += w + 0.1;
  }

  // Sillas, mesa, hielera y macetas
  b.cylinder('plain', '#e9e4da', 0.5, 0.5, 0.04, -5.2, 0.72, -3.4, 24);
  b.cylinder('plain', '#d8d3c9', 0.05, 0.05, 0.7, -5.2, 0.36, -3.4, 10);
  k.solid(-5.7, -4.7, -3.9, -2.9, 0.74);
  for (const [sx, sz, ry] of [[-6.4, -3.2, Math.PI / 2], [-5, -4.7, 0], [-4, -3.1, -Math.PI / 2]] as const) {
    b.within(T(sx, 0, sz, ry), () => {
      b.box('plain', '#b3312f', 0.44, 0.04, 0.42, 0, 0.44, 0);
      b.box('plain', '#b3312f', 0.44, 0.46, 0.04, 0, 0.72, -0.21);
      for (const px of [-0.19, 0.19]) for (const pz of [-0.18, 0.18]) b.box('plain', '#b3312f', 0.04, 0.44, 0.04, px, 0.22, pz);
    });
    k.solid(sx - 0.25, sx + 0.25, sz - 0.25, sz + 0.25, 0.45);
  }
  b.box('plain', '#2f6fb0', 0.7, 0.42, 0.42, -3.5, 0.21, -5.9);
  b.box('plain', '#efefef', 0.72, 0.08, 0.44, -3.5, 0.45, -5.9);
  k.solid(-3.9, -3.1, -6.2, -5.6, 0.5);
  for (const [px, pz] of [[7.5, 1.6], [7.5, 0.7], [7.5, -0.2], [7.4, -6.4], [-7.4, -6.4], [-7.5, 1.4]]) {
    b.cylinder('plain', '#b0552f', 0.15, 0.22, 0.38, px, 0.19, pz, 14);
    for (let i = 0; i < 16; i++) {
      const a = r() * 7, s = range(r, 0.1, 0.4);
      b.add('plain', new THREE.ConeGeometry(0.04, 0.7, 4), pick(r, ['#2f6a34', '#3f7d3a', '#4f8f45']),
        T(px, 0.65, pz).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * s * 2, 0, Math.cos(a) * s * 2))));
    }
    k.solid(px - 0.22, px + 0.22, pz - 0.22, pz + 0.22, 0.4);
  }
  b.rod('metal', '#9a9a9a', V(7.6, 2.7, 6.5), V(7.6, 5.6, 6.5), 0.025);
  for (let i = 0; i < 6; i++) b.rod('metal', '#9a9a9a', V(7.6, 4.3 + i * 0.22, 6 + i * 0.05), V(7.6, 4.3 + i * 0.22, 7 - i * 0.05), 0.012);

  // Focos de la fiesta, de poste a poste
  const poles: [number, number][] = [[-7.8, -6.8], [7.8, -6.8], [7.8, 2.6], [-7.8, 2.6]];
  for (const [px, pz] of poles) {
    b.cylinder('plain', '#7d5c3a', 0.05, 0.04, 3.2, px, 1.6, pz, 8);
    obstacles.box({ x0: px - 0.05, x1: px + 0.05, y0: 0, y1: 3.2, z0: pz - 0.05, z1: pz + 0.05 });
  }
  const top = (i: number) => V(poles[i][0], 3.15, poles[i][1]);
  k.lights(top(0), top(2), FAIRY.calida, 0.75, 0.42);
  k.lights(top(1), top(3), FAIRY.calida, 0.75, 0.42);
  for (let i = 0; i < 4; i++) k.lights(top(i), top((i + 1) % 4), i % 2 ? FAIRY.fiesta : FAIRY.navidad, 0.5, 0.36);
  k.bulb(-3, 2.7, -2.4, 0xffb872, 30, 15, 0);
  k.bulb(3.4, 2.7, -3, 0xffb872, 30, 15, 0);

  // Azoteas vecinas con fiesta propia
  ROOFS.forEach(([rx, rz, hx, hz, y], i) => {
    b.box('city', i ? '#6a7f9a' : '#a8705a', hx * 2, y - GROUND, hz * 2, rx, (y + GROUND) / 2 - 0.02, rz);
    b.box('walk', '#a89888', hx * 2, 0.1, hz * 2, rx, y - 0.05, rz);
    obstacles.box({ x0: rx - hx, x1: rx + hx, y0: GROUND, y1: y, z0: rz - hz, z1: rz + hz });
    parapet(k, rx, rz, hx, hz, y, i ? '#8fa3b8' : '#c98a6a');
    tank(k, rx + hx - 1.6, rz - hz + 1.6, y);
    const c = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([px, pz]) => V(rx + px * 0.96, y + 2.9, rz + pz * 0.96));
    for (const p of c) b.cylinder('plain', '#7d5c3a', 0.05, 0.04, 3, p.x, y + 1.45, p.z, 8);
    for (let j = 0; j < 4; j++) k.lights(c[j], c[(j + 1) % 4], j % 2 ? FAIRY.fiesta : FAIRY.calida, 0.5, 0.36);
    k.bulb(rx, y + 2.6, rz, 0xffb872, 42, 18, 0);
  });

  // La ciudad: manzanas de edificios hasta el pie de los cerros
  const tones = ['#5d5560', '#6b5a52', '#4f5b66', '#705f50', '#58504a', '#7a6455'];
  const near = [[0, 0, HX + 2, HZ + 2], ...ROOFS.map(([a, c, hx, hz]) => [a, c, hx + 2, hz + 2])];
  for (let gx = -9; gx <= 9; gx++) for (let gz = -9; gz <= 9; gz++) {
    const cx = gx * 15 + range(r, -1.5, 1.5), cz = gz * 15 + range(r, -1.5, 1.5), d = Math.hypot(cx, cz);
    const hx = range(r, 4.4, 6), hz = range(r, 4.4, 6);
    if (d > 140 || near.some(([a, c, w, h]) => Math.abs(cx - a) < w + hx && Math.abs(cz - c) < h + hz)) continue;
    // Cerca son más bajos para dejar ver el cielo; a lo lejos sobresalen algunas torres.
    const y = d < 40 ? range(r, -9, -3.4) : r() < 0.13 ? range(r, 8, 24) : range(r, -9, 1.5);
    b.box('city', pick(r, tones), hx * 2, y - GROUND, hz * 2, cx, (y + GROUND) / 2, cz);
    b.box('plain', '#2c2a2e', hx * 2 + 0.3, 0.3, hz * 2 + 0.3, cx, y, cz);
    if (d < 75) {
      obstacles.box({ x0: cx - hx, x1: cx + hx, y0: GROUND, y1: y + 0.15, z0: cz - hz, z1: cz + hz });
      if (r() < 0.6) b.cylinder('plain', '#131418', 0.7, 0.7, 1.5, cx + hx * 0.4, y + 0.9, cz - hz * 0.3, 14);
      if (r() < 0.45) fairy.string(V(cx - hx, y + 0.3, cz + hz), V(cx + hx, y + 0.3, cz + hz), FAIRY[pick(r, ['calida', 'fiesta', 'navidad'])], 0, 0.5);
    }
    if (y > 8) b.add('glow', new THREE.SphereGeometry(0.3, 8, 6), '#ff2a1a', T(cx, y + 1.2, cz), 3);
  }
  const streets = new THREE.Mesh(
    new THREE.PlaneGeometry(330, 330).rotateX(-Math.PI / 2).translate(0, GROUND, 0),
    new THREE.MeshBasicMaterial({ map: canvasTexture(512, 512, (g, w) => {
      g.fillStyle = '#0b090c';
      g.fillRect(0, 0, w, w);
      for (const v of [0, 1]) for (let i = 0; i < 2; i++) {
        const at = i * 256 + 128;
        const gr = v ? g.createLinearGradient(at - 26, 0, at + 26, 0) : g.createLinearGradient(0, at - 26, 0, at + 26);
        gr.addColorStop(0, 'rgba(255,140,50,0)');
        gr.addColorStop(0.5, 'rgba(255,150,60,.42)');
        gr.addColorStop(1, 'rgba(255,140,50,0)');
        g.fillStyle = gr;
        g.fillRect(v ? at - 26 : 0, v ? 0 : at - 26, v ? 52 : w, v ? w : 52);
      }
    }) }),
  );
  (streets.material as THREE.MeshBasicMaterial).map!.repeat.set(11, 11);
  group.add(streets);

  const far = 90;
  solids.push({ x0: -far, x1: -HX, z0: -far, z1: far }, { x0: -far, x1: far, z0: HZ, z1: far });
  k.windows = windows(k);
  const on = (px: number, pz: number) => ROOFS.find(([a, c, hx, hz]) => Math.abs(px - a) < hx && Math.abs(pz - c) < hz);
  return k.finish({
    id: 'azotea',
    cars: [],
    height: (px, pz) => on(px, pz)?.[4] ?? 0,
    spawn: { x: 0.4, z: 2.6, yaw: 0 },
    cover: { x: 1.6, y: 1.8, z: 3.2, yaw: 0.12, pitch: 0.12 },
    homes: [
      [-5.2, -2, false], [-3.8, -4.4, false], [-6.6, -1.2, true], [-2.6, 5, false], [2.9, 4.4, false], [6.4, -4.6, true], [6.6, -3.4, false],
      [14, -4, false], [14.4, -5.2, true], [15.6, -1, false], [13.8, 0.6, false], [-4, -18, false], [-2.6, -17.6, false], [2.4, -18.4, true], [3.6, -17.8, false],
    ],
    dogs: [[-1.4, 5.6]],
    spots: [[0, -5.2], [3.2, -5], [-1.6, 0.6], [17, -4], [16.4, 1], [0, -20], [-5, -21]],
    floor: -60,
    puddles: { x0: -HX + 0.1, x1: HX - 0.1, z0: -HZ + 0.1, z1: HZ - 0.1 },
    sea: null,
    beds: [['crickets', 0.006]],
    echo: 0.45,
    bell: { x: -50, y: 10, z: -70 },
  });
}
