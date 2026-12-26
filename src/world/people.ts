import * as THREE from 'three';
import { pick, range, type Rng } from '../core/random';

const cache = new Map<string, THREE.MeshStandardMaterial>();
const mat = (color: string, roughness = 0.85) => {
  const k = color + roughness;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness }));
  return cache.get(k)!;
};
const part = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  to.add(o);
  return o;
};

const G = {
  leg: new THREE.CapsuleGeometry(0.075, 0.56, 6, 12),
  shoe: new THREE.SphereGeometry(0.085, 14, 10).scale(0.85, 0.6, 1.45),
  torso: new THREE.LatheGeometry([[0, 0.78], [0.15, 0.78], [0.178, 0.85], [0.172, 1], [0.2, 1.2], [0.19, 1.31], [0.12, 1.385], [0.055, 1.4], [0, 1.4]].map(([x, y]) => new THREE.Vector2(x, y)), 20).scale(1, 1, 0.74),
  skirt: new THREE.CylinderGeometry(0.17, 0.3, 0.46, 20, 1, true),
  neck: new THREE.CylinderGeometry(0.05, 0.055, 0.12, 12),
  head: new THREE.SphereGeometry(0.135, 24, 18).scale(0.94, 1.08, 0.98),
  cap: new THREE.SphereGeometry(0.146, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.43),
  back: new THREE.SphereGeometry(0.143, 20, 14, Math.PI, Math.PI, 0.5, 1.6),
  long: new THREE.CapsuleGeometry(0.1, 0.2, 6, 14).scale(1.25, 1, 0.55),
  bun: new THREE.SphereGeometry(0.065, 14, 10),
  eye: new THREE.SphereGeometry(0.0165, 10, 8).scale(1, 1.3, 0.6),
  brow: new THREE.CapsuleGeometry(0.0055, 0.034, 3, 6).rotateZ(Math.PI / 2),
  nose: new THREE.SphereGeometry(0.02, 10, 8),
  ear: new THREE.SphereGeometry(0.027, 10, 8).scale(0.5, 1, 0.8),
  mouth: new THREE.SphereGeometry(0.036, 14, 10).scale(1, 1, 0.35),
  smile: new THREE.TorusGeometry(0.04, 0.0065, 6, 16, Math.PI * 0.72).rotateZ(Math.PI * 1.14),
  upper: new THREE.CapsuleGeometry(0.052, 0.2, 5, 10).translate(0, -0.12, 0),
  fore: new THREE.CapsuleGeometry(0.044, 0.18, 5, 10).translate(0, -0.11, 0),
  hand: new THREE.SphereGeometry(0.048, 12, 10).scale(0.8, 1.1, 0.7),
  scarf: new THREE.TorusGeometry(0.083, 0.035, 8, 18).rotateX(Math.PI / 2).scale(1.05, 1, 0.95),
  scarfEnd: new THREE.BoxGeometry(0.07, 0.24, 0.03),
  hat: new THREE.ConeGeometry(0.135, 0.27, 18),
  brim: new THREE.TorusGeometry(0.135, 0.032, 8, 20).rotateX(Math.PI / 2),
  pompom: new THREE.SphereGeometry(0.038, 10, 8),
  beanie: new THREE.SphereGeometry(0.153, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.4),
};
const DARK = mat('#17110f', 0.4);
const MOUTH = mat('#4a1218', 0.6);
const WHITE = mat('#f1ece2');

export interface Figure {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  mouth: THREE.Object3D;
  smile: THREE.Object3D;
  brows: THREE.Object3D[];
  arms: { shoulder: THREE.Group; elbow: THREE.Group; side: number }[];
  legs: THREE.Group[];
  /** Altura respecto a un adulto. */
  size: number;
}

const TOPS = ['#c2322f', '#2f8f76', '#d9942c', '#4a6fb8', '#e3dac6', '#a04a9a', '#cf6078', '#6f8f3f'];
const LOWS = ['#34446a', '#4a4038', '#6b5238', '#4c5c44', '#2f2f38'];

/** Rasgos fijos de un personaje; lo que falte sale al azar. */
export interface Look {
  skin?: string;
  hair?: string;
  top?: string;
  low?: string;
  skirt?: boolean;
  style?: 'corto' | 'largo' | 'chongo';
  hat?: 'nada' | 'sombrero' | 'gorra' | 'orejeras';
  bigote?: boolean;
  lentes?: boolean;
  mandil?: boolean;
  /** En falso, nunca lleva; si no se dice, es al azar. */
  bufanda?: false;
  baston?: boolean;
  /** Celular en la mano derecha. */
  celular?: boolean;
}

/** Vecino número `i`: el color de ropa se turna para que no se repita entre los que están juntos. */
export function createPerson(r: Rng, kid: boolean, i: number, look: Look = {}): Figure {
  const size = kid ? range(r, 0.6, 0.76) : range(r, 0.93, 1.05);
  // El azar se consulta siempre, aunque el rasgo ya venga dado, para que los demás vecinos no cambien.
  const tone = pick(r, ['#b07a55', '#c98f68', '#dba77e', '#96623f', '#d09a72']);
  const mane = pick(r, ['#15100e', '#2a1a12', '#3d2616', ...(kid ? [] : ['#8d8a86'])]);
  const skin = mat(look.skin ?? tone, 0.7);
  const top = mat(look.top ?? TOPS[(i * 3) % TOPS.length]);
  const low = mat(look.low ?? LOWS[(i * 2) % LOWS.length]);
  const hair = mat(look.hair ?? mane, 0.6);
  const accent = mat(pick(r, ['#d8b13c', '#c2262c', '#e8e0d0', '#2d7f6d']));
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(size);
  const dressed = r() < 0.32;
  const skirt = look.skirt ?? dressed;

  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.088, 0.82, 0);
    part(hip, G.leg, skirt ? skin : low, 0, -0.38);
    part(hip, G.shoe, DARK, 0, -0.77, 0.035);
    body.add(hip);
    return hip;
  });
  part(body, G.torso, top);
  if (skirt) part(body, G.skirt, low, 0, 0.66);

  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.215, 1.29, 0);
    part(shoulder, G.upper, top);
    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    part(elbow, G.fore, top);
    part(elbow, G.hand, skin, 0, -0.27);
    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow, side: s };
  });

  const head = new THREE.Group();
  head.position.y = 1.42;
  // La cabeza de un niño es más grande en proporción.
  head.scale.setScalar(kid ? 1.3 : 1.05);
  part(head, G.neck, skin, 0, -0.01);
  part(head, G.head, skin, 0, 0.15);
  for (const s of [-1, 1]) {
    part(head, G.eye, DARK, s * 0.049, 0.165, 0.121);
    part(head, G.ear, skin, s * 0.128, 0.145, 0);
  }
  const brows = [-1, 1].map((s) => part(head, G.brow, hair, s * 0.05, 0.205, 0.124));
  part(head, G.nose, skin, 0, 0.135, 0.135);
  const mouth = part(head, G.mouth, MOUTH, 0, 0.085, 0.117);
  const smile = part(head, G.smile, MOUTH, 0, 0.118, 0.122);
  const lot = r();
  const style = look.style ? { largo: 0, chongo: 0.4, corto: 1 }[look.style] : lot;
  const crown = part(head, G.cap, hair, 0, 0.158, -0.008);
  crown.rotation.x = -0.42;
  part(head, G.back, hair, 0, 0.145, -0.006);
  if (style < 0.35) part(head, G.long, hair, 0, 0.03, -0.1);
  else if (style < 0.55) part(head, G.bun, hair, 0, 0.27, -0.09);
  const luck = r();
  const hat = look.hat ? 1 : luck;
  if (hat < 0.34) {
    const h = new THREE.Group();
    h.position.set(0, 0.238, -0.025);
    h.rotation.x = -0.3;
    part(h, G.hat, mat('#c0161c'), 0, 0.12);
    part(h, G.brim, WHITE);
    part(h, G.pompom, WHITE, 0, 0.27);
    head.add(h);
  } else if (hat < 0.55) {
    part(head, G.beanie, accent, 0, 0.182, -0.012).rotation.x = -0.34;
    part(head, G.pompom, accent, 0, 0.33, -0.04);
  }
  dress(look, body, head, arms[1].elbow, hair);
  if (r() < 0.6 && !look.mandil && look.bufanda !== false) {
    part(body, G.scarf, accent, 0, 1.385);
    part(body, G.scarfEnd, accent, 0.06, 1.25, 0.145).rotation.x = -0.12;
  }
  body.add(head);
  return { root, body, head, mouth, smile, brows, arms, legs, size };
}

/** Lo que distingue a cada personaje: sombrero, bigote, lentes, mandil, bastón, celular. */
function dress(look: Look, body: THREE.Group, head: THREE.Group, hand: THREE.Group, hair: THREE.Material) {
  if (look.hat === 'sombrero') {
    const h = new THREE.Group();
    h.position.set(0, 0.235, -0.01);
    h.rotation.x = -0.1;
    const straw = mat('#d8bd84', 0.95);
    const brim = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.24, 0.012], [0.275, 0.05], [0.27, 0.055], [0.235, 0.026], [0, 0.014]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
    part(h, brim, straw);
    part(h, new THREE.CylinderGeometry(0.1, 0.142, 0.13, 22), straw, 0, 0.07);
    part(h, new THREE.CylinderGeometry(0.143, 0.146, 0.03, 22), mat('#7a1f1c'), 0, 0.03);
    head.add(h);
  } else if (look.hat === 'gorra') {
    const cloth = mat('#1f58c4');
    part(head, G.beanie, cloth, 0, 0.176, -0.012).rotation.x = -0.2;
    part(head, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.1), cloth, 0, 0.238, 0.095).rotation.x = 0.12;
  } else if (look.hat === 'orejeras') {
    part(head, new THREE.TorusGeometry(0.148, 0.012, 8, 24, Math.PI), WHITE, 0, 0.17);
    for (const s of [-1, 1]) part(head, new THREE.SphereGeometry(0.055, 14, 10).scale(0.6, 1, 1), mat('#e25a92'), s * 0.148, 0.15);
  }
  if (look.bigote) for (const s of [-1, 1]) part(head, new THREE.CapsuleGeometry(0.013, 0.045, 5, 10), hair, s * 0.029, 0.108, 0.134).rotation.z = s * 1.15;
  if (look.lentes) {
    for (const s of [-1, 1]) part(head, new THREE.TorusGeometry(0.031, 0.0045, 6, 18), DARK, s * 0.049, 0.163, 0.136);
    part(head, new THREE.BoxGeometry(0.036, 0.006, 0.006), DARK, 0, 0.168, 0.14);
  }
  if (look.mandil) {
    const cloth = mat('#f0e4cf'), trim = mat('#c2322f');
    part(body, new THREE.CylinderGeometry(0.183, 0.308, 0.4, 16, 1, true, -0.85, 1.7), cloth, 0, 0.69);
    part(body, new THREE.CylinderGeometry(0.31, 0.318, 0.035, 16, 1, true, -0.85, 1.7), trim, 0, 0.485);
    part(body, new THREE.CylinderGeometry(0.183, 0.184, 0.035, 24, 1, true).scale(1, 1, 0.82), trim, 0, 0.88);
  }
  if (look.baston) {
    const wood = mat('#5b3a1f', 0.5);
    part(hand, new THREE.CylinderGeometry(0.012, 0.01, 0.78, 8), wood, 0, -0.62, 0.05);
    part(hand, new THREE.TorusGeometry(0.045, 0.012, 7, 14, Math.PI).rotateY(Math.PI / 2), wood, 0, -0.235, 0.01);
  }
  if (look.celular) {
    const phone = new THREE.Group();
    phone.name = 'celular';
    phone.position.set(0, -0.35, 0.03);
    part(phone, new THREE.BoxGeometry(0.15, 0.012, 0.078), DARK);
    part(phone, new THREE.PlaneGeometry(0.138, 0.068).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9fc4ff' }), 0, 0.0075);
    phone.visible = false;
    hand.add(phone);
  }
}

export interface DogFigure { root: THREE.Group; head: THREE.Group; tail: THREE.Group; legs: THREE.Group[] }

export function createDog(r: Rng): DogFigure {
  const coat = mat(pick(r, ['#8a5a30', '#c9a26a', '#2e2724']));
  const pale = mat('#d9c7a6');
  const root = new THREE.Group();
  root.scale.setScalar(range(r, 0.85, 1.1));
  part(root, new THREE.CapsuleGeometry(0.115, 0.34, 8, 14).rotateX(Math.PI / 2), coat, 0, 0.38);
  part(root, new THREE.TorusGeometry(0.085, 0.017, 8, 18), mat('#c2262c'), 0, 0.5, 0.25).rotation.x = -0.6;
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => {
    const hip = new THREE.Group();
    hip.position.set(x * 0.075, 0.33, z * 0.18);
    part(hip, new THREE.CapsuleGeometry(0.034, 0.23, 5, 8), coat, 0, -0.15);
    part(hip, new THREE.SphereGeometry(0.043, 10, 8).scale(1, 0.6, 1.3), pale, 0, -0.3, 0.015);
    root.add(hip);
    return hip;
  });
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.3);
  part(head, new THREE.SphereGeometry(0.115, 18, 14), coat);
  part(head, new THREE.CapsuleGeometry(0.05, 0.07, 6, 12).rotateX(Math.PI / 2), pale, 0, -0.03, 0.115);
  part(head, new THREE.SphereGeometry(0.024, 10, 8), DARK, 0, -0.005, 0.19);
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.016, 8, 8), DARK, s * 0.05, 0.035, 0.1);
    part(head, new THREE.CapsuleGeometry(0.034, 0.07, 5, 10).scale(1, 1, 0.45), mat('#4a3322'), s * 0.105, 0.01, -0.01).rotation.z = s * 0.35;
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.45, -0.26);
  part(tail, new THREE.CapsuleGeometry(0.024, 0.2, 5, 8), coat, 0, 0.1, -0.05).rotation.x = -0.5;
  root.add(head, tail);
  return { root, head, tail, legs };
}
