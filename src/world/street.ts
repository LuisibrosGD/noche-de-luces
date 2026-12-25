import * as THREE from 'three';
import { pick, range } from '../core/random';
import { FAIRY } from './fairyLights';
import { car, christmasTree, house, Kit, lamp, T, tree, V } from './kit';
import type { Place } from './place';
import { asphalt } from './textures';
import { createTown } from './town';

const ROAD = 4.6;
const CURB = 7.4;
const END = 34;
const WALK_H = 0.15;

export function createStreet(): Place {
  const kit = new Kit(24);
  const { r, b, fairy, group, solids, obstacles } = kit;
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
  for (const s of [-1, 1]) {
    let z = -43;
    while (z < 40) {
      const w = range(r, 7.4, 9.6);
      b.within(T(s * CURB, WALK_H, z + w / 2, (-s * Math.PI) / 2), () => {
        const top = house(b, fairy, r, w, r() < 0.42 ? 2 : 1, kit.wallColor());
        obstacles.box({ x0: Math.min(s * CURB, s * 17), x1: Math.max(s * CURB, s * 17), y0: 0, y1: WALK_H + top, z0: z, z1: z + w + 0.05 });
      });
      z += w + 0.05;
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [-4.2, 4.2]) {
      b.within(T(x, 0, s * 44, s < 0 ? 0 : Math.PI), () => {
        const top = house(b, fairy, r, 8.35, x * s > 0 ? 2 : 1, kit.wallColor());
        obstacles.box({ x0: x - 4.2, x1: x + 4.2, y0: 0, y1: top, z0: Math.min(s * 44, s * 53), z1: Math.max(s * 44, s * 53) });
      });
    }
  }

  // Faroles, cables y series cruzando la calle
  const lampSpots: [number, number][] = [[-1, -24], [1, -8], [-1, 8], [1, 24]];
  for (const [s, z] of lampSpots) {
    const x = s * (ROAD + 0.45);
    b.within(T(x, WALK_H, z), () => lamp(b, s));
    solids.push({ x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12 });
    obstacles.box({ x0: x - 0.08, x1: x + 0.08, y0: 0, y1: 5.7, z0: z - 0.08, z1: z + 0.08 });
    const lx = x - s * 1.5;
    kit.bulb(lx, 5.6, z);
  }
  for (let i = 0; i < lampSpots.length - 1; i++) {
    const [s0, z0] = lampSpots[i];
    const [s1, z1] = lampSpots[i + 1];
    kit.lights(V(s0 * (ROAD + 0.45), 5.5, z0), V(s1 * (ROAD + 0.45), 5.5, z1), i % 2 ? FAIRY.fiesta : FAIRY.calida, 0.9);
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
  kit.bulb(0, 3.2, -32.8, 0xffb070, 45, 20, 0);

  const far = 60;
  solids.push(
    { x0: -far, x1: -CURB + 0.35, z0: -far, z1: far }, { x0: CURB - 0.35, x1: far, z0: -far, z1: far },
    { x0: -far, x1: far, z0: -far, z1: -43.6 }, { x0: -far, x1: far, z0: END, z1: far },
  );

  return kit.finish({
    id: 'calle',
    town: createTown(24, [{ x0: -17.5, x1: 17.5, z0: -54, z1: 54 }]),
    cars: cars.map(([x, z]) => ({ x, z })),
    height: (x) => (Math.abs(x) > ROAD ? WALK_H : 0),
    spawn: { x: 0.6, z: 9, yaw: 0 },
    cover: { x: 0.9, y: 1.75, z: 17, yaw: 0.1, pitch: 0.3 },
    homes: [
      [-6.1, 11.5, false], [-5.6, 12.3, true], [-6.4, 13.1, false], [6, 7.6, false], [5.6, 8.5, true], [6.3, 9.3, false], [5.5, 10, true],
      [-6, 2.4, false], [-5.6, 3.3, true], [6.2, -5.4, false], [5.7, -4.3, false], [-6.1, -14.5, false], [-5.6, -13.4, true], [6.1, 18.6, false], [5.6, 17.6, true], [-5.8, 22, false],
    ],
    dogs: [[-5.4, 10.2], [5.4, -6.4]],
    spots: [[-2.6, 10.6], [2.8, 9], [-2.4, 2.6], [2.4, -5], [-2, -12.6], [2.6, 18], [-2.2, 23.4]],
    floor: 0.03,
    puddles: { x0: -ROAD, x1: ROAD, z0: -44, z1: 40 },
    sea: null,
    beds: [['crickets', 0.022]],
    echo: 1,
    bell: { x: 0, y: 16, z: -70 },
  });
}
