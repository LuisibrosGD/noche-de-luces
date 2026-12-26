import * as THREE from 'three';
import { pick, range, type Rng } from '../core/random';
import { canvasTexture } from './textures';

const WARM = ['255,176,96', '255,200,130', '255,226,180', '160,195,255'];

/** Ventanas de edificio: 8 × 8 departamentos, unos con la luz prendida. */
export const cityWindows = (r: Rng, share = 0.42) => canvasTexture(512, 512, (g, w) => {
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, w);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const lit = r() < share;
    const tone = pick(r, WARM);
    g.fillStyle = lit ? `rgba(${tone},${range(r, 0.35, 1)})` : '#070a10';
    g.fillRect(i * 64 + 14, j * 64 + 14, 36, 34);
    g.fillStyle = '#000';
    g.fillRect(i * 64 + 31, j * 64 + 14, 2, 34);
  }
});

/** Calles vistas desde arriba, con la luz de sus faroles. */
export function cityStreets(y: number, size = 330) {
  const map = canvasTexture(512, 512, (g, w) => {
    g.fillStyle = '#0b090c';
    g.fillRect(0, 0, w, w);
    for (const v of [0, 1]) for (let i = 0; i < 2; i++) {
      const at = i * 256 + 128;
      const gr = v ? g.createLinearGradient(at - 26, 0, at + 26, 0) : g.createLinearGradient(0, at - 26, 0, at + 26);
      gr.addColorStop(0, 'rgba(255,140,50,0)');
      gr.addColorStop(0.5, 'rgba(255,150,60,.42)');
      gr.addColorStop(1, 'rgba(255,140,50,0)');
      g.fillStyle = gr;
      g.fillRect(v ? at - 26 : 0, v ? 0 : at - 26, v ? 52 : w, v ? w : 52);
    }
  });
  map.repeat.set(size / 30, size / 30);
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2).translate(0, y, 0), new THREE.MeshBasicMaterial({ map }));
}

/** Una avenida: de dónde a dónde va en línea recta. */
export type Avenue = [x0: number, z0: number, x1: number, z1: number];

/** Autos de lejos: solo sus faros, blancos los que vienen y rojos los que van. Devuelve cómo moverlos. */
export function traffic(r: Rng, avenues: Avenue[], y: number, gap = 7) {
  const cars = avenues.flatMap(([x0, z0, x1, z1]) => {
    const long = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / long, dz = (z1 - z0) / long;
    return Array.from({ length: Math.floor((long / gap) * 2) }, (_, i) => ({ x0, z0, dx, dz, long, way: i % 2 ? 1 : -1, at: r() * long, speed: range(r, 9, 15) }));
  });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 6, 4), new THREE.MeshBasicMaterial(), cars.length), m = new THREE.Matrix4();
  const front = new THREE.Color(3, 2.7, 2.2), back = new THREE.Color(3, 0.16, 0.08);
  cars.forEach((c, i) => mesh.setColorAt(i, c.way > 0 ? front : back));
  mesh.frustumCulled = false;
  const move = (time: number) => {
    cars.forEach((c, i) => {
      const d = (((c.at + c.way * c.speed * time) % c.long) + c.long) % c.long;
      mesh.setMatrixAt(i, m.makeTranslation(c.x0 + c.dx * d - c.dz * c.way * 1.8, y, c.z0 + c.dz * d + c.dx * c.way * 1.8));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  move(0);
  return { mesh, move };
}
