import * as THREE from 'three';
import type { Rng } from '../core/random';
import type { RGB } from '../engine/sparks';

export const FAIRY: Record<string, RGB[]> = {
  fiesta: [[1, 0.1, 0.06], [0.1, 0.9, 0.2], [0.12, 0.3, 1], [1, 0.62, 0.1], [0.9, 0.15, 0.7]],
  calida: [[1, 0.6, 0.22]],
  navidad: [[1, 0.08, 0.05], [0.1, 0.85, 0.2], [1, 0.75, 0.4]],
  hielo: [[0.45, 0.7, 1], [0.85, 0.92, 1]],
};

/** Series de foquitos navideños: miles de luces en una sola llamada de dibujo. */
export class FairyLights {
  private pos: number[] = [];
  private col: number[] = [];
  private phase: number[] = [];
  private wire: number[] = [];
  readonly uniforms = { uTime: { value: 0 }, uScale: { value: 500 } };

  constructor(private r: Rng) {}

  bulb(p: THREE.Vector3, c: RGB, phase = this.r()) {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(...c);
    this.phase.push(phase);
  }

  /** Serie colgada entre dos puntos, con la caída del cable. */
  string(a: THREE.Vector3, b: THREE.Vector3, colors: RGB[], sag = 0.12, gap = 0.22) {
    const n = Math.max(2, Math.round(a.distanceTo(b) / gap));
    const prev = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      p.lerpVectors(a, b, t);
      p.y -= sag * 4 * t * (1 - t);
      if (i > 0) this.wire.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
      prev.copy(p);
      this.bulb(new THREE.Vector3(p.x, p.y - 0.03, p.z), colors[i % colors.length], (i % 4) / 4);
    }
  }

  build() {
    const group = new THREE.Group();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(this.phase, 1));
    const points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aPhase;
        uniform float uTime, uScale;
        varying vec3 vColor;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float px = 0.085 * uScale / max(-mv.z, 0.1);
          float k = min(px / 3.0, 1.0);
          gl_PointSize = clamp(px, 3.0, 90.0);
          float blink = 0.4 + 0.6 * smoothstep(-0.3, 0.5, sin(uTime * 1.7 + aPhase * 6.2832));
          vColor = aColor * blink * mix(0.35, 1.0, k) * 2.0;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float a = max(1.0 - length(gl_PointCoord - 0.5) * 2.0, 0.0);
          gl_FragColor = vec4(vColor * (a * a * 0.5 + smoothstep(0.62, 0.8, a) * 1.6), 1.0);
        }`,
    }));
    points.renderOrder = 5;
    points.frustumCulled = false;
    const w = new THREE.BufferGeometry();
    w.setAttribute('position', new THREE.Float32BufferAttribute(this.wire, 3));
    group.add(points, new THREE.LineSegments(w, new THREE.LineBasicMaterial({ color: 0x0a120c })));
    return group;
  }
}
