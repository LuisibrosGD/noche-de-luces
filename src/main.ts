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
import { Game } from './game';
import { TYPES } from './items/models';
import { Show } from './items/show';
import { Player } from './player';
import { KEYS, Ui } from './ui';
import { createSky } from './world/sky';
import { createStreet } from './world/street';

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
  const sky = createSky();
  const street = createStreet();
  const show = new Show(sparks, smoke, lights, audio, street.obstacles);
  scene.add(sky.mesh, street.group, lights.group, smoke.mesh, sparks.mesh);

  const player = new Player(camera, street.solids);
  player.onStep = (p) => audio.play('step', { x: p.x, y: 0, z: p.z }, { gain: 0.16, echo: 0.05 });
  player.onLand = (p) => audio.play('step', { x: p.x, y: 0, z: p.z }, { gain: 0.42, rate: 0.8, echo: 0.08 });
  show.onBlast = (shake, ringing) => {
    player.addShake(shake);
    audio.ring(ringing);
  };
  const crowd = new Crowd(scene, street, show);
  const game = new Game(scene, camera, show, player, street, ui);

  // --- Imagen ---
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.7, 0.85));
  composer.addPass(new OutputPass());
  const STEPS = [1.5, 1.15, 0.85, 0.65];
  let step = 0;
  const resize = () => {
    const ratio = Math.min(devicePixelRatio, STEPS[step]);
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(ratio);
    composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  // --- Preferencias ---
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem('noche-de-luces') ?? '{}'); } catch { return {}; }
  })();
  ui.volume.value = String(saved.volume ?? 0.8);
  ui.sense.value = String(saved.sense ?? 1);
  const applySettings = () => {
    audio.setVolume(+ui.volume.value);
    try {
      localStorage.setItem('noche-de-luces', JSON.stringify({ volume: +ui.volume.value, sense: +ui.sense.value }));
    } catch { /* sin almacenamiento, solo no se recuerda */ }
  };
  ui.volume.oninput = ui.sense.oninput = applySettings;
  applySettings();

  // --- Entrar, pausar y controles ---
  let mode: 'cover' | 'play' | 'pause' = 'cover';
  // Si el navegador no deja capturar el mouse, se mira arrastrando.
  let drag = false;
  let down: { x: number; y: number; moved: boolean } | null = null;

  const pick = (i: number) => {
    game.selected = TYPES[(i + TYPES.length) % TYPES.length];
    ui.select(game.selected);
  };
  pick(3);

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
  };
  const pause = () => {
    if (mode !== 'play') return;
    mode = 'pause';
    player.releaseKeys();
    game.hold(false);
    game.release();
    audio.pause(true);
    ui.showMenu(true, true);
  };
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) {
      everLocked = true;
      drag = false;
      down = null;
    } else if (!drag) pause();
  });
  addEventListener('blur', () => { player.releaseKeys(); game.hold(false); game.release(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  addEventListener('keydown', (e) => {
    if (mode !== 'play') return;
    if (e.code === 'Escape') {
      document.exitPointerLock();
      return pause();
    }
    if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyE') game.hold(true);
    else if (e.code === 'Space') player.jump();
    else if (e.code === 'KeyF') game.grab();
    else if (e.code === 'KeyQ') game.link();
    else if (e.code === 'KeyX') game.removeTarget();
    else if (e.code === 'KeyR' && !e.ctrlKey) {
      game.clear();
      crowd.hush();
    }
    else if (/^(Digit|Numpad)\d$/.test(e.code) || e.code === 'KeyC') pick(KEYS.indexOf(e.code.slice(-1)));
    else player.key(e.code, true);
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'KeyE') game.hold(false);
    if (e.code === 'KeyF') game.release();
    player.key(e.code, false);
  });
  addEventListener('wheel', (e) => {
    if (mode === 'play') pick(TYPES.indexOf(game.selected) + Math.sign(e.deltaY));
  }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mousedown', (e) => {
    if (mode !== 'play') return;
    if (e.button === 2) return game.link();
    if (e.button !== 0) return;
    if (drag) down = { x: e.clientX, y: e.clientY, moved: false };
    else game.place();
  });
  addEventListener('mouseup', (e) => {
    if (drag && e.button === 0 && down && !down.moved && mode === 'play') game.place();
    down = null;
  });
  addEventListener('mousemove', (e) => {
    if (mode !== 'play') return;
    const s = +ui.sense.value * 0.0021;
    if (document.pointerLockElement === canvas) player.look(e.movementX * s, e.movementY * s);
    else if (drag && down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) down.moved = true;
      if (down.moved) player.look(e.movementX * s * 1.6, e.movementY * s * 1.6);
    }
  });

  // --- Bucle ---
  const forward = new THREE.Vector3();
  const up = new THREE.Vector3();
  const frame = (dt: number) => {
    if (mode !== 'pause') {
      show.now += dt;
      if (mode === 'cover') {
        camera.position.set(0.9, 1.75, 17);
        camera.rotation.set(0.3 + Math.sin(show.now * 0.13) * 0.02, 0.1 + Math.sin(show.now * 0.09) * 0.05, 0, 'YXZ');
        game.demo();
      } else player.update(dt, show.now);
      camera.updateMatrixWorld();
      show.eye.copy(camera.position);
      camera.getWorldDirection(forward);
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      audio.listen(camera.position, forward, up);
      show.timeline.update(show.now);
      if (mode === 'play') game.update(dt);
      crowd.update(dt, game.threats(), camera.position);
      lights.update(show.now, camera.position);
      // Como el ojo: se cierra rápido ante mucha luz y se abre despacio.
      const exposure = 1.15 / (1 + Math.min(6, Math.max(0, lights.glare - 2.4)) * 0.24);
      const pace = exposure < renderer.toneMappingExposure ? 9 : 1.6;
      renderer.toneMappingExposure += (exposure - renderer.toneMappingExposure) * (1 - Math.exp(-dt * pace));
      sky.uniforms.uTime.value = show.now;
      sky.uniforms.uGlow.value.copy(lights.skyGlow);
      sky.uniforms.uGlowDir.value.copy(lights.skyDir);
      const h = renderer.domElement.height;
      street.update(show.now, (camera.projectionMatrix.elements[5] * h) / 2);
      smoke.update(show.now);
      sparks.update(show.now, camera, renderer.domElement.width, h);
    }
    composer.render(dt);
  };

  let last = performance.now();
  let slow = 0;
  renderer.setAnimationLoop((t: number) => {
    const real = Math.max(0, (t - last) / 1000);
    last = t;
    // Si la computadora va justa varios segundos, baja la resolución un escalón.
    slow = real > 1 / 36 && real < 0.5 ? slow + real : Math.max(0, slow - real * 2);
    if (slow > 2.5 && step < STEPS.length - 1 && !document.hidden) {
      step++;
      slow = 0;
      resize();
    }
    frame(Math.min(real, 0.05));
  });

  if (import.meta.env.DEV) {
    void import('./dev').then((m) => m.installDev({
      THREE, renderer, scene, camera, show, game, crowd, player, frame, street, quality: () => STEPS[step],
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
