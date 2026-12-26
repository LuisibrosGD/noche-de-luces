interface Rect { x0: number; x1: number; z0: number; z1: number }

/** Lo que queda fuera de las zonas donde sí se camina, en cajas: el agua alrededor de un muelle y sus barcos. */
export function outside(zones: Rect[], far: number): Rect[] {
  const cuts = (a: 'x0' | 'z0', b: 'x1' | 'z1') => [...new Set([-far, far, ...zones.flatMap((r) => [r[a], r[b]])])].sort((p, q) => p - q);
  const xs = cuts('x0', 'x1'), zs = cuts('z0', 'z1'), out: Rect[] = [];
  for (let j = 0; j < zs.length - 1; j++) {
    const z = (zs[j] + zs[j + 1]) / 2;
    let open: Rect | null = null;
    for (let i = 0; i < xs.length - 1; i++) {
      const x = (xs[i] + xs[i + 1]) / 2;
      if (zones.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) open = null;
      else if (open) open.x1 = xs[i + 1];
      else out.push((open = { x0: xs[i], x1: xs[i + 1], z0: zs[j], z1: zs[j + 1] }));
    }
  }
  return out;
}
