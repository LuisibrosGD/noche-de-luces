import * as THREE from 'three';
import { pick, range } from '../core/random';
import { type Avenue, cityStreets, cityWindows, traffic } from './city';
import { FAIRY } from './fairyLights';
import { car, Kit, T, V } from './kit';
import type { Box, Place } from './place';

/** Qué tan abajo quedan las calles. */
const GROUND = -36;
/** El mirador y, detrás, la calle donde se estacionan los autos. */
const DECK: Box = { x0: -18, x1: 18, z0: -13, z1: 9 };
const STREET = 17;

/** Torres que se distinguen: x, z, medio ancho, medio fondo y altura. Dejan libre el centro, donde sube la pirotecnia. */
const TOWERS: [number, number, number, number, number][] = [
  [-62, -58, 9, 9, 44], [-92, -92, 11, 9, 66], [-46, -112, 8, 10, 40], [64, -52, 9, 8, 38], [88, -88, 10, 11, 72], [50, -118, 9, 9, 52],
  [-20, -164, 11, 9, 60], [22, -172, 9, 9, 78], [-118, -34, 10, 10, 50], [122, -30, 11, 10, 46], [-78, -158, 10, 10, 58], [96, -156, 11, 9, 44],
];
const TONES = ['#4c5666', '#5a5560', '#3f4b5c', '#66594e', '#525a5e', '#6a6058'];
/** Avenidas que se abren entre los edificios. */
const AVENUES: Avenue[] = [[-4, -18, -4, -200], [-150, -46, 150, -46], [-150, -104, 150, -104], [-34, -30, -34, -200], [32, -30, 32, -200]];

/** Torre con remates, luces en las orillas y antena. */
function tower(k: Kit, x: number, z: number, hx: number, hz: number, top: number, i: number) {
  const { b, fairy, r } = k, tone = TONES[i % TONES.length], neon = pick(r, [FAIRY.hielo, FAIRY.calida, FAIRY.fiesta]);
  let y = GROUND, w = hx, d = hz;
  // Se angosta hacia arriba en dos o tres cuerpos.
  const cuts = i % 3 === 0 ? [0.62, 0.86, 1] : i % 3 === 1 ? [0.8, 1] : [1];
  for (const c of cuts) {
    const end = GROUND + (top - GROUND) * c;
    b.box('city', tone, w * 2, end - y, d * 2, x, (y + end) / 2, z);
    b.box('plain', '#23252b', w * 2 + 0.5, 0.7, d * 2 + 0.5, x, end, z);
    k.obstacles.box({ x0: x - w, x1: x + w, y0: y, y1: end + 0.35, z0: z - d, z1: z + d });
    const c4 = [[-w, d], [w, d], [w, -d], [-w, -d]].map(([px, pz]) => V(x + px, end + 0.6, z + pz));
    for (let j = 0; j < 4; j++) fairy.string(c4[j], c4[(j + 1) % 4], neon, 0, 1.6);
    y = end;
    w *= 0.74;
    d *= 0.74;
  }
  b.rod('metal', '#8b8f96', V(x, top, z), V(x, top + 9, z), 0.16);
  b.add('glow', new THREE.SphereGeometry(0.55, 10, 8), '#ff2a1a', T(x, top + 9.2, z), 3);
  // Anuncio luminoso en algunas, hacia el mirador.
  if (i % 3 !== 2) return;
  const color = pick(r, ['#ff4a7a', '#39c6ff', '#ffb02e']);
  b.box('glow', color, hx * 1.2, 3.2, 0.3, x, top - 5, z + hz + 0.2, 0.9);
  for (let j = 0; j < 3; j++) b.box('glow', '#fff4e0', hx * 0.9, 0.35, 0.34, x, top - 4.1 - j * 0.9, z + hz + 0.24, 1.6);
}

/** Barandal de vidrio y acero entre dos puntos en línea recta. */
function rail(k: Kit, x0: number, z0: number, x1: number, z1: number) {
  const { b } = k, n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.8), at = (t: number, y: number) => V(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t);
  for (let i = 0; i <= n; i++) b.rod('metal', '#9aa0a8', at(i / n, 0), at(i / n, 1.06), 0.03);
  for (const y of [0.1, 0.38, 0.66, 0.94]) b.rod('metal', '#7d838b', at(0, y), at(1, y), 0.012, 5);
  b.rod('metal', '#c3c8ce', at(0, 1.08), at(1, 1.08), 0.045, 8);
  k.solid(Math.min(x0, x1) - 0.08, Math.max(x0, x1) + 0.08, Math.min(z0, z1) - 0.08, Math.max(z0, z1) + 0.08, 1.1);
}

/** Telescopio de monedas, como los de todo mirador. */
function telescope(k: Kit, x: number, z: number, ry: number) {
  const { b } = k;
  b.within(T(x, 0, z, ry), () => {
    b.cylinder('metal', '#2f6f8f', 0.2, 0.16, 0.06, 0, 0.03, 0, 18);
    b.cylinder('metal', '#2f6f8f', 0.06, 0.06, 1.1, 0, 0.58, 0, 12);
    b.add('metal', new THREE.SphereGeometry(0.17, 18, 14).scale(1.25, 1, 1.1), '#c9ced4', T(0, 1.26, 0));
    for (const s of [-1, 1]) b.add('metal', new THREE.CylinderGeometry(0.052, 0.06, 0.36, 14).rotateX(Math.PI / 2), '#1d2126', T(s * 0.08, 1.28, -0.2));
  });
  k.solid(x - 0.18, x + 0.18, z - 0.18, z + 0.18, 1.4);
}

function bench(k: Kit, x: number, z: number) {
  const { b } = k;
  b.box('plain', '#8a6242', 1.9, 0.07, 0.46, x, 0.46, z);
  b.box('plain', '#8a6242', 1.9, 0.34, 0.06, x, 0.76, z + 0.24);
  for (const s of [-0.8, 0.8]) b.box('metal', '#33383d', 0.07, 0.46, 0.42, x + s, 0.23, z);
  k.solid(x - 0.95, x + 0.95, z - 0.23, z + 0.28, 0.5);
}

/** Farol del mirador, con dos brazos. */
function lantern(k: Kit, x: number, z: number, lit: boolean) {
  const { b } = k;
  b.cylinder('metal', '#2a2e33', 0.13, 0.05, 4.2, x, 2.1, z, 10);
  for (const s of [-1, 1]) {
    b.rod('metal', '#2a2e33', V(x, 4, z), V(x + s * 0.6, 4.25, z), 0.03);
    b.add('glow', new THREE.SphereGeometry(0.16, 14, 10), '#ffc88a', T(x + s * 0.6, 4.05, z), 2.6);
  }
  k.solid(x - 0.12, x + 0.12, z - 0.12, z + 0.12, 4.2);
  if (lit) k.bulb(x, 4.1, z, 0xffb06a, 95, 27, 2.4);
}

export function createCiudad(): Place {
  const k = new Kit(207);
  const { b, r, group, solids, obstacles, fairy } = k;
  const { x0, x1, z0, z1 } = DECK;
  obstacles.deck = { x0: -80, x1: 80, z0, z1: 80 };

  // El cerro donde está el mirador, con su muro hacia la ciudad
  b.box('walk', '#8f8a84', x1 - x0, 0.2, z1 - z0, 0, -0.1, (z0 + z1) / 2);
  for (let x = x0 + 3; x < x1; x += 6) b.box('walk', '#6e6a68', 0.18, 0.02, z1 - z0, x, 0.003, (z0 + z1) / 2);
  for (let z = z0 + 5; z < z1; z += 5.5) b.box('walk', '#6e6a68', x1 - x0, 0.02, 0.18, 0, 0.003, z);
  b.box('wall', '#6f675e', x1 - x0, -GROUND, 0.6, 0, GROUND / 2 - 0.2, z0 + 0.3);
  b.box('walk', '#3c3c42', 160, 0.2, STREET - z1, 0, -0.14, (STREET + z1) / 2);
  b.box('walk', '#a19a90', 160, 0.14, 1.6, 0, -0.01, STREET - 0.8);
  for (const s of [-1, 1]) {
    b.box('plain', '#2c3a2a', 62, -GROUND, 60, s * (x1 + 31), GROUND / 2 - 0.12, z1 + 30);
    b.box('wall', '#6f675e', 0.6, -GROUND, z1 - z0, s * (x1 - 0.3), GROUND / 2 - 0.2, (z0 + z1) / 2);
    // La calle de atrás sigue hacia los lados, pero ahí ya no se pasa.
    b.box('wall', '#8b8378', 0.4, 0.8, STREET - z1, s * (x1 + 9), 0.4, (STREET + z1) / 2);
    k.solid(s > 0 ? x1 + 8.8 : -x1 - 40, s > 0 ? x1 + 40 : -x1 - 8.8, z1, STREET, 0.8);
    b.box('wall', '#8b8378', 9, 0.8, 0.4, s * (x1 + 4.5), 0.4, z1 + 0.2);
    k.solid(s > 0 ? x1 : x0 - 9, s > 0 ? x1 + 9 : x0, z1, z1 + 0.4, 0.8);
    for (let i = 0; i < 9; i++) k.tree(s * (x1 + range(r, 12, 40)), z1 - range(r, -1, 0.4), 0);
  }
  for (let x = -24; x < 26; x += 4) b.box('plain', '#d9c27a', 1.8, 0.02, 0.12, x, -0.03, (STREET + z1) / 2);

  rail(k, x0 + 0.1, z0 + 0.1, x1 - 0.1, z0 + 0.1);
  for (const s of [-1, 1]) rail(k, s * (x1 - 0.1), z0 + 0.1, s * (x1 - 0.1), z1);

  for (const [x, z, ry] of [[-12.5, -12.3, 0.15], [-4.6, -12.3, 0], [4.6, -12.3, 0], [12.5, -12.3, -0.15]]) telescope(k, x, z, ry);
  for (const x of [-9, 9]) bench(k, x, 5.6);
  for (const x of [-17, 17]) {
    lantern(k, x, 1.4, false);
    lantern(k, x, -7.4, true);
  }
  for (const x of [-5.5, 5.5]) lantern(k, x, 7.9, true);
  k.lights(V(-17, 4, 1.4), V(-17, 4, -7.4), FAIRY.calida, 0.5, 0.4);
  k.lights(V(17, 4, 1.4), V(17, 4, -7.4), FAIRY.calida, 0.5, 0.4);
  k.lights(V(-17, 4, 1.4), V(-5.5, 4, 7.9), FAIRY.fiesta, 0.7, 0.4);
  k.lights(V(17, 4, 1.4), V(5.5, 4, 7.9), FAIRY.fiesta, 0.7, 0.4);
  k.lights(V(-5.5, 4, 7.9), V(5.5, 4, 7.9), FAIRY.navidad, 0.6, 0.4);

  // Jardineras a los lados
  for (const s of [-1, 1]) for (const z of [-3, 5.4]) {
    b.box('wall', '#b3aa9c', 1.7, 0.5, 2.8, s * 16.6, 0.25, z);
    for (let i = 0; i < 9; i++) b.add('plain', new THREE.IcosahedronGeometry(range(r, 0.24, 0.44), 1), pick(r, ['#25492a', '#2f5a30', '#3f6b34']), T(s * 16.6 + range(r, -0.55, 0.55), 0.6, z + range(r, -1.1, 1.1)));
    k.solid(s * 16.6 - 0.85, s * 16.6 + 0.85, z - 1.4, z + 1.4, 0.8);
  }

  // Puesto de elotes y café
  b.within(T(-12.6, 0, 7.4), () => {
    b.box('paint', '#b3312f', 2.6, 1, 1.1, 0, 0.5, 0);
    b.box('plain', '#e8dcc0', 2.7, 0.07, 1.2, 0, 1.03, 0);
    for (const px of [-1.25, 1.25]) for (const pz of [-0.5, 0.5]) b.cylinder('metal', '#8f9498', 0.025, 0.025, 1.3, px, 1.7, pz, 6);
    for (let i = 0; i < 6; i++) b.box('plain', i % 2 ? '#f0e6d0' : '#c23a3f', 0.5, 0.05, 1.7, -1.25 + i * 0.5, 2.36, 0);
    b.cylinder('metal', '#c3c8ce', 0.24, 0.24, 0.4, -0.7, 1.26, 0, 18);
    for (let i = 0; i < 6; i++) b.add('plain', new THREE.CapsuleGeometry(0.04, 0.16, 4, 8).rotateX(Math.PI / 2), '#e8c04a', T(0.1 + i * 0.13, 1.1, 0));
    b.add('glow', new THREE.SphereGeometry(0.09, 12, 9), '#ffc88a', T(0, 2.2, 0), 2.6);
    fairy.string(b.toWorld(-1.3, 2.32, -0.86), b.toWorld(1.3, 2.32, -0.86), FAIRY.fiesta, 0.06, 0.2);
  });
  k.solid(-14, -11.2, 6.8, 8, 2.4);
  k.bulb(-12.6, 2.1, 6.9, 0xffb872, 26, 13, 0);

  // Autos estacionados junto al mirador y las casas del otro lado de la calle
  const cars: [number, number, string][] = [[-20.5, 14.2, '#c9c4b8'], [2.2, 14.2, '#8e1b1b'], [13.4, 14.2, '#23456e']];
  for (const [x, z, color] of cars) {
    b.within(T(x, -0.03, z), () => car(b, color));
    k.solid(x - 2.2, x + 2.2, z - 0.95, z + 0.95);
    obstacles.box({ x0: x - 2.1, x1: x + 2.1, y0: 0, y1: 0.95, z0: z - 0.84, z1: z + 0.84 });
    obstacles.box({ x0: x - 1.2, x1: x + 1.2, y0: 0.9, y1: 1.5, z0: z - 0.7, z1: z + 0.7 });
  }
  k.row(-34, 34, STREET, 0, Math.PI);
  for (let x = -66; x <= 66; x += 13.2) {
    const h = range(r, 9, 27), w = range(r, 5, 6.2), z = range(r, 34, 40);
    b.box('city', pick(r, TONES), w * 2, h, 13, x, h / 2, z);
    b.box('plain', '#23252b', w * 2 + 0.3, 0.3, 13.3, x, h, z);
    obstacles.box({ x0: x - w, x1: x + w, y0: 0, y1: h, z0: z - 6.5, z1: z + 6.5 });
  }

  // La ciudad: torres altas a los lados, edificios bajos al frente y avenidas entre ellos
  TOWERS.forEach((t, i) => tower(k, ...t, i));
  const onRoad = (x: number, z: number, hx: number, hz: number) => AVENUES.some(([a, c, d, e]) => (a === d ? Math.abs(x - a) < hx + 4 && z < c + 10 : Math.abs(z - c) < hz + 4 && e === c));
  for (let gx = -11; gx <= 11; gx++) for (let gz = -13; gz <= 0; gz++) {
    const x = gx * 15 + range(r, -1.5, 1.5), z = gz * 15 - 22 + range(r, -1.5, 1.5), hx = range(r, 4.4, 6), hz = range(r, 4.4, 6), d = Math.hypot(x, z);
    if (d > 205 || onRoad(x, z, hx, hz) || TOWERS.some(([a, c, w, h]) => Math.abs(x - a) < w + hx + 1 && Math.abs(z - c) < h + hz + 1)) continue;
    // Al frente no pasan del barandal; hacia los lados y al fondo van creciendo.
    const side = Math.min(1, Math.abs(x) / 90), top = GROUND + 9 + r() * 14 + (d > 60 ? 26 * r() * (0.35 + side) : 0) + (r() < 0.12 && d > 100 ? 24 : 0);
    b.box('city', pick(r, TONES), hx * 2, top - GROUND, hz * 2, x, (top + GROUND) / 2, z);
    b.box('plain', '#1d1f24', hx * 2 + 0.3, 0.3, hz * 2 + 0.3, x, top, z);
    if (d < 110) obstacles.box({ x0: x - hx, x1: x + hx, y0: GROUND, y1: top + 0.15, z0: z - hz, z1: z + hz });
    if (d < 90 && r() < 0.4) fairy.string(V(x - hx, top + 0.4, z + hz), V(x + hx, top + 0.4, z + hz), FAIRY[pick(r, ['calida', 'fiesta', 'hielo'])], 0, 0.8);
  }
  group.add(cityStreets(GROUND, 450));
  const autos = traffic(r, AVENUES, GROUND + 0.8);
  group.add(autos.mesh);

  const far = 90;
  solids.push({ x0: -far, x1: x0, z0: -far, z1 }, { x0: x1, x1: far, z0: -far, z1 }, { x0: -far, x1: far, z0: -far, z1: z0 }, { x0: -far, x1: far, z0: STREET - 0.1, z1: far });
  k.windows = cityWindows(r, 0.5);
  return k.finish({
    id: 'ciudad',
    cars: cars.map(([x, z]) => ({ x, z })),
    height: () => 0,
    spawn: { x: 0.4, z: 4.4, yaw: 0 },
    cover: { x: 1.4, y: 2, z: 5.5, yaw: 0.1, pitch: 0.16 },
    homes: [
      [-7.6, -10.6, false], [-8.6, -10.2, true], [-3, -11, false], [7.4, -10.8, false], [8.3, -10.3, true], [13.8, -9.2, false], [-14, -9, false], [-13.2, -8.2, true],
      [-10.6, 6, false], [-11.6, 5.8, false], [-6.6, 4.8, true], [9.6, 4.6, false], [8.4, 4.3, true], [14.2, 2.6, false], [-14.4, 1.2, false], [5.2, 11.6, false],
    ],
    dogs: [[11.4, 3.6], [-9.4, 3.4]],
    spots: [[0, -6.4], [-6.4, -4.6], [6.4, -4.8], [-11, -2.4], [11.2, -2.8], [-3.6, 0.4], [3.8, 0.6]],
    floor: GROUND + 0.05,
    puddles: { x0: x0 + 0.2, x1: x1 - 0.2, z0: z0 + 0.3, z1 },
    sea: null,
    beds: [['traffic', 0.05]],
    echo: 0.5,
    towers: TOWERS.map(([x, z, , , top]) => ({ x, y: top * 0.4, z })),
    bell: { x: -40, y: 20, z: -90 },
    update: autos.move,
  });
}
