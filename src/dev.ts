/** Atajos para probar el juego desde la consola; solo existen en modo desarrollo. */
export function installDev(dev: any) {
  const key = (code: string, type: 'keydown' | 'keyup') => dispatchEvent(new KeyboardEvent(type, { code }));
  const step = (s: number) => { for (let i = 0; i < Math.round(s * 60); i++) dev.frame(1 / 60); };
  Object.assign(dev, {
    key, step,
    /** Coloca un artículo frente al jugador, lo enciende y congela la imagen tras `s` segundos. */
    shot(type: string, s: number, { back = 2, pitch = -0.2, x = 0.6 } = {}) {
      const g = dev.game;
      dev.setMode('play');
      g.clear();
      Object.assign(dev.player, { yaw: 0, pitch: -0.75 });
      dev.player.pos.set(x, 0, 10);
      g.selected = type;
      step(0.2);
      g.place();
      step(0.6);
      const out: Record<string, unknown> = { target: !!g.target };
      key('KeyE', 'keydown');
      step(0.7);
      key('KeyE', 'keyup');
      out.state = [...g.items.values()].map((i: any) => i.state);
      dev.player.pos.z += back;
      dev.player.pitch = pitch;
      step(s);
      dev.setMode('pause');
      document.getElementById('menu')!.hidden = true;
      document.getElementById('hud')!.hidden = false;
      return { ...out, after: [...g.items.values()].map((i: any) => i.state) };
    },
  });
  Object.assign(window, { dev });
}
