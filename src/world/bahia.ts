import * as THREE from 'three';
import { outside } from '../core/ground';
import { pick, range } from '../core/random';
import { Batch } from './batch';
import { DECK, lancha, LANCHA, OPEN, skiff } from './boats';
import { FAIRY } from './fairyLights';
import { createHills } from './hills';
import { Kit, lamp, T, V } from './kit';
import type { Box, Place } from './place';
import { createTown } from './town';

const SEA_Y = -0.75;
/** Dónde acaba el malecón y empieza el agua. */
const SHORE = 8;
const LAND = 14;
/** Cuánto se hunden las lanchas grandes: deja su cubierta un poco abajo del muelle. */
const DRAFT = 0.39;
const BOARD = SEA_Y - DRAFT + DECK;
const RAFT_Y = -0.15;

/** Por dónde se camina: el malecón, el muelle con su plataforma y la balsa. */
const QUAY: Box = { x0: -24, x1: 24, z0: SHORE, z1: LAND };
const PIER: Box = { x0: -3.2, x1: 3.2, z0: -11.5, z1: SHORE };
const PLATFORM: Box = { x0: -9, x1: 9, z0: -20, z1: -11.5 };
const RAFT: Box = { x0: 10.6, x1: 17.4, z0: -20.4, z1: -12.4 };
const RAFT_RAMP: Box = { x0: 9, x1: 10.6, z0: -17.4, z1: -15.4 };
/** Lancha amarrada al muelle, a la que se sube, y las tres que están fondeadas. */
const MOORED = { x: -13.2, z: -15.4, across: false };
const CREWS = [{ x: -17, z: -36, across: false }, { x: 16, z: -40, across: true }, { x: -1, z: -49, across: true }];
const RAMP: Box = { x0: MOORED.x + OPEN.x, x1: -9, z0: -16.6, z1: -14.8 };

const inside = (b: Box, x: number, z: number) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
/** Cubierta libre de una lancha; atravesada, la proa mira hacia -x. */
const deckOf = ({ x, z, across }: typeof MOORED): Box => (across
  ? { x0: x + OPEN.z0, x1: x + OPEN.z1, z0: z - OPEN.x, z1: z + OPEN.x }
  : { x0: x - OPEN.x, x1: x + OPEN.x, z0: z + OPEN.z0, z1: z + OPEN.z1 });
const hullOf = ({ x, z, across }: typeof MOORED): Box => {
  const a = LANCHA.L * 0.46, c = LANCHA.W;
  return across ? { x0: x - a, x1: x + a, z0: z - c, z1: z + c } : { x0: x - c, x1: x + c, z0: z - a, z1: z + a };
};

/** Tablones a lo largo de z, con vigas y pilotes hasta el fondo. */
function planks(k: Kit, a: Box, y: number, piles: boolean) {
  const { b, r } = k, w = a.x1 - a.x0, cx = (a.x0 + a.x1) / 2;
  const n = Math.round((a.z1 - a.z0) / 0.32), s = (a.z1 - a.z0) / n;
  for (let i = 0; i < n; i++) b.box('plain', pick(r, ['#8a6a4a', '#7d5f42', '#937252', '#806046']), w, 0.07, s - 0.02, cx, y - 0.035, a.z0 + (i + 0.5) * s);
  for (const x of [a.x0 + 0.12, a.x1 - 0.12]) b.box('plain', '#5a4330', 0.2, 0.26, a.z1 - a.z0, x, y - 0.2, (a.z0 + a.z1) / 2);
  for (const z of [a.z0 + 0.12, a.z1 - 0.12]) b.box('plain', '#5a4330', w, 0.26, 0.2, cx, y - 0.2, z);
  if (!piles) return;
  for (let z = a.z0 + 0.3; z < a.z1; z += 2.7) for (let x = a.x0 + 0.2; x <= a.x1; x += w - 0.4 > 8 ? (w - 0.4) / 4 : w - 0.4) {
    b.cylinder('plain', '#4a382a', 0.15, 0.14, 3, x, y - 1.55, z, 9);
  }
}

/** Barandal de postes con cuerda y focos entre los puntos dados. */
function rail(k: Kit, pts: [number, number][], y = 0) {
  const { b } = k;
  pts.forEach(([x, z], i) => {
    b.cylinder('plain', '#5e4531', 0.07, 0.06, 1.05, x, y + 0.5, z, 8);
    b.cylinder('plain', '#e9e2d0', 0.075, 0.075, 0.1, x, y + 1.02, z, 8);
    if (!i) return;
    const [px, pz] = pts[i - 1], n = 6, at = (t: number) => V(px + (x - px) * t, y + 0.92 - 0.16 * 4 * t * (1 - t), pz + (z - pz) * t);
    for (let j = 0; j < n; j++) b.rod('plain', '#b9a37c', at(j / n), at((j + 1) / n), 0.018, 5);
    k.fairy.string(V(px, y + 1.02, pz), V(x, y + 1.02, z), FAIRY.calida, 0.14, 0.26);
  });
}

/** Poste con farol para el muelle. */
function mast(k: Kit, x: number, z: number, power = 60) {
  const { b } = k;
  b.cylinder('plain', '#5e4531', 0.09, 0.07, 3.6, x, 1.8, z, 10);
  b.add('metal', new THREE.ConeGeometry(0.28, 0.2, 12), '#26302f', T(x, 3.98, z));
  b.add('glow', new THREE.SphereGeometry(0.16, 14, 10), '#ffc078', T(x, 3.78, z), 2.4);
  k.solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1, 3.9);
  k.bulb(x, 3.75, z, 0xffa45a, power, 22, 2.2);
}

/** Faro al final de la escollera; devuelve el haz, que gira. */
function lighthouse(k: Kit, x: number, z: number) {
  const { b, r, group } = k;
  for (let i = 0; i < 130; i++) {
    const t = i / 130, s = range(r, 0.9, 2);
    b.add('plain', new THREE.IcosahedronGeometry(s, 0), pick(r, ['#5a5652', '#6b665f', '#4c4a48']), T(x + t * 62 + range(r, -2, 2), SEA_Y + range(r, -0.7, 0.4), z + t * 34 + range(r, -2, 2), r() * 6));
  }
  for (let i = 0; i < 5; i++) b.cylinder('wall', i % 2 ? '#c5342c' : '#efe9dc', 1.9 - i * 0.16, 1.74 - i * 0.16, 2.6, x, 1.6 + i * 2.6, z, 24);
  b.cylinder('metal', '#2b2f33', 1.7, 1.7, 0.18, x, 13, z, 24);
  b.cylinder('glow', new THREE.Color('#fff0c8').multiplyScalar(2.4), 0.62, 0.62, 1.3, x, 13.8, z, 16);
  b.add('plain', new THREE.ConeGeometry(1.1, 1, 20), '#c5342c', T(x, 15, z));
  const beam = new THREE.Group();
  const light = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vN, vE;
      varying float vFar;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal;
        vE = -mv.xyz;
        vFar = abs(position.x) / 95.0;
        gl_Position = projectionMatrix * mv;
      }`,
    // Se apaga hacia lo lejos y en las orillas: de otro modo se vería como un cono de vidrio.
    fragmentShader: `
      varying vec3 vN, vE;
      varying float vFar;
      void main() {
        float edge = abs(dot(normalize(vN), normalize(vE)));
        gl_FragColor = vec4(vec3(1.0, 0.92, 0.74) * 0.055 * edge * edge * pow(max(1.0 - vFar, 0.0), 1.6), 1.0);
      }`,
  });
  for (const s of [-1, 1]) {
    const len = 95, g = new THREE.ConeGeometry(6.5, len, 26, 1, true).translate(0, -len / 2, 0).rotateZ((s * Math.PI) / 2);
    beam.add(new THREE.Mesh(g, light));
  }
  beam.position.set(x, 13.8, z);
  group.add(beam);
  return beam;
}

export function createBahia(): Place {
  const k = new Kit(112);
  const { b, r, fairy, group, solids, obstacles } = k;

  // Malecón, con su muro hasta el agua
  b.box('walk', '#a9a397', 190, 0.12, 12, 0, -0.06, SHORE + 6);
  b.box('wall', '#8f877a', 190, 2.4, 0.5, 0, -1.2, SHORE + 0.24);
  for (let x = -92; x < 92; x += 2.4) if (Math.abs(x + 1.2) > PIER.x1 + 0.6) {
    b.box('wall', '#d9cfba', 0.36, 0.62, 0.36, x, 0.31, SHORE + 0.3);
    b.box('wall', '#e8dfcb', 2.4, 0.13, 0.42, x + 1.2, 0.68, SHORE + 0.3);
  }
  for (const s of [-1, 1]) k.solid(s > 0 ? PIER.x1 + 0.3 : QUAY.x0, s > 0 ? QUAY.x1 : PIER.x0 - 0.3, SHORE, SHORE + 0.55, 0.74);
  k.row(-46, 46, LAND + 1.6, 0, Math.PI);
  for (const x of [-15, 15]) b.within(T(x, 0, SHORE + 1.1, Math.PI / 2), () => lamp(b, 1));

  planks(k, PIER, 0, true);
  planks(k, PLATFORM, 0, true);
  planks(k, RAFT, RAFT_Y, false);
  for (let x = RAFT.x0 + 0.7; x < RAFT.x1; x += 1.35) b.add('plain', new THREE.CylinderGeometry(0.36, 0.36, 7.6, 14).rotateX(Math.PI / 2), '#2f5f8f', T(x, RAFT_Y - 0.62, (RAFT.z0 + RAFT.z1) / 2));
  b.box('plain', '#8a6a4a', 1.9, 0.06, 1.9, 9.8, -0.05, -16.4);
  rail(k, [[-3.1, 7.4], [-3.1, 3.6], [-3.1, -0.2], [-3.1, -4], [-3.1, -7.8], [-3.1, -11.5]]);
  rail(k, [[3.1, 7.4], [3.1, 3.6], [3.1, -0.2], [3.1, -4], [3.1, -7.8], [3.1, -11.5]]);
  rail(k, [[-3.1, -11.6], [-6, -11.6], [-8.9, -11.6], [-8.9, -14.6]]);
  rail(k, [[3.1, -11.6], [6, -11.6], [8.9, -11.6], [8.9, -15.2]]);
  rail(k, [[-8.9, -16.8], [-8.9, -19.9], [-5.3, -19.9]]);
  rail(k, [[8.9, -17.6], [8.9, -19.9], [5.3, -19.9]]);
  rail(k, [[RAFT.x1 - 0.1, -12.5], [RAFT.x1 - 0.1, -16.4], [RAFT.x1 - 0.1, -20.3]], RAFT_Y);

  mast(k, -2.9, 1.7);
  mast(k, 2.9, -7);
  mast(k, -8.5, -12);
  mast(k, 8.5, -12);
  k.bulb(-13.4, 5.5, SHORE + 1.2, 0xffa45a, 80, 30, 2.6);

  // Cajas, redes y boyas sobre el muelle
  for (const [x, z, c] of [[-7.9, -13.2, '#8a6a42'], [-7.2, -12.7, '#7a5a38'], [7.6, -12.7, '#8a6a42']] as const) {
    b.box('plain', c, 0.62, 0.5, 0.5, x, 0.25, z);
    for (const y of [0.1, 0.4]) b.box('plain', '#5e4531', 0.66, 0.06, 0.54, x, y, z);
    k.solid(x - 0.33, x + 0.33, z - 0.27, z + 0.27, 0.5);
  }
  for (let i = 0; i < 5; i++) b.add('plain', new THREE.SphereGeometry(0.17, 14, 10), i % 2 ? '#e8542a' : '#f0e6d0', T(6.6 + (i % 3) * 0.3, 0.16 + (i > 2 ? 0.26 : 0), -12.4 - (i > 2 ? 0.05 : (i % 2) * 0.3)));

  // Lancha amarrada, con su rampa
  const boats: [typeof MOORED, string, string][] = [[MOORED, '#2f6fb0', '#f0e3c4'], [CREWS[0], '#c9443a', '#f0e3c4'], [CREWS[1], '#e2ddd0', '#2f7f62'], [CREWS[2], '#d99a2c', '#23456e']];
  boats.forEach(([at, color, trim], i) => {
    b.within(T(at.x, SEA_Y - DRAFT, at.z, at.across ? Math.PI / 2 : 0), () => lancha(b, fairy, color, trim, i % 2 ? FAIRY.fiesta : FAIRY.calida));
    const h = hullOf(at), d = deckOf(at);
    obstacles.box({ ...h, y0: SEA_Y - 1, y1: BOARD });
    // Bordas y caseta.
    const rim = SEA_Y - DRAFT + LANCHA.H, cabin = BOARD + 2.1;
    if (at.across) {
      for (const z of [h.z0, h.z1 - 0.12]) obstacles.box({ x0: h.x0 + 2, x1: h.x1, z0: z, z1: z + 0.12, y0: BOARD, y1: rim });
      obstacles.box({ x0: d.x1 + 0.25, x1: d.x1 + 2.6, z0: at.z - 1.3, z1: at.z + 1.3, y0: BOARD, y1: cabin });
    } else {
      for (const x of [h.x0, h.x1 - 0.12]) obstacles.box({ x0: x, x1: x + 0.12, z0: h.z0 + 2, z1: h.z1, y0: BOARD, y1: rim });
      obstacles.box({ x0: at.x - 1.3, x1: at.x + 1.3, z0: d.z1 + 0.25, z1: d.z1 + 2.6, y0: BOARD, y1: cabin });
    }
  });
  const rim = SEA_Y - DRAFT + LANCHA.H + 0.07, edge = MOORED.x + LANCHA.W;
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7, x = -8.8 + (edge - 0.1 + 8.8) * t;
    b.add('plain', new THREE.BoxGeometry(0.34, 0.06, 1.7), i % 2 ? '#a88560' : '#94734f', new THREE.Matrix4().makeRotationZ(-Math.atan2(rim, edge + 8.8)).setPosition(x, rim * t, -15.7));
  }
  b.box('plain', '#94734f', 0.34, 0.24, 1.3, edge - 0.32, BOARD + 0.12, -15.7);
  for (const z of [-11, -20]) b.rod('plain', '#c9b78e', V(-8.9, 0.1, Math.max(-19.6, z)), V(MOORED.x + 1.9, 0.5, z), 0.022, 5);

  // Lanchas chicas que se mecen en sus amarres
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, color: new THREE.Color(0.62, 0.62, 0.62) });
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }), flame = new THREE.MeshBasicMaterial({ vertexColors: true });
  const paint = ['#d9e4e8', '#c9443a', '#2f8f9a', '#e0a83a', '#3f7f5a', '#f0e6d0'];
  const small = ([[-7.4, -2.2, 0.3], [-9.6, 2.6, -0.5], [7, 1.2, -0.25], [9.4, -4.6, 0.6], [-21, -6.4, 1.1], [21, -4, -0.8], [26, -26, 0.4], [-29, -23, -0.3], [-8, -30, 1.4], [7.4, -31, -1.2]] as const).map(([x, z, ry], i) => {
    const own = new Batch();
    skiff(own, paint[i % paint.length], paint[(i + 2) % paint.length]);
    // Un farol en la proa: es lo que más se refleja.
    own.cylinder('metal', '#2b2f33', 0.02, 0.02, 1, 0, 1.4, -1.5, 6);
    own.add('glow', new THREE.SphereGeometry(0.11, 10, 8), i % 3 ? '#ffb868' : '#ffe0b0', T(0, 1.95, -1.5), 2.6);
    const g = own.build({ plain: wood, metal: steel, glow: flame });
    g.position.set(x, SEA_Y - 0.16, z);
    g.rotation.set(0, ry, 0, 'YXZ');
    group.add(g);
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    obstacles.box({ x0: x - 0.7 * c - 1.9 * s, x1: x + 0.7 * c + 1.9 * s, z0: z - 1.9 * c - 0.7 * s, z1: z + 1.9 * c + 0.7 * s, y0: SEA_Y - 1, y1: SEA_Y + 0.5 });
    return { g, phase: r() * 7, ry };
  });

  // Del otro lado de la bahía, cerros con su pueblo prendido
  const shore = createHills(31, { near: 118, far: 230, from: -1.75, to: 1.75, y: SEA_Y - 0.4, grass: '#3c4636', rock: '#544c42', peak: (a) => 24 + 10 * Math.sin(a * 4 + 2) + 7 * Math.sin(a * 9 + 1) + 12 * Math.exp(-(((a + 0.5) / 0.35) ** 2)) });
  group.add(shore.mesh);
  for (let i = 0; i < 620; i++) {
    const a = range(r, -1.5, 1.5), crowd = 0.5 + 0.5 * Math.sin(a * 5 + 0.6), p = shore.at(a, 0.015 + r() ** 2.2 * (0.12 + 0.3 * crowd));
    fairy.bulb(p.setY(p.y + 1.6), pick(r, [[1, 0.6, 0.24], [1, 0.6, 0.24], [1, 0.75, 0.45], [0.8, 0.88, 1], [0.3, 0.9, 0.6]]));
  }
  const beam = lighthouse(k, 40, -72);

  const zones = [QUAY, PIER, PLATFORM, RAFT, RAFT_RAMP, RAMP, deckOf(MOORED), ...CREWS.map(deckOf)];
  solids.push(...outside(zones, 140));
  // Todo lo que se pisa son cajas; el fondo para lo que cae es la superficie del mar.
  obstacles.deck = { x0: 0, x1: 0, z0: 0, z1: 0 };
  for (const [z, y] of [[QUAY, 0], [PIER, 0], [PLATFORM, 0], [RAFT, RAFT_Y], [RAFT_RAMP, -0.02]] as const) {
    obstacles.box({ ...z, ...(z === QUAY && { x0: -95, x1: 95, z1: 60 }), y0: z === QUAY ? -4 : y - 0.35, y1: y });
  }
  obstacles.box({ x0: -400, x1: 400, z0: -400, z1: SHORE, y0: -30, y1: SEA_Y });
  obstacles.waterline = SEA_Y;
  const dry = [QUAY, PIER, PLATFORM, RAFT, RAFT_RAMP, RAMP, hullOf(MOORED), ...CREWS.map(hullOf)];
  obstacles.water = (x, z) => z < SHORE && !dry.some((d) => inside(d, x, z));

  const decks = [MOORED, ...CREWS].map(hullOf);
  const height = (x: number, z: number) => {
    if (z >= SHORE || inside(PIER, x, z) || inside(PLATFORM, x, z)) return 0;
    if (inside(RAFT, x, z)) return RAFT_Y;
    if (inside(RAFT_RAMP, x, z)) return ((9 - x) / 1.6) * -RAFT_Y;
    if (inside(RAMP, x, z)) return x > edge ? (rim * (x + 9)) / (edge + 9) : BOARD + ((rim - BOARD) * (x - RAMP.x0)) / (edge - RAMP.x0);
    return decks.some((d) => inside(d, x, z)) ? BOARD : SEA_Y;
  };

  return k.finish({
    id: 'bahia',
    town: createTown(112, [{ x0: -48, x1: 48, z0: 0, z1: LAND + 11 }], { z0: LAND + 2 }),
    cars: [],
    height,
    spawn: { x: 0.4, z: -8.6, yaw: 0 },
    cover: { x: 1.6, y: 2, z: -4.5, yaw: 0.16, pitch: 0.08 },
    homes: [
      [-7.6, -18.4, false], [-6.6, -18.9, true], [7.4, -18.8, false], [6.4, -18.9, true], [-7.4, -14.6, false], [7.6, -14, false], [-2.2, -3.4, false], [-1.7, -4.4, true], [2.2, 2.4, false],
      [-12.8, -13.3, false], [16.4, -13.4, false], [1.8, 10.6, false], [2.7, 10.2, true], [-6, 10.8, false],
      [-16.4, -33.9, false], [-17.8, -34.4, false], [17.9, -39.2, false], [17.2, -40.9, false], [0.8, -48.2, false], [0.3, -49.9, false],
    ],
    dogs: [[1.9, -1.4], [-4.4, 11.4]],
    spots: [[0, -16.6], [-4.4, -15.8], [4.6, -15.6], [13.8, -17], [-13.3, -17], [-17, -37.6], [14.2, -40], [-2.8, -49]],
    floor: SEA_Y + 0.02,
    puddles: null,
    sea: { y: SEA_Y, shore: SHORE, calm: 1 },
    hills: true,
    // Cuelga sobre el agua, a la orilla de la plataforma: su mecha queda al alcance de la mano.
    standing: [{ type: 'puente', x: 0, z: -21.3, yaw: 0 }],
    beds: [['sea', 0.07]],
    echo: 0.45,
    bell: { x: 24, y: 14, z: 60 },
    update(time) {
      for (const { g, phase, ry } of small) {
        g.position.y = SEA_Y - 0.16 + 0.05 * Math.sin(time * 0.9 + phase);
        g.rotation.set(0.018 * Math.sin(time * 0.7 + phase * 2), ry + 0.05 * Math.sin(time * 0.21 + phase), 0.045 * Math.sin(time * 1.1 + phase));
      }
      beam.rotation.y = -time * 0.42;
    },
  });
}
