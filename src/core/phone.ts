/** Acercamientos del celular, del más abierto al más cerrado. */
export const ZOOMS = [0.5, 0.7, 1, 1.5, 2, 3, 5];
export const NORMAL = 1;
/** El que sigue hacia ese lado; en los extremos se queda. */
export const turnZoom = (zoom: number, by: number) => ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(zoom) + by))];
export const zoomName = (zoom: number) => `${zoom}×`;

/** Tangente de medio ángulo del lado largo sin acercar: la lente principal de un celular ve unos 69 grados. */
const LONG = Math.tan((34.5 * Math.PI) / 180);
/** Ángulo vertical de la lente, en grados. El lado largo ve lo mismo de pie que acostado. */
export const lensFov = (zoom: number, wide: boolean) => (2 * Math.atan(((wide ? 9 / 16 : 1) * LONG) / zoom) * 180) / Math.PI;

/** Cuánto más arriba que la vista apunta el celular, en radianes: tapa la mitad de abajo, así que el show se mira por encima de él. Se anula al mirar al cenit, para no pasarse. */
export const lift = (pitch: number) => 0.17 * Math.max(0, Math.cos(pitch));

/** Pulso de quien lo sostiene, en radianes. Al acercar tiembla más en la imagen, así que el celular lo compensa en parte. */
export function sway(t: number, zoom: number) {
  const k = 0.0062 / Math.max(1, zoom) ** 0.6;
  return {
    yaw: k * (Math.sin(t * 0.83) + 0.55 * Math.sin(t * 1.91 + 1.3) + 0.16 * Math.sin(t * 6.7 + 0.4)),
    pitch: k * (Math.sin(t * 0.71 + 2.1) + 0.5 * Math.sin(t * 2.23) + 0.18 * Math.sin(t * 7.9 + 2)),
    roll: k * 0.8 * Math.sin(t * 0.47 + 0.7),
  };
}

/** Exposición que busca el sensor: de noche se abre más que el ojo y con un estallido se cierra de golpe. */
export const exposureFor = (glare: number) => 1.3 / (1 + Math.min(7, Math.max(0, glare - 1.2)) * 0.36);

/** Lo más que dura una toma, para que el video quepa en la memoria y en cualquier aplicación. */
export const LONGEST = 600;
export const tapeClock = (seconds: number) => [seconds / 60, seconds % 60].map((n) => String(Math.floor(Math.max(0, n))).padStart(2, '0')).join(':');

export interface Tile { x: number; y: number; w: number; h: number }
/** Reparte una imagen en pedazos que caben en un lienzo más chico, sin perder puntos. */
export function tiles(w: number, h: number, maxW: number, maxH: number): Tile[] {
  const out: Tile[] = [], sw = Math.max(1, Math.floor(maxW)), sh = Math.max(1, Math.floor(maxH));
  for (let y = 0; y < h; y += sh) for (let x = 0; x < w; x += sw) out.push({ x, y, w: Math.min(sw, w - x), h: Math.min(sh, h - y) });
  return out;
}
