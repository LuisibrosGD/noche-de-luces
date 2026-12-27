import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Crowd } from './crowd';
import { Audio } from './engine/audio';
import { Lights } from './engine/lights';
import { Smoke } from './engine/smoke';
import { Sparks } from './engine/sparks';
import { Drone } from './drone';
import { Game } from './game';
import { Show } from './items/show';
import { Relax } from './relax';
import { Replay } from './replay';
import { Phone } from './phone';
import { Player } from './player';
import { isTuya, Picker, TUYAS, type ItemType } from './core/catalog';
import { readCake, STARTERS } from './core/cake';
import { readRack } from './core/battery';
import { readCaliber } from './core/shells';
import { readTorta } from './core/torta';
import { readVarita } from './core/varita';
import type { Vec } from './core/ballistics';
import { flings, swept } from './core/crowdRules';
import { fling } from './fling';
import { autoCues, decodePlan, type Plan } from './core/plan';
import { CakesPanel } from './panels/cakes';
import { Sheets, type SheetId } from './panels/dom';
import { Camcorder, canFilm, FilmPanel, type Format } from './panels/film';
import { MusicPanel } from './panels/music';
import { codeInAddress, readSaved, SharePanel } from './panels/share';
import { Showtime } from './showtime';
import { THROWABLE } from './items/models';
import { Ui } from './ui';
import { createSky } from './world/sky';
import { NewYear } from './newYear';
import { Challenges } from './core/challenges';
import { PLACES } from './world/places';
import type { Place, PlaceId } from './world/place';
import { Daylight, HOURS, type HourId } from './world/hour';
import { Weather, WEATHERS, type WeatherId } from './world/weather';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ui = new Ui();

function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.04, 400);
  scene.add(camera);

  const sparks = new Sparks();
  const smoke = new Smoke();
  const lights = new Lights(smoke, () => { renderer.shadowMap.needsUpdate = true; });
  const audio = new Audio();
  let mode: 'cover' | 'play' | 'pause' | 'replay' | 'relax' = 'cover';
  const sky = createSky();
  const show = new Show(sparks, smoke, lights, audio);
  const weather = new Weather(audio, smoke);
  const daylight = new Daylight(sky.uniforms, smoke, sparks);
  scene.fog = daylight.fog;
  scene.add(sky.mesh, weather.group, lights.group, smoke.mesh, sparks.mesh);

  const player = new Player(camera);
  player.onStep = (p) => {
    const snowy = weather.snow > 0.5;
    audio.play(snowy ? 'crunch' : 'step', { x: p.x, y: 0, z: p.z }, { gain: snowy ? 0.34 : 0.16, echo: 0.05 });
  };
  player.onLand = (p) => audio.play('step', { x: p.x, y: 0, z: p.z }, { gain: 0.42, rate: 0.8, echo: 0.08 });
  show.onBlast = (shake, ringing) => {
    player.addShake(shake);
    audio.ring(ringing);
  };
  const crowd = new Crowd(scene, show);
  weather.walkers = function* () {
    // En la repetición el suelo ya tiene las huellas que tenía.
    if (mode === 'replay') return;
    if (mode === 'play' && !player.flying) yield [player, { x: player.pos.x, z: player.pos.z, size: 1 }];
    yield* crowd.walkers();
  };
  player.onCrash = (p) => {
    const q = { x: p.x, y: player.ground + 0.1, z: p.z };
    audio.play('step', q, { gain: 0.9, rate: 0.6, echo: 0.1 });
    show.puffs(q, 6, { spread: 0.45, speed: 0.8, size: 0.14, grow: 0.3, alpha: 0.09, life: 1.6 });
  };
  /** El jugador también vuela, pero solo con lo que truena pegado a él. */
  const sweep = (p: Vec, close: (distance: number) => boolean) => {
    if (mode !== 'play' || drone.flying || !ui.flights.checked || !player.rested) return;
    const feet = { x: player.pos.x, y: player.ground, z: player.pos.z };
    if (!close(Math.hypot(p.x - feet.x, p.y - feet.y - 0.9, p.z - feet.z))) return;
    const t = fling(show, feet, p, [...crowd.walkers()].map(([, { x, z }]) => ({ x, z, r: 0.9 })));
    if (!t) return;
    player.hurl(t);
    crowd.tease(t.time);
  };
  show.onNoise.push((p, power) => sweep(p, (d) => flings(d, power)));
  show.onGust.push((p, reach) => sweep(p, (d) => swept(d, reach)));
  const game = new Game(scene, camera, show, player, ui);
  crowd.lend = (type, x, z) => game.lend(type, x, z);
  crowd.vacant = (x, z, room) => game.vacant(x, z, room);
  game.neighbor = () => {
    const n = crowd.facing();
    return n && { name: n.who.name, greet: () => crowd.greet(n) };
  };
  const drone = new Drone(camera, player, show, scene);
  const land = () => {
    drone.land();
    game.remote = false;
    ui.drone(null);
  };
  game.momentum = () => drone.velocity;
  const newYear = new NewYear(show, crowd, game, ui);

  const replay = new Replay(scene, camera, show, game, crowd, player);
  const relax = new Relax(camera, show, player);
  const camcorder = new Camcorder();
  const phone = new Phone(renderer, scene, camera);
  const film = new FilmPanel(() => (replay.take.ready ? replay.take.to - replay.take.from : 0));
  const showtime = new Showtime(game, audio);
  showtime.onEnd = () => ui.toast('Fin del show. V lo repite, M lo vuelve a armar');

  // --- Lugares ---
  const built = new Map<PlaceId, Place>();
  let place!: Place;
  const enter = (id: PlaceId) => {
    land();
    showtime.stop();
    replay.clear();
    // Lo que se encendió en otro lugar no cabría igual aquí.
    game.before = null;
    if (place) {
      place.leave?.();
      game.clear();
      newYear.stop();
      scene.remove(place.group);
      // Adelanta el reloj para que las chispas y el humo del lugar anterior ya se hayan apagado.
      show.now += 40;
    }
    let next = built.get(id);
    if (!next) built.set(id, (next = PLACES[id].create()));
    place = next;
    scene.add(place.group);
    sky.uniforms.uShore.value = place.sea === null ? 0 : 1;
    sky.uniforms.uHills.value = place.hills ? 1 : 0;
    daylight.set(daylight.kind, place);
    show.enter(place);
    player.enter(place);
    weather.enter(place);
    crowd.enter();
    game.furnish();
    renderer.shadowMap.needsUpdate = true;
    ui.markPlace(id);
  };

  // --- Imagen ---
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.7, 0.85));
  composer.addPass(new OutputPass());
  const STEPS = [1.5, 1.15, 0.85, 0.65];
  let step = 0;
  /** Medida del video mientras se graba: no depende de la ventana ni de la calidad automática. */
  let format: Format | null = null;
  const resize = () => {
    const ratio = format ? 1 : Math.min(devicePixelRatio, STEPS[step]), w = format?.w ?? innerWidth, h = format?.h ?? innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    weather.resize(w * ratio, h * ratio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  // --- Preferencias ---
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem('noche-de-luces') ?? '{}'); } catch { return {}; }
  })();
  /** Primera vez en este navegador: aún no sabe cómo moverse. */
  let rookie = !Object.keys(saved ?? {}).length;
  ui.volume.value = String(saved.volume ?? 0.8);
  ui.sense.value = String(saved.sense ?? 1);
  ui.hosts.checked = saved.hosts ?? true;
  // A quien pidió menos movimiento en su sistema no se le mueve la cámara así, salvo que lo active.
  ui.flights.checked = saved.flights ?? !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const goals = new Challenges(Array.isArray(saved.goals) ? saved.goals : []);
  game.places = Array.isArray(saved.places) ? saved.places : [];
  game.cakes = STARTERS.map((c, i) => readCake(Array.isArray(saved.cakes) ? saved.cakes[i] : null, c));
  ui.nameCakes(game.cakes);
  game.caliber = readCaliber(saved.caliber);
  ui.nameBomb(game.caliber);
  game.rack = readRack(saved.rack);
  ui.nameRack(game.rack);
  game.shots = readTorta(saved.shots);
  ui.nameTorta(game.shots);
  game.wand = readVarita(saved.wand);
  ui.nameWand(game.wand);
  film.quality = saved.quality === 1080 ? 1080 : 720;
  phone.wide = saved.wide === true;
  const shows = readSaved(saved.shows);
  ui.goals(goals);
  enter(saved.place in PLACES ? saved.place : 'calle');
  weather.set(saved.weather in WEATHERS ? saved.weather : 'despejado', true);
  daylight.set(saved.hour in HOURS ? saved.hour : 'noche', place);
  ui.markHour(daylight.kind);
  ui.markWeather(weather.kind);
  const applySettings = () => {
    audio.setVolume(+ui.volume.value);
    crowd.lighting = ui.hosts.checked;
    try {
      localStorage.setItem('noche-de-luces', JSON.stringify({
        volume: +ui.volume.value, sense: +ui.sense.value, hosts: ui.hosts.checked, flights: ui.flights.checked,
        place: place.id, weather: weather.kind, hour: daylight.kind, goals: goals.list, places: game.places, cakes: game.cakes, caliber: game.caliber, rack: game.rack, shots: game.shots, wand: game.wand, shows, quality: film.quality, wide: phone.wide,
      }));
    } catch { /* sin almacenamiento, solo no se recuerda */ }
  };
  ui.volume.oninput = ui.sense.oninput = ui.hosts.onchange = ui.flights.onchange = applySettings;
  film.onQuality = applySettings;
  applySettings();
  ui.onPlace = (id) => {
    dropGift();
    enter(id as PlaceId);
    if (mode === 'pause') player.update(0, show.now);
    applySettings();
  };
  ui.onWeather = (id) => {
    weather.set(id as WeatherId);
    applySettings();
  };
  ui.onHour = (id) => {
    daylight.set(id as HourId, place);
    applySettings();
  };
  let toured = game.places.length;
  show.onRecord = (id, value) => {
    const won = goals.report(id, value);
    if (won) {
      ui.goals(goals);
      ui.toast(`Reto cumplido: ${won.title}`);
      audio.play('bell', { x: show.eye.x, y: show.eye.y + 2, z: show.eye.z }, { gain: 0.35, rate: 3, echo: 0.3 });
    }
    if (won || toured !== game.places.length) {
      toured = game.places.length;
      applySettings();
    }
  };

  // --- Entrar, pausar y controles ---
  // Si el navegador no deja capturar el mouse, se mira arrastrando.
  let drag = false;
  let down: { x: number; y: number; moved: boolean } | null = null;

  const picker = new Picker('cohete');
  const pick = (t: ItemType) => {
    game.selected = t;
    ui.select(t);
  };
  pick(picker.selected);
  const stow = (on: boolean) => {
    game.stowed = on;
    ui.stow(on);
  };

  ui.showMenu(true, false);

  // --- Hojas del menú ---
  const sheets = new Sheets();
  /** Se abrió desde el juego con una tecla, así que al cerrarla se sigue jugando. */
  let fromGame = false;
  const openSheet = (id: SheetId) => {
    fromGame = mode === 'play';
    pause();
    if (document.pointerLockElement) document.exitPointerLock();
    sheets.open(id);
  };
  sheets.onLeave = () => { if (fromGame) ui.play.click(); };
  document.querySelectorAll<HTMLButtonElement>('[data-sheet]').forEach((b) => { b.onclick = () => openSheet(b.dataset.sheet as SheetId); });

  const cakes = new CakesPanel(game.cakes, () => {
    ui.nameCakes(game.cakes);
    applySettings();
  });
  sheets.onOpen.cakes = () => cakes.enter(isTuya(picker.selected) ? TUYAS.indexOf(picker.selected) : undefined);
  sheets.onClose.cakes = () => cakes.leave();

  const music = new MusicPanel(game, showtime, () => +ui.volume.value);
  sheets.onOpen.music = () => {
    // Programar uno nuevo mientras corre otro solo confundiría.
    showtime.stop();
    music.enter();
  };
  sheets.onClose.music = () => music.leave();
  music.onRearm = () => { if (game.before) game.load(game.before); };
  const begin = async () => {
    ui.play.click();
    await audio.wake();
    if (mode === 'play' && !showtime.start()) ui.toast('Nada tiene horario: ponlo con M');
  };
  music.onStart = () => {
    sheets.close();
    void begin();
  };

  /** Pone un show guardado o recibido en su lugar, a su hora y con su clima. */
  const arrangeShow = (p: Plan) => {
    enter(Object.hasOwn(PLACES, p.place) ? (p.place as PlaceId) : place.id);
    if (Object.hasOwn(HOURS, p.hour)) daylight.set(p.hour as HourId, place);
    if (Object.hasOwn(WEATHERS, p.weather)) weather.set(p.weather as WeatherId, true);
    ui.markHour(daylight.kind);
    ui.markWeather(weather.kind);
    game.load(p);
    const { x, z, yaw, pitch } = p.view;
    if (!place.solids.some((b) => x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3)) player.pos.set(x, 0, z);
    player.yaw = yaw;
    player.pitch = pitch;
  };
  let showName = 'Mi show';
  const share = new SharePanel(shows, () => {
    const past = game.over && !!game.before, layout = past ? game.before : game.layout();
    if (!layout?.items.length) return null;
    const { pos, yaw, pitch } = player;
    return {
      past, plan: {
        name: showName, place: place.id, hour: daylight.kind, weather: weather.kind, view: { x: pos.x, z: pos.z, yaw, pitch }, ...layout,
        song: layout.items.some((i) => i.cue !== null) ? (showtime.song?.name.slice(0, 60) ?? '') : '',
      },
    };
  }, applySettings);
  sheets.onOpen.share = () => share.enter();
  share.onLoad = (p) => {
    dropGift();
    showName = p.name;
    arrangeShow(p);
    sheets.close();
    ui.play.click();
    ui.toast(p.items.some((i) => i.cue !== null) ? `«${p.name}» está armado: M lo empieza` : `«${p.name}» está armado`);
  };

  /** Show que llegó por enlace y espera a que se pulse «Ver el show». */
  let gift: Plan | null = null;
  const dropGift = () => {
    if (!gift) return;
    gift = null;
    ui.gift(null);
  };
  const code = codeInAddress();
  if (code) void decodePlan(code).then((p) => {
    if (!p) {
      document.getElementById('lead')!.textContent = 'Ese enlace llegó incompleto. Pide que te lo manden otra vez.';
      return;
    }
    if (mode !== 'cover') return;
    gift = autoCues(p);
    showName = p.name;
    arrangeShow(gift);
    ui.gift(`Te mandaron un show: «${p.name}».${p.song ? ` Va con la canción «${p.song}»: si la tienes, ponla en «Crea tu show».` : ''}`);
  });
  // Pegar otro enlace en la misma pestaña no recarga la página por sí solo.
  addEventListener('hashchange', () => { if (codeInAddress()) location.reload(); });

  // --- Video ---
  let footage: Blob[] = [];
  sheets.onOpen.film = () => film.enter();
  sheets.onClose.film = () => film.leave();
  film.onRecord = async (size, seconds) => {
    sheets.close();
    await audio.wake();
    if (!replay.take.ready) return;
    land();
    format = size;
    canvas.classList.add('film');
    // Vertical es angosto: con la lente normal, los estallidos se saldrían por los lados.
    replay.widen = size.h > size.w ? 1.32 : 1;
    resize();
    mode = 'replay';
    ui.showMenu(false, false);
    replay.start(seconds ? replay.highlight(seconds) : undefined);
    footage = camcorder.start(canvas, audio.tap(), size.quality);
  };
  /** Cierra la grabación. A medias no sirve, así que solo se entrega si llegó al final. */
  const wrap = async (whole: boolean) => {
    const { pace } = camcorder, quality = format!.quality;
    format = null;
    canvas.classList.remove('film');
    replay.widen = 1;
    resize();
    mode = 'pause';
    ui.showMenu(true, true);
    sheets.open('film');
    const video = await camcorder.stop(footage);
    audio.pause(true);
    footage = [];
    if (whole) film.result(video, pace, quality);
    else film.message('Se canceló el video. Puedes grabarlo otra vez.');
  };

  // --- Celular ---
  const PHONE_HELP = '<kbd>Clic</kbd> graba · <kbd>Rueda</kbd> acerca · <kbd>Clic derecho</kbd> gira · <kbd>G</kbd> guarda el celular';
  /** Para la toma, si la hay, y guarda el video. */
  const keep = async () => {
    const wait = phone.stop();
    if (!wait) return;
    audio.play('beep', show.eye, { gain: 0.3, rate: 0.75, echo: 0 });
    const { video, pace, quality } = await wait;
    ui.kept(film.result(video, pace, quality));
  };
  /** Guarda el celular, y antes el video si estaba grabando. `now`: porque se deja de estar en los ojos del jugador. */
  const pocket = (now = false) => {
    if (!phone.out) return;
    void keep();
    phone.putAway(now);
    game.filming = null;
    ui.phone(false);
  };
  const pullOut = () => {
    if (drone.flying) return ui.toast('Primero regresa el dron con P');
    if (!canFilm()) return ui.toast('Este navegador no puede grabar video. Prueba con Chrome o Edge');
    if (game.wielding === 'bazuca') return ui.toast('La bazuca ocupa las dos manos. Con X la sueltas');
    game.freeHand();
    phone.quality = film.quality;
    phone.take();
    game.filming = PHONE_HELP;
    ui.phone(true);
  };
  const shutter = () => {
    if (phone.filming) return void keep();
    phone.quality = film.quality;
    phone.record();
    audio.play('beep', show.eye, { gain: 0.3, echo: 0 });
  };
  const rotate = () => {
    if (!phone.turn()) return ui.toast('Gíralo antes de grabar o al terminar');
    applySettings();
  };
  phone.sound = () => audio.mic();
  phone.onFull = () => void keep();

  let everLocked = false;
  const capture = async (retry = true) => {
    try {
      await canvas.requestPointerLock();
    } catch {
      drag = true;
      // Tras pulsar Esc, el navegador niega la captura durante poco más de un segundo.
      if (everLocked && retry) setTimeout(() => { if (mode === 'play') void capture(false); }, 1400);
    }
  };
  ui.play.onclick = () => {
    audio.start();
    audio.pause(false);
    if (mode === 'cover') {
      show.timeline.clear();
      player.pitch = -0.12;
    }
    mode = 'play';
    ui.showMenu(false, false);
    ui.play.blur();
    void capture();
    if (rookie) ui.toast('Camina con W A S D y mira con el mouse. Esc abre el menú, con todos los controles');
    rookie = false;
    if (!gift) return;
    const { pitch } = gift.view;
    dropGift();
    player.pitch = pitch;
    void audio.wake().then(() => { if (mode === 'play') showtime.start(); });
  };
  ui.midnight.onclick = () => {
    ui.play.click();
    newYear.rehearse();
  };
  const pause = () => {
    if (mode !== 'play') return;
    // En pausa se detiene el sonido: la toma se cierra aquí para no perderla.
    void keep();
    mode = 'pause';
    player.releaseKeys();
    game.hold(false);
    game.release();
    audio.pause(true);
    ui.showMenu(true, true);
  };
  const watch = () => {
    if (!replay.take.ready) return ui.toast('Enciende algo: aquí se repite tu show');
    player.releaseKeys();
    game.hold(false);
    game.release();
    pocket(true);
    land();
    mode = 'replay';
    replay.start();
  };
  const back = (whole = false) => {
    if (mode !== 'replay') return;
    replay.stop();
    ui.replay(null);
    if (camcorder.running) return void wrap(whole);
    mode = 'play';
  };

  // --- Modo relajado ---
  /** Mantiene prendida la pantalla: nadie toca nada en horas. */
  let awake: WakeLockSentinel | null = null;
  const stayAwake = async () => {
    try {
      const lock = await navigator.wakeLock?.request('screen');
      if (mode === 'relax') awake = lock ?? null;
      else void lock?.release();
    } catch { /* sin permiso o sin batería: la pantalla se apaga cuando le toque */ }
  };
  const sit = () => {
    if (mode === 'relax' || mode === 'replay') return;
    sheets.close();
    // Lo que faltaba por abrir en la portada ya no viene al caso.
    if (mode === 'cover') show.timeline.clear();
    player.releaseKeys();
    game.hold(false);
    game.release();
    pocket(true);
    land();
    game.lower();
    showtime.stop();
    player.steady();
    game.tools.visible = camera.visible = false;
    mode = 'relax';
    if (document.pointerLockElement) document.exitPointerLock();
    audio.start();
    audio.pause(false);
    ui.showMenu(false, false);
    ui.relax(true);
    ui.toast('Esc o un clic para levantarte');
    relax.start();
    void stayAwake();
    // Si no se puede, se ve igual dentro de la ventana.
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const rise = () => {
    if (mode !== 'relax') return;
    relax.stop();
    mode = 'pause';
    game.tools.visible = camera.visible = true;
    audio.pause(true);
    void awake?.release();
    awake = null;
    ui.relax(false);
    ui.showMenu(true, true);
    if (document.fullscreenElement) void document.exitFullscreen();
  };
  ui.sit.onclick = sit;
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) rise(); });
  document.addEventListener('visibilitychange', () => {
    if (mode !== 'relax') return;
    audio.pause(document.hidden);
    // El navegador la suelta al esconder la pestaña.
    if (!document.hidden) void stayAwake();
  });

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) {
      everLocked = true;
      drag = false;
      down = null;
    } else if (!drag) {
      back();
      pause();
    }
  });
  addEventListener('blur', () => { player.releaseKeys(); game.hold(false); game.release(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { back(); pause(); } });

  addEventListener('keydown', (e) => {
    if (sheets.current) {
      if (e.code === 'Escape') sheets.close();
      return;
    }
    if (mode === 'relax') {
      if (/^(Escape|KeyZ|Enter|Space)$/.test(e.code) && !e.repeat) {
        e.preventDefault();
        rise();
      }
      return;
    }
    if (mode === 'replay' && !e.repeat) {
      if (/^(KeyV|Escape)$/.test(e.code)) back();
      else if (e.code === 'KeyG' && !camcorder.running) {
        back();
        openSheet('film');
      }
      else if (/^(Space|Enter|Tab)$/.test(e.code)) {
        e.preventDefault();
        replay.next();
      }
      return;
    }
    if (mode !== 'play') return;
    if (e.code === 'Escape') {
      document.exitPointerLock();
      return pause();
    }
    if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyE') game.hold(true);
    else if (e.code === 'KeyP') {
      if (drone.flying) land();
      else {
        pocket(true);
        game.release();
        game.lower();
        game.hands.dropSparkler();
        player.releaseKeys();
        player.steady();
        drone.takeOff();
        game.remote = true;
        // Arriba solo sirve lo que se deja caer.
        if (!THROWABLE.includes(picker.selected)) pick(picker.choose('paloma'));
        crowd.spotDrone();
      }
    }
    else if (drone.flying && /^(Space|KeyQ)$/.test(e.code)) player.key(e.code, true);
    else if (e.code === 'Space') player.jump();
    else if (e.code === 'KeyF') { if (drone.flying) game.place(); else game.grab(); }
    else if (e.code === 'KeyQ') game.link();
    else if (e.code === 'KeyV') watch();
    else if (e.code === 'KeyG') { if (phone.out) pocket(); else pullOut(); }
    else if (e.code === 'KeyH' && !drone.flying && !phone.out) {
      stow(!game.stowed);
      ui.toast(game.stowed ? 'Vista libre. Con H vuelves a sacar la pirotecnia' : 'Listo para colocar');
    }
    else if (e.code === 'KeyZ') sit();
    else if (e.code === 'KeyB') openSheet('cakes');
    else if (e.code === 'KeyM') openSheet('music');
    else if (e.code === 'KeyT') ui.toggleGoals();
    else if (e.code === 'KeyC') {
      if (phone.out || (game.stowed && !drone.flying) || !game.resize(e.shiftKey ? -1 : 1)) return;
      ui.nameBomb(game.caliber);
      ui.nameRack(game.rack);
      ui.nameTorta(game.shots);
      ui.nameWand(game.wand);
      applySettings();
    }
    else if (e.code === 'KeyX') game.removeTarget();
    else if (e.code === 'KeyR' && !e.ctrlKey) {
      showtime.stop();
      game.clear();
      crowd.hush();
    }
    // Con el celular en la mano no se elige pirotecnia: una tecla de más echaría a perder la toma.
    else if (phone.out && /^(Tab|Digit\d|Numpad\d)$/.test(e.code)) return;
    else if (e.code === 'Tab') {
      stow(false);
      pick(picker.turn(e.shiftKey ? -1 : 1));
    }
    else {
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      if (n) {
        stow(false);
        pick(picker.number(+n));
      } else player.key(e.code, true);
    }
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'KeyE') game.hold(false);
    if (e.code === 'KeyF') game.release();
    player.key(e.code, false);
  });
  addEventListener('wheel', (e) => {
    // Guardada no se ve qué se elige, y la rueda se mueve sin querer.
    if (mode === 'play' && phone.out) return phone.turnZoom(-Math.sign(e.deltaY));
    if (mode === 'play' && e.deltaY && (!game.stowed || drone.flying)) pick(picker.step(Math.sign(e.deltaY)));
  }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const tap = () => { if (phone.out) shutter(); else game.place(); };
  canvas.addEventListener('mousedown', (e) => {
    if (mode === 'replay') return replay.next();
    if (mode === 'relax') return rise();
    if (mode !== 'play') return;
    if (e.button === 2) return phone.out ? rotate() : game.link();
    if (e.button !== 0) return;
    if (drag) down = { x: e.clientX, y: e.clientY, moved: false };
    else tap();
  });
  addEventListener('mouseup', (e) => {
    if (drag && e.button === 0 && down && !down.moved && mode === 'play') tap();
    down = null;
  });
  addEventListener('mousemove', (e) => {
    if (mode !== 'play') return;
    const s = +ui.sense.value * 0.0021;
    if (document.pointerLockElement === canvas) (drone.flying ? drone : player).look(e.movementX * s, e.movementY * s);
    else if (drag && down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) down.moved = true;
      if (down.moved) (drone.flying ? drone : player).look(e.movementX * s * 1.6, e.movementY * s * 1.6);
    }
  });

  // --- Bucle ---
  /** Cuántas veces más se recuerda la tecla de la repetición; después ya se sabe. */
  let reminders = 3;
  const forward = new THREE.Vector3();
  const up = new THREE.Vector3();
  /** Lo que se calcula en puntos de la imagen depende de con qué lente se dibuja y de qué tamaño. */
  const focus = (eye: THREE.PerspectiveCamera, w: number, h: number, now: number) => {
    const scale = (eye.projectionMatrix.elements[5] * h) / 2;
    place.update(now, scale);
    weather.focus(scale);
    sparks.update(now, eye, w, h);
  };
  /** Lo que ve el celular; se dibuja antes que la vista del jugador, que lo lleva en su pantalla. */
  const shoot = (dt: number) => {
    const { w, h } = phone.aim(), { lens } = phone, tools = game.tools.visible, unmute = crowd.mute();
    game.tools.visible = false;
    focus(lens, w, h, show.now);
    // Al reflejo del jugador le faltarían las orillas de una lente tan abierta.
    if (lens.fov > camera.fov && weather.reflecting) {
      camera.visible = false;
      weather.reflect(renderer, scene, lens);
      camera.visible = true;
    }
    phone.shoot(dt);
    unmute();
    game.tools.visible = tools;
    focus(camera, renderer.domElement.width, renderer.domElement.height, show.now);
  };
  /** Cielo, clima, luces y chispas en el instante `now`, que en la repetición no es el del juego. */
  const scenery = (dt: number, now: number) => {
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    audio.listen(camera.position, forward, up);
    lights.update(now, camera.position);
    // Como el ojo: se cierra rápido ante mucha luz y se abre despacio.
    const exposure = 1.15 / (1 + Math.min(6, Math.max(0, lights.glare - 2.4)) * 0.24);
    const pace = exposure < renderer.toneMappingExposure ? 9 : 1.6;
    renderer.toneMappingExposure += (exposure - renderer.toneMappingExposure) * (1 - Math.exp(-dt * pace));
    sky.uniforms.uTime.value = now;
    sky.uniforms.uCloud.value = weather.overcast;
    sky.uniforms.uGlow.value.copy(lights.skyGlow);
    sky.uniforms.uGlowDir.value.copy(lights.skyDir);
    daylight.update(weather.snow, lights.skyGlow);
    smoke.update(now);
    focus(camera, renderer.domElement.width, renderer.domElement.height, now);
  };
  /** Un paso del juego; con `draw` en false solo avanza, para alcanzar a la música sin pintar de más. */
  const frame = (dt: number, draw = true) => {
    if (mode === 'replay') {
      const t = replay.update(dt);
      if (t === null) back(true);
      else {
        ui.replay(replay.label, replay.progress, camcorder.running);
        weather.update(dt, t, camera.position, lights.skyGlow);
        scenery(dt, t);
      }
    } else if (mode !== 'pause') {
      show.now += dt;
      if (mode === 'cover') {
        const c = place.cover;
        camera.position.set(c.x, c.y, c.z);
        camera.rotation.set(c.pitch + Math.sin(show.now * 0.13) * 0.02, c.yaw + Math.sin(show.now * 0.09) * 0.05, 0, 'YXZ');
        game.demo();
      } else if (mode === 'relax') relax.update(dt, newYear.celebrating);
      else if (drone.flying) {
        drone.update(dt);
        ui.drone(drone.height);
      } else player.update(dt, show.now);
      camera.updateMatrixWorld();
      show.eye.copy(camera.position);
      if (mode === 'cover') show.body.copy(camera.position);
      else show.body.set(player.pos.x, player.ground, player.pos.z);
      camera.getWorldDirection(forward);
      show.gaze.copy(forward);
      show.timeline.update(show.now);
      weather.update(dt, show.now, camera.position, lights.skyGlow);
      if (mode === 'play') {
        showtime.update(dt);
        game.update(dt);
        newYear.update(dt, new Date());
      }
      if (mode === 'relax') {
        game.tend(dt);
        newYear.update(dt, new Date());
      }
      crowd.busy = mode !== 'play' || newYear.celebrating;
      place.tick?.(show, dt);
      crowd.update(dt, game.threats());
      // Jirones de neblina que se arrastran a ras del suelo.
      if (daylight.misty && Math.random() < 5 * dt) {
        const a = Math.random() * 7, d = 3 + Math.random() * 24, x = camera.position.x + Math.cos(a) * d, z = camera.position.z + Math.sin(a) * d;
        smoke.emit({ p: { x, y: show.body.y + 0.4 + Math.random() * 1.2, z }, v: { x: 0, y: 0, z: 0 }, birth: show.now, life: 14, size: 3.4, grow: 0.12, alpha: 0.13, gravity: 0, drag: 0.4 });
      }
      scenery(dt, show.now);
      if (mode === 'play') {
        phone.update(dt, lights.glare);
        // Al empezar la toma la ayuda se quita: solo estorbaría para ver.
        if (phone.out) game.filming = !phone.filming ? PHONE_HELP : phone.seconds < 5 ? '<kbd>Clic</kbd> termina y guarda el video' : '';
      }
      // Lo que ya ardía al sentarse termina de grabarse; el show sin fin no se graba.
      if (mode === 'relax') replay.record(game.burning);
      if (mode === 'play' && replay.record(game.burning || newYear.celebrating || showtime.running) && reminders-- > 0) ui.toast('Pulsa V para ver la repetición de tu show y guardarla en video');
    }
    if (!draw) return;
    if (mode === 'play' && phone.due) shoot(dt);
    weather.reflect(renderer, scene, camera);
    composer.render(dt);
    if (camcorder.running) camcorder.tick();
  };

  let last = performance.now();
  let slow = 0;
  renderer.setAnimationLoop((t: number) => {
    const real = Math.max(0, (t - last) / 1000);
    last = t;
    // Si la computadora va justa varios segundos, baja la resolución un escalón.
    slow = real > 1 / 36 && real < 0.5 ? slow + real : Math.max(0, slow - real * 2);
    if (slow > 2.5 && !format && step < STEPS.length - 1 && !document.hidden) {
      step++;
      slow = 0;
      resize();
    }
    // Con música no se puede ir más lento que el reloj: si un cuadro tarda, se dan varios pasos y se pinta el último.
    const steps = showtime.running || mode === 'replay' ? Math.min(8, Math.max(1, Math.ceil(real / 0.05))) : 1;
    for (let i = 1; i <= steps; i++) frame(Math.min(real / steps, 0.05), i === steps);
  });

  if (import.meta.env.DEV) {
    void import('./dev').then((m) => m.installDev({
      THREE, renderer, scene, camera, show, game, crowd, player, frame, enter, weather, newYear, goals, drone, daylight, replay, relax, showtime, sheets, camcorder, phone, film, picker, place: () => place, quality: () => STEPS[step],
      setMode: (m2: typeof mode) => { mode = m2; ui.showMenu(m2 !== 'play', false); },
    }));
  }
}

try {
  boot();
} catch (e) {
  console.error(e);
  document.getElementById('lead')!.textContent =
    'No se pudo iniciar el 3D. Actualiza el navegador o activa la aceleración por hardware y vuelve a abrir el juego.';
  ui.play.hidden = true;
}
