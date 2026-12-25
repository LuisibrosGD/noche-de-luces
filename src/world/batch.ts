import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Junta muchas piezas del mismo material en una sola malla para dibujarlas de un golpe. */
export class Batch {
  private parts = new Map<string, THREE.BufferGeometry[]>();
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  /** Ejecuta `fn` con todas las piezas colocadas respecto a `m`. */
  within(m: THREE.Matrix4, fn: () => void) {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
    fn();
    this.stack.pop();
  }

  add(material: string, geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, m?: THREE.Matrix4, power = 1) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (m) g.applyMatrix4(m);
    g.applyMatrix4(this.stack[this.stack.length - 1]);
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const colors = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const p = g.attributes.position;
    const nm = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      colors[i * 3] = c.r * power;
      colors[i * 3 + 1] = c.g * power;
      colors[i * 3 + 2] = c.b * power;
      // Textura en metros reales según hacia dónde mira la cara.
      const ax = Math.abs(nm.getX(i)), ay = Math.abs(nm.getY(i)), az = Math.abs(nm.getZ(i));
      const [u, v] = ay > ax && ay > az ? [p.getX(i), p.getZ(i)] : ax > az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', p);
    out.setAttribute('normal', nm);
    out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const list = this.parts.get(material) ?? [];
    list.push(out);
    this.parts.set(material, list);
  }

  box(material: string, color: THREE.ColorRepresentation, w: number, h: number, d: number, x: number, y: number, z: number, power = 1) {
    this.add(material, new THREE.BoxGeometry(w, h, d), color, new THREE.Matrix4().makeTranslation(x, y, z), power);
  }

  cylinder(material: string, color: THREE.ColorRepresentation, r0: number, r1: number, h: number, x: number, y: number, z: number, sides = 12) {
    this.add(material, new THREE.CylinderGeometry(r1, r0, h, sides), color, new THREE.Matrix4().makeTranslation(x, y, z));
  }

  /** Cilindro entre dos puntos. */
  rod(material: string, color: THREE.ColorRepresentation, a: THREE.Vector3, b: THREE.Vector3, r: number, sides = 6) {
    const d = b.clone().sub(a);
    const m = new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    this.add(material, new THREE.CylinderGeometry(r, r, d.length(), sides), color, m);
  }

  toWorld(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.stack[this.stack.length - 1]);
  }

  build(materials: Record<string, THREE.Material>): THREE.Group {
    const group = new THREE.Group();
    for (const [name, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), materials[name]);
      mesh.castShadow = name !== 'glow';
      mesh.receiveShadow = name !== 'glow';
      group.add(mesh);
      list.forEach((g) => g.dispose());
    }
    this.parts.clear();
    return group;
  }
}
