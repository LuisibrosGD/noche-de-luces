import * as THREE from 'three';
import { totalShots, type Cake } from '../core/cake';
import type { TortaSize } from '../core/torta';
import { VARITA_TUBES, type VaritaSize } from '../core/varita';
import { isTuya, TUYAS, type ItemType, type TuyaId } from '../core/catalog';
import { rackLean, RACKS, rackX } from '../core/battery';
import { SALUTE } from '../core/schedule';
import { C } from './palette';
import { seeded } from '../core/random';
import { createPerson } from '../world/people';
import { canvasTexture } from '../world/textures';

export type { ItemType };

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
  /** Se prende con un botón: no tiene mecha que chisporrotee. */
  electric?: boolean;
}

/** Artículos con dos postes que estorban el paso, y a qué distancia del centro están. */
export const POST_X: Partial<Record<ItemType, number>> = { cascada: 2.1, pinata: 1.35, puente: 15 };

/** Artículos grandes que no se atraviesan caminando, y su medio ancho. */
export const BULK: Partial<Record<ItemType, number>> = { castillo: 0.42, castillon: 0.62, barril: 0.36, bomba: 0.16, matrioska: 0.24, drones: 0.3 };

/** Lo que se puede encender en la mano y aventar. */
export const THROWABLE: readonly ItemType[] = ['petardo', 'paloma', 'buscapies', 'rata', 'chapana'];

/** Largo del tapete de cuetes, que se tiende desde la mecha hacia el frente. */
export const MAT_LENGTH = 7;
/** Largo de la hilera de camaretazos. */
export const SALUTE_LENGTH = 5;
/** Lugar de cada avellana en su bastidor; la primera, junto a la mecha. */
export const avellanaX = (i: number) => 0.66 - i * 0.12;
/** Medio ancho y altura de la cascada de puente, y cuánto cuelga su cuerda en el centro. */
export const BRIDGE = { half: POST_X.puente!, top: 9.2, sag: 0.5, tubes: 61 };
/** Lugar de cada tubo de la cascada de puente: el centro queda más abajo que las puntas. */
export const bridgeAt = (i: number) => {
  const t = (2 * i) / (BRIDGE.tubes - 1) - 1;
  return { x: t * (BRIDGE.half - 0.35), y: BRIDGE.top - 0.12 - BRIDGE.sag * (1 - t * t) };
};
/** Altura de la boca de lo que se sostiene. El modelo apunta hacia arriba (+y) y su lomo queda hacia +z. */
export const MUZZLE = 0.7;
/** Lugar de cada tubo en el atado de la varita: uno al centro y los demás alrededor. */
export function varitaTube(i: number, total: number) {
  if (total === 1 || (total === 7 && i === 0)) return { x: 0, z: 0 };
  const n = total === 7 ? 6 : total, a = (i / n) * Math.PI * 2, r = total === 7 ? 0.0235 : 0.0136;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r };
}
const RACK_FEET = { 5: [-0.75, -0.25, 0.25, 0.75], 10: [-1.7, -1.13, -0.57, 0, 0.57, 1.13, 1.7] };
/** Puntos del suelo que ocupa cada artículo, en metros hacia su derecha y hacia su frente; casi todos, uno solo. */
export function footprintOf(type: ItemType, rack: number): [number, number][] {
  if (type === 'tapete') return Array.from({ length: 8 }, (_, i) => [0, (i / 7) * MAT_LENGTH]);
  if (type === 'camaretazos') return Array.from({ length: 7 }, (_, i) => [0, (i / 6) * SALUTE_LENGTH]);
  if (type === 'bateria') return RACK_FEET[RACKS[rack].tubes].map((x) => [x, 0]);
  // Por debajo se puede pasar: solo estorban los postes y donde cuelga la mecha.
  if (type === 'puente') return [-BRIDGE.half, 0, BRIDGE.half].map((x) => [x, 0]);
  return [[0, 0]];
}

export const isRocket = (t: ItemType): t is 'cohete' | 'paracaidas' => t === 'cohete' || t === 'paracaidas';

const TUYA: Spec = { name: 'Tu torta', fuse: 4.6, fuseFrom: [0.2, 0.09, 0.08], fuseTo: [0.37, 0.04, 0.16], room: 0.3, scare: 4 };

export const SPECS: Record<ItemType, Spec> = {
  ...(Object.fromEntries(TUYAS.map((t) => [t, TUYA])) as Record<TuyaId, Spec>),
  petardo: { name: 'Petardo', fuse: 3.2, fuseFrom: [0, 0.17, 0], fuseTo: [0.07, 0.23, 0.03], room: 0.12, scare: 4 },
  bengala: { name: 'Bengala', fuse: 0, fuseFrom: [0, 0, 0], fuseTo: [0, 0, 0], room: 0, scare: 0 },
  volcan: { name: 'Volcán', fuse: 3, fuseFrom: [0, 0.3, 0], fuseTo: [0.09, 0.38, 0.03], room: 0.14, scare: 3.6 },
  cohete: { name: 'Cohete', fuse: 3.4, fuseFrom: [0.03, 0.55, 0], fuseTo: [0.15, 0.44, 0.04], room: 0.12, scare: 3 },
  candela: { name: 'Candela romana', fuse: 3.4, fuseFrom: [0, 0.72, 0], fuseTo: [0.12, 0.76, 0.03], room: 0.14, scare: 3 },
  torta: { name: 'Torta de tiros', fuse: 4.6, fuseFrom: [0.2, 0.09, 0.08], fuseTo: [0.37, 0.04, 0.16], room: 0.3, scare: 4 },
  buscapies: { name: 'Buscapiés', fuse: 2.6, fuseFrom: [0, 0.03, 0.09], fuseTo: [0.03, 0.06, 0.18], room: 0.12, scare: 4 },
  trompo: { name: 'Trompo', fuse: 2.6, fuseFrom: [0.06, 0.045, 0], fuseTo: [0.14, 0.07, 0.04], room: 0.14, scare: 3 },
  paloma: { name: 'Paloma', fuse: 3.8, fuseFrom: [0, 0.04, 0.08], fuseTo: [0.03, 0.08, 0.17], room: 0.14, scare: 7 },
  cascada: { name: 'Cascada', fuse: 3.4, fuseFrom: [0, 2.95, 0.02], fuseTo: [0, 0.95, 0.06], room: 2.2, scare: 3.4 },
  puente: { name: 'Cascada de puente', fuse: 5, fuseFrom: [0, BRIDGE.top - BRIDGE.sag - 0.2, 0.02], fuseTo: [0, 1.35, 0.06], room: 0.5, scare: 3.6 },
  castillo: { name: 'Castillo de feria', fuse: 5, fuseFrom: [0.3, 0.95, 0.3], fuseTo: [0.5, 0.62, 0.5], room: 1.2, scare: 5.5 },
  castillon: { name: 'Castillo andino', fuse: 6, fuseFrom: [0.45, 1.3, 0.45], fuseTo: [0.72, 0.66, 0.72], room: 1.7, scare: 6.5 },
  bote: { name: 'Bote volador', fuse: 3, fuseFrom: [0.06, 0.02, 0], fuseTo: [0.17, 0.06, 0.03], room: 0.12, scare: 4 },
  cantoya: { name: 'Globo de Cantoya', fuse: 1.4, fuseFrom: [0, 0.07, 0], fuseTo: [0.22, 0.05, 0.05], room: 0.36, scare: 0.9 },
  pinata: { name: 'Piñata con cohetes', fuse: 3.2, fuseFrom: [0, 1.5, 0], fuseTo: [0.04, 1.12, 0.06], room: 1.5, scare: 4 },
  torito: { name: 'Torito', fuse: 3, fuseFrom: [0, 1.45, -0.98], fuseTo: [0.05, 1.12, -1.05], room: 0.6, scare: 3.6 },
  barril: { name: 'Barril de cien cohetes', fuse: 5, fuseFrom: [0.33, 0.6, 0], fuseTo: [0.52, 0.5, 0.08], room: 0.45, scare: 6 },
  bomba: { name: 'Bomba de feria', fuse: 4.2, fuseFrom: [0.03, 0.84, 0], fuseTo: [0.24, 0.66, 0.05], room: 0.3, scare: 5 },
  matrioska: { name: 'Bomba matrioska', fuse: 4.6, fuseFrom: [0.2, 0.34, 0.06], fuseTo: [0.4, 0.16, 0.14], room: 0.35, scare: 6 },
  bateria: { name: 'Batería de morteros', fuse: 4.4, fuseFrom: [0, 0.52, 0.1], fuseTo: [0.05, 0.2, 0.42], room: 0.35, scare: 6 },
  paracaidas: { name: 'Cohete con paracaídas', fuse: 3.4, fuseFrom: [0.03, 0.55, 0], fuseTo: [0.15, 0.44, 0.04], room: 0.12, scare: 3 },
  silbador: { name: 'Cometas silbadores', fuse: 3.4, fuseFrom: [0.33, 0.12, 0.05], fuseTo: [0.5, 0.09, 0.14], room: 0.4, scare: 3.6 },
  tapete: { name: 'Tapete de cuetes', fuse: 3.4, fuseFrom: [0, 0.04, 0.02], fuseTo: [0.03, 0.06, 0.32], room: 0.3, scare: 5 },
  humo: { name: 'Humo de colores', fuse: 2.4, fuseFrom: [0, 0.2, 0], fuseTo: [0.08, 0.27, 0.03], room: 0.12, scare: 1.4 },
  drones: { name: 'Show de drones', fuse: 1, fuseFrom: [0, 0.3, 0.8], fuseTo: [0, 0.34, 0.82], room: 0.95, scare: 1.6, electric: true },
  llorona: { name: 'La llorona', fuse: 4.6, fuseFrom: [0.2, 0.09, 0.08], fuseTo: [0.37, 0.04, 0.16], room: 0.3, scare: 4 },
  avellanas: { name: 'Docena de avellanas', fuse: 3.8, fuseFrom: [0.7, 0.3, 0], fuseTo: [0.86, 0.16, 0.08], room: 0.8, scare: 4 },
  abejitas: { name: 'Abejitas', fuse: 2.8, fuseFrom: [0.2, 0.03, 0], fuseTo: [0.36, 0.05, 0.08], room: 0.34, scare: 3.4 },
  rata: { name: 'Rata blanca', fuse: 3, fuseFrom: [0.075, 0.035, 0], fuseTo: [0.19, 0.05, 0.05], room: 0.12, scare: 5.5 },
  pavoreal: { name: 'Pavo real', fuse: 4.4, fuseFrom: [0.05, 0.38, 0.03], fuseTo: [0.26, 0.2, 0.16], room: 0.34, scare: 8 },
  mamarata: { name: 'Mamá rata', fuse: 5.5, fuseFrom: [0.21, 0.1, 0], fuseTo: [0.5, 0.13, 0.12], room: 0.3, scare: 10 },
  chapana: { name: 'Chapana', fuse: 3.4, fuseFrom: [0, 0.2, 0], fuseTo: [0.08, 0.27, 0.03], room: 0.12, scare: 6 },
  varita: { name: 'Varita', fuse: 2.4, fuseFrom: [0, MUZZLE, 0], fuseTo: [0.045, MUZZLE + 0.07, 0.03], room: 0.1, scare: 2.4 },
  bazuca: { name: 'Bazuca', fuse: 2.8, fuseFrom: [0, MUZZLE - 0.02, 0.05], fuseTo: [0.03, MUZZLE + 0.06, 0.1], room: 0.1, scare: 3 },
  camaretazos: { name: 'Salva de 21 camaretazos', fuse: 4, fuseFrom: [0, 0.06, 0.1], fuseTo: [0.05, 0.07, 0.36], room: 0.25, scare: 5 },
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

function label(w: number, h: number, bg: [string, string], text: string, ink: string, extra?: Draw, tall = 0.34) {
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
    const size = Math.min(h * tall, (w / 2 / text.length) * 1.02);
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
    chute: mat({ map: label(512, 256, ['#f4ead2', '#d9c8a0'], 'PARACAÍDAS', '#1f8f8a', stars('rgba(224,70,110,.85)', 16)) }),
    chuteNose: mat({ color: 0x1f8f8a, roughness: 0.4 }),
    whistler: mat({ map: label(512, 256, ['#0f7f8c', '#0a3f5e'], 'SILBADOR', '#ffe25a', stars('rgba(255,120,190,.8)', 14)) }),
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
    can: mat({ map: label(512, 256, ['#2c7d3f', '#165028'], 'CHILES', '#fff2b0', stars('rgba(230,60,40,.85)', 14)), side: THREE.DoubleSide, roughness: 0.4, metalness: 0.25 }),
    lantern: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0x6a4a3a, side: THREE.DoubleSide }),
    rib: new THREE.LineBasicMaterial({ color: 0x3a1c0c }),
    fringe: mat({ roughness: 0.95, map: canvasTexture(256, 256, (g, w, h) => {
      const c = ['#e0267f', '#f3b41f', '#1fa892', '#7d38b8', '#e85a1f'];
      for (let i = 0; i < 16; i++) {
        g.fillStyle = c[i % 5];
        g.fillRect(0, (i * h) / 16, w, h / 16);
        g.fillStyle = 'rgba(0,0,0,.28)';
        for (let x = 0; x < w; x += 7) g.fillRect(x, (i * h) / 16 + 5, 1.6, h / 16);
      }
    }) }),
    wood: mat({ roughness: 0.85, map: canvasTexture(512, 256, (g, w, h) => {
      g.fillStyle = '#7a4d2a';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = `rgba(${i % 2 ? '40,20,8' : '190,130,80'},${0.08 + 0.12 * ((i * 0.618) % 1)})`;
        g.fillRect((i * w) / 16, 0, w / 16, h);
        g.fillStyle = 'rgba(20,10,4,.75)';
        g.fillRect((i * w) / 16, 0, 2.5, h);
      }
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 58px "Arial Black", Impact, sans-serif';
      g.fillStyle = '#c2261c';
      for (const x of [w * 0.25, w * 0.75]) {
        g.fillText('100', x, h * 0.42);
        g.font = '900 27px "Arial Black", Impact, sans-serif';
        g.fillText('COHETES', x, h * 0.62);
        g.font = '900 58px "Arial Black", Impact, sans-serif';
      }
    }) }),
    crying: mat({ map: label(1024, 256, ['#0d1b3d', '#27508c'], 'LA LLORONA', '#f2f7ff', (g, w, h) => {
      for (let i = 0; i < 34; i++) {
        const x = ((i * 0.618) % 1) * w, y = ((i * 0.377) % 1) * h, r = 6 + ((i * 0.77) % 1) * 9;
        g.fillStyle = i % 3 ? 'rgba(170,205,255,.5)' : 'rgba(255,255,255,.75)';
        g.beginPath();
        g.moveTo(x, y - r * 2);
        g.quadraticCurveTo(x + r * 1.5, y + r * 0.6, x, y + r);
        g.quadraticCurveTo(x - r * 1.5, y + r * 0.6, x, y - r * 2);
        g.fill();
      }
    }) }),
    rat: mat({ color: 0xe9e6de, roughness: 0.85 }),
    bigRat: mat({ map: label(1024, 256, ['#d3221d', '#8d0d12'], 'MAMÁ RATA', '#ffe9b8', stars('rgba(255,233,184,.35)', 18)) }),
    pink: mat({ color: 0xd98c92 }),
    leaf: mat({ roughness: 1, map: canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = '#a3854c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = i % 3 ? `rgba(70,48,18,${0.12 + 0.25 * ((i * 0.37) % 1)})` : 'rgba(222,196,132,.35)';
        g.fillRect(((i * 0.618) % 1) * w, 0, 1 + (i % 4), h);
      }
    }) }),
    beeBody: mat({ roughness: 0.5, map: canvasTexture(64, 128, (g, w, h) => {
      g.fillStyle = '#ffc21a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#19130c';
      for (const y of [0.24, 0.46, 0.68]) g.fillRect(0, y * h, w, h * 0.11);
    }) }),
    wing: mat({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
    mortar: mat({ color: 0x2c2f36, roughness: 0.6, side: THREE.DoubleSide }),
    iron: mat({ color: 0x3d3f44, roughness: 0.5, metalness: 0.6 }),
    pipe: mat({ map: label(512, 512, ['#26282e', '#131418'], 'BOMBA', '#ffb347', stars('rgba(255,179,71,.35)', 12)), roughness: 0.55 }),
    shell: mat({ map: label(256, 128, ['#d9b98a', '#b8925c'], 'FERIA', '#c2261c', stars('rgba(194,38,28,.5)', 8)), roughness: 0.9 }),
    bamboo: mat({ color: 0xb8975a }),
    knot: mat({ color: 0x7d6236 }),
    flags: ['#d9267a', '#f2b01e', '#1d9e8a', '#7a35b0', '#e2541d'].map((c) => mat({ color: c, side: THREE.DoubleSide })),
  };
}
const M = () => (shared ??= materials());

export function rocketBody(type: 'cohete' | 'paracaidas' = 'cohete'): THREE.Group {
  const m = M();
  const g = new THREE.Group();
  g.name = 'cohete';
  g.add(
    mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.95, 6), m.stick, 0, 0.5, -0.045),
    mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.27, 18).rotateY(-Math.PI / 2), [type === 'cohete' ? m.rocket : m.chute, m.clay, m.clay], 0, 0.68),
    mesh(new THREE.ConeGeometry(0.047, 0.11, 18), type === 'cohete' ? m.nose : m.chuteNose, 0, 0.87),
  );
  return g;
}

/** Bola envuelta en papel que se mete al mortero. */
export function bombModel(): THREE.Group {
  const m = M();
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.083, 20, 14), m.shell), mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 12), m.clay, 0, -0.085));
  g.add(mesh(new THREE.TorusGeometry(0.083, 0.006, 6, 24), m.stick), mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14), m.stick, 0, 0.095));
  return g;
}

/** Barril de madera con las puntas de cien cohetes asomando. */
function barrel(g: THREE.Group, m: ReturnType<typeof materials>) {
  const side = [[0.27, 0], [0.32, 0.18], [0.345, 0.4], [0.32, 0.62], [0.28, 0.8]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(new THREE.SplineCurve(side).getPoints(14), 32), m.wood), mesh(new THREE.CircleGeometry(0.275, 28).rotateX(-Math.PI / 2), m.clay, 0, 0.74));
  for (const [y, r] of [[0.07, 0.294], [0.25, 0.336], [0.55, 0.334], [0.74, 0.3]]) g.add(mesh(new THREE.CylinderGeometry(r, r, 0.035, 32, 1, true), m.iron, 0, y));
  const stick = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 5).translate(0, -0.18, -0.03), m.stick, 100);
  // Punta y tubo en una sola pieza, para que cada cohete tenga su color.
  const parts = [new THREE.CylinderGeometry(0.001, 0.021, 0.06, 10).translate(0, 0.13, 0), new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10)];
  const rocket = new THREE.BufferGeometry();
  rocket.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap((p) => [...p.toNonIndexed().attributes.position.array]), 3));
  rocket.computeVertexNormals();
  const head = new THREE.InstancedMesh(rocket, mat({ color: 0xffffff }), 100);
  stick.name = 'varas';
  head.name = 'cabezas';
  const at = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 100; i++) {
    // Los últimos en salir son los del centro.
    const r = Math.sqrt((i + 0.5) / 100) * 0.245, a = i * 2.39996;
    q.setFromEuler(new THREE.Euler(Math.sin(a) * r * 0.75, 0, -Math.cos(a) * r * 0.75));
    at.compose(new THREE.Vector3(Math.cos(a) * r, 0.96 + ((i * 0.618) % 1) * 0.06, Math.sin(a) * r), q, one);
    stick.setMatrixAt(i, at);
    head.setMatrixAt(i, at);
    head.setColorAt(i, new THREE.Color(['#d1281f', '#1f58c4', '#f0b323', '#23a05a', '#a02c9a'][i % 5]));
  }
  for (const o of [stick, head]) { o.castShadow = true; o.frustumCulled = false; g.add(o); }
}

/** Tubo que lanza la bomba, sobre una base de madera con sus tirantes. */
function mortar(g: THREE.Group, m: ReturnType<typeof materials>) {
  const t = new THREE.Group();
  t.name = 'mortero';
  t.add(
    mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.8, 26, 1, true).rotateY(-Math.PI / 2), m.pipe, 0, 0.45),
    mesh(new THREE.CylinderGeometry(0.096, 0.096, 0.78, 26, 1, true), mat({ color: 0x08080a, side: THREE.BackSide, roughness: 1 }), 0, 0.46),
    mesh(new THREE.RingGeometry(0.096, 0.112, 26).rotateX(-Math.PI / 2), m.iron, 0, 0.85),
    mesh(new THREE.CircleGeometry(0.096, 20).rotateX(-Math.PI / 2), m.tube, 0, 0.1),
  );
  g.add(t);
  for (const a of [0, Math.PI / 2]) g.add(mesh(new THREE.BoxGeometry(0.6, 0.05, 0.1).rotateY(a), m.knot, 0, 0.025));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const brace = mesh(new THREE.BoxGeometry(0.035, 0.36, 0.05), m.bamboo, Math.cos(a) * 0.185, 0.19, Math.sin(a) * 0.185);
    brace.rotation.set(0, -a, 0);
    brace.rotateZ(0.42);
    g.add(brace);
  }
  for (const y of [0.3, 0.68]) g.add(mesh(new THREE.TorusGeometry(0.114, 0.007, 6, 28).rotateX(Math.PI / 2), m.stick, 0, y));
}

/** Pintura de la matrioska: de un lado la cara o el delantal, y alrededor el pañuelo o la falda con flores. */
const flower = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  g.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(x + Math.cos(i * 1.047) * r * 0.62, y + Math.sin(i * 1.047) * r * 0.62, r * 0.44, 0, 7);
    g.fill();
  }
  g.fillStyle = '#ffd86a';
  g.beginPath();
  g.arc(x, y, r * 0.34, 0, 7);
  g.fill();
};
const leaf = (g: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
  g.fillStyle = '#2f7d3c';
  g.beginPath();
  g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.6, r * 0.24, a, 0, 7);
  g.fill();
};
const scarf: Draw = (g, w, h) => {
  g.fillStyle = '#c3202a';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    const x = ((i + 0.5) / 9) * w;
    if (Math.abs(x - w / 2) > w * 0.17) flower(g, x, h * (i % 2 ? 0.34 : 0.62), h * 0.075, '#ffe9b0');
  }
  g.fillStyle = '#f2b632';
  g.fillRect(0, h * 0.93, w, h * 0.07);
  const x = w / 2, y = h * 0.52;
  // Cara, con su orilla dorada, el fleco y los chapetes.
  for (const [r, c] of [[0.3, '#f2b632'], [0.27, '#f4c9a0']] as const) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, h * r * 0.92, h * r, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = '#5a2f16';
  g.beginPath();
  g.ellipse(x, y - h * 0.16, h * 0.215, h * 0.11, 0, Math.PI, 0);
  g.quadraticCurveTo(x + h * 0.08, y - h * 0.1, x, y - h * 0.2);
  g.quadraticCurveTo(x - h * 0.08, y - h * 0.1, x - h * 0.215, y - h * 0.16);
  g.fill();
  for (const s of [-1, 1]) {
    g.fillStyle = 'rgba(224,72,72,.55)';
    g.beginPath();
    g.arc(x + s * h * 0.14, y + h * 0.075, h * 0.05, 0, 7);
    g.fill();
    g.fillStyle = '#1d120c';
    g.beginPath();
    g.ellipse(x + s * h * 0.088, y - h * 0.01, h * 0.022, h * 0.032, 0, 0, 7);
    g.fill();
    g.strokeStyle = '#1d120c';
    g.lineWidth = h * 0.011;
    g.beginPath();
    g.arc(x + s * h * 0.088, y - h * 0.035, h * 0.045, Math.PI * 1.2, Math.PI * 1.8);
    g.stroke();
  }
  g.strokeStyle = '#b3202a';
  g.lineWidth = h * 0.02;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(x, y + h * 0.085, h * 0.05, 0.35, Math.PI - 0.35);
  g.stroke();
};
const apron: Draw = (g, w, h) => {
  g.fillStyle = '#1f4f9c';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i++) if (Math.abs((i + 0.5) / 10 - 0.5) > 0.2) flower(g, ((i + 0.5) / 10) * w, h * (i % 2 ? 0.36 : 0.66), h * 0.075, '#f0e4c8');
  g.fillStyle = '#f5e6c2';
  g.beginPath();
  g.ellipse(w / 2, h * 0.44, h * 0.42, h * 0.46, 0, 0, 7);
  g.fill();
  for (const a of [0.5, 2.6, -0.7, 3.8]) leaf(g, w / 2, h * 0.44, h * 0.23, a);
  flower(g, w / 2, h * 0.44, h * 0.19, '#d42c3a');
  g.fillStyle = '#f2b632';
  g.fillRect(0, 0, w, h * 0.05);
  g.fillRect(0, h * 0.93, w, h * 0.07);
};

/** Muñeca de madera que guarda la bomba. La mitad de arriba salta al disparar. */
function matryoshka(g: THREE.Group, m: ReturnType<typeof materials>) {
  const half = (points: [number, number][], draw: Draw) => {
    const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))), geo = new THREE.LatheGeometry(curve.getPoints(26), 40).rotateY(Math.PI), { position: p, uv } = geo.attributes;
    // El dibujo va por altura: los puntos de la curva no están igual de separados.
    const low = points[0][1], high = points[points.length - 1][1];
    for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - low) / (high - low));
    return mesh(geo, mat({ map: canvasTexture(1024, 384, draw), roughness: 0.28 }));
  };
  const lid = new THREE.Group();
  lid.name = 'tapa';
  lid.position.y = 0.4;
  lid.add(half([[0.222, 0], [0.205, 0.08], [0.168, 0.17], [0.176, 0.27], [0.15, 0.37], [0.085, 0.43], [0.001, 0.45]], scarf));
  g.add(half([[0.17, 0], [0.212, 0.1], [0.232, 0.24], [0.224, 0.4]], apron), lid);
  g.add(mesh(new THREE.CircleGeometry(0.215, 32).rotateX(-Math.PI / 2), m.tube, 0, 0.36));
}

/** Una pluma con su ojo, de la raíz `(x, y)` hacia `a`. */
function plume(g: CanvasRenderingContext2D, x: number, y: number, a: number, length: number, k: number) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.strokeStyle = '#c8a53a';
  g.lineWidth = 5 * k;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -length);
  g.stroke();
  for (const [rx, ry, c, up] of [[34, 48, '#1f9a4c', 0], [26, 36, '#d9a72c', 2], [19, 26, '#17a7b0', 5], [11, 15, '#1a1f7a', 9]] as const) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(0, -length + up * k, rx * k, ry * k, 0, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Volcán con la cola de cartón abierta por detrás y la cabeza al frente. */
function peacock(g: THREE.Group, m: ReturnType<typeof materials>) {
  const skin = mat({ map: canvasTexture(512, 256, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1b46c8');
    sky.addColorStop(1, '#0b7a6a');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    // Escamas de pluma, en hileras alternadas.
    for (let y = 0; y < 9; y++) for (let x = 0; x < 17; x++) {
      c.strokeStyle = y % 2 ? 'rgba(255,214,90,.75)' : 'rgba(90,255,220,.6)';
      c.lineWidth = 3;
      c.beginPath();
      c.arc((x + (y % 2) / 2) * 32, y * 30, 15, 0, Math.PI);
      c.stroke();
    }
  }), roughness: 0.45 });
  const fan = canvasTexture(1024, 512, (c, w, h) => {
    c.fillStyle = '#0d5c3a';
    c.fillRect(0, 0, w, h);
    for (const [length, n, k, off] of [[440, 13, 1.05, 0], [320, 11, 0.95, 0.5], [205, 8, 0.8, 0]] as const)
      for (let i = 0; i < n; i++) plume(c, w / 2, h - 4, ((i + off + 0.5) / n - 0.5) * (Math.PI - 0.16), length, k);
  });
  const half = new THREE.CircleGeometry(0.42, 40, 0, Math.PI), { position: at, uv } = half.attributes;
  for (let i = 0; i < at.count; i++) uv.setXY(i, 0.5 + at.getX(i) / 0.84, at.getY(i) / 0.42);
  const tail = mesh(half, mat({ map: fan, side: THREE.DoubleSide, roughness: 0.7 }), 0, 0.06, -0.075);
  tail.rotation.x = -0.12;
  g.add(tail, mesh(new THREE.CylinderGeometry(0.034, 0.125, 0.38, 26), [skin, m.clay, m.paper], 0, 0.2), mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.016, 26), m.paper, 0, 0.008));
  const blue = mat({ color: 0x1b46c8, roughness: 0.4 });
  const neck = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.13, 0.08), new THREE.Vector3(0, 0.2, 0.2), new THREE.Vector3(0, 0.29, 0.135)), 14, 0.02, 10), blue);
  const beak = mesh(new THREE.ConeGeometry(0.011, 0.036, 8).rotateX(Math.PI / 2), m.foil, 0, 0.293, 0.178);
  g.add(neck, mesh(new THREE.SphereGeometry(0.031, 16, 12), blue, 0, 0.297, 0.137), beak);
  for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.0085, 10, 8), m.paper, s * 0.025, 0.306, 0.152), mesh(new THREE.SphereGeometry(0.005, 8, 6), m.tube, s * 0.03, 0.307, 0.157));
  for (const s of [-1, 0, 1]) {
    const crest = mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.045, 5).translate(0, 0.022, 0), m.foil, s * 0.006, 0.322, 0.13);
    crest.rotation.z = -s * 0.4;
    g.add(crest, mesh(new THREE.SphereGeometry(0.007, 8, 6), skin, s * 0.024, 0.366 - Math.abs(s) * 0.004, 0.13));
  }
}

const bands = new Map<number, THREE.Material>();
/** Banda con las pulgadas, para distinguir un mortero de otro. */
export function dressMortar(g: THREE.Group, caliber: number) {
  let band = bands.get(caliber);
  if (!band) bands.set(caliber, (band = mat({ map: label(512, 128, ['#a81e22', '#6d1016'], `${caliber}"`, '#ffe9b0', undefined, 0.72) })));
  g.getObjectByName('mortero')!.add(mesh(new THREE.CylinderGeometry(0.1135, 0.1135, 0.17, 26, 1, true).rotateY(-Math.PI / 2), band, 0, 0.5));
}

/** Fila de morteros entre dos largueros, con los tubos ladeados como van a tirar. */
export function dressRack(g: THREE.Group, rack: number) {
  const m = M(), { tubes: n } = RACKS[rack], row = new THREE.Group(), wide = rackX(n - 1, n) + 0.16;
  g.getObjectByName('fila')?.removeFromParent();
  row.name = 'fila';
  const at = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const parts: [THREE.BufferGeometry, THREE.Material][] = [
    [new THREE.CylinderGeometry(0.066, 0.066, 0.6, 18, 1, true).translate(0, 0.35, 0), m.mortar],
    [new THREE.CylinderGeometry(0.068, 0.068, 0.07, 18, 1, true).translate(0, 0.6, 0), m.red],
    [new THREE.CircleGeometry(0.064, 16).rotateX(-Math.PI / 2).translate(0, 0.635, 0), m.foil],
  ];
  for (const [geometry, material] of parts) {
    const o = new THREE.InstancedMesh(geometry, material, n);
    for (let i = 0; i < n; i++) o.setMatrixAt(i, at.compose(new THREE.Vector3(rackX(i, n), 0, 0), q.setFromEuler(e.set(0, 0, -rackLean(i, RACKS[rack]))), one));
    o.castShadow = true;
    o.computeBoundingSphere();
    row.add(o);
  }
  for (const z of [-0.09, 0.09]) for (const y of [0.13, 0.4]) row.add(mesh(new THREE.BoxGeometry(wide * 2, 0.07, 0.03), m.bamboo, 0, y, z));
  for (const s of [-1, 1]) row.add(mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), m.knot, s * wide, 0.23), mesh(new THREE.BoxGeometry(0.09, 0.05, 0.62), m.knot, s * wide, 0.025));
  g.add(row);
}

/** Dos mástiles con tirantes y, entre ellos, la cuerda con los tubos. */
function bridge(g: THREE.Group, m: ReturnType<typeof materials>) {
  const { half, top, tubes } = BRIDGE;
  for (const s of [-1, 1]) {
    // Entran varios metros en el suelo, para que lleguen al fondo si de ese lado hay agua o el piso baja.
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.085, top + 4, 10), m.bamboo, s * half, top / 2 - 2));
    for (let y = 0.9; y < top; y += 1.2) g.add(mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.05, 10), m.knot, s * half, y));
    g.add(mesh(new THREE.ConeGeometry(0.16, 0.42, 3).scale(1, 1, 0.12), m.flags[s > 0 ? 0 : 1], s * half, top + 0.2));
    for (const z of [-1, 1]) rod(g, [s * half, top - 0.5, 0], [s * (half + 0.7), -2, z * 2.6], 0.01, m.stick);
  }
  const jets = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 10), m.foil, tubes), at = new THREE.Matrix4();
  for (let i = 0; i < tubes; i++) {
    const p = bridgeAt(i), n = bridgeAt(i + 1);
    jets.setMatrixAt(i, at.makeTranslation(p.x, p.y - 0.12, 0));
    if (i < tubes - 1) rod(g, [p.x, p.y, 0], [n.x, n.y, 0], 0.014, m.stick);
  }
  jets.computeBoundingSphere();
  g.add(jets);
  for (const s of [-1, 1]) rod(g, [s * half, top - 0.1, 0], [s * bridgeAt(tubes - 1).x, bridgeAt(0).y, 0], 0.014, m.stick);
}

/** Distancia de cada tubo de los silbadores al centro. */
export const WHISTLER_X = [0.07, 0.16, 0.25];

/** Seis tubos sobre una tabla, tres de cada lado, que apuntan hacia el otro. */
function whistlers(g: THREE.Group, m: ReturnType<typeof materials>) {
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.045, 0.2), m.bamboo, 0, 0.022), mesh(new THREE.BoxGeometry(0.66, 0.03, 0.07), m.knot, 0, 0.17));
  for (const s of [-1, 1]) {
    for (const x of WHISTLER_X) {
      const tube = mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.42, 16).rotateY(-Math.PI / 2), [m.whistler, m.tube, m.paper], s * x, 0.25);
      tube.rotation.z = s * 0.13;
      g.add(tube);
    }
    g.add(mesh(new THREE.BoxGeometry(0.035, 0.17, 0.07), m.knot, s * 0.32, 0.1));
  }
}

/** Petardos trenzados en dos hileras y, escondidos, los papelitos que van dejando. */
function firecrackerMat(g: THREE.Group, m: ReturnType<typeof materials>) {
  const rows = 100, at = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const strip = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.019, 0.019, 0.115, 9).rotateZ(Math.PI / 2), mat({ color: 0xffffff }), rows * 2);
  strip.name = 'tira';
  const tones = [0xc8201a, 0xa81414, 0xd6322a, 0xc8201a, 0xe0b040].map((c) => new THREE.Color(c));
  for (let i = 0; i < rows * 2; i++) {
    // El primero de la lista es el más lejano: al tronar se acorta desde la mecha.
    const z = -MAT_LENGTH * (1 - Math.floor(i / 2) / rows), s = i % 2 ? 1 : -1;
    q.setFromEuler(e.set(0, s * 0.42, s * -0.12));
    strip.setMatrixAt(i, at.compose(new THREE.Vector3(s * 0.052, 0.022 + (i % 4 > 1 ? 0.008 : 0), z), q, one));
    strip.setColorAt(i, tones[i % tones.length]);
  }
  const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.036, 0.024).rotateX(-Math.PI / 2), mat({ side: THREE.DoubleSide, roughness: 1 }), 900);
  paper.name = 'papelitos';
  const bits = [0xc3241b, 0xa81a16, 0xd8c39a, 0xc3241b].map((c) => new THREE.Color(c));
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 7, d = Math.random() ** 1.7 * 1.1;
    q.setFromEuler(e.set(Math.random() - 0.5, Math.random() * 7, Math.random() - 0.5));
    paper.setMatrixAt(i, at.compose(new THREE.Vector3(Math.cos(a) * d, 0.01, -MAT_LENGTH * (i / 900) + Math.sin(a) * d * 0.5), q, one));
    paper.setColorAt(i, bits[i % 4]);
  }
  paper.userData.total = 900;
  paper.count = 0;
  strip.castShadow = paper.receiveShadow = true;
  strip.frustumCulled = paper.frustumCulled = false;
  g.add(strip, paper, mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6).rotateX(Math.PI / 2), m.stick, 0, 0.04, -0.01));
}

export const SMOKES: [number, number, number][] = [[1, 0.1, 0.08], [0.1, 0.85, 0.25], [0.12, 0.35, 1], [1, 0.72, 0.08], [0.6, 0.16, 1], [1, 0.22, 0.6], [1, 0.4, 0.06]];
/** Pinta la franja del bote del color de humo que le toca. */
export function paintCan(g: THREE.Group, id: number) {
  const band = g.getObjectByName('franja') as THREE.Mesh;
  const [r, gr, b] = SMOKES[id % SMOKES.length];
  band.material = mat({ color: new THREE.Color(r, gr, b).lerp(new THREE.Color(1, 1, 1), 0.06), roughness: 0.5 });
}

/** Plataforma con los cien drones formados y su control. */
function hangar(g: THREE.Group, m: ReturnType<typeof materials>) {
  g.add(mesh(new THREE.BoxGeometry(1.36, 0.03, 1.36), m.tube, 0, 0.015));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(1.36, 0.012, 0.03), m.foil, 0, 0.034, s * 0.65), mesh(new THREE.BoxGeometry(0.03, 0.012, 1.36), m.foil, s * 0.65, 0.034));
  }
  const swarm = new THREE.Group();
  swarm.name = 'enjambre';
  const at = new THREE.Matrix4();
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.066, 0.016, 0.066).rotateY(Math.PI / 4), m.iron, 100);
  const light = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.1, 1.5) }), 100);
  for (let i = 0; i < 100; i++) {
    const x = ((i % 10) - 4.5) * 0.12, z = (Math.floor(i / 10) - 4.5) * 0.12;
    body.setMatrixAt(i, at.makeTranslation(x, 0.045, z));
    light.setMatrixAt(i, at.makeTranslation(x, 0.06, z));
  }
  swarm.add(body, light);
  g.add(swarm);
  const desk = mesh(new THREE.BoxGeometry(0.42, 0.26, 0.2), m.iron, 0, 0.13, 0.84);
  const screen = mesh(new THREE.PlaneGeometry(0.32, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.55, 0.75) }), 0, 0.29, 0.82);
  screen.rotation.x = -1.15;
  g.add(desk, screen, mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 14), m.nose, 0, 0.27, 0.92));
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

/** Cuerpos del castillo andino, de abajo hacia arriba. Mide más de trece metros. */
export const TALL = {
  wheels: [
    { name: 'r0', x: -1.55, y: 2.6, r: 0.85, dir: 1 }, { name: 'r1', x: 1.55, y: 2.6, r: 0.85, dir: -1 },
    { name: 'r2', x: -1.25, y: 7.4, r: 0.68, dir: -1 }, { name: 'r3', x: 1.25, y: 7.4, r: 0.68, dir: 1 },
  ],
  hoop: { y: 5, r: 1.5 },
  rain: { y: 9.7, w: 2.3 },
  /** Sol de ocho rayos. */
  sun: { y: 11.7, z: 0.32, points: Array.from({ length: 72 }, (_, i): [number, number] => {
    const a = (i / 72) * Math.PI * 2 + Math.PI / 2, d = 0.62 + 0.62 * Math.max(0, 1 - Math.abs(((i % 9) - 4.5) / 2.6));
    return [Math.cos(a) * d, Math.sin(a) * d];
  }) },
  crown: 13.6,
};

type Mats = ReturnType<typeof materials>;

function rod(to: THREE.Object3D, a: number[], b: number[], r: number, material: THREE.Material) {
  const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p);
  const o = mesh(new THREE.CylinderGeometry(r, r, d.length(), 7), material);
  o.position.copy(p).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  to.add(o);
}

/** Torre de carrizo de cuatro patas, con papel de colores en las orillas. */
function trunk(g: THREE.Group, m: Mats, top: number, foot: number, tip: number, step: number) {
  const w = (y: number) => foot - (y / top) * (foot - tip);
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]], n = Math.floor((top - 0.3) / step);
  for (const [x, z] of corner) rod(g, [x * w(0), 0, z * w(0)], [x * w(top), top, z * w(top)], 0.026, m.bamboo);
  for (let i = 0; i <= n; i++) {
    const y = 0.3 + i * step;
    for (let k = 0; k < 4; k++) {
      const [a, b] = [corner[k], corner[(k + 1) % 4]];
      rod(g, [a[0] * w(y), y, a[1] * w(y)], [b[0] * w(y), y, b[1] * w(y)], 0.015, m.knot);
      if (i < n) rod(g, [a[0] * w(y), y, a[1] * w(y)], [b[0] * w(y + step), y + step, b[1] * w(y + step)], 0.011, m.bamboo);
    }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const f = mesh(new THREE.ConeGeometry(0.06, 0.16, 3), m.flags[(i + k) % 5], (k - 1) * w(y) * 0.62, y - 0.09, s * (w(y) + 0.02));
      f.rotation.x = Math.PI;
      f.scale.z = 0.12;
      g.add(f);
    }
  }
}

function pinwheel(m: Mats, name: string, r: number) {
  const wheel = new THREE.Group();
  wheel.name = name;
  wheel.add(mesh(new THREE.TorusGeometry(r * 0.86, 0.013, 6, 30), m.bamboo), mesh(new THREE.TorusGeometry(r * 0.45, 0.01, 6, 24), m.bamboo));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    rod(wheel, [0, 0, 0], [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 0], 0.011, m.knot);
    const jet = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.17, 10), i % 2 ? m.red : m.runner, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
    jet.rotation.z = a;
    wheel.add(jet);
  }
  return wheel;
}

function crown(m: Mats, y: number) {
  const top = new THREE.Group();
  top.name = 'corona';
  top.position.y = y;
  top.add(mesh(new THREE.TorusGeometry(0.4, 0.02, 8, 30).rotateX(Math.PI / 2), m.foil));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    rod(top, [0, 0, 0], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], 0.01, m.bamboo);
    top.add(mesh(new THREE.ConeGeometry(0.05, 0.2, 4), m.flags[i % 5], Math.cos(a) * 0.4, 0.1, Math.sin(a) * 0.4));
  }
  return top;
}

/** Varillas que sostienen una figura de luces. */
function outline(g: THREE.Group, m: Mats, f: { y: number; z: number; points: [number, number][] }, every: number) {
  const n = f.points.length;
  for (let i = 0; i < n; i += every) {
    const p = f.points[i], q = f.points[(i + every) % n];
    rod(g, [p[0], f.y + p[1], f.z], [q[0], f.y + q[1], f.z], 0.012, m.bamboo);
  }
}

/** Torre de carrizo con ruedas, estrella de luces y corona, como la de las ferias de pueblo. */
function castle(g: THREE.Group, m: Mats) {
  trunk(g, m, 6.8, 0.42, 0.16, 0.8);
  for (const y of [2.35, 4.05]) rod(g, [-1.12, y, 0.3], [1.12, y, 0.3], 0.02, m.bamboo);
  for (const { name, x, y, r } of WHEELS) {
    const w = pinwheel(m, name, r);
    w.position.set(x, y, 0.36);
    g.add(w);
  }
  outline(g, m, STAR, 6);
  g.add(crown(m, CROWN_Y));
}

/** El de las fiestas patronales de los Andes: cinco cuerpos y tirantes que lo sostienen. */
function tallCastle(g: THREE.Group, m: Mats) {
  trunk(g, m, 13.4, 0.62, 0.15, 0.92);
  for (const { name, x, y, r } of TALL.wheels) {
    const w = pinwheel(m, name, r);
    w.position.set(x, y, 0.36);
    g.add(w);
  }
  for (const [y, w] of [[2.6, 1.6], [7.4, 1.3], [TALL.rain.y, TALL.rain.w]]) rod(g, [-w, y, 0.3], [w, y, 0.3], 0.024, m.bamboo);
  for (let i = 0; i < 15; i++) g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), i % 2 ? m.red : m.foil, (i / 7 - 1) * TALL.rain.w * 0.96, TALL.rain.y - 0.09, 0.3));
  const hoop = new THREE.Group();
  hoop.name = 'girandula';
  hoop.position.y = TALL.hoop.y;
  hoop.add(mesh(new THREE.TorusGeometry(TALL.hoop.r * 0.93, 0.016, 6, 40).rotateX(Math.PI / 2), m.bamboo));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, c = Math.cos(a) * TALL.hoop.r, s = Math.sin(a) * TALL.hoop.r;
    rod(hoop, [0, 0, 0], [c, 0, s], 0.013, m.knot);
    rod(hoop, [0, 0.55, 0], [c * 0.9, 0, s * 0.9], 0.006, m.bamboo);
    hoop.add(mesh(new THREE.ConeGeometry(0.06, 0.2, 4), m.flags[i % 5], c * 0.95, -0.12, s * 0.95));
  }
  g.add(hoop);
  outline(g, m, TALL.sun, 3);
  g.add(crown(m, TALL.crown));
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    rod(g, [x * 0.3, 8.6, z * 0.3], [x * 1.5, 0, z * 1.5], 0.006, m.stick);
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.2, 6), m.knot, x * 1.5, 0.08, z * 1.5));
  }
}

/** Hacia dónde apunta cada pico de la piñata. */
export const CONES: [number, number, number][] = [
  [0, 1, 0], [0, -1, 0], ...Array.from({ length: 5 }, (_, i): [number, number, number] => [Math.cos((i / 5) * Math.PI * 2), 0, Math.sin((i / 5) * Math.PI * 2)]),
];

/** Globo de papel: forma de pera al revés, abierta abajo. */
function lantern() {
  const pts = [[0.17, 0], [0.24, 0.12], [0.315, 0.36], [0.335, 0.58], [0.3, 0.78], [0.2, 0.9], [0.001, 0.95]];
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(22), 8);
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    // Más claro cerca de la flama y con los gajos marcados.
    const y = p.getY(i) / 0.95, k = (1.15 - 0.72 * y) * 0.95;
    c.set([k, k * (1 - 0.18 * y), k * (1 - 0.35 * y)], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** Toro de carrizo y papel que se carga sobre la cabeza; mira hacia +z. */
function bull(m: ReturnType<typeof materials>) {
  const g = new THREE.Group();
  g.name = 'toro';
  g.position.y = 1.5;
  const paper = mat({ color: 0xb5202c, roughness: 0.9 }), dark = mat({ color: 0x1b1216 }), white = mat({ color: 0xf0e8d8 });
  g.add(mesh(new THREE.CapsuleGeometry(0.31, 0.72, 10, 22).rotateX(Math.PI / 2).scale(1, 0.92, 1), paper, 0, 0.06));
  for (let i = 0; i < 6; i++) {
    const z = -0.48 + i * 0.19;
    g.add(mesh(new THREE.TorusGeometry(0.315, 0.022, 6, 26).scale(1, 0.92, 1), m.flags[i % 5], 0, 0.06, z));
  }
  const head = new THREE.Group();
  head.position.set(0, 0.12, 0.82);
  head.add(mesh(new THREE.SphereGeometry(0.19, 20, 14).scale(1, 1, 1.15), paper), mesh(new THREE.CapsuleGeometry(0.105, 0.08, 8, 14).rotateX(Math.PI / 2), white, 0, -0.07, 0.2));
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.036, 12, 9), white, s * 0.09, 0.07, 0.175), mesh(new THREE.SphereGeometry(0.02, 10, 8), dark, s * 0.095, 0.07, 0.208));
    head.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), dark, s * 0.045, -0.06, 0.335));
    const horn = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.1, 0.12], [0.24, 0.16], [0.31, 0.26], [0.27, 0.38]].map(([x, y]) => new THREE.Vector3(s * x, y, 0))), 14, 0.026, 8), white);
    const ear = mesh(new THREE.SphereGeometry(0.06, 10, 8).scale(1.5, 0.6, 0.5), paper, s * 0.22, 0.06, -0.03);
    head.add(horn, ear);
    const wheel = mesh(new THREE.TorusGeometry(0.2, 0.014, 6, 24).rotateY(Math.PI / 2), m.bamboo, s * 0.36, 0.1);
    const cross = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.4, 6), m.knot, s * 0.36, 0.1), cross2 = cross.clone();
    cross2.rotation.x = Math.PI / 2;
    g.add(wheel, cross, cross2);
  }
  g.add(head);
  const tail = mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.5, 8), paper, 0, 0.02, -0.76);
  tail.rotation.x = 0.35;
  g.add(tail);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const f = mesh(new THREE.ConeGeometry(0.055, 0.17, 3), m.flags[(i + (s > 0 ? 2 : 0)) % 5], s * 0.29, -0.2, -0.5 + i * 0.125);
    f.rotation.x = Math.PI;
    f.scale.x = 0.15;
    g.add(f);
  }
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 10), i % 2 ? m.runner : m.red, 0, 0.42, -0.28 + i * 0.18));
  return g;
}

/** Tubo con cara de rata, echado de costado; su mecha hace de cola. */
function rat(g: THREE.Group, m: ReturnType<typeof materials>, r: number, length: number, skin: THREE.Material) {
  const eye = m.tube, x = -length / 2;
  g.add(mesh(new THREE.CylinderGeometry(r, r, length, 22).rotateZ(Math.PI / 2), [skin, m.clay, m.paper], 0, r));
  const nose = mesh(new THREE.ConeGeometry(r * 0.98, r * 1.9, 20).rotateZ(Math.PI / 2), m.rat, x - r * 0.95, r);
  g.add(nose, mesh(new THREE.SphereGeometry(r * 0.17, 10, 8), m.pink, x - r * 1.9, r));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(r * 0.42, 14, 10).scale(0.3, 1, 1), m.rat, x - r * 0.05, r * 1.95, s * r * 0.62);
    g.add(ear, mesh(new THREE.SphereGeometry(r * 0.29, 12, 8).scale(0.3, 1, 1), m.pink, x - r * 0.15, r * 1.95, s * r * 0.62));
    g.add(mesh(new THREE.SphereGeometry(r * 0.13, 10, 8), eye, x - r * 0.72, r * 1.42, s * r * 0.42));
    for (const k of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(r * 0.015, r * 0.015, r * 1.1, 4).rotateX(Math.PI / 2 + k * 0.25), eye, x - r * 1.6, r, s * r * 0.6));
    for (const f of [-0.3, 0.32]) g.add(mesh(new THREE.SphereGeometry(r * 0.24, 8, 6).scale(1.5, 0.5, 1), m.pink, f * length, r * 0.12, s * r * 0.8));
  }
}

/** Atado de hoja de plátano seca, amarrado en las dos puntas. */
function wrapped(g: THREE.Group, m: ReturnType<typeof materials>) {
  const side = [[0.03, 0], [0.018, 0.022], [0.043, 0.045], [0.05, 0.1], [0.043, 0.152], [0.018, 0.176], [0.034, 0.205]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(side).getPoints(26), 9), new THREE.MeshStandardMaterial({ map: m.leaf.map, roughness: 1, side: THREE.DoubleSide, flatShading: true }));
  g.add(body);
  for (const y of [0.023, 0.175]) g.add(mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 16).rotateX(Math.PI / 2), m.stick, 0, y));
  for (let i = 0; i < 5; i++) {
    const tip = mesh(new THREE.PlaneGeometry(0.022, 0.06), body.material as THREE.Material, Math.cos(i * 1.26) * 0.033, 0.215, Math.sin(i * 1.26) * 0.033);
    tip.rotation.set(0, -i * 1.26 + Math.PI / 2, 0);
    tip.rotateX(-0.5);
    g.add(tip);
  }
}

function bee(m: ReturnType<typeof materials>) {
  const b = new THREE.Group();
  b.add(mesh(new THREE.CapsuleGeometry(0.02, 0.034, 6, 14).rotateX(Math.PI / 2), m.beeBody, 0, 0.022), mesh(new THREE.SphereGeometry(0.016, 12, 9), m.tube, 0, 0.024, -0.042));
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.CircleGeometry(0.028, 14).scale(1, 0.55, 1).rotateX(-Math.PI / 2), m.wing, s * 0.032, 0.043, 0.002);
    wing.rotation.z = s * 0.3;
    b.add(wing);
  }
  return b;
}

/** Dónde va cada tubo de una torta propia: en cuadrícula, tan apretada como tiros tenga. */
export function cakeTube(i: number, total: number) {
  const n = Math.ceil(Math.sqrt(total)), gap = 0.36 / n;
  return { x: ((i % n) - (n - 1) / 2) * gap, z: (Math.floor(i / n) - (Math.ceil(total / n) - 1) / 2) * gap };
}

const wraps = new Map<string, THREE.Material>();
/** Envuelve la caja con el nombre y los colores que eligió el jugador, y le pone sus tubos. */
export function dressCake(g: THREE.Group, cake: Cake) {
  const m = M(), css = (c: keyof typeof C, k: number) => `rgb(${C[c].map((v) => Math.round(255 * Math.sqrt(v) * k)).join()})`;
  const used = [...new Set(cake.stages.filter((s) => s.shots).flatMap((s) => s.colors))];
  const key = cake.name + used.join();
  let wrap = wraps.get(key);
  if (!wrap) {
    const [a, b = a] = used;
    const spots: Draw = (c, w, h) => used.forEach((u, k) => {
      c.fillStyle = css(u, 1);
      for (let i = 0; i < 9; i++) {
        const n = i * used.length + k;
        starPath(c, ((n * 0.618) % 1) * w, ((n * 0.377 + 0.08) % 1) * h, h * (0.05 + 0.05 * ((n * 0.77) % 1)));
        c.fill();
      }
    });
    wraps.set(key, (wrap = mat({ map: label(1024, 256, [css(a, 0.55), css(b, 0.3)], cake.name.toUpperCase(), '#fff3cf', spots) })));
  }
  const box = g.getObjectByName('caja') as THREE.Mesh;
  box.material = [wrap, wrap, m.foil, m.paper, wrap, wrap];
  g.add(mouths(totalShots(cake)));
}

/** Las bocas de los tubos, vistas desde arriba. */
function mouths(total: number) {
  const m = M(), r = Math.min(0.03, (0.36 / Math.ceil(Math.sqrt(total))) * 0.42);
  const tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 0.014, 12), m.tube, total), at = new THREE.Matrix4();
  for (let i = 0; i < total; i++) {
    const p = cakeTube(i, total);
    tubes.setMatrixAt(i, at.makeTranslation(p.x, 0.243, p.z));
  }
  return tubes;
}

const TORTA_LOOK: Record<TortaSize, [[string, string], string, Draw]> = {
  16: [['#0c6b4f', '#0a3a5c'], '#fff06a', rays('rgba(120,255,170,.28)')],
  25: [['#14285e', '#6b1476'], '#ffe25a', rays('rgba(255,110,60,.4)')],
  100: [['#c4161c', '#7d0a14'], '#ffffff', stars('rgba(255,255,255,.55)', 26)],
  200: [['#1a1030', '#a8480c'], '#ffd84a', rays('rgba(255,190,40,.45)')],
};
/** Caja con sus tiros en grande, para reconocer cada torta de lejos. */
export function dressTorta(g: THREE.Group, shots: TortaSize) {
  const m = M(), key = `torta ${shots}`, [paper, ink, draw] = TORTA_LOOK[shots];
  let wrap = wraps.get(key);
  if (!wrap) wraps.set(key, (wrap = mat({ map: label(1024, 256, paper, `${shots} TIROS`, ink, draw) })));
  (g.getObjectByName('caja') as THREE.Mesh).material = [wrap, wrap, m.foil, m.paper, wrap, wrap];
  g.add(mouths(shots));
}

const VARITA_LOOK: Record<VaritaSize, [[string, string], string, Draw]> = {
  10: [['#f0b323', '#d8421f'], '#fff3cf', stars('rgba(120,15,60,.55)', 18)],
  25: [['#1f8f8a', '#0d3f6b'], '#ffe25a', stars('rgba(255,226,90,.6)', 18)],
  50: [['#7a35b0', '#d9267a'], '#ffffff', stars('rgba(255,255,255,.5)', 20)],
  100: [['#c4161c', '#1a1030'], '#ffd84a', rays('rgba(255,190,40,.4)')],
};
/** Tubos de la varita, atados y con sus tiros en grande. Se agarra de abajo, donde va el papel. */
export function dressVarita(g: THREE.Group, shots: VaritaSize) {
  const m = M(), key = `varita ${shots}`, total = VARITA_TUBES[shots], r = total === 1 ? (shots === 10 ? 0.0135 : 0.018) : 0.0118;
  let wrap = wraps.get(key);
  if (!wrap) {
    const [paper, ink, draw] = VARITA_LOOK[shots];
    wraps.set(key, (wrap = mat({ map: label(512, 512, paper, `${shots}`, ink, draw, 0.2) })));
  }
  const FROM = 0.02, long = MUZZLE - FROM;
  for (let i = 0; i < total; i++) {
    const { x, z } = varitaTube(i, total);
    g.add(mesh(new THREE.CylinderGeometry(r, r, long, 14).rotateY(-Math.PI / 2), [wrap, m.tube, m.paper], x, FROM + long / 2, z));
  }
  const wide = total === 7 ? 0.037 : total === 3 ? 0.027 : r + 0.002;
  if (total > 1) for (const y of [0.24, 0.45, 0.64]) g.add(mesh(new THREE.CylinderGeometry(wide, wide, 0.022, 20, 1, true), m.foil, 0, y));
  g.add(mesh(new THREE.CylinderGeometry(wide * 0.9, wide * 0.8, 0.17, 18), m.paper, 0, 0.085));
}

/** Bazuca al hombro: tubo, campana trasera, tambor con seis bombas que gira, mira, gatillo, dos empuñaduras y hombrera. */
function launcher(g: THREE.Group) {
  const m = M(), box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  const green = mat({ color: 0x4d5a34, roughness: 0.7 }), rubber = mat({ color: 0x17181a, roughness: 0.95 });
  const name = mat({ map: label(1024, 256, ['#5d6b3d', '#3b4727'], 'BAZUCA', '#ffd84a', stars('rgba(224,60,40,.8)', 12), 0.42), roughness: 0.65 });
  const tube = (r: number, a: number, b: number, material: THREE.Material, open = false) => mesh(new THREE.CylinderGeometry(r, r, b - a, 28, 1, open).rotateY(-Math.PI / 2), material, 0, (a + b) / 2);
  g.add(tube(0.05, 0.14, MUZZLE - 0.02, name, true), tube(0.05, -0.36, -0.06, green, true), tube(0.044, 0.12, MUZZLE - 0.05, m.tube));
  // Boca reforzada y campana por donde sale el humo.
  g.add(tube(0.059, MUZZLE - 0.06, MUZZLE, m.iron, true), mesh(new THREE.RingGeometry(0.043, 0.059, 28).rotateX(-Math.PI / 2), m.iron, 0, MUZZLE));
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.084, 0.12, 28, 1, true), m.mortar, 0, -0.42));
  for (const y of [0.17, 0.42, -0.1, -0.33]) g.add(tube(0.053, y - 0.008, y + 0.008, m.foil, true));

  const drum = new THREE.Group();
  drum.name = 'tambor';
  drum.position.y = 0.04;
  drum.add(mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.17, 30), green), mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.018, 30), m.iron, 0, 0.077), mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.018, 30), m.iron, 0, -0.077));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    drum.add(mesh(new THREE.SphereGeometry(0.026, 14, 10), m.shell, x * 0.056, -0.08, z * 0.056), mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 10), m.nose, x * 0.073, 0, z * 0.073));
  }
  g.add(drum);

  // Hacia -z queda abajo: empuñaduras, gatillo con su guarda y hombrera.
  const grip = mesh(new THREE.CapsuleGeometry(0.017, 0.085, 6, 14).rotateX(Math.PI / 2 - 0.2), rubber, 0, -0.14, -0.105);
  const front = mesh(new THREE.CapsuleGeometry(0.018, 0.09, 6, 14).rotateX(Math.PI / 2), m.stick, 0, 0.32, -0.11);
  g.add(grip, front, mesh(box(0.012, 0.03, 0.02), m.iron, 0, 0.32, -0.056), mesh(box(0.006, 0.008, 0.03), m.nose, 0, -0.105, -0.066));
  g.add(mesh(new THREE.TorusGeometry(0.024, 0.003, 6, 18).rotateY(Math.PI / 2), m.iron, 0, -0.1, -0.072));
  g.add(mesh(box(0.07, 0.15, 0.03), rubber, 0, -0.27, -0.066));
  // Mira: aro atrás y punto adelante, del lado de los ojos.
  g.add(mesh(box(0.008, 0.012, 0.035), m.iron, -0.02, 0.2, 0.062), mesh(new THREE.TorusGeometry(0.014, 0.0025, 6, 20).rotateX(Math.PI / 2), m.iron, -0.02, 0.2, 0.09));
  g.add(mesh(box(0.006, 0.01, 0.042), m.iron, -0.02, 0.56, 0.068), mesh(new THREE.SphereGeometry(0.005, 10, 8), m.nose, -0.02, 0.56, 0.09));
}

export function buildModel(type: ItemType): THREE.Group {
  const m = M();
  const g = new THREE.Group();
  if (isTuya(type) || type === 'torta') {
    const box = mesh(new THREE.BoxGeometry(0.4, 0.24, 0.4), [m.cake, m.cake, m.foil, m.paper, m.cake, m.cake], 0, 0.12);
    box.name = 'caja';
    g.add(box);
    return g;
  }
  switch (type) {
    case 'petardo':
      g.add(mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.165, 18).rotateY(-Math.PI / 2), [m.red, m.clay, m.paper], 0, 0.0825));
      break;
    case 'volcan':
      g.add(mesh(new THREE.CylinderGeometry(0.028, 0.125, 0.29, 24).rotateY(-Math.PI / 2), [m.cone, m.clay, m.paper], 0, 0.155));
      g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.014, 24), m.paper, 0, 0.007));
      break;
    case 'silbador':
      whistlers(g, m);
      break;
    case 'tapete':
      firecrackerMat(g, m);
      break;
    case 'humo': {
      g.add(mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.19, 20), m.tin, 0, 0.095), mesh(new THREE.CylinderGeometry(0.03, 0.043, 0.018, 20), m.iron, 0, 0.198));
      const band = mesh(new THREE.CylinderGeometry(0.0445, 0.0445, 0.11, 20, 1, true), m.tin, 0, 0.095);
      band.name = 'franja';
      g.add(band);
      break;
    }
    case 'drones':
      hangar(g, m);
      break;
    case 'paracaidas':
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
    case 'castillon':
      tallCastle(g, m);
      break;
    case 'bote': {
      const can = new THREE.Group();
      can.name = 'bote';
      can.add(
        mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 24, 1, true).rotateY(-Math.PI / 2), m.can, 0, 0.115),
        mesh(new THREE.CylinderGeometry(0.0755, 0.0755, 0.012, 24), m.tin, 0, 0.212),
        mesh(new THREE.TorusGeometry(0.076, 0.005, 6, 26).rotateX(Math.PI / 2), m.tin, 0, 0.016),
        mesh(new THREE.TorusGeometry(0.076, 0.005, 6, 26).rotateX(Math.PI / 2), m.tin, 0, 0.215),
      );
      g.add(can, mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), m.red, 0.06, 0.012));
      break;
    }
    case 'cantoya': {
      const paper = mesh(lantern(), m.lantern, 0, 0.06);
      paper.name = 'papel';
      // Varillas que marcan los gajos del papel.
      const ribs: number[] = [];
      const p = paper.geometry.attributes.position, rows = 23;
      for (let c = 0; c < 8; c++) for (let r = 0; r < rows - 1; r++) for (const i of [c * rows + r, c * rows + r + 1]) ribs.push(p.getX(i) * 1.004, p.getY(i), p.getZ(i) * 1.004);
      paper.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ribs, 3)), m.rib));
      paper.castShadow = false;
      g.add(paper, mesh(new THREE.TorusGeometry(0.17, 0.006, 6, 24).rotateX(Math.PI / 2), m.wire, 0, 0.06));
      for (const a of [0, Math.PI / 2]) g.add(mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.34, 4).rotateZ(Math.PI / 2).rotateY(a), m.wire, 0, 0.06));
      g.add(mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), m.paper, 0, 0.07));
      break;
    }
    case 'pinata': {
      for (const s of [-1, 1]) {
        g.add(mesh(new THREE.CylinderGeometry(0.028, 0.036, 3.2, 10), m.bamboo, s * POST_X.pinata!, 1.6));
        for (const y of [0.8, 1.6, 2.4]) g.add(mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.03, 10), m.knot, s * POST_X.pinata!, y));
        g.add(mesh(new THREE.BoxGeometry(0.1, 0.07, 0.9), m.knot, s * POST_X.pinata!, 0.035));
      }
      g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, POST_X.pinata! * 2 + 0.2, 8).rotateZ(Math.PI / 2), m.bamboo, 0, 3.15));
      g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 5), m.stick, 0, 2.79));
      const star = new THREE.Group();
      star.name = 'pinata';
      star.position.y = 2.05;
      star.add(mesh(new THREE.SphereGeometry(0.29, 22, 16), m.fringe));
      CONES.forEach((d, i) => {
        const spike = new THREE.Group();
        spike.name = `pico${i}`;
        const dir = new THREE.Vector3(...d);
        const cone = mesh(new THREE.ConeGeometry(0.135, 0.44, 18), m.flags[i % 5]);
        cone.position.copy(dir).multiplyScalar(0.46);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        spike.add(cone);
        for (let j = 0; j < 7; j++) {
          const strip = mesh(new THREE.PlaneGeometry(0.02, 0.17), m.flags[(i + j + 1) % 5]);
          strip.position.copy(dir).multiplyScalar(0.7).add(new THREE.Vector3(Math.cos(j) * 0.025, -0.08, Math.sin(j) * 0.025));
          strip.rotation.y = j;
          spike.add(strip);
        }
        star.add(spike);
      });
      g.add(star);
      break;
    }
    case 'torito': {
      const fig = createPerson(seeded(5), false, 3);
      fig.root.name = 'cargador';
      fig.root.userData.figure = fig;
      fig.root.scale.setScalar(0.98);
      for (const a of fig.arms) {
        a.shoulder.rotation.set(-2.75, 0, a.side * 0.12);
        a.elbow.rotation.x = -0.35;
      }
      g.add(fig.root, bull(m));
      break;
    }
    case 'barril':
      barrel(g, m);
      break;
    case 'bomba':
      mortar(g, m);
      break;
    case 'matrioska':
      matryoshka(g, m);
      break;
    case 'bateria':
      dressRack(g, 0);
      break;
    case 'puente':
      bridge(g, m);
      break;
    case 'llorona':
      g.add(mesh(new THREE.BoxGeometry(0.42, 0.26, 0.42), [m.crying, m.crying, m.foil, m.paper, m.crying, m.crying], 0, 0.13));
      for (let i = 0; i < 25; i++) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), m.tube, ((i % 5) - 2) * 0.074, 0.262, (Math.floor(i / 5) - 2) * 0.074));
      break;
    case 'avellanas':
      for (const s of [-1, 1]) {
        g.add(mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.42, 8), m.bamboo, s * 0.76, 0.21), mesh(new THREE.BoxGeometry(0.06, 0.03, 0.36), m.knot, s * 0.76, 0.015));
      }
      for (const z of [-0.026, 0.026]) for (const y of [0.16, 0.36]) g.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.56, 6).rotateZ(Math.PI / 2), m.bamboo, 0, y, z));
      for (let i = 0; i < 12; i++) {
        const c = new THREE.Group();
        c.name = `avellana${i}`;
        c.position.set(avellanaX(i), 0.05, 0);
        c.add(mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.78, 6), m.stick, 0, 0.36), mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.14, 14), i % 2 ? m.red : m.bamboo, 0, 0.72),
          mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.014, 14), m.knot, 0, 0.665), mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.014, 14), m.knot, 0, 0.775));
        g.add(c);
      }
      break;
    case 'abejitas':
      g.add(mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.012, 30), m.paper, 0, 0.006));
      for (let i = 0; i < 10; i++) {
        const b = bee(m), inner = i > 6, a = inner ? ((i - 7) / 3) * Math.PI * 2 : (i / 7) * Math.PI * 2, r = inner ? 0.06 : 0.155;
        b.name = `abeja${i}`;
        b.position.set(Math.cos(a) * r, 0.012, Math.sin(a) * r);
        b.rotation.y = -a - Math.PI / 2;
        g.add(b);
      }
      break;
    case 'rata':
      rat(g, m, 0.032, 0.15, m.rat);
      break;
    case 'pavoreal':
      peacock(g, m);
      break;
    case 'mamarata':
      rat(g, m, 0.1, 0.42, m.bigRat);
      break;
    case 'chapana':
      wrapped(g, m);
      break;
    case 'camaretazos': {
      const tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.042, 0.05, 0.19, 16), [m.iron, m.tube, m.iron], SALUTE);
      const at = new THREE.Matrix4();
      for (let i = 0; i < SALUTE; i++) tubes.setMatrixAt(i, at.makeTranslation(0, 0.095, -(i / (SALUTE - 1)) * SALUTE_LENGTH));
      tubes.castShadow = true;
      tubes.frustumCulled = false;
      g.add(tubes, mesh(new THREE.BoxGeometry(0.1, 0.02, SALUTE_LENGTH + 0.2), m.knot, 0, 0.01, -SALUTE_LENGTH / 2));
      g.add(mesh(new THREE.CylinderGeometry(0.0045, 0.0045, SALUTE_LENGTH + 0.1, 5).rotateX(Math.PI / 2), m.stick, 0.055, 0.05, -SALUTE_LENGTH / 2 + 0.05));
      break;
    }
    case 'bazuca':
      launcher(g);
      break;
    // La varita se arma en `dressVarita`, según sus tiros.
    case 'varita':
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
