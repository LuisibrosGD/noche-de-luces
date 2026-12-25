import { reactionTo, type Threat } from './core/crowdRules';
import { Roamer, type Gait, type Pen } from './core/herd';
import type { Rng } from './core/random';
import { rnd } from './items/palette';
import type { Show } from './items/show';
import type { Vec } from './core/ballistics';
import { createAnimal, type AnimalFigure, type AnimalKind } from './world/animals';

const GAITS: Record<AnimalKind, Gait> = {
  vaca: { walk: 0.55, run: 3.2, margin: 1.1 }, caballo: { walk: 0.9, run: 5.6, margin: 1.1 }, gallina: { walk: 0.5, run: 2.6, margin: 0.2 },
};
const VOICE = { vaca: ['moo', 0.42, 22], caballo: ['neigh', 0.35, 26], gallina: ['cluck', 0.25, 9] } as const;

/** Vaca, caballo o gallina: pasta tranquila y corre un rato cuando algo truena cerca. */
export class Beast {
  readonly fig: AnimalFigure;
  private roam: Roamer;
  private stride = 0;
  private graze = 0;
  private phase = Math.random() * 9;
  private nextCall = rnd(6, 40);

  constructor(readonly kind: AnimalKind, x: number, z: number, pen: Pen, r: Rng) {
    this.fig = createAnimal(kind, r);
    this.roam = new Roamer(x, z, pen, GAITS[kind], r);
    this.fig.root.position.set(x, 0, z);
  }

  hear(show: Show, p: Vec, power: number) {
    const d = Math.hypot(p.x - this.roam.x, p.y - 1, p.z - this.roam.z);
    if (reactionTo(d * 0.7, power) !== 'susto') return;
    this.roam.startle(p);
    if (show.now > this.nextCall - 5 && Math.random() < 0.6) this.call(show);
  }

  private call(show: Show) {
    const [name, gain, reach] = VOICE[this.kind];
    this.nextCall = show.now + (this.kind === 'gallina' ? rnd(4, 18) : rnd(14, 50));
    show.audio.play(name, this.fig.root.position, { gain, reach, echo: 0.25 });
  }

  update(dt: number, show: Show, threats: Threat[]) {
    const { roam, fig, kind } = this, { now } = show;
    roam.update(dt, threats);
    if (this.nextCall < now - 60) this.nextCall = now + rnd(3, 30);
    if (now > this.nextCall) this.call(show);
    const hen = kind === 'gallina', scared = roam.fright > 0;
    // La gallina asustada aletea y brinca.
    const flap = hen && scared ? Math.abs(Math.sin(now * 11 + this.phase)) : 0;
    fig.root.position.set(roam.x, show.place.height(roam.x, roam.z) + flap * 0.22, roam.z);
    fig.root.rotation.y = roam.yaw;
    this.stride += roam.speed * dt * (hen ? 16 : kind === 'vaca' ? 3.6 : 3);
    const swing = Math.min(0.75, roam.speed * (hen ? 0.9 : 0.42));
    fig.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.stride + (hen ? i * Math.PI : i === 0 || i === 3 ? 0 : Math.PI)) * swing; });
    // Quieta, baja la cabeza a comer por ratos.
    const eat = roam.speed < 0.12 && !scared && Math.sin(now * 0.23 + this.phase) > -0.25 ? 1 : 0;
    this.graze += (eat - this.graze) * (1 - Math.exp(-dt * (scared ? 8 : 2)));
    const peck = hen ? Math.max(0, Math.sin(now * 7 + this.phase)) ** 3 * 0.5 : Math.sin(now * 3 + this.phase) * 0.05;
    fig.head.rotation.x = this.graze * ((hen ? 1.2 : kind === 'vaca' ? 0.95 : 1.5) + peck) - (scared ? 0.18 : 0);
    fig.tail.rotation.z = Math.sin(now * (scared ? 9 : 1.7) + this.phase) * (hen ? 0.1 : 0.35);
    fig.tail.rotation.x = scared && !hen ? 0.7 : 0;
    fig.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.05 + flap * 1.5); });
  }

  get pos() { return this.fig.root.position; }
}
