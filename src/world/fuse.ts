import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SOFT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
const SHINY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45, side: THREE.DoubleSide });

/**
 * Junta en una o dos mallas todo lo que cuelga de `node`, menos lo que está bajo `keep`, que se seguirá moviendo por su cuenta.
 * Una persona son treinta piezas: sin esto, una banda costaría lo mismo que toda la gente del lugar.
 */
export function fuse(node: THREE.Object3D, keep: THREE.Object3D[] = []) {
  node.updateMatrixWorld(true);
  const back = node.matrixWorld.clone().invert(), soft: THREE.BufferGeometry[] = [], shiny: THREE.BufferGeometry[] = [], used: THREE.Mesh[] = [];
  const visit = (o: THREE.Object3D) => {
    if (keep.includes(o) || !o.visible) return;
    if (o instanceof THREE.Mesh) {
      const m = o.material as THREE.MeshStandardMaterial, g = (o.geometry as THREE.BufferGeometry).index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld));
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set([m.color.r, m.color.g, m.color.b], i * 3);
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', g.attributes.position);
      out.setAttribute('normal', g.attributes.normal);
      out.setAttribute('color', new THREE.BufferAttribute(c, 3));
      (m.metalness > 0.1 ? shiny : soft).push(out);
      used.push(o);
    }
    for (const child of o.children) visit(child);
  };
  visit(node);
  for (const o of used) o.removeFromParent();
  for (const [list, material] of [[soft, SOFT], [shiny, SHINY]] as const) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), material);
    mesh.castShadow = true;
    node.add(mesh);
  }
}
