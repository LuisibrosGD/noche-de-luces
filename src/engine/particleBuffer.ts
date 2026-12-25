import * as THREE from 'three';

export const STRIDE = 28;

/**
 * Anillo de partículas en la GPU. Cada una se escribe una sola vez, al nacer;
 * el shader calcula dónde está en cada instante, así que la CPU no la vuelve a tocar.
 */
export class ParticleBuffer {
  readonly geometry = new THREE.InstancedBufferGeometry();
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private head = 0;
  private from = 0;
  private written = 0;

  constructor(readonly capacity: number) {
    this.data = new Float32Array(capacity * STRIDE);
    for (let i = 0; i < capacity; i++) this.data[i * STRIDE + 3] = -1e6;
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < STRIDE / 4; i++) {
      this.geometry.setAttribute(`a${i}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    }
    this.geometry.instanceCount = capacity;
  }

  /** Reserva un hueco y devuelve el arreglo y la posición donde escribir. */
  next(): [Float32Array, number] {
    const o = this.head * STRIDE;
    this.head = (this.head + 1) % this.capacity;
    this.written++;
    return [this.data, o];
  }

  /** Sube a la GPU solo lo escrito desde el cuadro anterior. */
  flush() {
    if (!this.written) return;
    if (this.written >= this.capacity) {
      this.buffer.addUpdateRange(0, this.data.length);
    } else {
      const first = Math.min(this.written, this.capacity - this.from);
      this.buffer.addUpdateRange(this.from * STRIDE, first * STRIDE);
      if (first < this.written) this.buffer.addUpdateRange(0, (this.written - first) * STRIDE);
    }
    this.buffer.needsUpdate = true;
    this.from = this.head;
    this.written = 0;
  }
}
