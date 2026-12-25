import * as THREE from 'three';
import { canvasTexture } from '../world/textures';

export const TYPES = ['petardo', 'bengala', 'volcan', 'cohete', 'candela', 'torta', 'buscapies', 'trompo', 'paloma', 'cascada', 'castillo'] as const;
export type ItemType = (typeof TYPES)[number];

export interface Spec {
  name: string;
  /** Segundos que tarda la mecha propia. */
  fuse: number;
  /** De dónde sale la mecha, en metros respecto al suelo. */
  fuseFrom: [number, number, number];
  fuseTo: [number, number, number];
  /** Radio que ocupa en el suelo. */
  room: number;
  /** A qué distancia prefieren estar los vecinos cuando arde. */
  scare: number;
}

/** Lo que se puede encender en la mano y aventar. */
export const THROWABLE: readonly ItemType[] = ['petardo', 'buscapies', 'paloma'];

export const SPECS: Record<ItemType, Spec> = {
  petardo: { name: 'Petardo', fuse: 3.2, fuseFrom: [0, 0.17, 0], fuseTo: [0.07, 0.23, 0.03], room: 0.12, scare: 4 },
  bengala: { name: 'Bengala', fuse: 0, fuseFrom: [0, 0, 0], fuseTo: [0, 0, 0], room: 0, scare: 0 },
  volcan: { name: 'Volcán', fuse: 3, fuseFrom: [0, 0.3, 0], fuseTo: [0.09, 0.38, 0.03], room: 0.14, scare: 3.6 },
  cohete: { name: 'Cohete', fuse: 3.4, fuseFrom: [0.03, 0.55, 0], fuseTo: [0.15, 0.44, 0.04], room: 0.12, scare: 3 },
  candela: { name: 'Candela romana', fuse: 3.4, fuseFrom: [0, 0.72, 0], fuseTo: [0.12, 0.76, 0.03], room: 0.14, scare: 3 },
  torta: { name: 'Torta de 25 tiros', fuse: 4.6, fuseFrom: [0.2, 0.09, 0.08], fuseTo: [0.37, 0.04, 0.16], room: 0.3, scare: 4 },
  buscapies: { name: 'Buscapiés', fuse: 2.6, fuseFrom: [0, 0.03, 0.09], fuseTo: [0.03, 0.06, 0.18], room: 0.12, scare: 4 },
  trompo: { name: 'Trompo', fuse: 2.6, fuseFrom: [0.06, 0.045, 0], fuseTo: [0.14, 0.07, 0.04], room: 0.14, scare: 3 },
  paloma: { name: 'Paloma', fuse: 3.8, fuseFrom: [0, 0.04, 0.08], fuseTo: [0.03, 0.08, 0.17], room: 0.14, scare: 7 },
  cascada: { name: 'Cascada', fuse: 3.4, fuseFrom: [0, 2.95, 0.02], fuseTo: [0, 0.95, 0.06], room: 2.2, scare: 3.4 },
  castillo: { name: 'Castillo de feria', fuse: 5, fuseFrom: [0.3, 0.95, 0.3], fuseTo: [0.5, 0.62, 0.5], room: 1.2, scare: 5.5 },
};

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function starPath(g: CanvasRenderingContext2D, x: number, y: number, r: number, n = 5, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}

function label(w: number, h: number, bg: [string, string], text: string, ink: string, extra?: Draw) {
  return canvasTexture(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, bg[0]);
    gr.addColorStop(1, bg[1]);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    extra?.(g, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const size = Math.min(h * 0.34, (w / 2 / text.length) * 1.02);
    g.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
    for (const x of [w * 0.25, w * 0.75]) {
      g.lineWidth = size * 0.22;
      g.strokeStyle = '#1a0a08';
      g.strokeText(text, x, h / 2);
      g.fillStyle = ink;
      g.fillText(text, x, h / 2);
    }
  });
}

const stars = (color: string, n: number): Draw => (g, w, h) => {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    starPath(g, ((i * 0.618) % 1) * w, ((i * 0.377 + 0.08) % 1) * h, h * (0.03 + 0.05 * ((i * 0.77) % 1)));
    g.fill();
  }
};
const rays = (color: string): Draw => (g, w, h) => {
  g.fillStyle = color;
  for (const cx of [w * 0.25, w * 0.75]) {
    for (let i = 0; i < 18; i += 2) {
      const a = (i / 18) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx, h / 2);
      g.lineTo(cx + Math.cos(a) * w, h / 2 + Math.sin(a) * w);
      g.lineTo(cx + Math.cos(a + 0.35) * w, h / 2 + Math.sin(a + 0.35) * w);
      g.save();
      g.beginPath();
      g.rect(cx - w * 0.25, 0, w * 0.5, h);
      g.clip();
      g.beginPath();
      g.moveTo(cx, h / 2);
      g.lineTo(cx + Math.cos(a) * w, h / 2 + Math.sin(a) * w);
      g.lineTo(cx + Math.cos(a + 0.35) * w, h / 2 + Math.sin(a + 0.35) * w);
      g.fill();
      g.restore();
    }
  }
};

const mat = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.62, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};

let shared: ReturnType<typeof materials> | null = null;
function materials() {
  return {
    red: mat({ map: label(512, 256, ['#e02a1c', '#a30f12'], '¡BUM!', '#ffd84a', stars('rgba(255,216,74,.5)', 16)) }),
    paper: mat({ color: 0xcbb892 }),
    clay: mat({ color: 0x3a2418 }),
    cone: mat({ map: label(1024, 256, ['#3b1a78', '#e2451d'], 'VOLCÁN', '#ffe25a', stars('rgba(255,226,90,.7)', 30)) }),
    rocket: mat({ map: label(512, 256, ['#154aa8', '#0b2a6b'], 'COHETE', '#ffffff', stars('rgba(255,90,80,.95)', 18)) }),
    nose: mat({ color: 0xd1281f, roughness: 0.4 }),
    stick: mat({ color: 0xb58d57 }),
    bottle: mat({ color: 0x2c6b3c, roughness: 0.08, transparent: true, opacity: 0.55 }),
    candle: mat({ map: label(512, 512, ['#f0b323', '#d8421f'], 'CANDELA', '#fff3cf', (g, w, h) => {
      g.strokeStyle = 'rgba(120,15,60,.75)';
      g.lineWidth = 26;
      for (let i = -8; i < 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + w * 0.5, h); g.stroke(); }
    }) }),
    sand: mat({ color: 0x9b8258, roughness: 1 }),
    tin: mat({ color: 0x8b9197, roughness: 0.35, metalness: 0.7 }),
    cake: mat({ map: label(1024, 256, ['#14285e', '#6b1476'], 'GRAN FINAL', '#ffe25a', rays('rgba(255,110,60,.4)')) }),
    foil: mat({ color: 0xc9a13a, roughness: 0.3, metalness: 0.6 }),
    tube: mat({ color: 0x1c1612 }),
    ash: mat({ color: 0x15110f, roughness: 1 }),
    wire: mat({ color: 0x777a7d, metalness: 0.6, roughness: 0.4 }),
    powder: mat({ color: 0x4d4b4a, roughness: 1 }),
    runner: mat({ map: label(512, 256, ['#23a05a', '#0d5a3c'], 'BUSCAPIÉS', '#fff06a', stars('rgba(255,240,106,.6)', 14)) }),
    disc: mat({ map: label(512, 128, ['#d92b7a', '#5a1a90'], 'TROMPO', '#ffffff', stars('rgba(255,255,255,.5)', 14)) }),
    news: mat({ roughness: 1, map: canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#cfc8b8';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(40,38,36,.8)';
      for (let y = 6; y < h; y += 9) for (let x = 4; x < w - 12;) {
        const n = 5 + ((x * 7 + y * 13) % 19);
        g.fillRect(x, y, n, y % 63 < 9 ? 5 : 2.5);
        x += n + 4;
      }
    }) }),
    bamboo: mat({ color: 0xb8975a }),
    knot: mat({ color: 0x7d6236 }),
    flags: ['#d9267a', '#f2b01e', '#1d9e8a', '#7a35b0', '#e2541d'].map((c) => mat({ color: c, side: THREE.DoubleSide })),
  };
}
const M = () => (shared ??= materials());

export function rocketBody(): THREE.Group {
  const m = M();
  const g = new THREE.Group();
  g.name = 'cohete';
  g.add(
    mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.95, 6), m.stick, 0, 0.5, -0.045),
    mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.27, 18).rotateY(-Math.PI / 2), [m.rocket, m.clay, m.clay], 0, 0.68),
    mesh(new THREE.ConeGeometry(0.047, 0.11, 18), m.nose, 0, 0.87),
  );
  return g;
}

export const CASCADE_TUBES = 17;
export const cascadeX = (i: number) => ((i / (CASCADE_TUBES - 1)) * 2 - 1) * 1.92;

/** Ruedas del castillo: posición, radio y nombre de la pieza que gira. */
export const WHEELS = [
  { name: 'r0', x: -1.05, y: 2.35, r: 0.62, dir: 1 }, { name: 'r1', x: 1.05, y: 2.35, r: 0.62, dir: -1 },
  { name: 'r2', x: -0.85, y: 4.05, r: 0.48, dir: -1 }, { name: 'r3', x: 0.85, y: 4.05, r: 0.48, dir: 1 },
] as const;
/** Contorno de estrella que forman las luces del castillo. */
export const STAR = { y: 5.5, z: 0.34, points: Array.from({ length: 60 }, (_, i): [number, number] => {
  const k = i / 6, a = Math.floor(k), f = k - a;
  const at = (n: number) => { const g = (n / 10) * Math.PI * 2 + Math.PI / 2, d = n % 2 ? 0.34 : 0.8; return [Math.cos(g) * d, Math.sin(g) * d]; };
  const p = at(a), q = at(a + 1);
  return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
}) };
export const CROWN_Y = 6.95;

/** Torre de carrizo con ruedas, estrella de luces y corona, como la de las ferias de pueblo. */
function castle(g: THREE.Group, m: ReturnType<typeof materials>) {
  const rod = (a: number[], b: number[], r: number, material: THREE.Material, to: THREE.Object3D = g) => {
    const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p);
    const o = mesh(new THREE.CylinderGeometry(r, r, d.length(), 7), material);
    o.position.copy(p).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    to.add(o);
  };
  const w = (y: number) => 0.42 - (y / 6.8) * 0.26;
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [x, z] of corner) rod([x * w(0), 0, z * w(0)], [x * w(6.8), 6.8, z * w(6.8)], 0.026, m.bamboo);
  for (let i = 0; i <= 8; i++) {
    const y = 0.3 + i * 0.8;
    for (let k = 0; k < 4; k++) {
      const [a, b] = [corner[k], corner[(k + 1) % 4]];
      rod([a[0] * w(y), y, a[1] * w(y)], [b[0] * w(y), y, b[1] * w(y)], 0.015, m.knot);
      if (i < 8) rod([a[0] * w(y), y, a[1] * w(y)], [b[0] * w(y + 0.8), y + 0.8, b[1] * w(y + 0.8)], 0.011, m.bamboo);
    }
    // Papel de colores en las orillas.
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const f = mesh(new THREE.ConeGeometry(0.06, 0.16, 3), m.flags[(i + k) % 5], (k - 1) * w(y) * 0.62, y - 0.09, s * (w(y) + 0.02));
      f.rotation.x = Math.PI;
      f.scale.z = 0.12;
      g.add(f);
    }
  }
  for (const y of [2.35, 4.05]) rod([-1.12, y, 0.3], [1.12, y, 0.3], 0.02, m.bamboo);
  for (const { name, x, y, r } of WHEELS) {
    const wheel = new THREE.Group();
    wheel.name = name;
    wheel.position.set(x, y, 0.36);
    wheel.add(mesh(new THREE.TorusGeometry(r * 0.86, 0.013, 6, 30), m.bamboo), mesh(new THREE.TorusGeometry(r * 0.45, 0.01, 6, 24), m.bamboo));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      rod([0, 0, 0], [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 0], 0.011, m.knot, wheel);
      const jet = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.17, 10), i % 2 ? m.red : m.runner, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      jet.rotation.z = a;
      wheel.add(jet);
    }
    g.add(wheel);
  }
  for (let i = 0; i < 10; i++) {
    const p = STAR.points[i * 6], q = STAR.points[((i + 1) * 6) % 60];
    rod([p[0], STAR.y + p[1], STAR.z], [q[0], STAR.y + q[1], STAR.z], 0.012, m.bamboo);
  }
  const crown = new THREE.Group();
  crown.name = 'corona';
  crown.position.y = CROWN_Y;
  crown.add(mesh(new THREE.TorusGeometry(0.4, 0.02, 8, 30).rotateX(Math.PI / 2), m.foil));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rod([0, 0, 0], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], 0.01, m.bamboo, crown);
    crown.add(mesh(new THREE.ConeGeometry(0.05, 0.2, 4), m.flags[i % 5], Math.cos(a) * 0.4, 0.1, Math.sin(a) * 0.4));
  }
  g.add(crown);
}

export function buildModel(type: ItemType): THREE.Group {
  const m = M();
  const g = new THREE.Group();
  switch (type) {
    case 'petardo':
      g.add(mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.165, 18).rotateY(-Math.PI / 2), [m.red, m.clay, m.paper], 0, 0.0825));
      break;
    case 'volcan':
      g.add(mesh(new THREE.CylinderGeometry(0.028, 0.125, 0.29, 24).rotateY(-Math.PI / 2), [m.cone, m.clay, m.paper], 0, 0.155));
      g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.014, 24), m.paper, 0, 0.007));
      break;
    case 'cohete': {
      const pts = [[0.001, 0], [0.042, 0], [0.045, 0.02], [0.045, 0.16], [0.018, 0.22], [0.016, 0.29], [0.02, 0.3]];
      g.add(mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 20), m.bottle));
      break;
    }
    case 'candela':
      g.add(mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.2, 20), m.tin, 0, 0.1));
      g.add(mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.012, 20), m.sand, 0, 0.2));
      g.add(mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.64, 16).rotateY(-Math.PI / 2), [m.candle, m.tube, m.paper], 0, 0.4));
      break;
    case 'torta': {
      g.add(mesh(new THREE.BoxGeometry(0.4, 0.24, 0.4), [m.cake, m.cake, m.foil, m.paper, m.cake, m.cake], 0, 0.12));
      for (let i = 0; i < 25; i++) {
        g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 12), m.tube, ((i % 5) - 2) * 0.074, 0.243, (Math.floor(i / 5) - 2) * 0.074));
      }
      break;
    }
    case 'buscapies': {
      const tube = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.17, 14).rotateY(-Math.PI / 2).rotateX(Math.PI / 2), [m.runner, m.clay, m.paper], 0, 0.022);
      g.add(tube, mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.3, 5).rotateX(Math.PI / 2), m.stick, 0.021, 0.012, 0.07));
      break;
    }
    case 'trompo':
      g.add(mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.045, 26), [m.disc, m.foil, m.paper], 0, 0.034));
      g.add(mesh(new THREE.CylinderGeometry(0.018, 0.004, 0.014, 12), m.nose, 0, 0.007));
      for (const s of [0, 1, 2]) {
        const a = (s / 3) * Math.PI * 2;
        g.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 8).rotateZ(Math.PI / 2).rotateY(-a), m.tube, Math.cos(a) * 0.074, 0.034, Math.sin(a) * 0.074));
      }
      break;
    case 'paloma':
      g.add(mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.045, 3), m.news, 0, 0.023));
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.05, 0.008), m.nose, 0, 0.024), mesh(new THREE.BoxGeometry(0.008, 0.05, 0.17), m.nose, 0, 0.024, -0.01));
      break;
    case 'cascada': {
      for (const s of [-1, 1]) {
        g.add(mesh(new THREE.CylinderGeometry(0.028, 0.035, 3.1, 10), m.bamboo, s * 2.1, 1.55));
        for (const y of [0.7, 1.4, 2.1, 2.7]) g.add(mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), m.knot, s * 2.1, y));
        g.add(mesh(new THREE.BoxGeometry(0.1, 0.07, 0.9), m.knot, s * 2.1, 0.035), mesh(new THREE.BoxGeometry(0.6, 0.07, 0.1), m.knot, s * 2.1, 0.035));
      }
      g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 4.3, 6).rotateZ(Math.PI / 2), m.stick, 0, 2.99));
      for (let i = 0; i < CASCADE_TUBES; i++) {
        g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 10), i % 2 ? m.red : m.foil, cascadeX(i), 2.9));
      }
      break;
    }
    case 'castillo':
      castle(g, m);
      break;
    case 'bengala':
      break;
  }
  return g;
}

/** Alambre con pólvora; crece hacia +y desde la mano. */
export function sparklerModel() {
  const m = M();
  const g = new THREE.Group();
  const powder = mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 1, 8), m.powder);
  const burnt = mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 1, 6), m.ash);
  g.add(mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.16, 6), m.wire, 0, 0.05), powder, burnt);
  g.traverse((o) => (o.castShadow = false));
  const FROM = 0.12, LENGTH = 0.27;
  return {
    group: g,
    /** `f` es la fracción ya quemada; devuelve la altura de la punta encendida. */
    burn(f: number) {
      const left = Math.max(0.0001, LENGTH * (1 - f));
      powder.scale.y = left;
      powder.position.y = FROM + left / 2;
      const gone = Math.max(0.0001, LENGTH * f);
      burnt.scale.y = gone;
      burnt.position.y = FROM + left + gone / 2;
      return FROM + left;
    },
  };
}

const paperBits = [0xc3241b, 0xa81a16, 0xd8c39a].map((c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 1 }));
/** Papelitos quemados que quedan tras un petardo. */
export function shreds(): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * 7;
    const d = 0.1 + Math.random() ** 1.5 * 0.9;
    const p = mesh(new THREE.PlaneGeometry(0.02 + Math.random() * 0.03, 0.015 + Math.random() * 0.02), paperBits[i % 3],
      Math.cos(a) * d, 0.008, Math.sin(a) * d);
    p.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, Math.random() * 7);
    g.add(p);
  }
  return g;
}

const scorchTexture = () => canvasTexture(128, 128, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,.85)');
  gr.addColorStop(0.4, 'rgba(0,0,0,.5)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
});
let scorchMat: THREE.MeshBasicMaterial | null = null;
export function scorch(size: number) {
  scorchMat ??= new THREE.MeshBasicMaterial({ map: scorchTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), scorchMat);
  m.position.y = 0.012;
  m.renderOrder = 1;
  return m;
}
