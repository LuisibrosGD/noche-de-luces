import * as THREE from 'three';
import { FuseNetwork, type Link } from './core/fuseNetwork';
import { Hands } from './hands';
import { fuseSpit, Item, type Make, nameOf } from './items/item';
import type { Vec } from './core/ballistics';
import type { Threat } from './core/crowdRules';
import { flyCan } from './items/toys';
import { type Cake, STARTERS } from './core/cake';
import { turnRack } from './core/battery';
import { CALIBERS, type Caliber, CLASSIC, shellOf, turnCaliber } from './core/shells';
import { TORTA_BOX, type TortaSize, turnTorta, USUAL } from './core/torta';
import { turnVarita, VARITAS, type VaritaSize } from './core/varita';
import { HANDHELD, handOnly, isTuya, TUYAS, TYPES, type ItemType } from './core/catalog';
import type { Plan } from './core/plan';
import { any } from './items/palette';
import { buildModel, BULK, dressRack, footprintOf, isRocket, POST_X, rocketBody, SPECS, THROWABLE } from './items/models';
import { randomKind, type Show } from './items/show';
import type { Player } from './player';

const FUSE_SPEED = 0.8; // metros por segundo
const REACH = 2.3;
const PLACE_REACH = 3;
const LINK_MAX = 10;
const MAX_ITEMS = 80;
const HOLD = 0.55;
const LINK_STEPS = 40;

export interface Hud {
  hint(html: string, progress?: number): void;
  toast(text: string): void;
}

/** Lo colocado y sus mechas, tal como se guarda y se comparte. */
export type Layout = Pick<Plan, 'items' | 'links'>;

/** Reglas de juego: colocar, unir, encender y retirar. */
export class Game {
  selected: ItemType = 'cohete';
  private items = new Map<number, Item>();
  private net = new FuseNetwork(FUSE_SPEED);
  private cords = new Map<Link, { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3 }>();
  private cordMaterial = new THREE.MeshStandardMaterial({ color: 0x4f9a57, roughness: 0.9 });
  /** Lo que está en la calle, y aparte las ayudas que solo ve el jugador. */
  readonly world = new THREE.Group();
  readonly tools = new THREE.Group();
  private ghosts = new Map<ItemType, THREE.Group>();
  private ghostOk = new THREE.MeshBasicMaterial({ color: 0x9fe8b0, transparent: true, opacity: 0.34, depthWrite: false });
  private ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5040, transparent: true, opacity: 0.34, depthWrite: false });
  private preview: THREE.Line;
  private marker: THREE.Mesh;
  private spot: { p: THREE.Vector3; ok: boolean; taken: boolean } | null = null;
  private carried: Item | null = null;
  /** Lo que dispara y se está sosteniendo. */
  private wielded: Item | null = null;
  private target: Item | null = null;
  private linkFrom: Item | null = null;
  private holding = false;
  private held = 0;
  private nextId = 1;
  /** Artículo que se está actualizando y cuántos lleva la cadena del último fuego. */
  private current: Item | null = null;
  private chain = 0;
  private visited = new Set<string>();
  /** Desde el dron no se coloca nada: se deja caer lo que cabe en la mano y se enciende a cualquier distancia. */
  remote = false;
  /** La pirotecnia está guardada: no se coloca ni se avienta y la vista queda libre, pero lo ya puesto se puede encender. */
  stowed = false;
  /** Con el celular en la mano no se coloca ni se avienta; dice qué ayuda mostrar, o null si está guardado. */
  filming: string | null = null;
  /** Velocidad del dron, que hereda lo que se suelta. */
  momentum: () => { x: number; y: number; z: number } = () => ({ x: 0, y: 0, z: 0 });
  /** Vecino que el jugador tiene enfrente, y cómo saludarlo. */
  neighbor: () => { name: string; greet: () => void } | null = () => null;
  readonly hands: Hands;
  /** Las tortas del jugador, en el orden de la barra. */
  cakes: Cake[] = STARTERS;
  /** Pulgadas de la próxima bomba que coloque el jugador. */
  caliber: Caliber = CLASSIC;
  /** Tiros de la próxima torta. */
  shots: TortaSize = USUAL;
  /** Tiros de la próxima varita. */
  wand: VaritaSize = VARITAS[0];
  /** Modelo de la próxima batería, según `RACKS`. */
  private model = 0;
  get rack() { return this.model; }
  set rack(v: number) {
    this.model = v;
    dressRack(this.ghosts.get('bateria')!, v);
  }
  /** Cómo estaba todo justo antes de encender el último show, para volver a armarlo o compartirlo. */
  before: Layout | null = null;

  constructor(
    scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private show: Show,
    private player: Player, private hud: Hud,
  ) {
    // Un tronido junto a un bote lo manda a volar, esté encendido o no.
    show.onNoise.push((p, power) => {
      for (const i of this.items.values()) {
        if (i.type !== 'bote' || i === this.current) continue;
        const at = i.loose?.position ?? i.group.position;
        const d = Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z);
        if (d < 1.4) flyCan(i, power * (1.15 - d * 0.6), p);
      }
    });
    show.onCan = (h, i) => { if (i.owner === 'jugador') this.hud.toast(`El bote subió ${h.toFixed(1)} metros`); };
    this.hands = new Hands(camera, show);
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.045, 0.055, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.9, depthTest: false }),
    );
    this.marker.renderOrder = 30;
    this.preview = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd98a }));
    this.preview.frustumCulled = false;
    this.preview.visible = false;
    for (const t of TYPES) {
      const g = buildModel(t);
      if (isRocket(t)) g.add(rocketBody(t));
      g.visible = false;
      g.traverse((o) => { o.castShadow = false; });
      this.ghosts.set(t, g);
      this.tools.add(g);
    }
    this.tools.add(this.marker, this.preview);
    scene.add(this.world, this.tools);
  }

  // --- Acciones del jugador ---

  place() {
    if (this.remote) return this.letGo();
    if (this.stowed) return this.hud.toast('La pirotecnia está guardada: sácala con H');
    if (this.wielded && (this.selected !== 'bengala' || this.wielding === 'bazuca')) return this.hud.toast(`Tienes la ${this.wielding} en las manos. Con X la sueltas`);
    if (HANDHELD.includes(this.selected)) return this.wield();
    if (this.selected === 'bengala') {
      if (this.hands.lightSparkler()) this.show.audio.play('click', this.show.eye, { gain: 0.5 });
      return;
    }
    if (!this.spot) return this.hud.toast('Mira al suelo para colocarlo');
    if (!this.spot.ok) return this.hud.toast(this.selected === 'puente' ? 'Mide 30 metros y aquí no cabe: busca un lugar abierto o gira' : 'Aquí no cabe');
    if (this.items.size >= MAX_ITEMS) return this.hud.toast('Ya no cabe más: enciende algunos o limpia con R');
    this.put(this.selected, this.spot.p, this.player.yaw);
    this.show.audio.play('step', this.spot.p, { gain: 0.5, rate: 1.6, echo: 0 });
  }

  private put(type: ItemType, p: Vec, yaw: number, make: Make = this.make(type)) {
    // La receta se copia: cambiarla después en el taller no debe alterar lo ya colocado.
    const item = new Item(this.nextId++, type, p, yaw, this.show, { ...make, cake: make.cake && structuredClone(make.cake) });
    this.items.set(item.id, item);
    this.world.add(item.group);
    return item;
  }

  /** Cómo quiere el jugador lo que coloque de ese tipo. */
  private make(type: ItemType): Make {
    return { cake: isTuya(type) ? this.cakes[TUYAS.indexOf(type)] : null, caliber: this.caliber, rack: this.rack, shots: this.shots, wand: this.wand };
  }

  /** Cuánto crece o encoge lo elegido respecto a su modelo. */
  private get size() { return this.selected === 'bomba' ? shellOf(this.caliber).tube : this.selected === 'torta' ? TORTA_BOX[this.shots] : 1; }

  /** Cambia las pulgadas de la próxima bomba, los tiros de la próxima torta o varita o el modelo de la próxima batería; false si lo elegido no tiene opciones. */
  resize(by: number) {
    if (this.remote) return false;
    if (this.selected === 'bomba') this.caliber = turnCaliber(this.caliber, by);
    else if (this.selected === 'bateria') this.rack = turnRack(this.rack, by);
    else if (this.selected === 'torta') this.shots = turnTorta(this.shots, by);
    else if (this.selected === 'varita') this.wand = turnVarita(this.wand, by);
    else return false;
    this.show.audio.play('click', this.show.eye, { gain: 0.4, rate: 1.3 });
    return true;
  }

  /** Lo que el jugador tiene colocado y aún no enciende. */
  get ready() { return [...this.items.values()].filter((i) => i.owner === 'jugador' && i.state === 'idle' && !i.held); }

  /** Ya no queda nada nuevo por encender; un mortero vacío que sobró del último show no cuenta. */
  get over() { return this.ready.every((i) => i.reused); }

  /** A cuáles les llega el fuego por la mecha de otro: basta con encender uno de cada grupo. */
  followers() {
    const root = new Map(this.ready.map((i) => [i.id, i.id]));
    const find = (id: number): number => (root.get(id) === id ? id : find(root.get(id)!));
    for (const { a, b } of this.net.links) if (root.has(a) && root.has(b)) root.set(Math.max(find(a), find(b)), Math.min(find(a), find(b)));
    return new Set([...root.keys()].filter((id) => find(id) !== id));
  }

  /** Anota lo colocado. Las posiciones se redondean igual que en un enlace. */
  layout(): Layout {
    const all = this.ready, at = new Map(all.map((i, n) => [i.id, n])), r = (v: number) => Math.round(v * 100) / 100;
    return {
      items: all.map((i) => ({ type: i.type, x: r(i.group.position.x), z: r(i.group.position.z), yaw: r(i.group.rotation.y), cue: i.cue, cake: i.cake, ...(i.caliber && { caliber: i.caliber }), ...(i.rack !== null && { rack: i.rack }), ...(i.shots && { shots: i.shots }) })),
      links: this.net.links.flatMap((l) => (at.has(l.a) && at.has(l.b) ? [[at.get(l.a)!, at.get(l.b)!] as [number, number]] : [])),
    };
  }

  /** Vuelve a colocar un show guardado o recibido, quitando lo que hubiera. */
  load(l: Layout) {
    this.clear();
    const made = l.items.slice(0, MAX_ITEMS).map((i) => {
      const item = this.put(i.type, { x: i.x, y: this.show.place.height(i.x, i.z), z: i.z }, i.yaw, i);
      item.cue = i.cue;
      return item;
    });
    for (const [a, b] of l.links) if (made[a] && made[b]) this.tie(made[a], made[b]);
  }

  /** Arma lo que ya espera al jugador en este lugar. */
  furnish() {
    const { standing = [], height } = this.show.place;
    for (const { type, x, z, yaw } of standing) this.put(type, { x, y: height(x, z), z }, yaw);
  }

  /** Enciende a distancia uno del show programado. */
  fire(id: number) {
    const i = this.items.get(id);
    if (!i?.fire()) return;
    i.cue = null;
    this.net.ignite(id, this.show.now);
    this.chain = 0;
    this.started();
  }

  /** Enciende en la mano; la mecha ya corre. */
  grab() {
    if (this.carried || this.remote) return;
    if (this.filming !== null) return this.hud.toast('Tienes el celular en la mano: guárdalo con G');
    if (this.stowed) return this.hud.toast('La pirotecnia está guardada: sácala con H');
    if (this.wielded) return this.hud.toast(`Tienes la ${this.wielding} en las manos. Con X la sueltas`);
    if (HANDHELD.includes(this.selected)) return this.wield();
    if (!THROWABLE.includes(this.selected)) return this.hud.toast('Ese no se avienta. Prueba con la paloma o la rata blanca');
    if (this.items.size >= MAX_ITEMS) return this.hud.toast('Ya no cabe más: limpia con R');
    const item = new Item(this.nextId++, this.selected, this.hands.grip().p, 0, this.show);
    item.held = true;
    this.items.set(item.id, item);
    this.world.add(item.group);
    item.ignite();
    this.chain = 0;
    this.started();
    this.show.audio.play('click', this.show.eye, { gain: 0.5 });
    this.carried = item;
  }

  /** Qué dispara lo que tiene en las manos, si algo. */
  get wielding() { return (this.wielded?.type ?? null) as 'varita' | 'bazuca' | null; }

  /** Toma la varita o la bazuca y la enciende; desde ahí dispara hacia donde se mire. */
  private wield() {
    if (this.items.size >= MAX_ITEMS) return this.hud.toast('Ya no cabe más: limpia con R');
    const type = this.selected as 'varita' | 'bazuca';
    if (type === 'bazuca' && this.filming !== null) return this.hud.toast('La bazuca ocupa las dos manos. Guarda el celular con G');
    if (type === 'bazuca') this.hands.dropSparkler();
    this.linkFrom = null;
    this.hold(false);
    const { x, y, z } = this.camera.position, item = this.put(type, { x, y: y - 1, z }, this.player.yaw);
    item.held = true;
    this.wielded = item;
    item.ignite();
    this.chain = 0;
    this.started();
    this.show.audio.play('click', this.show.eye, { gain: 0.5 });
  }

  /** Suelta lo que dispara: ya vacío, o antes de tiempo. */
  lower() {
    const i = this.wielded;
    this.wielded = null;
    if (!i) return;
    const d = this.show.gaze, own = this.player.velocity, flat = Math.hypot(d.x, d.z) || 1;
    // Cae un paso adelante. Contra una pared se suelta desde el cuerpo, para que no quede del otro lado.
    if (this.show.world.hit(this.camera.position, i.group.position)) i.group.position.copy(this.camera.position);
    i.letGo({ x: (d.x / flat) * 1.1 + own.x, y: 0.4, z: (d.z / flat) * 1.1 + own.z });
  }

  /** Deja libre la mano izquierda y las uniones a medias, para sostener el celular. */
  freeHand() {
    this.release();
    this.hands.dropSparkler();
    this.linkFrom = null;
  }

  release() {
    const i = this.carried;
    this.carried = null;
    if (!i || i.state !== 'fuse') return;
    const eye = this.camera.position;
    // Con la mano metida en una pared, saldría del otro lado: se suelta desde el cuerpo.
    if (this.show.world.hit(eye, i.group.position)) i.group.position.copy(eye);
    const d = this.camera.getWorldDirection(new THREE.Vector3());
    const own = this.player.velocity;
    i.toss({ x: d.x * 11.5 + own.x, y: d.y * 11.5 + 2.2, z: d.z * 11.5 + own.z });
    this.hands.throwing();
  }

  /** Desde el dron: lo deja caer ya encendido, con el impulso que lleva. */
  private letGo() {
    if (!THROWABLE.includes(this.selected)) return this.hud.toast('Ese no se suelta desde el dron. Prueba con la paloma o la rata blanca');
    if (this.items.size >= MAX_ITEMS) return this.hud.toast('Ya no cabe más: limpia con R');
    const { x, y, z } = this.camera.position;
    const item = new Item(this.nextId++, this.selected, { x, y: y - 0.45, z }, Math.random() * 7, this.show);
    item.dropped = true;
    this.items.set(item.id, item);
    this.world.add(item.group);
    item.ignite();
    item.toss(this.momentum());
    this.chain = 0;
    this.started();
    this.show.audio.play('click', this.show.eye, { gain: 0.5 });
  }

  /** Cabe algo de ese radio ahí. */
  vacant(x: number, z: number, room: number) {
    return [...this.items.values()].every((i) => i.state === 'spent' || i.held || this.footprint(i.type, i.group.position, i.group.rotation.y, i.rack ?? 0).every((f) => Math.hypot(f.x - x, f.z - z) > i.room + room));
  }

  /** Puntos del suelo que ocupa; el tapete es largo y no basta con su centro. */
  private footprint(type: ItemType, p: { x: number; z: number }, yaw: number, rack: number) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return footprintOf(type, rack).map(([side, d]) => ({ x: p.x + c * side - s * d, z: p.z - s * side - c * d }));
  }

  /** Un vecino coloca y enciende algo suyo. */
  lend(type: ItemType, x: number, z: number) {
    if (this.items.size >= MAX_ITEMS) return;
    const item = new Item(this.nextId++, type, { x, y: this.show.place.height(x, z), z }, Math.random() * 7, this.show, { caliber: any(CALIBERS), shots: any([16, 25, 25, 100]) });
    item.owner = 'vecino';
    this.items.set(item.id, item);
    this.world.add(item.group);
    item.ignite();
  }

  /** Retos que dependen de lo encendido por el jugador. */
  private tally() {
    const mine = [...this.items.values()].filter((i) => i.owner === 'jugador');
    this.show.record('ocho', mine.filter((i) => i.state === 'active').length);
  }

  private started() {
    this.chain++;
    this.show.record('cadena', this.chain);
    this.visited.add(this.show.place.id);
    this.show.record('lugares', this.visited.size);
  }

  /** Lo encendido por el jugador; un globo que ya va por el cielo no cuenta, porque tarda mucho en perderse. */
  private get mine() {
    return [...this.items.values()].filter((i) => i.owner === 'jugador' && (i.state === 'fuse' || i.state === 'active') && !(i.type === 'cantoya' && i.group.position.y > 20));
  }
  /** También cuenta la mecha que va de uno a otro; si no, un sistema largo parecería terminado a la mitad. */
  get burning() {
    return this.mine.length > 0 || this.net.burning || [...this.items.values()].some((i) => i.owner === 'jugador' && i.shining > this.show.now);
  }

  /** Punto medio de lo que está encendido, para que las cámaras de la repetición sepan a dónde ir. */
  stage(): Vec | null {
    const all = this.mine.map((i) => i.focus ?? i.group.position);
    if (!all.length) return null;
    const x = all.reduce((s, p) => s + p.x, 0) / all.length, z = all.reduce((s, p) => s + p.z, 0) / all.length;
    return { x, y: this.show.place.height(x, z), z };
  }

  /** Algo del jugador que está en lo alto y conviene ver. */
  aloft(): Vec | null {
    const p = this.mine.find((i) => i.sky)?.sky;
    return p ? { x: p.x, y: p.y, z: p.z } : null;
  }

  /** Lo que los vecinos prefieren tener lejos. */
  threats(): (Threat & { y: number })[] {
    const out: (Threat & { y: number })[] = [];
    for (const i of this.items.values()) {
      if (i.state !== 'fuse' && i.state !== 'active') continue;
      // Los dulces ya no asustan a nadie, ni el globo que va por el cielo.
      if (i.extras.length || i.group.position.y > 3) continue;
      // La cortina asusta en todo su ancho, no solo al centro.
      if (i.type === 'puente') {
        for (let x = -POST_X.puente!; x <= POST_X.puente!; x += 5) {
          const p = i.world(x, 0, 0);
          out.push({ x: p.x, z: p.z, r: i.spec.scare, y: 5 });
        }
        continue;
      }
      const at = i.focus ?? i.group.position;
      // Quien la sostiene puede apuntar bajo: los de enfrente se quitan del camino.
      if (i === this.wielded) {
        const { body: b, gaze: g } = this.show, flat = Math.hypot(g.x, g.z);
        out.push({ x: b.x, z: b.z, r: i.spec.scare, y: b.y + 1.5 });
        if (g.y < 0.3) for (const d of [3, 6, 9.5, 13.5]) out.push({ x: b.x + (g.x / flat) * d, z: b.z + (g.z / flat) * d, r: 1.6 + d * 0.13, y: b.y + 1.5 });
        continue;
      }
      out.push({ x: at.x, z: at.z, r: i.spec.scare * i.size, y: i.type === 'castillo' ? 4 : i.type === 'castillon' ? 6 : i.type in POST_X || i.type === 'torito' ? 1.9 : 0.6 });
    }
    return out;
  }

  hold(on: boolean) {
    // Con una mecha enfrente enciende; si no, saluda.
    if (on && !this.target && !this.remote) this.neighbor()?.greet();
    this.holding = on;
    if (!on) this.held = 0;
  }

  link() {
    if (this.filming !== null || this.wielded) return;
    const t = this.target;
    if (!this.linkFrom) {
      if (t) this.linkFrom = t;
      else this.hud.toast('Acércate a un artículo para unir su mecha');
      return;
    }
    const from = this.linkFrom;
    if (!t || t === from) {
      this.linkFrom = null;
      return;
    }
    const a = from.tip(), b = t.tip();
    if (a.distanceTo(b) > LINK_MAX) return this.hud.toast('Quedan demasiado lejos');
    if (!this.tie(from, t)) this.hud.toast('Esas mechas ya están unidas');
    // Se sigue desde el último para encadenar varios sin repetir pasos.
    this.linkFrom = t;
  }

  /** Tiende una mecha entre los dos; false si ya la tenían. */
  private tie(from: Item, to: Item) {
    const curve = this.cordCurve(from.tip(), to.tip());
    const l = this.net.link(from.id, to.id, curve.getLength());
    if (!l) return false;
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, LINK_STEPS, 0.005, 5), this.cordMaterial);
    this.world.add(mesh);
    this.cords.set(l, { mesh, curve });
    return true;
  }

  removeTarget() {
    if (this.wielded) return this.lower();
    if (this.target) this.drop(this.target);
  }

  /** Lugares donde el jugador ya encendió algo; se guardan entre partidas. */
  get places() { return [...this.visited]; }
  set places(ids: string[]) { this.visited = new Set(ids); }

  clear() {
    this.show.timeline.clear();
    for (const i of [...this.items.values()]) this.drop(i);
    this.net.clear();
    this.hands.dropSparkler();
  }

  /** `over`: se retira porque ya terminó, no porque lo quitaran. */
  private drop(i: Item, over = false) {
    if (over) this.net.retire(i.id);
    else this.net.remove(i.id);
    i.dispose();
    this.items.delete(i.id);
    if (this.linkFrom === i) this.linkFrom = null;
    if (this.target === i) this.target = null;
    if (this.carried === i) this.carried = null;
    if (this.wielded === i) this.wielded = null;
  }

  /** Mecha tendida en el suelo, con un poco de curva para que no parezca una regla. */
  private cordCurve(a: THREE.Vector3, b: THREE.Vector3) {
    const side = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
    const pts = [a];
    const n = Math.max(3, Math.ceil(a.distanceTo(b) / 0.35));
    for (let i = 1; i < n; i++) {
      const p = a.clone().lerp(b, i / n).addScaledVector(side, Math.sin((i / n) * Math.PI * 3) * 0.05);
      p.y = this.show.place.height(p.x, p.z) + 0.012;
      pts.push(p);
    }
    pts.push(b);
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  }

  // --- Cada cuadro ---

  update(dt: number) {
    this.aim();
    this.light(dt);

    const reach = !this.remote && this.holding && this.target ? this.target.tip() : null;
    this.player.crouch = !!reach;
    if (this.remote) this.hands.hide();
    else this.hands.update(dt, reach, !!this.target, !!this.carried, this.wielded && { type: this.wielding!, kick: this.wielded.kick });
    if (this.wielded) {
      const { p, q } = this.hands.aiming();
      this.wielded.carry(p, q);
    }
    if (this.carried) {
      const { p, q } = this.hands.grip();
      this.carried.carry(p, q);
    }

    this.tend(dt);
    // Se acabó: la vacía se tira y las manos quedan libres.
    if (this.wielded?.state === 'spent') this.lower();

    if (this.carried && this.carried.state !== 'fuse') {
      this.carried.held = false;
      this.carried = null;
      this.hud.toast('¡Te ganó la mecha! Suéltalo antes');
    }
    this.player.extra = [...this.items.values()].flatMap((i) => {
      const { x, z } = i.group.position;
      if (i.rack !== null) return this.footprint(i.type, i.group.position, i.group.rotation.y, i.rack).map((p) => ({ x0: p.x - 0.16, x1: p.x + 0.16, z0: p.z - 0.16, z1: p.z + 0.16 }));
      // Las tortas chicas se brincan; las grandes ya no.
      const wide = (i.shots && i.shots >= 100 ? 0.2 : BULK[i.type] ?? 0) * i.size;
      if (wide) return [{ x0: x - wide, x1: x + wide, z0: z - wide, z1: z + wide }];
      const post = POST_X[i.type];
      if (!post) return [];
      return [-post, post].map((s) => {
        const p = i.world(s, 0, 0);
        return { x0: p.x - 0.06, x1: p.x + 0.06, z0: p.z - 0.06, z1: p.z + 0.06 };
      });
    });
    this.updateHint();
  }

  /** Lo encendido sigue su curso, haya o no alguien jugando. */
  tend(dt: number) {
    const { show } = this;
    for (const id of this.net.update(show.now)) if (this.items.get(id)?.ignite()) this.started();
    this.burnCords(dt);
    for (const i of [...this.items.values()]) {
      this.current = i;
      show.actor = i.owner;
      const was = i.state;
      if (!i.update(dt)) this.drop(i, true);
      else if (was === 'active' && i.state === 'idle') this.net.rearm(i.id);
    }
    this.current = null;
    show.actor = 'jugador';
    this.tally();
  }

  /** Decide a qué apunta el jugador: un artículo cercano o un lugar en el suelo. */
  private aim() {
    const eye = this.camera.position;
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    this.target = null;
    this.spot = null;
    let best = this.remote ? 0.93 : 0.8;
    for (const i of this.items.values()) {
      // Con las manos ocupadas no se enciende ni se coloca nada más.
      if (i.state !== 'idle' || this.wielded) continue;
      const tip = i.tip();
      if (!this.remote && Math.hypot(tip.x - this.player.pos.x, tip.z - this.player.pos.z) > REACH) continue;
      const dot = tip.sub(eye).normalize().dot(dir);
      if (dot > best) { best = dot; this.target = i; }
    }

    if (dir.y < -0.06 && !this.remote && !this.wielded && !HANDHELD.includes(this.selected)) {
      const far = Math.min((eye.y - 0.05) / -dir.y, 60);
      const flat = Math.hypot(dir.x, dir.z) * far;
      const k = far * Math.min(1, (PLACE_REACH + SPECS[this.selected].room * this.size) / Math.max(flat, 0.001));
      const p = eye.clone().addScaledVector(dir, k);
      p.y = this.show.place.height(p.x, p.z);
      const room = SPECS[this.selected].room * this.size;
      const m = Math.max(0.2, room);
      const spots = this.footprint(this.selected, p, this.player.yaw, this.rack);
      const free = !this.show.place.solids.some((b) => spots.some((s) => s.x > b.x0 - m && s.x < b.x1 + m && s.z > b.z0 - m && s.z < b.z1 + m));
      const clear = spots.every((s) => this.vacant(s.x, s.z, room));
      this.spot = { p, ok: free && clear, taken: !clear };
    }

    for (const [t, g] of this.ghosts) {
      g.visible = t === this.selected && !handOnly(t) && !this.stowed && this.filming === null && !!this.spot && !this.spot.taken && !this.target && !this.linkFrom;
      if (!g.visible) continue;
      g.position.copy(this.spot!.p);
      g.rotation.y = this.player.yaw;
      g.scale.setScalar(this.size);
      const m = this.spot!.ok ? this.ghostOk : this.ghostBad;
      g.traverse((o) => { if (o instanceof THREE.Mesh) o.material = m; });
    }

    this.marker.visible = !!this.target && !this.holding;
    if (this.target) {
      this.marker.position.copy(this.target.tip());
      this.marker.quaternion.copy(this.camera.quaternion);
      // De lejos crece, para que se siga viendo desde el dron.
      const size = Math.max(1, this.target.tip().distanceTo(eye) / 5);
      this.marker.scale.setScalar(size * (1 + 0.12 * Math.sin(this.show.now * 6)));
    }

    if (this.linkFrom && this.linkFrom.state !== 'idle') this.linkFrom = null;
    this.preview.visible = !!this.linkFrom;
    if (this.linkFrom) {
      const a = this.linkFrom.tip();
      const b = this.target && this.target !== this.linkFrom ? this.target.tip() : (this.spot?.p.clone() ?? this.player.pos.clone());
      b.y = Math.max(b.y, 0.03);
      this.preview.geometry.setFromPoints([a, b]);
    }
  }

  private light(dt: number) {
    if (!this.holding || !this.target) {
      this.held = 0;
      return;
    }
    if (this.held === 0) this.show.audio.play('click', this.target.tip(), { gain: 0.6, echo: 0.1 });
    this.held += dt;
    if (this.held < (this.hands.sparkling ? HOLD / 2 : HOLD)) return;
    this.held = 0;
    this.holding = false;
    if (!this.burning) this.before = this.layout();
    if (this.target.ignite()) {
      this.net.ignite(this.target.id, this.show.now);
      this.chain = 0;
      this.started();
    }
  }

  private burnCords(dt: number) {
    const alive = new Set(this.net.links);
    for (const [l, c] of this.cords) {
      if (!alive.has(l)) {
        c.mesh.removeFromParent();
        c.mesh.geometry.dispose();
        this.cords.delete(l);
        continue;
      }
      const p = this.net.progress(l, this.show.now);
      if (p.a === 0 && p.b === 0) continue;
      const from = Math.floor(p.a * LINK_STEPS), to = Math.ceil((1 - p.b) * LINK_STEPS);
      c.mesh.geometry.setDrawRange(from * 30, Math.max(0, to - from) * 30);
      if (p.a > 0) fuseSpit(this.show, c.curve.getPointAt(p.a), dt, 0.8);
      if (p.b > 0) fuseSpit(this.show, c.curve.getPointAt(1 - p.b), dt, 0.8);
    }
  }

  private updateHint() {
    const key = (k: string) => `<kbd>${k}</kbd>`;
    const t = this.target;
    if (this.remote) {
      return this.hud.hint(
        t ? `Mantén ${key('E')} para encender a distancia: ${t.name}`
          : `${THROWABLE.includes(this.selected) ? `${key('Clic')} suelta: ${SPECS[this.selected].name} · ` : ''}${key('Espacio')} sube · ${key('Q')} baja · ${key('P')} regresa`,
        this.held / HOLD,
      );
    }
    if (this.carried) return this.hud.hint(`Suelta ${key('F')} para aventarlo`);
    if (this.linkFrom) {
      return this.hud.hint(t && t !== this.linkFrom
        ? `${key('Clic derecho')} une las mechas`
        : `Camina hasta otro artículo y ${key('Clic derecho')} · suelta la mecha con ${key('Clic derecho')} al vacío`);
    }
    if (this.wielded && this.filming === null) return this.hud.hint(this.wielded.state === 'fuse' ? `Apunta con la vista: ya va a disparar · ${key('X')} la suelta` : this.wielded.note);
    if (this.filming !== null) return this.hud.hint(t ? `Mantén ${key('E')} para ${t.spec.electric ? 'que despeguen' : 'encender'}` : this.filming, this.held / HOLD);
    if (t) {
      return this.hud.hint(
        `Mantén ${key('E')} para ${t.spec.electric ? 'que despeguen' : `encender${t.cake || t.caliber || t.shots || t.rack !== null ? `: ${t.name}` : ''}`} · ${key('Clic derecho')} une su mecha · ${key('X')} lo quita`,
        this.held / HOLD,
      );
    }
    if (this.stowed) return this.hud.hint('');
    const who = this.neighbor();
    if (who) return this.hud.hint(`${key('E')} saluda a ${who.name}`);
    if (HANDHELD.includes(this.selected)) {
      return this.hud.hint(`${key('Clic')} sujeta y enciende: ${nameOf(this.selected, this.make(this.selected))}${this.selected === 'varita' ? ` · ${key('C')} cambia los tiros` : ''}`);
    }
    if (this.selected === 'bengala') {
      return this.hud.hint(this.hands.sparkling ? 'También enciende mechas: acércala a una' : `${key('Clic')} enciende la bengala`);
    }
    if (this.spot?.taken) return this.hud.hint('Acércate para encenderlo');
    const toss = THROWABLE.includes(this.selected) ? `Mantén ${key('F')} para encender y aventar` : '';
    const put = this.spot ? `${key('Clic')} coloca: ${nameOf(this.selected, this.make(this.selected))}` : '';
    const options: Partial<Record<ItemType, string>> = { bomba: 'el tamaño', bateria: 'los tubos', torta: 'los tiros' };
    const what = options[this.selected], size = what ? `${key('C')} cambia ${what}` : '';
    this.hud.hint([put, size, toss].filter(Boolean).join(' · '));
  }

  // --- Espectáculo de fondo para la portada ---

  private nextDemo = 0.6;
  demo() {
    const { show } = this;
    if (show.now < this.nextDemo) return;
    this.nextDemo = show.now + 0.9 + Math.random() * 1.5;
    const a = this.show.place.cover.yaw + Math.PI + (Math.random() - 0.5) * 0.95, d = 62 + Math.random() * 34;
    show.burst({ x: Math.sin(a) * d, y: 40 + Math.random() * 34, z: Math.cos(a) * d }, randomKind(), 0.8 + Math.random() * 0.3);
  }
}
