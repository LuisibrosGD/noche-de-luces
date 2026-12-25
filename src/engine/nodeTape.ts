import * as THREE from 'three';
import { Track } from '../core/tape';

/** Posición, giro y tamaño (10), tramo dibujado de la malla (2) y cuántas copias se ven (1). */
const SIZE = 13;
interface Pose { parent: THREE.Object3D | null; visible: boolean; v: Float32Array; m?: Float32Array; c?: Float32Array }
interface Log { track: Track<Pose>; pass: number; version: number; done: number }

/** Cada cuánto se anotan las poses; entre una y otra se interpola. */
export const STEP = 1 / 15;
const a = new THREE.Quaternion(), b = new THREE.Quaternion();

/** Anota cómo se mueven los objetos y luego los acomoda igual. Mueve los originales, así que antes de repetir hay que guardarlos con `stash`. */
export class NodeTape {
  private logs = new Map<THREE.Object3D, Log>();
  private pass = 0;
  bytes = 0;

  clear() {
    this.logs.clear();
    this.bytes = 0;
  }

  sample(t: number, roots: THREE.Object3D[]) {
    this.pass++;
    for (const r of roots) for (const o of r.children) this.visit(t, o);
    // Lo que ya no está donde estaba se retiró de la escena.
    for (const [o, l] of this.logs) {
      const last = l.track.last!;
      if (l.pass !== this.pass && last.parent && o.parent !== last.parent) this.note(l, t, { parent: null, visible: false, v: last.v });
    }
  }

  private visit(t: number, o: THREE.Object3D) {
    let l = this.logs.get(o);
    if (!l) this.logs.set(o, (l = { track: new Track(), pass: 0, version: -1, done: -1 }));
    l.pass = this.pass;
    const last = l.track.last;
    const copies = o instanceof THREE.InstancedMesh ? o : null;
    if (!last || last.visible !== o.visible || last.parent !== o.parent || (o.visible && (moved(o, last.v) || (copies && copies.instanceMatrix.version !== l.version)))) {
      const pose: Pose = { parent: o.parent, visible: o.visible, v: read(o) };
      if (copies) {
        const fresh = copies.instanceMatrix.version !== l.version;
        pose.m = fresh ? (copies.instanceMatrix.array as Float32Array).slice() : last!.m;
        pose.c = fresh ? (copies.instanceColor?.array as Float32Array | undefined)?.slice() : last!.c;
        if (fresh) this.bytes += (pose.m!.length + (pose.c?.length ?? 0)) * 4;
        l.version = copies.instanceMatrix.version;
      }
      this.note(l, t, pose);
    }
    if (o.visible) for (const c of o.children) this.visit(t, c);
  }

  private note(l: Log, t: number, p: Pose) {
    l.track.push(t, p);
    this.bytes += 190;
  }

  trim(t: number) {
    for (const l of this.logs.values()) for (const p of l.track.trim(t)) this.bytes -= 190 + (p.m && p.m !== l.track.values[0].m ? (p.m.length + (p.c?.length ?? 0)) * 4 : 0);
  }

  /** Guarda cómo está todo ahora y devuelve con qué regresarlo. */
  stash(roots: THREE.Object3D[]) {
    const kept: [THREE.Object3D, Pose][] = [];
    const keep = (o: THREE.Object3D) => {
      const i = o instanceof THREE.InstancedMesh ? o : null;
      kept.push([o, { parent: o.parent, visible: o.visible, v: read(o), m: (i?.instanceMatrix.array as Float32Array | undefined)?.slice(), c: (i?.instanceColor?.array as Float32Array | undefined)?.slice() }]);
    };
    for (const [o, l] of this.logs) {
      keep(o);
      l.done = -1;
    }
    // Lo que se colocó después de la toma no sale en ella.
    for (const r of roots) for (const o of r.children) if (!this.logs.has(o)) {
      keep(o);
      o.visible = false;
    }
    return () => { for (const [o, p] of kept) set(o, p); };
  }

  apply(t: number) {
    for (const [o, l] of this.logs) {
      const { times, values } = l.track, i = l.track.at(t);
      if (i < 0) {
        o.removeFromParent();
        continue;
      }
      const p = values[i], q = values[i + 1];
      // Solo se anota lo que cambia, así que el movimiento empieza un paso antes de la siguiente nota, no desde la anterior.
      const start = q ? Math.max(times[i], times[i + 1] - STEP * 1.6) : Infinity;
      const between = q && t > start && q.visible && p.visible && q.parent === p.parent;
      if (!between && l.done === i) continue;
      set(o, p);
      l.done = between ? -1 : i;
      if (between) blend(o, p, q, (t - start) / (times[i + 1] - start));
    }
  }
}

function read(o: THREE.Object3D) {
  const v = new Float32Array(SIZE), g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
  o.position.toArray(v, 0);
  o.quaternion.toArray(v, 3);
  o.scale.toArray(v, 7);
  v[10] = g?.drawRange?.start ?? 0;
  v[11] = g?.drawRange?.count ?? Infinity;
  v[12] = o instanceof THREE.InstancedMesh ? o.count : 0;
  return v;
}

function moved(o: THREE.Object3D, v: Float32Array) {
  const { position: p, quaternion: q, scale: s } = o, E = 0.0015;
  if (Math.abs(p.x - v[0]) > E || Math.abs(p.y - v[1]) > E || Math.abs(p.z - v[2]) > E) return true;
  if (Math.abs(q.x - v[3]) > E || Math.abs(q.y - v[4]) > E || Math.abs(q.z - v[5]) > E || Math.abs(q.w - v[6]) > E) return true;
  if (Math.abs(s.x - v[7]) > E || Math.abs(s.y - v[8]) > E || Math.abs(s.z - v[9]) > E) return true;
  const r = ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.drawRange;
  return !!r && (r.start !== v[10] || r.count !== v[11]) || (o instanceof THREE.InstancedMesh && o.count !== v[12]);
}

function set(o: THREE.Object3D, p: Pose) {
  if (o.parent !== p.parent) {
    if (p.parent) p.parent.add(o);
    else o.removeFromParent();
  }
  o.visible = p.visible;
  o.position.fromArray(p.v, 0);
  o.quaternion.fromArray(p.v, 3);
  o.scale.fromArray(p.v, 7);
  (o as THREE.Mesh).geometry?.setDrawRange?.(p.v[10], p.v[11]);
  if (!(o instanceof THREE.InstancedMesh)) return;
  o.count = p.v[12];
  if (p.m) {
    (o.instanceMatrix.array as Float32Array).set(p.m);
    o.instanceMatrix.needsUpdate = true;
  }
  if (p.c && o.instanceColor) {
    (o.instanceColor.array as Float32Array).set(p.c);
    o.instanceColor.needsUpdate = true;
  }
}

function blend(o: THREE.Object3D, p: Pose, q: Pose, k: number) {
  const mix = (i: number) => p.v[i] + (q.v[i] - p.v[i]) * k;
  o.position.set(mix(0), mix(1), mix(2));
  o.quaternion.copy(a.fromArray(p.v, 3).slerp(b.fromArray(q.v, 3), k));
  o.scale.set(mix(7), mix(8), mix(9));
  if (!(o instanceof THREE.InstancedMesh) || !p.m || !q.m || p.m === q.m) return;
  const m = o.instanceMatrix.array as Float32Array;
  for (let i = 0; i < m.length; i++) m[i] = p.m[i] + (q.m[i] - p.m[i]) * k;
}
