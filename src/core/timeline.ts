/** Agenda de sucesos en tiempo de juego: se detiene sola cuando el juego está en pausa. */
export class Timeline {
  private queue: { t: number; run: () => void }[] = [];

  at(t: number, run: () => void) {
    let i = this.queue.length;
    while (i > 0 && this.queue[i - 1].t > t) i--;
    this.queue.splice(i, 0, { t, run });
  }

  update(now: number) {
    while (this.queue.length && this.queue[0].t <= now) this.queue.shift()!.run();
  }

  clear() {
    this.queue = [];
  }
}
