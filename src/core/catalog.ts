/** Artículos por categoría, en el orden en que salen en la barra. */
export const GROUPS = {
  suelo: ['volcan', 'trompo', 'cascada', 'puente', 'tapete', 'humo', 'bote'],
  aire: ['cohete', 'paracaidas', 'silbador', 'candela', 'torta', 'cantoya'],
  mano: ['petardo', 'bengala', 'paloma', 'buscapies', 'varita', 'bazuca'],
  especiales: ['castillo', 'pinata', 'torito', 'barril', 'bomba', 'matrioska', 'bateria', 'drones'],
  peru: ['llorona', 'avellanas', 'abejitas', 'rata', 'mamarata', 'chapana', 'camaretazos', 'castillon', 'pavoreal'],
  tuyas: ['tuya1', 'tuya2', 'tuya3', 'tuya4', 'tuya5', 'tuya6'],
} as const;

export type GroupId = keyof typeof GROUPS;
export type ItemType = (typeof GROUPS)[GroupId][number];

export const GROUP_IDS = Object.keys(GROUPS) as GroupId[];
export const TYPES: readonly ItemType[] = GROUP_IDS.flatMap((g) => [...GROUPS[g]]);

/** Lo que dispara mientras se sostiene: nunca se coloca en el suelo. */
export const HANDHELD: readonly ItemType[] = ['varita', 'bazuca'];
/** Solo existe en la mano, así que no puede ser parte de un show armado. */
export const handOnly = (t: ItemType) => t === 'bengala' || HANDHELD.includes(t);

/** Las tortas que arma el jugador. */
export type TuyaId = (typeof GROUPS)['tuyas'][number];
export const TUYAS: readonly TuyaId[] = GROUPS.tuyas;
export const isTuya = (t: ItemType): t is TuyaId => (TUYAS as readonly ItemType[]).includes(t);

export const groupOf = (t: ItemType) => GROUP_IDS.find((g) => (GROUPS[g] as readonly ItemType[]).includes(t))!;

/** Qué artículo está elegido. Cada categoría recuerda el último que se usó en ella. */
export class Picker {
  private last = Object.fromEntries(GROUP_IDS.map((g) => [g, GROUPS[g][0]])) as Record<GroupId, ItemType>;
  constructor(public selected: ItemType) { this.choose(selected); }

  get group() { return groupOf(this.selected); }

  choose(t: ItemType) {
    this.last[groupOf(t)] = t;
    return (this.selected = t);
  }

  /** Recorre todos en fila: al pasar el último de una categoría entra a la siguiente. */
  step(by: number) {
    const i = TYPES.indexOf(this.selected) + by;
    return this.choose(TYPES[((i % TYPES.length) + TYPES.length) % TYPES.length]);
  }

  /** Salta de categoría y vuelve al que se tenía ahí. */
  turn(by: number) {
    const i = GROUP_IDS.indexOf(this.group) + by;
    return this.choose(this.last[GROUP_IDS[((i % GROUP_IDS.length) + GROUP_IDS.length) % GROUP_IDS.length]]);
  }

  /** El número `n`, desde 1, de la categoría abierta; si no existe, no cambia nada. */
  number(n: number) {
    const t = (GROUPS[this.group] as readonly ItemType[])[n - 1];
    return t ? this.choose(t) : this.selected;
  }
}
