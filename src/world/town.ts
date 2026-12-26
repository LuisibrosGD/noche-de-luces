import * as THREE from 'three';
import { Obstacles } from '../core/obstacles';
import { pick, range, seeded } from '../core/random';
import type { Box } from './place';
import { canvasTexture } from './textures';

/** Lado de una manzana con su media calle a cada orilla, en metros. */
const TILE = 36;
const REACH = 210;
/** De qué colores es el pueblo. */
export interface TownLook { walls: string[]; roofs: string[]; tanks: boolean }
const WALLS = ['#c9653f', '#d2a03e', '#3f7f86', '#a8506a', '#5d8a56', '#c9b79a', '#7d6aa8', '#b5523c', '#8fa3b8', '#d9cdb4'];

/** El resto del pueblo, que solo se ve desde el dron. */
export interface Town { group: THREE.Group; walls: Obstacles }

/** Fachada con puerta y ventanas; `lit` dibuja solo lo que brilla. La orilla izquierda queda lisa para la azotea. */
const facade = (lit: boolean) => canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = lit ? '#000' : '#fff';
  g.fillRect(0, 0, w, h);
  const hole = (x: number, y: number, a: number, b: number, light: string) => {
    if (!lit) {
      g.fillStyle = '#d8d0c4';
      g.fillRect(x - 5, y - 5, a + 10, b + 10);
    }
    g.fillStyle = lit ? light : '#39404c';
    g.fillRect(x, y, a, b);
    if (!lit) return;
    g.fillStyle = '#000';
    g.fillRect(x + a / 2 - 1.5, y, 3, b);
  };
  hole(40, 40, 36, 42, '#ffb45c');
  hole(184, 40, 36, 42, '#5f8fd0');
  hole(112, 46, 34, 82, lit ? '#160c06' : '');
});

/** Pavimento con banquetas; `lit` dibuja los charcos de luz de los faroles. */
const blocks = (lit: boolean) => canvasTexture(512, 512, (g, w) => {
  const m = w / TILE;
  g.fillStyle = lit ? '#000' : '#4a4a50';
  g.fillRect(0, 0, w, w);
  if (!lit) {
    g.fillStyle = '#8b867d';
    g.fillRect(4 * m, 4 * m, 28 * m, 28 * m);
    g.fillStyle = '#4b4a3a';
    g.fillRect(5.5 * m, 5.5 * m, 25 * m, 25 * m);
    return;
  }
  g.globalCompositeOperation = 'lighter';
  for (const [x, y] of [[0, 9], [0, 27], [9, 0], [27, 0]]) for (const dx of [0, TILE]) {
    const cx = (x ? x : dx) * m, cy = (y ? y : dx) * m;
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 8 * m);
    glow.addColorStop(0, 'rgba(255,160,80,.55)');
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, w);
  }
});

/**
 * Manzanas de casas alrededor de un lugar. `keep` es lo que ocupa el lugar y se deja libre;
 * `ground` limita el terreno, para que en la playa no tape el mar.
 */
export function createTown(seed: number, keep: Box[], ground: Partial<Box> = {}, y = 0, look: TownLook = { walls: WALLS, roofs: ['#8f8a82', '#a8a298', '#8a3d24', '#6f6a66'], tanks: true }): Town {
  const r = seeded(seed), group = new THREE.Group(), walls = new Obstacles();
  const area = { x0: -REACH, x1: REACH, z0: -REACH, z1: REACH, ...ground };
  const houses: { m: THREE.Matrix4; top: THREE.Matrix4; tank: THREE.Matrix4 | null; wall: string; roof: string }[] = [];
  const trees: THREE.Matrix4[] = [], lamps: THREE.Matrix4[] = [];
  const at = (x: number, h: number, z: number, sx: number, sy: number, sz: number) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, h, z);
  const free = (x: number, z: number, hx: number, hz: number) =>
    x - hx > area.x0 && x + hx < area.x1 && z - hz > area.z0 && z + hz < area.z1 &&
    !keep.some((k) => x + hx > k.x0 && x - hx < k.x1 && z + hz > k.z0 && z - hz < k.z1);

  const n = Math.ceil(REACH / TILE);
  for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
    const cx = (i + 0.5) * TILE, cz = (j + 0.5) * TILE;
    for (const [lx, lz] of [[-TILE / 2, -9], [-TILE / 2, 9], [-9, -TILE / 2], [9, -TILE / 2]]) if (free(cx + lx, cz + lz, 1, 1)) lamps.push(at(cx + lx, y + 5, cz + lz, 1, 1, 1));
    for (const col of [-1, 0, 1]) {
      for (const row of [-1, 1]) {
        const w = range(r, 7.8, 9), d = range(r, 8, 10), h = r() < 0.35 ? range(r, 5.6, 6.5) : range(r, 3.1, 3.7);
        const x = cx + col * 9.2, z = cz + row * (13.4 - d / 2);
        const wall = pick(r, look.walls), roof = pick(r, look.roofs), tank = r() < 0.55 && look.tanks;
        if (!free(x, z, w / 2, d / 2)) continue;
        walls.box({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h + 0.3, z0: z - d / 2, z1: z + d / 2 });
        houses.push({
          m: at(x, y, z, w, h + 0.3, d), top: at(x, y + h + 0.12, z, w - 0.5, 0.4, d - 0.5), wall, roof,
          tank: tank ? at(x + w * 0.25, y + h + 0.95, z - row * d * 0.25, 1, 1, 1) : null,
        });
      }
      const s = range(r, 1.5, 2.6), tx = cx + col * 9 + range(r, -2, 2);
      if (r() < 0.7 && free(tx, cz, 3, 3)) trees.push(at(tx, y + s + 0.8, cz, s, s * 0.9, s));
    }
  }

  const many = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], colors?: string[]) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      if (colors) mesh.setColorAt(i, new THREE.Color(colors[i]));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  };
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  // La cara de arriba toma un pedazo liso de la textura: ahí no hay ventanas.
  for (let i = 8; i < 12; i++) box.attributes.uv.setXY(i, 0.02, 0.5);
  const map = facade(false), emissiveMap = facade(true);
  for (const lit of [true, false]) {
    const some = houses.filter((_, i) => (i * 7) % 10 < 6 === lit);
    many(box, new THREE.MeshStandardMaterial({ map, roughness: 0.95, ...(lit && { emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.1 }) }), some.map((h) => h.m), some.map((h) => h.wall));
  }
  many(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 1 }), houses.map((h) => h.top), houses.map((h) => h.roof));
  many(new THREE.CylinderGeometry(0.6, 0.6, 1.3, 14), new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.7 }), houses.flatMap((h) => h.tank ?? []));
  many(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 1 }), trees);
  many(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.8, 1.2) }), lamps);

  const w = area.x1 - area.x0, d = area.z1 - area.z0;
  const floor = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate((area.x0 + area.x1) / 2, y - 0.12, (area.z0 + area.z1) / 2);
  const p = floor.attributes.position;
  for (let i = 0; i < p.count; i++) floor.attributes.uv.setXY(i, p.getX(i) / TILE, -p.getZ(i) / TILE);
  group.add(new THREE.Mesh(floor, new THREE.MeshStandardMaterial({ map: blocks(false), emissiveMap: blocks(true), emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 1 })));
  group.visible = false;
  return { group, walls };
}
