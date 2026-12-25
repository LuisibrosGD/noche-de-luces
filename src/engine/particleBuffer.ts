import * as THREE from 'three';
import type { Track } from '../core/tape';

export const STRIDE = 28;

/** Lo que se escribió en un cuadro: desde qué hueco del anillo y con qué datos. */
export interface Chunk { start: number; data: Float32Array }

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
  /** Dónde se anota lo escrito, cuando se está grabando. */
  tape: Track<Chunk> | null = null;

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

  private upload(start: number, count: number) {
    const first = Math.min(count, this.capacity - start);
    this.buffer.addUpdateRange(start * STRIDE, first * STRIDE);
    if (first < count) this.buffer.addUpdateRange(0, (count - first) * STRIDE);
    this.buffer.needsUpdate = true;
  }

  /** Vacía el anillo para usarlo en otra cosa y devuelve con qué dejarlo como estaba. */
  stash() {
    const kept = this.data.slice();
    for (let i = 0; i < this.capacity; i++) this.data[i * STRIDE + 3] = -1e6;
    this.upload(0, this.capacity);
    return () => {
      this.data.set(kept);
      this.upload(0, this.capacity);
    };
  }

  /** Vuelve a escribir algo grabado, en los mismos huecos. */
  load({ start, data }: Chunk) {
    const first = Math.min(data.length, this.data.length - start * STRIDE);
    this.data.set(data.subarray(0, first), start * STRIDE);
    this.data.set(data.subarray(first), 0);
    this.upload(start, data.length / STRIDE);
  }

  /** Sube a la GPU solo lo escrito desde el cuadro anterior. */
  flush(now: number) {
    if (!this.written) return;
    const count = Math.min(this.written, this.capacity), start = count < this.capacity ? this.from : this.head;
    if (this.tape) {
      const data = new Float32Array(count * STRIDE), first = Math.min(count, this.capacity - start) * STRIDE;
      data.set(this.data.subarray(start * STRIDE, start * STRIDE + first));
      data.set(this.data.subarray(0, count * STRIDE - first), first);
      this.tape.push(now, { start, data });
    }
    this.upload(start, count);
    this.from = this.head;
    this.written = 0;
  }
}
