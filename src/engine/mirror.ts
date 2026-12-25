import * as THREE from 'three';

/**
 * Reflejo de la escena en un plano horizontal, para el mar y los charcos.
 * Cuesta dibujar todo otra vez, así que solo se usa cuando hay agua a la vista y a media resolución.
 */
export class Mirror {
  readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  /** Lleva un punto del mundo a su lugar en la imagen reflejada. */
  readonly matrix = new THREE.Matrix4();
  private eye = new THREE.PerspectiveCamera();

  resize(w: number, h: number) {
    this.target.setSize(Math.max(4, Math.round(w / 2)), Math.max(4, Math.round(h / 2)));
  }

  /** `hidden`: lo que no debe verse reflejado, como el agua misma. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, y: number, hidden: THREE.Object3D[]) {
    const e = this.eye;
    e.position.copy(camera.position);
    e.position.y = 2 * y - camera.position.y;
    e.rotation.set(-camera.rotation.x, camera.rotation.y, -camera.rotation.z, 'YXZ');
    e.projectionMatrix.copy(camera.projectionMatrix);
    e.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    e.updateMatrixWorld();
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(e.projectionMatrix).multiply(e.matrixWorldInverse);
    // Las manos cuelgan de la cámara: tampoco se reflejan.
    const all = [...hidden, camera];
    const seen = all.map((o) => o.visible);
    all.forEach((o) => { o.visible = false; });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, e);
    renderer.setRenderTarget(before);
    all.forEach((o, i) => { o.visible = seen[i]; });
  }
}
