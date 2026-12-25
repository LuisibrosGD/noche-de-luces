import * as THREE from 'three';
import { pick, range, type Rng } from '../core/random';

export type AnimalKind = 'vaca' | 'caballo' | 'gallina';
export interface AnimalFigure { root: THREE.Group; head: THREE.Group; tail: THREE.Group; legs: THREE.Group[]; wings: THREE.Group[] }

const cache = new Map<string, THREE.MeshStandardMaterial>();
const mat = (color: string, roughness = 0.88) => {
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
const DARK = mat('#17110f', 0.4), HORN = mat('#d9cdb0', 0.6), PINK = mat('#c98f86');
const joint = (to: THREE.Object3D, x: number, y: number, z: number) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  to.add(g);
  return g;
};

/** Cuatro patas que giran desde la cadera, con su pezuña. */
function legs(root: THREE.Group, coat: THREE.Material, hoof: THREE.Material, w: number, y: number, front: number, back: number, r: number) {
  return [[-1, front], [1, front], [-1, back], [1, back]].map(([s, z]) => {
    const hip = joint(root, s * w, y, z);
    part(hip, new THREE.CylinderGeometry(r * 1.35, r * 0.8, y * 0.55, 10), coat, 0, -y * 0.24);
    part(hip, new THREE.CylinderGeometry(r * 0.75, r * 0.7, y * 0.5, 10), coat, 0, -y * 0.7);
    part(hip, new THREE.CylinderGeometry(r * 0.85, r * 1.1, y * 0.1, 10), hoof, 0, -y * 0.95);
    return hip;
  });
}

function cow(r: Rng): AnimalFigure {
  const root = new THREE.Group();
  const [base, spot] = pick(r, [['#efe9df', '#231a17'], ['#8a4b2a', '#e8dccb'], ['#efe6d8', '#6b3a22']]);
  const coat = mat(base), patch = mat(spot);
  part(root, new THREE.CapsuleGeometry(0.4, 0.95, 10, 20).rotateX(Math.PI / 2).scale(0.92, 1.05, 1), coat, 0, 1.02);
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, z = range(r, -0.6, 0.6);
    // Manchas: discos apenas asomados sobre el lomo.
    part(root, new THREE.SphereGeometry(range(r, 0.15, 0.26), 12, 9).scale(0.5, 1, 1.15), patch, Math.cos(a) * 0.29, 1.04 + Math.sin(a) * 0.29, z).rotation.z = a;
  }
  part(root, new THREE.SphereGeometry(0.15, 12, 9).scale(1, 0.75, 1), PINK, 0, 0.64, -0.36);
  const head = joint(root, 0, 1.24, 0.78);
  part(head, new THREE.CapsuleGeometry(0.17, 0.26, 8, 14).rotateX(Math.PI / 2 - 0.5), coat, 0, -0.02, -0.04);
  part(head, new THREE.CapsuleGeometry(0.135, 0.22, 8, 14).rotateX(Math.PI / 2 + 0.35), coat, 0, 0.06, 0.26);
  part(head, new THREE.SphereGeometry(0.115, 14, 10).scale(1.05, 0.8, 0.8), PINK, 0, -0.02, 0.43);
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.024, 8, 8), DARK, s * 0.115, 0.13, 0.25);
    part(head, new THREE.SphereGeometry(0.016, 8, 6), DARK, s * 0.045, 0, 0.52);
    part(head, new THREE.SphereGeometry(0.09, 10, 8).scale(1.4, 0.5, 0.7), patch, s * 0.22, 0.13, 0.12).rotation.z = s * -0.25;
    part(head, new THREE.ConeGeometry(0.032, 0.17, 8), HORN, s * 0.12, 0.27, 0.12).rotation.z = s * -0.55;
  }
  const tail = joint(root, 0, 1.28, -0.84);
  part(tail, new THREE.CylinderGeometry(0.02, 0.015, 0.7, 6), coat, 0, -0.34, -0.03);
  part(tail, new THREE.SphereGeometry(0.05, 8, 8).scale(1, 1.8, 1), patch, 0, -0.72, -0.03);
  return { root, head, tail, legs: legs(root, coat, DARK, 0.23, 0.76, 0.48, -0.5, 0.075), wings: [] };
}

function horse(r: Rng): AnimalFigure {
  const root = new THREE.Group();
  const [base, hair] = pick(r, [['#7a4524', '#1a1210'], ['#3a2620', '#120d0c'], ['#c9a06a', '#efe3c8']]);
  const coat = mat(base, 0.7), mane = mat(hair);
  part(root, new THREE.CapsuleGeometry(0.33, 0.95, 10, 20).rotateX(Math.PI / 2).scale(0.92, 1.08, 1), coat, 0, 1.2);
  const head = joint(root, 0, 1.42, 0.62);
  part(head, new THREE.CapsuleGeometry(0.15, 0.62, 8, 14).rotateX(0.62), coat, 0, 0.26, 0.16);
  part(head, new THREE.CapsuleGeometry(0.105, 0.34, 8, 14).rotateX(Math.PI / 2 + 0.55), coat, 0, 0.58, 0.52);
  part(head, new THREE.SphereGeometry(0.095, 12, 9), mat(base, 0.5), 0, 0.46, 0.73);
  for (let i = 0; i < 8; i++) part(head, new THREE.SphereGeometry(0.075, 8, 7).scale(0.5, 1.2, 1), mane, 0, 0.72 - i * 0.095, 0.24 - i * 0.075);
  for (const s of [-1, 1]) {
    part(head, new THREE.SphereGeometry(0.021, 8, 8), DARK, s * 0.09, 0.65, 0.48);
    part(head, new THREE.ConeGeometry(0.04, 0.13, 8), coat, s * 0.06, 0.8, 0.32);
  }
  const tail = joint(root, 0, 1.42, -0.8);
  part(tail, new THREE.CapsuleGeometry(0.06, 0.6, 6, 10), mane, 0, -0.32, -0.07).rotation.x = 0.16;
  return { root, head, tail, legs: legs(root, coat, DARK, 0.19, 0.98, 0.46, -0.48, 0.06), wings: [] };
}

function hen(r: Rng): AnimalFigure {
  const root = new THREE.Group();
  root.scale.setScalar(range(r, 0.9, 1.15));
  const coat = mat(pick(r, ['#b5622c', '#efe8da', '#3a2a26', '#8f3f22'])), red = mat('#c8201e'), beak = mat('#e0a030');
  part(root, new THREE.SphereGeometry(0.13, 14, 11).scale(0.85, 0.92, 1.25), coat, 0, 0.25);
  const head = joint(root, 0, 0.33, 0.11);
  part(head, new THREE.CapsuleGeometry(0.045, 0.1, 6, 10), coat, 0, 0.06, 0.02).rotation.x = 0.25;
  part(head, new THREE.SphereGeometry(0.048, 10, 8), coat, 0, 0.14, 0.05);
  part(head, new THREE.ConeGeometry(0.016, 0.05, 6).rotateX(Math.PI / 2), beak, 0, 0.135, 0.11);
  for (let i = 0; i < 3; i++) part(head, new THREE.SphereGeometry(0.018, 7, 6), red, 0, 0.19 - Math.abs(i - 1) * 0.006, 0.075 - i * 0.024);
  part(head, new THREE.SphereGeometry(0.016, 7, 6).scale(0.7, 1.4, 0.8), red, 0, 0.095, 0.092);
  for (const s of [-1, 1]) part(head, new THREE.SphereGeometry(0.008, 6, 6), DARK, s * 0.04, 0.15, 0.075);
  const tail = joint(root, 0, 0.31, -0.13);
  for (let i = -1; i <= 1; i++) part(tail, new THREE.SphereGeometry(0.06, 9, 7).scale(0.25, 1.4, 0.8), coat, i * 0.025, 0.06, -0.02).rotation.x = -0.5;
  const wings = [-1, 1].map((s) => {
    const w = joint(root, s * 0.095, 0.29, 0.01);
    part(w, new THREE.SphereGeometry(0.085, 10, 8).scale(0.32, 0.75, 1.15), coat, s * 0.012, -0.035, -0.01);
    return w;
  });
  const pair = [-1, 1].map((s) => {
    const hip = joint(root, s * 0.045, 0.16, 0);
    part(hip, new THREE.CylinderGeometry(0.009, 0.008, 0.15, 6), beak, 0, -0.08);
    part(hip, new THREE.BoxGeometry(0.045, 0.008, 0.06), beak, 0, -0.155, 0.014);
    return hip;
  });
  return { root, head, tail, legs: pair, wings };
}

export const createAnimal = (kind: AnimalKind, r: Rng): AnimalFigure => ({ vaca: cow, caballo: horse, gallina: hen })[kind](r);
