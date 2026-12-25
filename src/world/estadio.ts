import * as THREE from 'three';
import { remaining, secondsToNewYear } from '../core/newYear';
import { pick, range } from '../core/random';
import { rnd } from '../items/palette';
import { Kit, T, V } from './kit';
import type { Place } from './place';
import { canvasTexture, turf } from './textures';
import { createTown } from './town';

/** Media cancha a lo largo (x) y a lo ancho (z), y el radio con que dobla la tribuna. */
const HX = 44, HZ = 28, BEND = 11;
const ROWS = 16, DEPTH = 0.92, RISE = 0.5, FIRST = 4.6, BASE = 1.3;
const OUT = FIRST + ROWS * DEPTH;
const TOP = BASE + ROWS * RISE;
const SEATS = ['#2c5f9e', '#d4d7dc', '#b8322c', '#d4d7dc'];
const SHIRTS = ['#c2322f', '#2f6fb0', '#efe9dd', '#d9a52b', '#2f8f6a', '#1f2430', '#e06a2c', '#8a4a9a', '#efe9dd', '#c2322f'];

/** Vuelta a la cancha como rectángulo de esquinas redondas: punto y hacia dónde queda afuera. */
function lap(n: number) {
  const ix = HX - BEND, iz = HZ - BEND, arc = (Math.PI / 2) * BEND, total = 4 * (ix + iz + arc);
  const legs: [number, (d: number) => [number, number, number, number]][] = [
    [2 * iz, (d) => [HX, -iz + d, 1, 0]], [arc, (d) => turn(ix, iz, d / BEND)],
    [2 * ix, (d) => [ix - d, HZ, 0, 1]], [arc, (d) => turn(-ix, iz, Math.PI / 2 + d / BEND)],
    [2 * iz, (d) => [-HX, iz - d, -1, 0]], [arc, (d) => turn(-ix, -iz, Math.PI + d / BEND)],
    [2 * ix, (d) => [-ix + d, -HZ, 0, -1]], [arc, (d) => turn(ix, -iz, Math.PI * 1.5 + d / BEND)],
  ];
  const turn = (cx: number, cz: number, a: number): [number, number, number, number] => [cx + Math.cos(a) * BEND, cz + Math.sin(a) * BEND, Math.cos(a), Math.sin(a)];
  return Array.from({ length: n }, (_, i) => {
    let d = (total * i) / n;
    for (const [len, at] of legs) { if (d <= len) return at(d); d -= len; }
    return legs[0][1](0);
  });
}

/** Tira cerrada alrededor de la cancha entre dos perfiles (separación, altura). */
function ring(points: ReturnType<typeof lap>, a: [number, number], b: [number, number], keep: (i: number) => boolean = () => true) {
  const pos: number[] = [];
  for (let i = 0; i < points.length; i++) {
    if (!keep(i)) continue;
    const p = points[i], q = points[(i + 1) % points.length];
    const at = (s: typeof p, [o, y]: [number, number]) => [s[0] + s[2] * o, y, s[1] + s[3] * o];
    for (const v of [at(p, a), at(p, b), at(q, a), at(q, a), at(p, b), at(q, b)]) pos.push(...v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Miles de aficionados en dos llamadas de dibujo. Brincan con `uCheer` y se levantan cuando pasa la ola. */
function fans(k: Kit, uniforms: Record<string, { value: number }>) {
  const { r } = k;
  const at: THREE.Matrix4[] = [];
  const line = lap(1200), q = new THREE.Quaternion(), up = V(0, 1, 0);
  for (let row = 0; row < ROWS; row++) for (let i = 0; i < line.length; i++) {
    // Un lugar cada 85 cm, con pasillos y uno que otro asiento vacío.
    if ((i + row) % 3 || i % 75 < 5 || r() < 0.2) continue;
    const [x, z, nx, nz] = line[i], o = FIRST + (row + 0.62) * DEPTH, s = range(r, 0.86, 1.08);
    q.setFromAxisAngle(up, Math.atan2(-nx, -nz) + range(r, -0.3, 0.3));
    at.push(new THREE.Matrix4().compose(V(x + nx * o, BASE + row * RISE, z + nz * o), q, V(s, s, s)));
  }
  const move = (s: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uCheer, uWave;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 seat = instanceMatrix[3].xyz;
        float who = fract(sin(dot(seat.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float hop = abs(sin(uTime * (5.5 + who * 2.5) + who * 40.0)) * 0.36 * uCheer * step(who, 0.35 + uCheer);
        float gap = abs(mod(atan(seat.z, seat.x) - uWave + 3.14159, 6.28318) - 3.14159);
        transformed.y += hop + 0.42 * smoothstep(0.34, 0.0, gap) * step(-50.0, uWave);
        transformed.x += 0.03 * sin(uTime * 0.9 + who * 50.0);`);
  };
  const body = new THREE.CylinderGeometry(0.13, 0.215, 0.74, 7).translate(0, 0.42, 0);
  const head = new THREE.SphereGeometry(0.125, 7, 6).translate(0, 0.94, 0);
  const add = (g: THREE.BufferGeometry, colors: string[]) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    m.onBeforeCompile = move;
    const mesh = new THREE.InstancedMesh(g, m, at.length);
    at.forEach((v, i) => { mesh.setMatrixAt(i, v); mesh.setColorAt(i, new THREE.Color(pick(r, colors))); });
    mesh.computeBoundingSphere();
    k.group.add(mesh);
  };
  add(body, SHIRTS);
  add(head, ['#b07a55', '#c98f68', '#96623f', '#d09a72', '#2a1a12', '#d8bd84']);
}

function goal(k: Kit, s: number) {
  const { b } = k, x = s * (HX - 2), W = 3.66, H = 2.44;
  for (const z of [-W, W]) {
    b.rod('plain', '#f4f4f0', V(x, 0, z), V(x, H, z), 0.06, 8);
    b.rod('plain', '#c9ccd0', V(x, H, z), V(x + s * 1.6, 0, z), 0.03, 5);
    k.solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1, H);
  }
  b.rod('plain', '#f4f4f0', V(x, H, -W), V(x, H, W), 0.06, 8);
  for (let i = 0; i <= 18; i++) {
    const z = -W + (i * W) / 9;
    b.rod('plain', '#b9bcc2', V(x, H, z), V(x + s * 1.6, 0.02, z), 0.008, 3);
  }
  for (let i = 1; i < 8; i++) b.rod('plain', '#b9bcc2', V(x + (s * 1.6 * i) / 8, H * (1 - i / 8), -W), V(x + (s * 1.6 * i) / 8, H * (1 - i / 8), W), 0.008, 3);
}

/** Tablero: marcador inventado y, abajo, lo que falta para Año Nuevo. */
function scoreboard(k: Kit) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 420;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  let last = '';
  const draw = (text: string) => {
    if (text === last) return;
    last = text;
    const g = c.getContext('2d')!;
    g.fillStyle = '#05070c';
    g.fillRect(0, 0, 1024, 420);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffb02e';
    g.font = '800 74px "Arial Black", Impact, sans-serif';
    g.fillText('NOCHE DE LUCES', 512, 66);
    g.fillStyle = '#7fd0ff';
    g.font = '700 50px "Segoe UI", sans-serif';
    g.fillText('COHETES', 190, 160);
    g.fillText('PALOMAS', 834, 160);
    g.fillStyle = '#fff4dc';
    g.font = '800 128px "Arial Black", Impact, sans-serif';
    g.fillText('3 – 2', 512, 206);
    g.fillStyle = '#ff6a3c';
    g.font = '700 58px "Segoe UI", sans-serif';
    g.fillText(text, 512, 350, 980);
    map.needsUpdate = true;
  };
  draw('¡Feliz Año Nuevo!');
  const { b } = k, z = -HZ - OUT - 1.2, y = TOP + 6;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(19, 7.8), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.15, 1.15, 1.15) }));
  face.position.set(0, y, z + 0.42);
  k.group.add(face);
  b.box('metal', '#23262c', 20, 8.8, 0.8, 0, y, z);
  for (const x of [-7, 7]) b.cylinder('metal', '#3a3e44', 0.4, 0.4, y, x, y / 2, z - 0.2, 12);
  k.obstacles.box({ x0: -10, x1: 10, y0: y - 4.4, y1: y + 4.4, z0: z - 0.4, z1: z + 0.4 });
  return draw;
}

export function createEstadio(): Place {
  const k = new Kit(97);
  const { b, r, group, solids, obstacles, fairy } = k;

  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2 + 11, HZ * 2 + 11).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: turf(), roughness: 1, color: 0xb0b0b0 }));
  const uv = pitch.geometry.attributes.uv, pp = pitch.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i), pp.getZ(i));
  pitch.receiveShadow = true;
  group.add(pitch);

  // Líneas de cal
  const chalk = '#f2f2ea', ink = (w: number, d: number, x: number, z: number) => b.box('plain', chalk, w, 0.008, d, x, 0.006, z);
  const lx = HX - 2, lz = HZ - 2;
  for (const s of [-1, 1]) {
    ink(lx * 2, 0.12, 0, s * lz);
    ink(0.12, lz * 2, s * lx, 0);
    for (const [d, w] of [[13, 16], [5, 8]]) {
      ink(0.12, w * 2, s * (lx - d), 0);
      for (const q of [-1, 1]) ink(d, 0.12, s * (lx - d / 2), q * w);
    }
    b.add('plain', new THREE.CircleGeometry(0.16, 14).rotateX(-Math.PI / 2), chalk, T(s * (lx - 9), 0.012, 0));
    goal(k, s);
  }
  ink(0.12, lz * 2, 0, 0);
  b.add('plain', new THREE.RingGeometry(8.4, 8.52, 72).rotateX(-Math.PI / 2), chalk, T(0, 0.012, 0));
  b.add('plain', new THREE.CircleGeometry(0.2, 16).rotateX(-Math.PI / 2), chalk, T(0, 0.012, 0));

  // Tribuna: escalones corridos, con las butacas pintadas por sectores
  const line = lap(192), sector = (i: number) => Math.floor(i / 12);
  b.add('wall', ring(line, [FIRST, 0], [FIRST, BASE]), '#4a4f58');
  for (let row = 0; row < ROWS; row++) {
    const o = FIRST + row * DEPTH, y = BASE + row * RISE;
    b.add('walk', ring(line, [o, y], [o + DEPTH, y]), '#8f8d88');
    SEATS.forEach((color, c) => {
      const mine = (i: number) => sector(i) % 4 === c && i % 12 !== 0;
      b.add('plain', ring(line, [o + 0.42, y + 0.02], [o + 0.42, y + 0.4], mine), color);
      b.add('plain', ring(line, [o + 0.42, y + 0.4], [o + DEPTH, y + 0.4], mine), color);
    });
    b.add('wall', ring(line, [o + DEPTH, y], [o + DEPTH, y + RISE]), '#7d7a75');
  }
  b.add('wall', ring(line, [OUT, TOP], [OUT, TOP + 1.1]), '#c9c4b8');
  b.add('wall', ring(line, [OUT, TOP + 1.1], [OUT + 0.5, TOP + 1.1]), '#e2ddd0');
  b.add('wall', ring(line, [OUT + 0.5, TOP + 1.1], [OUT + 0.5, 0]), '#b9b2a4');
  for (const [y0, y1, c] of [[1.2, 3.4, '#2c5f9e'], [5.4, 6, '#b8322c']] as const) b.add('plain', ring(line, [OUT + 0.56, y1], [OUT + 0.56, y0], (i) => y0 > 5 || i % 3 > 0), c);
  b.add('glow', ring(line, [OUT + 0.55, 4.8], [OUT + 0.55, 3.7], (i) => i % 3 === 1), '#ffb060', undefined, 0.5);

  // Anuncios al ras del pasto
  const names = ['PIROTECNIA TÍO BETO', 'TORTAS DOÑA CHELO', 'REFRESCOS LUPITA', 'CUETES “EL TOÑITO”', 'SORDERA DON RAFA'];
  const ads = canvasTexture(2048, 128, (g, w, h) => {
    names.forEach((n, i) => {
      g.fillStyle = ['#b8262a', '#f0b323', '#1f6fb5', '#1f8f5a', '#efe9dd'][i];
      g.fillRect((i * w) / 5, 0, w / 5, h);
      g.fillStyle = i === 1 || i === 4 ? '#1a1410' : '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '800 34px "Arial Black", Impact, sans-serif';
      g.fillText(n, ((i + 0.5) * w) / 5, h / 2, w / 5 - 24);
    });
  });
  const board = ring(line, [3.6, 0.95], [3.6, 0]);
  const auv = new Float32Array(line.length * 12);
  for (let i = 0; i < line.length; i++) {
    const u = (n: number) => (n * 10) / line.length;
    auv.set([u(i), 1, u(i), 0, u(i + 1), 1, u(i + 1), 1, u(i), 0, u(i + 1), 0], i * 12);
  }
  board.setAttribute('uv', new THREE.BufferAttribute(auv, 2));
  group.add(new THREE.Mesh(board, new THREE.MeshStandardMaterial({ map: ads, emissiveMap: ads, emissive: 0xffffff, emissiveIntensity: 0.28, roughness: 0.7, side: THREE.DoubleSide })));

  const uniforms = { uTime: { value: 0 }, uCheer: { value: 0 }, uWave: { value: -99 } };
  fans(k, uniforms);
  // Celulares prendidos en la tribuna, que parpadean cada uno a su tiempo.
  for (let i = 0; i < 420; i++) {
    const [x, z, nx, nz] = line[Math.floor(r() * line.length)], row = r() * ROWS, o = FIRST + row * DEPTH + 0.4;
    fairy.bulb(V(x + nx * o, BASE + row * RISE + range(r, 0.9, 1.4), z + nz * o), pick(r, [[0.8, 0.9, 1], [0.6, 0.75, 1], [1, 0.95, 0.85]]));
  }

  // Torres de luz en las cuatro esquinas
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (HX + 13), z = sz * (HZ + 13), H = 27;
    b.cylinder('metal', '#7d848a', 0.55, 0.3, H, x, H / 2, z, 12);
    b.within(T(x, H, z, Math.atan2(-x, -z)), () => {
      b.box('metal', '#4a4f55', 6, 3.6, 0.35, 0, 0.6, 0);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) b.add('glow', new THREE.CylinderGeometry(0.38, 0.38, 0.1, 14).rotateX(Math.PI / 2), '#eef4ff', T(-2.45 + i * 0.98, -0.5 + j * 1.1, 0.22), 3);
    });
    k.bulb(x * 0.95, H, z * 0.94, 0xdfe9ff, 950, 150, 15);
    obstacles.box({ x0: x - 0.5, x1: x + 0.5, y0: 0, y1: H + 2.4, z0: z - 0.5, z1: z + 0.5 });
  }
  const tellTime = scoreboard(k);
  k.bulb(0, TOP + 5, -HZ - OUT + 5, 0xffb46a, 120, 34, 0);

  // Banderas en lo alto
  for (let i = 0; i < line.length; i += 8) {
    const [x, z, nx, nz] = line[i], px = x + nx * (OUT + 0.25), pz = z + nz * (OUT + 0.25);
    if (nz < -0.9 && Math.abs(x) < 12) continue;
    b.cylinder('metal', '#d9dcdf', 0.04, 0.03, 3.4, px, TOP + 2.6, pz, 6);
    k.banner(V(px, TOP + 4.2, pz), V(px - nz * 1.5, TOP + 4.2, pz + nx * 1.5), pick(r, ['#c2322f', '#2f6fb0', '#f0b323', '#efe9dd']), 0.95);
  }

  // Choques: tres escalones por lado bastan para que chispas y cohetes no atraviesen la tribuna
  for (let i = 0; i < 3; i++) {
    const o = FIRST + (i * (OUT - FIRST)) / 3, y1 = BASE + ((i + 0.6) * ROWS * RISE) / 3;
    for (const s of [-1, 1]) {
      obstacles.box({ x0: -HX - OUT, x1: HX + OUT, y0: 0, y1, z0: Math.min(s * (HZ + o), s * (HZ + OUT)), z1: Math.max(s * (HZ + o), s * (HZ + OUT)) });
      obstacles.box({ x0: Math.min(s * (HX + o), s * (HX + OUT)), x1: Math.max(s * (HX + o), s * (HX + OUT)), y0: 0, y1, z0: -HZ - OUT, z1: HZ + OUT });
    }
  }
  const far = 120, edge = 3.3;
  for (const s of [-1, 1]) {
    solids.push({ x0: Math.min(s * (HX + edge), s * far), x1: Math.max(s * (HX + edge), s * far), z0: -far, z1: far }, { x0: -far, x1: far, z0: Math.min(s * (HZ + edge), s * far), z1: Math.max(s * (HZ + edge), s * far) });
    // Las esquinas redondas, en tres escalones.
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * (Math.PI / 2), R = BEND + edge, cx = HX - BEND + Math.cos(a) * R, cz = HZ - BEND + Math.sin(a) * R;
      solids.push({ x0: Math.min(s * cx, s * far), x1: Math.max(s * cx, s * far), z0: Math.min(q * cz, q * far), z1: Math.max(q * cz, q * far) });
    }
  }
  b.box('walk', '#8d8a84', (HX + OUT + 9) * 2, 0.1, (HZ + OUT + 9) * 2, 0, -0.07, 0);

  let cheer = 0, wave = -99, nextWave = 14, hooked = false, clock = 0;
  const id = 'estadio';
  return k.finish({
    id,
    town: createTown(97, [{ x0: -HX - 28, x1: HX + 28, z0: -HZ - 28, z1: HZ + 28 }]),
    cars: [],
    height: () => 0,
    spawn: { x: 0.8, z: 13, yaw: 0 },
    cover: { x: 3, y: 1.8, z: 17, yaw: 0.1, pitch: 0.2 },
    homes: [
      [-6.4, 7.6, false], [-7.2, 6.4, true], [-5.6, 9.2, false], [6.6, 6.2, false], [7.4, 7.6, true], [5.6, 8.4, false], [8, 5, false], [-8.6, 0.4, false],
      [-8.2, 1.8, true], [8.8, -1.6, false], [8.2, -3, true], [-7.6, -5.4, false], [3.4, 16.8, false], [-3.2, 17, false], [-4.2, 16, true], [4.6, 15.6, false],
    ],
    dogs: [[-4.4, 11.6]],
    spots: [[0, 0], [-3.6, -3.4], [3.8, -4], [0, -9], [-12, -9], [12, -10], [0, 5.4], [14, 6]],
    floor: 0.03,
    puddles: { x0: -HX - 3, x1: HX + 3, z0: -HZ - 3, z1: HZ + 3 },
    sea: null,
    beds: [['murmur', 0.075]],
    echo: 0.85,
    moods: [uniforms.uCheer, uniforms.uWave],
    bell: { x: 0, y: 20, z: -80 },
    update: (time) => { uniforms.uTime.value = time; },
    tick(show, dt) {
      if (!hooked) {
        hooked = true;
        // El estadio entero responde a lo que abre en el cielo; lo grande arranca una ovación.
        show.onSky.push((_p, scale) => {
          if (show.place.id !== id) return;
          if (cheer < 0.35 && scale > 0.3) {
            const [x, z, nx, nz] = line[Math.floor(Math.random() * line.length)];
            show.audio.play('roar', { x: x + nx * 9, y: 5, z: z + nz * 9 }, { gain: 0.5 + Math.min(1.2, scale) * 0.6, reach: 70, echo: 0.7, rate: rnd(0.94, 1.08) });
          }
          cheer = Math.min(1, cheer + 0.25 + scale * 0.4);
        });
      }
      cheer = Math.max(0, cheer - dt * 0.17);
      uniforms.uCheer.value += (cheer - uniforms.uCheer.value) * (1 - Math.exp(-dt * 3));
      // La ola da una o dos vueltas y descansa.
      if (wave < -50) {
        if ((nextWave -= dt) <= 0) {
          wave = 0;
          show.audio.play('roar', { x: HX, y: 5, z: 0 }, { gain: 0.6, reach: 60, echo: 0.6 });
        }
      } else if ((wave += dt * 0.72) > Math.PI * 4) {
        wave = -99;
        nextWave = rnd(35, 70);
      }
      uniforms.uWave.value = wave;
      // Destellos de cámaras
      if (Math.random() < (0.6 + cheer * 16) * dt) {
        const [x, z, nx, nz] = line[Math.floor(Math.random() * line.length)], row = Math.random() * ROWS, o = FIRST + row * DEPTH;
        show.flare({ x: x + nx * o, y: BASE + row * RISE + 1.1, z: z + nz * o }, [5, 5.4, 6], 0.55, 0.07);
      }
      if ((clock -= dt) <= 0) {
        clock = 0.5;
        const left = secondsToNewYear(new Date());
        // Del primero de enero, la cuenta ya es para el año que sigue: se felicita.
        tellTime(left > 364 * 86400 ? '¡Feliz Año Nuevo!' : `Faltan ${remaining(left)} para Año Nuevo`);
      }
    },
  });
}
