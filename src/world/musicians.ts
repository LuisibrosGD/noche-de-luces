import * as THREE from 'three';
import type { Rng } from '../core/random';
import { fuse } from './fuse';
import { createPerson, type Figure } from './people';

const std = (color: string, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  brass: std('#e0a83a', 0.3, 0.5), steel: std('#cfd4d8', 0.3, 0.5), dark: std('#1c1a1c'), skinDrum: std('#eee6d2'), wood: std('#b98a52'),
  red: std('#b8232b'), stripe: std('#f0c63c'), white: std('#f1ece2'), black: std('#23202a'), green: std('#1f7a5a'), shell: std('#a3222a', 0.5),
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const DOWN = V(0, -1, 0);
const UPPER = 0.26, FORE = 0.27;

/** Dobla el brazo para que la mano llegue a `to`, en las medidas del cuerpo. */
function reach(arm: Figure['arms'][number], to: THREE.Vector3) {
  const from = arm.shoulder.position, d = to.clone().sub(from), n = Math.min(UPPER + FORE - 0.005, d.length());
  d.normalize();
  const along = (UPPER ** 2 - FORE ** 2 + n * n) / (2 * n), out = Math.sqrt(Math.max(0, UPPER ** 2 - along ** 2));
  // El codo cae hacia abajo y hacia afuera.
  const pole = V(arm.side * 0.6, -1, -0.15);
  pole.addScaledVector(d, -pole.dot(d)).normalize();
  const elbow = d.clone().multiplyScalar(along).addScaledVector(pole, out);
  arm.shoulder.quaternion.setFromUnitVectors(DOWN, elbow.clone().normalize());
  const rest = d.multiplyScalar(n).sub(elbow).applyQuaternion(arm.shoulder.quaternion.clone().invert()).normalize();
  arm.elbow.quaternion.setFromUnitVectors(DOWN, rest);
}

const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  to.add(o);
  return o;
};
const pipe = (to: THREE.Object3D, r: number, m: THREE.Material, ...p: THREE.Vector3[]) =>
  put(to, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 24, r, 8), m);
/** Campana de metal que se abre desde `a` hacia `b`. */
const flare = (to: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
  const n = 8, len = a.distanceTo(b);
  const o = put(to, new THREE.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector2(r0 + (r1 - r0) * (i / n) ** 2.6, (i / n) * len)), 22), M.brass);
  o.position.copy(a);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
};

type Hands = [left: THREE.Vector3, right: THREE.Vector3];
interface Part {
  /** Cuelga el instrumento del cuerpo y dice dónde van las manos. */
  hold: (body: THREE.Object3D) => Hands;
  /** Quien pega con baquetas: qué lleva en cada mano y dónde están en cada golpe. */
  stick?: (hand: THREE.Object3D, side: number) => void;
  beat?: (beat: number) => Hands;
}

/** Baja rápido y sube despacio; `at` es en qué parte del golpe pega. */
const strike = (beat: number, at: number, every = 1) => {
  const u = ((((beat - at) % every) + every) % every) / every;
  return u < 0.5 ? Math.sin(u * Math.PI) : u > 0.85 ? (1 - u) / 0.15 : 1;
};

const PARTS: Record<string, Part> = {
  trompeta: {
    hold(b) {
      pipe(b, 0.009, M.brass, V(0, 1.5, 0.15), V(0, 1.5, 0.3), V(0, 1.5, 0.52));
      pipe(b, 0.009, M.brass, V(0.015, 1.5, 0.48), V(0.02, 1.44, 0.5), V(0.02, 1.43, 0.34), V(0.015, 1.48, 0.29));
      for (const z of [0.34, 0.37, 0.4]) put(b, new THREE.CylinderGeometry(0.011, 0.011, 0.1, 8), M.steel, 0, 1.475, z);
      flare(b, V(0, 1.5, 0.5), V(0, 1.51, 0.7), 0.011, 0.066);
      return [V(-0.035, 1.43, 0.36), V(0.045, 1.49, 0.38)];
    },
  },
  saxo: {
    hold(b) {
      pipe(b, 0.009, M.dark, V(0, 1.5, 0.14), V(0, 1.49, 0.2));
      pipe(b, 0.012, M.brass, V(0, 1.49, 0.2), V(0, 1.47, 0.28), V(0.01, 1.38, 0.3));
      pipe(b, 0.026, M.brass, V(0.01, 1.4, 0.3), V(0.02, 1.2, 0.28), V(0.03, 0.96, 0.26), V(0.05, 0.9, 0.33), V(0.055, 0.98, 0.39));
      flare(b, V(0.055, 0.96, 0.385), V(0.06, 1.2, 0.45), 0.03, 0.085);
      for (let i = 0; i < 6; i++) put(b, new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10).rotateX(Math.PI / 2), M.steel, 0.022, 1.32 - i * 0.055, 0.315 - i * 0.006);
      return [V(-0.025, 1.25, 0.32), V(0.06, 1.05, 0.3)];
    },
  },
  bajo: {
    hold(b) {
      pipe(b, 0.014, M.brass, V(0, 1.5, 0.15), V(0.05, 1.46, 0.24), V(0.12, 1.36, 0.28));
      const loop = put(b, new THREE.TorusGeometry(0.2, 0.034, 10, 28), M.brass, 0, 1.16, 0.33);
      loop.scale.y = 1.25;
      put(b, new THREE.TorusGeometry(0.13, 0.024, 10, 24), M.brass, 0.01, 1.14, 0.37);
      pipe(b, 0.045, M.brass, V(-0.17, 1.05, 0.31), V(-0.22, 1.3, 0.28), V(-0.23, 1.55, 0.24));
      flare(b, V(-0.23, 1.52, 0.245), V(-0.25, 1.98, 0.28), 0.05, 0.25);
      return [V(-0.16, 1.05, 0.4), V(0.09, 1.2, 0.42)];
    },
  },
  bombo: {
    hold(b) {
      put(b, new THREE.CylinderGeometry(0.34, 0.34, 0.36, 30).rotateZ(Math.PI / 2), M.shell, 0, 1.0, 0.54);
      for (const s of [-1, 1]) {
        put(b, new THREE.CylinderGeometry(0.33, 0.33, 0.012, 30).rotateZ(Math.PI / 2), M.skinDrum, s * 0.185, 1.0, 0.54);
        put(b, new THREE.TorusGeometry(0.342, 0.016, 8, 34).rotateY(Math.PI / 2), M.white, s * 0.175, 1.0, 0.54);
        pipe(b, 0.012, M.dark, V(s * 0.13, 1.4, 0.05), V(s * 0.15, 1.36, 0.2), V(s * 0.12, 1.3, 0.38));
      }
      return this.beat!(0.5);
    },
    stick(hand, side) {
      put(hand, new THREE.CylinderGeometry(0.009, 0.009, 0.26, 7), M.wood, side * -0.02, -0.36, 0.02);
      put(hand, new THREE.SphereGeometry(0.05, 14, 10), M.white, side * -0.02, -0.5, 0.02);
    },
    beat: (n) => [V(-0.36 - 0.08 * strike(n, 0.5), 1.22, 0.36 - 0.05 * strike(n, 0.5)), V(0.3 + 0.24 * strike(n, 0), 1.2 + 0.12 * strike(n, 0), 0.4)],
  },
  tarola: {
    hold(b) {
      put(b, new THREE.CylinderGeometry(0.17, 0.17, 0.15, 26), M.steel, 0, 0.98, 0.36);
      put(b, new THREE.CylinderGeometry(0.165, 0.165, 0.01, 26), M.skinDrum, 0, 1.06, 0.36);
      for (const y of [0.91, 1.055]) put(b, new THREE.TorusGeometry(0.173, 0.009, 7, 28).rotateX(Math.PI / 2), M.shell, 0, y, 0.36);
      pipe(b, 0.011, M.dark, V(-0.12, 1.42, 0.02), V(0, 1.3, 0.17), V(0.13, 1.05, 0.24));
      return this.beat!(0.5);
    },
    stick(hand, side) { put(hand, new THREE.CylinderGeometry(0.004, 0.008, 0.34, 6), M.wood, side * -0.05, -0.38, 0.04).rotation.z = side * -0.35; },
    beat: (n) => [V(-0.16, 1.17 + 0.09 * strike(n * 2, 0.5), 0.24), V(0.16, 1.17 + 0.12 * strike(n, 0.5), 0.24)],
  },
  platillos: {
    hold() { return this.beat!(0.1); },
    stick(hand, side) {
      const plate = put(hand, new THREE.LatheGeometry([[0, 0.035], [0.035, 0.03], [0.05, 0.012], [0.16, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 26), M.brass, side * -0.05, -0.29, 0);
      plate.rotation.z = side * 1.35;
    },
    beat: (n) => {
      const o = 0.1 + 0.2 * strike(n, 0.5), up = 0.1 * strike(n, 0.5);
      return [V(-o, 1.22 - up * 0.6, 0.36), V(o, 1.22 + up, 0.36)];
    },
  },
};

/** Poncho rojo con franjas y chullo con orejeras. */
function andean(f: Figure) {
  const cloak = (a: number, b: number, m: THREE.Material, grow = 1) => {
    const all = [[0.075, 1.415], [0.17, 1.375], [0.245, 1.28], [0.285, 1.12], [0.32, 0.93]].map(([x, y]) => new THREE.Vector2(x * grow, y));
    put(f.body, new THREE.LatheGeometry(new THREE.SplineCurve(all).getPoints(14).slice(a, b + 1), 28).scale(1, 1, 0.78), m);
  };
  cloak(0, 14, M.red);
  cloak(9, 11, M.stripe, 1.012);
  cloak(11, 12, M.green, 1.012);
  cloak(12, 13, M.stripe, 1.012);
  put(f.head, new THREE.SphereGeometry(0.153, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.4), M.red, 0, 0.178, -0.012).rotation.x = -0.24;
  put(f.head, new THREE.CylinderGeometry(0.147, 0.147, 0.03, 22, 1, true), M.stripe, 0, 0.222, -0.022).rotation.x = -0.24;
  put(f.head, new THREE.ConeGeometry(0.05, 0.09, 10), M.red, 0, 0.35, -0.045);
  put(f.head, new THREE.SphereGeometry(0.03, 10, 8), M.stripe, 0, 0.4, -0.05);
  for (const s of [-1, 1]) {
    put(f.head, new THREE.ConeGeometry(0.052, 0.15, 4).rotateX(Math.PI).scale(0.4, 1, 1), M.red, s * 0.132, 0.135, -0.01);
    put(f.head, new THREE.CylinderGeometry(0.005, 0.005, 0.16, 5), M.stripe, s * 0.134, 0.0, -0.01);
  }
}

/** Lugar de cada quien en el medio círculo; miran hacia +z. */
const LINEUP: [keyof typeof PARTS, number, number][] = [
  ['saxo', -1.5, 0.55], ['trompeta', -0.55, 0.85], ['trompeta', 0.5, 0.85], ['saxo', 1.45, 0.55],
  ['bajo', -2, -0.55], ['bombo', -1.02, -0.6], ['tarola', -0.02, -0.55], ['platillos', 1, -0.6],
];
/** Los de atrás van en una tarima, para que se vean. */
export const RISER = 0.42;

/** Banda de ocho músicos. `update` recibe en qué golpe va la pieza, o null si descansan; en un vals los platillos no tocan. */
export function createBand(r: Rng) {
  const group = new THREE.Group();
  const players = LINEUP.map(([name, x, z], i) => {
    const part = PARTS[name], f = createPerson(r, false, i, { style: 'corto', skirt: false, top: '#efe9dc', low: '#23202a', hat: 'nada', bufanda: false });
    const { body, root, arms } = f;
    f.mouth.visible = false;
    andean(f);
    const rest = part.hold(body);
    arms.forEach((a, k) => {
      reach(a, rest[k]);
      part.stick?.(a.elbow, a.side);
    });
    if (part.beat) {
      fuse(body, arms.map((a) => a.shoulder));
      for (const a of arms) {
        fuse(a.shoulder, [a.elbow]);
        fuse(a.elbow);
      }
    } else fuse(body);
    root.position.set(x, z < 0 ? RISER : 0, z);
    root.rotation.y = -x * 0.16;
    group.add(root);
    return { ...f, part, phase: r() * 6, turn: root.rotation.y };
  });
  return {
    group,
    update(beat: number | null, time: number, waltz = false) {
      for (const p of players) {
        // Tocan meciéndose de un lado a otro, un paso por golpe.
        const sway = beat === null ? Math.sin(time * 0.9 + p.phase) * 0.012 : Math.sin(beat * Math.PI) * 0.055;
        p.body.rotation.z = sway;
        p.body.position.set(sway * 0.5, beat === null ? 0 : Math.abs(Math.sin(beat * Math.PI)) * 0.022, 0);
        p.root.rotation.y = p.turn + (beat === null ? Math.sin(time * 0.5 + p.phase) * 0.12 : Math.sin((beat * Math.PI) / 4 + p.phase) * 0.06);
        if (p.part.beat) p.part.beat(beat === null || (waltz && p.part === PARTS.platillos) ? 0.32 : beat).forEach((to, k) => reach(p.arms[k], to));
      }
    },
  };
}
