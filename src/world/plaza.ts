import * as THREE from 'three';
import { range } from '../core/random';
import { FAIRY } from './fairyLights';
import { Kit, T, V } from './kit';
import type { Place } from './place';
import { cobble } from './textures';
import { createTown } from './town';

const SIDE = 19;
const BACK = 22;
const FRONT = -22;

/** Portal con arcos hacia +z; `n` arcos de 3.4 m y una planta con balcones encima. */
function portal(k: Kit, n: number, wall: string) {
  const { b, r, fairy } = k;
  const w = n * 3.4;
  const face = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, 4.3), new THREE.Vector2(-w / 2, 4.3)]);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 1.7 + i * 3.4;
    const hole = new THREE.Path();
    hole.moveTo(x - 1.25, 0.001);
    hole.lineTo(x - 1.25, 2.4);
    hole.absarc(x, 2.4, 1.25, Math.PI, 0, true);
    hole.lineTo(x + 1.25, 0.001);
    face.holes.push(hole);
  }
  b.add('wall', new THREE.ExtrudeGeometry(face, { depth: 0.5, bevelEnabled: false, curveSegments: 14 }), wall, T(0, 0, -0.5));
  b.box('wall', new THREE.Color(wall).multiplyScalar(0.8), w, 4.3, 0.2, 0, 2.15, -3.4);
  b.box('walk', '#b9a890', w, 0.12, 3.4, 0, 0.06, -1.7);
  b.box('plain', '#5a3a24', w, 0.12, 3.2, 0, 4.2, -1.8);
  b.box('wall', '#efe2c4', w + 0.3, 0.26, 0.4, 0, 4.42, 0.05);
  b.box('wall', wall, w, 3.7, 4, 0, 6.3, -2);
  b.box('wall', '#efe2c4', w + 0.4, 0.3, 0.55, 0, 8.2, 0.05);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 1.7 + i * 3.4;
    const warm = r() < 0.75 ? '#ffb866' : '#ff9d47';
    b.box('glow', warm, 1.7, 2.2, 0.05, x, 1.3, -3.27, range(r, 0.25, 0.6));
    b.box('plain', '#3b2415', 0.08, 2.2, 0.08, x, 1.3, -3.22);
    b.box('wall', '#efe2c4', 1.4, 2.4, 0.1, x, 6.15, 0.02);
    if (r() < 0.65) b.box('glow', warm, 1.05, 2.05, 0.06, x, 6.1, 0.06, range(r, 0.3, 0.6));
    else b.box('glass', '#0b1018', 1.05, 2.05, 0.06, x, 6.1, 0.06);
    b.box('plain', '#e9e0d0', 0.05, 2.05, 0.05, x, 6.1, 0.11);
    b.box('wall', '#efe2c4', 1.7, 0.12, 0.6, x, 4.9, 0.3);
    for (let j = 0; j <= 9; j++) b.rod('metal', '#14140f', V(x - 0.8 + j * 0.178, 4.95, 0.57), V(x - 0.8 + j * 0.178, 5.85, 0.57), 0.012, 5);
    b.box('metal', '#14140f', 1.65, 0.04, 0.04, x, 5.86, 0.57);
    // Farol colgado bajo cada arco.
    b.rod('metal', '#222', V(x, 4.1, -1.6), V(x, 3.3, -1.6), 0.012, 4);
    b.add('glow', new THREE.SphereGeometry(0.13, 12, 9), '#ffb45e', T(x, 3.2, -1.6), 2.4);
  }
  fairy.string(b.toWorld(-w / 2, 4.3, 0.3), b.toWorld(w / 2, 4.3, 0.3), FAIRY.calida, 0, 0.3);
  fairy.string(b.toWorld(-w / 2, 8.05, 0.38), b.toWorld(w / 2, 8.05, 0.38), FAIRY.navidad, 0, 0.3);
}

function church(k: Kit) {
  const { b, fairy } = k;
  const stone = '#d9b98a', trim = '#f1e3c6';
  b.box('wall', stone, 9.6, 11, 18, 0, 5.5, -9);
  // Remate curvo de la fachada.
  const top = new THREE.Shape();
  top.moveTo(-4.8, 0);
  top.lineTo(4.8, 0);
  top.bezierCurveTo(4.6, 1.4, 2.6, 1.1, 2.3, 2.1);
  top.bezierCurveTo(1.9, 3.3, 0.8, 3.4, 0, 3.4);
  top.bezierCurveTo(-0.8, 3.4, -1.9, 3.3, -2.3, 2.1);
  top.bezierCurveTo(-2.6, 1.1, -4.6, 1.4, -4.8, 0);
  b.add('wall', new THREE.ExtrudeGeometry(top, { depth: 0.8, bevelEnabled: false }), stone, T(0, 11, -0.8));
  b.box('metal', '#d8b45a', 0.12, 1.5, 0.12, 0, 15.1, -0.4);
  b.box('metal', '#d8b45a', 0.8, 0.12, 0.12, 0, 15.35, -0.4);
  b.box('wall', trim, 10, 0.35, 0.5, 0, 10.9, 0.12);
  b.box('wall', trim, 10, 0.3, 0.4, 0, 6.6, 0.1);
  // Puerta de arco con columnas.
  const arch = new THREE.Shape();
  arch.moveTo(-1.5, 0);
  arch.lineTo(-1.5, 3);
  arch.absarc(0, 3, 1.5, Math.PI, 0, true);
  arch.lineTo(1.5, 0);
  b.add('wall', new THREE.ExtrudeGeometry(arch, { depth: 0.3, bevelEnabled: false, curveSegments: 20 }).scale(1.28, 1.14, 1), trim, T(0, 0, 0));
  b.add('plain', new THREE.ExtrudeGeometry(arch, { depth: 0.08, bevelEnabled: false, curveSegments: 20 }), '#5b3018', T(0, 0.3, 0.3));
  b.box('plain', '#2c160a', 0.05, 4.2, 0.05, 0, 2.4, 0.4);
  for (const x of [-1, -0.5, 0.5, 1]) for (const y of [0.9, 1.7, 2.5, 3.3]) b.add('metal', new THREE.SphereGeometry(0.06, 8, 6), '#c9a54a', T(x, y, 0.4));
  for (const s of [-1, 1]) for (const x of [2.5, 3.9]) {
    b.cylinder('wall', trim, 0.27, 0.23, 5.8, s * x, 3.2, 0.35, 16);
    b.box('wall', trim, 0.75, 0.35, 0.75, s * x, 0.4, 0.35);
    b.box('wall', trim, 0.7, 0.3, 0.7, s * x, 6.2, 0.35);
  }
  // Rosetón encendido.
  b.add('wall', new THREE.TorusGeometry(1.25, 0.2, 12, 40), trim, T(0, 8.7, 0.08));
  const glass = ['#ff8a3a', '#e0364a', '#ffd166', '#3d7bd9', '#38a37a', '#9a4bd0'];
  for (let i = 0; i < 12; i++) {
    b.add('glow', new THREE.CircleGeometry(1.15, 4, (i / 12) * Math.PI * 2 + 0.05, Math.PI / 6 - 0.1), glass[i % 6], T(0, 8.7, 0.1), 0.75);
  }
  b.add('glow', new THREE.CircleGeometry(0.28, 18), '#ffe2a6', T(0, 8.7, 0.12), 1.2);
  // Torres con campanario y cúpula.
  for (const s of [-1, 1]) {
    b.within(T(s * 6.6, 0, -1.6), () => {
      b.box('wall', stone, 3.8, 11.2, 3.8, 0, 5.6, 0);
      b.box('wall', trim, 4.2, 0.35, 4.2, 0, 11.2, 0);
      for (const x of [-1.45, 1.45]) for (const z of [-1.45, 1.45]) b.box('wall', stone, 0.75, 3.4, 0.75, x, 13, z);
      b.box('wall', stone, 3.7, 0.7, 3.7, 0, 14.9, 0);
      b.box('wall', trim, 4.1, 0.3, 4.1, 0, 15.35, 0);
      const bell = new THREE.LatheGeometry([[0, 0.95], [0.2, 0.93], [0.32, 0.75], [0.38, 0.35], [0.56, 0.05], [0.6, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
      b.add('metal', bell, '#a8803a', T(0, 12.8, 0));
      b.box('plain', '#4a2f1a', 3, 0.14, 0.14, 0, 13.85, 0);
      b.add('paint', new THREE.SphereGeometry(1.75, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), '#2f6f9c', T(0, 15.5, 0));
      for (let i = 0; i < 8; i++) b.add('wall', new THREE.TorusGeometry(1.76, 0.07, 6, 16, Math.PI / 2), trim, new THREE.Matrix4().makeRotationY((i / 8) * Math.PI * 2).setPosition(0, 15.5, 0));
      b.cylinder('wall', trim, 0.3, 0.24, 0.7, 0, 17.4, 0, 12);
      b.box('metal', '#d8b45a', 0.09, 1.1, 0.09, 0, 18.2, 0);
      b.box('metal', '#d8b45a', 0.55, 0.09, 0.09, 0, 18.35, 0);
      b.box('glass', '#0b1018', 0.8, 1.7, 0.1, 0, 7.7, 1.9);
      b.box('glow', '#ffb866', 0.8, 1.7, 0.1, 0, 3.4, 1.9, 0.35);
      for (const x of [-1.95, 1.95]) fairy.string(b.toWorld(x, 0.4, 1.98), b.toWorld(x, 15.2, 1.98), FAIRY.calida, 0, 0.3);
      fairy.string(b.toWorld(-1.95, 15.2, 2), b.toWorld(1.95, 15.2, 2), FAIRY.calida, 0, 0.3);
    });
  }
  fairy.string(b.toWorld(-4.8, 11.1, 0.4), b.toWorld(-2.3, 13.1, 0.1), FAIRY.calida, -0.1, 0.25);
  fairy.string(b.toWorld(-2.3, 13.1, 0.1), b.toWorld(0, 14.4, 0.1), FAIRY.calida, -0.25, 0.25);
  fairy.string(b.toWorld(0, 14.4, 0.1), b.toWorld(2.3, 13.1, 0.1), FAIRY.calida, -0.25, 0.25);
  fairy.string(b.toWorld(2.3, 13.1, 0.1), b.toWorld(4.8, 11.1, 0.4), FAIRY.calida, -0.1, 0.25);
  for (let i = 0; i < 3; i++) b.box('walk', '#c2b193', 9 - i * 0.8, 0.13, 2.6 - i * 0.6, 0, 0.065 + i * 0.13, 1.3 - i * 0.3);
}

function kiosk(k: Kit) {
  const { b, fairy } = k;
  const at = (i: number, d: number) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [Math.cos(a) * d, Math.sin(a) * d] as const; };
  b.add('wall', new THREE.CylinderGeometry(3.2, 3.35, 0.9, 8).rotateY(Math.PI / 8), '#c7a57c', T(0, 0.45, 0));
  b.add('walk', new THREE.CylinderGeometry(3.32, 3.32, 0.1, 8).rotateY(Math.PI / 8), '#d8c4a0', T(0, 0.92, 0));
  for (let i = 0; i < 8; i++) {
    const [x, z] = at(i, 2.95), [x1, z1] = at(i + 1, 2.95);
    b.cylinder('metal', '#1f5145', 0.075, 0.06, 2.9, x, 2.4, z, 12);
    b.add('metal', new THREE.SphereGeometry(0.11, 12, 8), '#c9a54a', T(x, 3.75, z));
    fairy.string(V(x + KX, 3.72, z + KZ), V(x1 + KX, 3.72, z1 + KZ), FAIRY.fiesta, 0.3, 0.2);
    if (i === 1) continue; // la entrada, hacia la plaza
    for (const y of [1.15, 1.85]) b.rod('metal', '#1f5145', V(x, y, z), V(x1, y, z1), 0.028);
    for (let j = 1; j < 9; j++) {
      const t = j / 9;
      b.rod('metal', '#1f5145', V(x + (x1 - x) * t, 1.15, z + (z1 - z) * t), V(x + (x1 - x) * t, 1.85, z + (z1 - z) * t), 0.013, 5);
    }
  }
  b.add('plain', new THREE.ConeGeometry(3.75, 1.5, 8, 1, true).rotateY(Math.PI / 8), '#8f3a24', T(0, 4.6, 0));
  b.add('plain', new THREE.CylinderGeometry(3.72, 3.72, 0.12, 8).rotateY(Math.PI / 8), '#e2cfa6', T(0, 3.88, 0));
  b.cylinder('metal', '#c9a54a', 0.12, 0.03, 0.9, 0, 5.7, 0, 12);
  for (let i = 0; i < 4; i++) b.box('walk', '#c2b193', 1.7, 0.23, 0.34, 0, 0.115 + i * 0.23, 4.35 - i * 0.34);
  b.add('glow', new THREE.SphereGeometry(0.16, 12, 9), '#ffcf8a', T(0, 3.5, 0), 2.6);
}
const KX = 0, KZ = -5;

/** Farol de hierro con globo de luz. */
function globe(k: Kit, x: number, z: number) {
  const { b } = k;
  b.cylinder('metal', '#1d2b28', 0.17, 0.1, 0.5, x, 0.25, z, 12);
  b.cylinder('metal', '#1d2b28', 0.055, 0.042, 3.1, x, 1.95, z, 12);
  b.cylinder('metal', '#1d2b28', 0.05, 0.17, 0.16, x, 3.52, z, 12);
  b.add('glow', new THREE.SphereGeometry(0.21, 18, 13), '#ffc078', T(x, 3.78, z), 2.4);
  k.solid(x - 0.14, x + 0.14, z - 0.14, z + 0.14, 3.95);
  k.bulb(x, 3.8, z, 0xffa45a, 62, 24, 2.4);
}

/** Puesto con toldo de rayas, vaporera y vasos. */
export function stall(k: Kit, x: number, z: number, ry: number) {
  const { b, fairy } = k;
  b.within(T(x, 0, z, ry), () => {
    b.box('plain', '#a8432c', 2.6, 0.95, 0.9, 0, 0.475, 0);
    b.box('plain', '#e9d9b4', 2.75, 0.07, 1.05, 0, 0.98, 0);
    for (const px of [-1.3, 1.3]) for (const pz of [-0.55, 0.6]) b.cylinder('metal', '#c8c8c8', 0.025, 0.025, 2.4, px, 1.2, pz, 8);
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Matrix4().makeRotationX(0.28).setPosition(-1.34 + i * 0.335, 2.42, 0.1);
      b.add('plain', new THREE.BoxGeometry(0.335, 0.03, 1.9), i % 2 ? '#f3e8d2' : '#c5283a', m);
      b.box('plain', i % 2 ? '#f3e8d2' : '#c5283a', 0.335, 0.22, 0.02, -1.34 + i * 0.335, 2.05, 1.0);
    }
    b.cylinder('metal', '#b9bdc2', 0.27, 0.27, 0.42, -0.75, 1.22, 0, 20);
    b.cylinder('metal', '#d6d9dd', 0.28, 0.2, 0.06, -0.75, 1.46, 0, 20);
    for (let i = 0; i < 7; i++) b.cylinder('plain', i % 2 ? '#f4efe3' : '#d2402f', 0.045, 0.06, 0.14, 0.05 + (i % 4) * 0.2, 1.08, i < 4 ? 0.1 : -0.15, 10);
    b.add('glow', new THREE.SphereGeometry(0.08, 10, 8), '#ffd08a', T(0, 2.05, 0.1), 2.4);
    fairy.string(b.toWorld(-1.4, 2, 1.04), b.toWorld(1.4, 2, 1.04), FAIRY.fiesta, 0.08, 0.16);
  });
  const c = Math.abs(Math.cos(ry)) > 0.5;
  const hx = c ? 1.4 : 0.6, hz = c ? 0.6 : 1.4;
  k.solid(x - hx, x + hx, z - hz, z + hz, 1);
}

/** Banca de hierro mirando a +z. */
function bench(k: Kit, x: number, z: number, ry: number) {
  const { b } = k;
  b.within(T(x, 0, z, ry), () => {
    for (const s of [-0.8, 0.8]) {
      b.box('metal', '#1f3d36', 0.06, 0.45, 0.42, s, 0.225, 0);
      b.rod('metal', '#1f3d36', V(s, 0.44, -0.2), V(s, 0.95, -0.32), 0.03);
    }
    for (let i = 0; i < 4; i++) b.box('plain', '#7a4a28', 1.8, 0.035, 0.09, 0, 0.46, -0.16 + i * 0.115);
    for (let i = 0; i < 3; i++) b.box('plain', '#7a4a28', 1.8, 0.09, 0.03, 0, 0.6 + i * 0.14, -0.24 - i * 0.033);
  });
  const h = Math.abs(Math.cos(ry)) > 0.5 ? [0.95, 0.32] : [0.32, 0.95];
  k.solid(x - h[0], x + h[0], z - h[1], z + h[1], 0.5);
}

export function createPlaza(): Place {
  const k = new Kit(51);
  const { b, group, solids, obstacles } = k;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(SIDE * 2 + 8, 60).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: cobble(), roughness: 0.88, color: 0x9c948c }),
  );
  const uv = ground.geometry.attributes.uv, gp = ground.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, gp.getX(i), gp.getZ(i));
  ground.receiveShadow = true;
  group.add(ground);

  b.within(T(0, 0, FRONT), () => church(k));
  obstacles.box({ x0: -4.8, x1: 4.8, y0: 0, y1: 13, z0: FRONT - 18, z1: FRONT });
  for (const s of [-1, 1]) obstacles.box({ x0: s * 6.6 - 1.9, x1: s * 6.6 + 1.9, y0: 0, y1: 17, z0: FRONT - 3.5, z1: FRONT + 0.3 });
  k.row(-27, -8.6, FRONT - 1, 0, 0);
  k.row(8.6, 27, FRONT - 1, 0, 0);
  k.row(-27, 27, BACK, 0, Math.PI);
  for (const s of [-1, 1]) {
    b.within(T(s * SIDE, 0, -1, (-s * Math.PI) / 2), () => portal(k, 12, s < 0 ? '#c9653f' : '#d2a03e'));
    obstacles.box({ x0: Math.min(s * (SIDE + 3.4), s * 26), x1: Math.max(s * (SIDE + 3.4), s * 26), y0: 0, y1: 8.4, z0: -21.4, z1: 19.4 });
    obstacles.box({ x0: Math.min(s * SIDE, s * 26), x1: Math.max(s * SIDE, s * 26), y0: 4.1, y1: 8.4, z0: -21.4, z1: 19.4 });
    for (let i = 0; i <= 12; i++) {
      const z = -21.4 + i * 3.4;
      const x = s * (SIDE + 0.25);
      k.solid(x - 0.3, x + 0.3, z - 0.45, z + 0.45, 4.2);
    }
  }

  b.within(T(KX, 0, KZ), () => kiosk(k));
  k.solid(KX - 2.7, KX + 2.7, KZ - 2.7, KZ + 2.7, 0.95);
  k.solid(KX - 0.95, KX + 0.95, KZ + 2.6, KZ + 4.6, 0.5);
  solids.push({ x0: KX - 3.2, x1: KX + 3.2, z0: KZ - 1.4, z1: KZ + 1.4 }, { x0: KX - 1.4, x1: KX + 1.4, z0: KZ - 3.2, z1: KZ + 3.2 });
  obstacles.box({ x0: KX - 3, x1: KX + 3, y0: 3.85, y1: 4.7, z0: KZ - 3, z1: KZ + 3 });
  obstacles.box({ x0: KX - 1.5, x1: KX + 1.5, y0: 4.7, y1: 5.4, z0: KZ - 1.5, z1: KZ + 1.5 });

  for (const x of [-8, 8]) for (const z of [-11, 7]) globe(k, x, z);
  k.bulb(0, 6, FRONT + 7, 0xffb46a, 150, 30, 0);
  for (const [x, z] of [[-12.5, -13], [12.5, -13], [-13, 13], [13, 13]]) {
    b.cylinder('wall', '#c7a57c', 1.15, 1.1, 0.45, x, 0.225, z, 18);
    k.tree(x, z, 0.3);
    solids.push({ x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1 });
    obstacles.box({ x0: x - 1, x1: x + 1, y0: 0, y1: 0.45, z0: z - 1, z1: z + 1 });
  }
  stall(k, 13.6, 1.5, -Math.PI / 2);
  stall(k, 13.6, 5.6, -Math.PI / 2);
  bench(k, -9.6, -3, Math.PI / 2);
  bench(k, -9.6, 2.4, Math.PI / 2);
  bench(k, 9.4, -4.6, -Math.PI / 2);

  // Papel picado que cruza la plaza por encima de las cabezas.
  for (const [z, y] of [[8.5, 5.4], [12.5, 5.6], [16.5, 5.4], [-10.8, 5.8]]) k.papel(V(-SIDE, y, z), V(SIDE, y, z + 0.8), 1.1);
  for (const s of [-1, 1]) for (const z of [2, -9]) k.lights(V(KX + s * 3.4, 4.1, KZ), V(s * SIDE, 6, z), FAIRY.calida, 0.7);

  const far = 60;
  solids.push(
    { x0: -far, x1: -SIDE - 3.1, z0: -far, z1: far }, { x0: SIDE + 3.1, x1: far, z0: -far, z1: far },
    { x0: -far, x1: far, z0: -far, z1: FRONT + 2.4 }, { x0: -far, x1: far, z0: BACK - 0.5, z1: far },
  );
  return k.finish({
    id: 'plaza',
    town: createTown(51, [{ x0: -28.5, x1: 28.5, z0: FRONT - 19, z1: BACK + 10 }]),
    cars: [],
    height: (x) => (Math.abs(x) > SIDE ? 0.12 : 0),
    spawn: { x: 0.5, z: 11, yaw: 0 },
    cover: { x: 3.5, y: 1.8, z: 16.5, yaw: 0.2, pitch: 0.24 },
    homes: [
      [-7.6, 9.6, false], [-6.9, 10.4, true], [-7.9, 11, false], [7.4, 9.2, false], [6.8, 10, true], [12, 2.6, false], [12, 4.4, false], [11.7, 3.5, true],
      [-8.2, -2.4, false], [-8, 1.8, true], [-8.4, 2.9, false], [7.8, -8.6, false], [6.9, -8, true], [-6.6, -12.6, false], [3.6, -15.5, false], [4.3, -14.9, true], [1.6, 17.4, false], [2.4, 17, false],
    ],
    dogs: [[-5.6, 6.4], [10.6, 8.6]],
    spots: [[-4, 6], [4.2, 5.4], [-4.6, 13.6], [5, 14.4], [-6, -8.4], [5.6, -12.4], [0.4, 2.8]],
    floor: 0.03,
    puddles: { x0: -SIDE + 0.1, x1: SIDE - 0.1, z0: FRONT + 0.2, z1: BACK },
    sea: null,
    beds: [['crickets', 0.007]],
    echo: 1.15,
    bell: { x: -6.6, y: 13, z: FRONT - 1.6 },
  });
}
