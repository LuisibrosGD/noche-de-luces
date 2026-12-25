import * as THREE from 'three';
import { Flight } from './core/flight';
import { seeded } from './core/random';
import type { Show } from './items/show';
import type { Player } from './player';
import { createPerson, type Look } from './world/people';

/** Hasta dónde se aleja del jugador y qué tan alto sube, en metros. */
const REACH = 95;
const CEILING = 150;

/** Cómo se ve el jugador desde fuera. */
export const PILOT: Look = { skin: '#a8714c', hair: '#15100e', top: '#26364a', low: '#34446a', skirt: false, style: 'corto', hat: 'gorra' };

/** Dron con cámara: se vuela con las mismas teclas de caminar mientras el jugador se queda parado abajo. */
export class Drone {
  flying = false;
  yaw = 0;
  pitch = 0;
  private flight = new Flight();
  private roll = 0;
  /** El jugador visto desde arriba, con el control en las manos. */
  private pilot = createPerson(seeded(9), false, 1, PILOT);

  constructor(private camera: THREE.PerspectiveCamera, private player: Player, private show: Show, scene: THREE.Scene) {
    const remote = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.11), new THREE.MeshStandardMaterial({ color: 0x1a1c22 }));
    remote.position.set(0, 1.16, 0.33);
    this.pilot.body.add(remote);
    for (const a of this.pilot.arms) {
      a.shoulder.rotation.set(-0.45, 0, -a.side * 0.12);
      a.elbow.rotation.set(-1.05, 0, -a.side * 0.35);
    }
    this.pilot.root.visible = false;
    scene.add(this.pilot.root);
  }

  /** Metros sobre donde está parado el jugador. */
  get height() { return Math.max(0, this.flight.p.y - this.show.body.y); }

  get velocity() { return this.flight.v; }

  takeOff() {
    if (this.flying) return;
    this.flying = true;
    this.yaw = this.player.yaw;
    this.pitch = this.player.pitch;
    this.flight.start(this.camera.position);
    const { root, head } = this.pilot;
    root.position.copy(this.show.body);
    root.rotation.y = this.player.yaw + Math.PI;
    head.rotation.x = -0.5;
    root.visible = true;
    this.showTown(true);
  }

  land() {
    if (!this.flying) return;
    this.flying = false;
    this.pilot.root.visible = false;
    this.showTown(false);
  }

  private showTown(on: boolean) {
    const { town } = this.show.place;
    if (town) town.group.visible = on;
  }

  look(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = Math.max(-1.55, Math.min(1.52, this.pitch - dy));
  }

  update(dt: number) {
    const { player, show, camera, flight } = this;
    const k = (...c: string[]) => (player.pressed(...c) ? 1 : 0);
    const stick = {
      ahead: k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), side: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
      lift: k('Space') - k('KeyQ'), fast: !!k('ShiftLeft', 'ShiftRight'),
    };
    const { x, y, z } = show.body;
    const floor = show.place.height(flight.p.x, flight.p.z);
    // Más allá de la orilla de la azotea puede bajar por fuera del edificio.
    const deck = show.world.deck;
    const outside = deck && (flight.p.x < deck.x0 || flight.p.x > deck.x1 || flight.p.z < deck.z0 || flight.p.z > deck.z1);
    flight.step(dt, stick, this.yaw, this.pitch, { x, z, reach: REACH, floor: outside ? -12 : floor, ceiling: y + CEILING }, (a, b) => show.world.hit(a, b) ?? show.place.town?.walls.hit(a, b) ?? null);
    camera.position.set(flight.p.x, flight.p.y, flight.p.z);
    // Se ladea al ir de costado, como uno de verdad.
    this.roll += (-stick.side * 0.07 - this.roll) * (1 - Math.exp(-dt * 4));
    camera.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
  }
}
