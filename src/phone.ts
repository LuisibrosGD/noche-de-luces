import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { exposureFor, lensFov, lift, LONGEST, NORMAL, sway, tapeClock, tiles, turnZoom, zoomName } from './core/phone';
import { Arm, skin } from './hands';
import { Camcorder, formatOf, type Format, type Quality } from './panels/film';

/** Medidas del aparato, en metros, y de su pantalla en puntos. El video ocupa la franja del medio y los botones, las orillas. */
const BODY = { w: 0.084, h: 0.174, d: 0.008 };
const GLASS = { w: 0.079, h: 0.169 };
const PIX = { w: 360, h: 770, top: 34, video: 640 };
const FRAME = 1 / 30;
/** Lo que tarda en empezar a grabar tras el aviso, para que el pitido no salga en el video. */
const BEEP = 0.25;

const rounded = (w: number, h: number, r: number) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    .lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r).lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return s;
};

/** Lo que hace el sensor de un celular de noche: color subido, orillas más oscuras y grano en lo oscuro. */
const SENSOR = {
  uniforms: { tDiffuse: { value: null }, uSeed: { value: 0 }, uSize: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSeed;
    uniform vec2 uSize;
    varying vec2 vUv;
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031 + uSeed); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = max(mix(vec3(l), c, 1.14), 0.0);
      // De dos en dos puntos: más fino, la compresión del video lo borra.
      float n = hash(floor(vUv * uSize * 0.5)) - 0.5;
      c += n * 0.034 * (1.0 - smoothstep(0.05, 0.55, l));
      vec2 d = vUv - 0.5;
      gl_FragColor = vec4(clamp(c * (1.0 - 0.42 * dot(d, d)), 0.0, 1.0), 1.0);
    }`,
};

export interface Clip { video: Blob; pace: number; quality: Quality }

/** El celular del jugador: ve con su propia lente, lo enseña en su pantalla y lo graba. */
export class Phone {
  /** Está en la mano. */
  out = false;
  /** Se sostiene acostado. */
  wide = false;
  quality: Quality = 720;
  readonly lens = new THREE.PerspectiveCamera(69, 9 / 16, 0.04, 400);
  /** Se acabó el tiempo de la toma: hay que cerrarla. */
  onFull: () => void = () => {};
  /** De dónde sale el sonido; se pide al empezar la toma. */
  sound: () => { stream: MediaStream; stop: () => void } | null = () => null;

  private zoom = NORMAL;
  private seen = NORMAL;
  private exposure = 1.2;
  private raise = 0;
  private turned = 0;
  private time = 0;
  private owed = 0;
  private fresh = true;
  private gaze = new THREE.Quaternion();
  private tilt = new THREE.Euler(0, 0, 0, 'YXZ');
  private format: Format = formatOf('vertical', 720);

  private camcorder = new Camcorder();
  private chunks: Blob[] = [];
  /** Segundos que faltan para empezar a grabar, o null si no se pidió. */
  private wait: number | null = null;
  private shot = 0;

  private composer: EffectComposer;
  private sensor: ShaderPass;
  private copy: FullScreenQuad;
  private copier: THREE.ShaderMaterial;
  /** Lienzo que se graba: del tamaño exacto del video, sin importar la ventana. */
  private film = document.createElement('canvas');
  private pen = this.film.getContext('2d', { alpha: false })!;

  private group = new THREE.Group();
  private body = new THREE.Group();
  private hand = new THREE.Group();
  /** Yemas que asoman por la orilla; con el celular acostado quedan detrás. */
  private tips = new THREE.Group();
  private arm = new Arm(new THREE.Vector3(-0.3, -0.62, 0.1));
  private screen: THREE.ShaderMaterial;
  private face = document.createElement('canvas');
  private ink = this.face.getContext('2d')!;
  private faceMap = new THREE.CanvasTexture(this.face);
  private drawn = '';
  /** Última toma, en chiquito, como en la galería. */
  private last: HTMLCanvasElement | null = null;
  private taken = 0;

  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    const { w, h } = this.format;
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.renderToScreen = false;
    this.sensor = new ShaderPass(SENSOR);
    this.composer.addPass(new RenderPass(scene, this.lens));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.46, 0.68, 0.85));
    this.composer.addPass(new OutputPass());
    this.composer.addPass(this.sensor);
    this.copier = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { uMap: { value: null }, uFrom: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec2 uFrom, uSize; void main() { gl_FragColor = vec4(texture2D(uMap, (gl_FragCoord.xy + uFrom) / uSize).rgb, 1.0); }',
    });
    this.copy = new FullScreenQuad(this.copier);

    this.face.width = PIX.w;
    this.face.height = PIX.h;
    this.faceMap.colorSpace = THREE.NoColorSpace;
    this.screen = new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: { uVideo: { value: null }, uFace: { value: this.faceMap }, uWide: { value: 0 }, uOn: { value: 0 } },
      vertexShader: `varying vec2 vP; void main() { vP = position.xy / vec2(${GLASS.w}, ${GLASS.h}) + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uVideo, uFace;
        uniform float uWide, uOn;
        varying vec2 vP;
        void main() {
          vec2 s = vec2(vP.x, (vP.y - ${(1 - (PIX.top + PIX.video) / PIX.h).toFixed(5)}) / ${(PIX.video / PIX.h).toFixed(5)});
          vec3 c = vec3(0.0);
          if (s.y > 0.0 && s.y < 1.0) c = texture2D(uVideo, uWide > 0.5 ? vec2(1.0 - s.y, s.x) : s).rgb;
          vec4 f = texture2D(uFace, vP);
          c = mix(c, f.rgb / max(f.a, 0.001), f.a);
          // Una pantalla se ve siempre igual de brillante; sin tope, lo blanco regaría resplandor.
          gl_FragColor = vec4(min(pow(c, vec3(2.2)) * 1.05, vec3(0.8)) * uOn, 1.0);
        }`,
    });
    const shell = new THREE.ExtrudeGeometry(rounded(BODY.w - 0.003, BODY.h - 0.003, 0.0095), { depth: BODY.d - 0.003, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 3, curveSegments: 8 });
    shell.translate(0, 0, -BODY.d);
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(rounded(GLASS.w, GLASS.h, 0.0085), 8), this.screen);
    glass.position.z = 0.0004;
    this.body.add(new THREE.Mesh(shell, new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.35, metalness: 0.7 })), glass);
    this.grip();
    this.group.add(this.body, this.hand);
    this.group.visible = this.arm.group.visible = false;
    camera.add(this.group, this.arm.group);
  }

  /** Mano izquierda: el pulgar por delante de una orilla y los dedos asomando por la otra. */
  private grip() {
    const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, to = this.hand) => {
      const m = new THREE.Mesh(geo, skin);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      to.add(m);
    };
    this.hand.add(this.tips);
    const palm = new THREE.SphereGeometry(0.042, 20, 14);
    palm.scale(1, 1.2, 0.55);
    add(palm, -0.012, -0.012, -0.034);
    add(new THREE.CapsuleGeometry(0.0105, 0.034, 6, 12), -0.0455, -0.008, -0.009, 0.25, 0, 0.12);
    add(new THREE.CapsuleGeometry(0.0088, 0.022, 6, 12), -0.0425, 0.022, 0.0035, 0.1, 0, -0.38);
    for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(0.0076 - i * 0.0004, 0.018, 6, 12), 0.0425, 0.026 - i * 0.017, -0.0055, 0, 0.85, Math.PI / 2 - 0.12, this.tips);
  }

  get filming() { return this.wait !== null || this.camcorder.running; }
  get seconds() { return this.camcorder.running ? this.shot : 0; }

  take() {
    this.out = true;
    this.fresh = true;
    this.fit();
  }

  /** `now`: sin bajarlo despacio, porque el jugador deja de verse las manos. */
  putAway(now = false) {
    this.out = false;
    if (now) this.raise = 0;
    this.show();
  }

  turn() {
    // A media toma no: el video ya tiene su forma.
    if (this.filming) return false;
    this.wide = !this.wide;
    this.fit();
    return true;
  }

  turnZoom(by: number) { this.zoom = turnZoom(this.zoom, by); }

  private fit() {
    const f = (this.format = formatOf(this.wide ? 'horizontal' : 'vertical', this.quality));
    if (this.film.width === f.w && this.film.height === f.h) return;
    this.film.width = f.w;
    this.film.height = f.h;
    this.composer.setSize(f.w, f.h);
    this.sensor.uniforms.uSize.value.set(f.w, f.h);
    this.copier.uniforms.uSize.value.set(f.w, f.h);
    this.lens.aspect = f.w / f.h;
  }

  /** Pide empezar; la toma arranca en cuanto termina el pitido. */
  record() {
    this.fit();
    this.wait = BEEP;
  }

  /** Cierra la toma y entrega el video; null si no había empezado. */
  stop(): Promise<Clip> | null {
    this.wait = null;
    if (!this.camcorder.running) return null;
    const { pace } = this.camcorder, { quality } = this.format, { chunks } = this;
    this.chunks = [];
    const s = 96, k = Math.min(this.film.width, this.film.height), small = document.createElement('canvas');
    small.width = small.height = s;
    small.getContext('2d')!.drawImage(this.film, (this.film.width - k) / 2, (this.film.height - k) / 2, k, k, 0, 0, s, s);
    this.last = small;
    this.taken++;
    const kept = this.camcorder.stop(chunks);
    // Si el juego queda en pausa ya nadie repinta la pantalla.
    this.show();
    return kept.then((video) => ({ video, pace, quality }));
  }

  /** Avanza la mano, el enfoque y la toma. */
  update(dt: number, glare: number) {
    const ease = (v: number) => 1 - Math.exp(-dt * v);
    this.raise += ((this.out ? 1 : 0) - this.raise) * ease(9);
    this.turned += ((this.wide ? 1 : 0) - this.turned) * ease(12);
    this.show();
    if (!this.out) return;
    this.time += dt;
    this.owed += dt;
    this.seen *= (this.zoom / this.seen) ** ease(8);
    const want = exposureFor(glare);
    this.exposure += (want - this.exposure) * ease(want < this.exposure ? 12 : 1.1);
    // La mano sigue a la vista con un poco de retraso.
    if (this.fresh) this.gaze.copy(this.camera.quaternion);
    else this.gaze.slerp(this.camera.quaternion, ease(11));
    this.fresh = false;
    if (this.wait !== null && (this.wait -= dt) <= 0) {
      this.wait = null;
      this.shot = 0;
      this.chunks = this.camcorder.start(this.film, this.sound(), this.quality);
    } else if (this.camcorder.running && (this.shot += dt) >= LONGEST) this.onFull();
  }

  /** Coloca el aparato frente al jugador, abajo, para no taparle el cielo. */
  private show() {
    const up = this.raise, k = this.turned, mix = (a: number, b: number) => a + (b - a) * k, { group } = this;
    group.visible = this.arm.group.visible = up > 0.02;
    if (!group.visible) return;
    const drift = sway(this.time * 1.3 + 9, 1);
    group.position.set(mix(-0.012, -0.004) + drift.yaw * 0.3, mix(-0.09, -0.07) - 0.3 * (1 - up) + drift.pitch * 0.3, mix(-0.285, -0.215));
    group.rotation.set(-0.3, 0, drift.roll);
    this.body.rotation.z = (k * Math.PI) / 2;
    this.hand.position.set(mix(0, -0.0405), mix(-0.05, -0.012), 0);
    this.tips.visible = k < 0.4;
    this.hand.rotation.z = mix(0, 0.12);
    group.updateMatrix();
    this.arm.follow(this.hand.position.clone().add(new THREE.Vector3(-0.012, -0.03, -0.034)).applyMatrix4(group.matrix));
    this.screen.uniforms.uWide.value = this.wide ? 1 : 0;
    this.screen.uniforms.uOn.value = Math.min(1, up * 1.4);
    this.label();
  }

  /** Le toca tomar un cuadro. */
  get due() { return this.out && this.owed >= FRAME - 0.004; }

  /** Prepara la lente; va antes de lo que dependa de ella. */
  aim() {
    const { lens, camera } = this, s = sway(this.time, this.seen);
    lens.position.copy(camera.position);
    lens.quaternion.copy(this.gaze).multiply(new THREE.Quaternion().setFromEuler(this.tilt.set(s.pitch + lift(camera.rotation.x), s.yaw, s.roll)));
    lens.fov = lensFov(this.seen, this.wide);
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
    return this.format;
  }

  /** Dibuja lo que ve la lente y, si está grabando, lo pasa al video. */
  shoot(dt: number) {
    const { renderer, group, arm } = this, before = renderer.toneMappingExposure, seen = group.visible;
    this.owed = Math.min(this.owed - FRAME, FRAME);
    // El celular no se ve a sí mismo, pero la otra mano sí puede salir encendiendo la mecha.
    group.visible = arm.group.visible = false;
    renderer.toneMappingExposure = this.exposure;
    this.sensor.uniforms.uSeed.value = Math.random();
    this.composer.render(dt);
    renderer.toneMappingExposure = before;
    group.visible = arm.group.visible = seen;
    this.screen.uniforms.uVideo.value = this.copier.uniforms.uMap.value = this.composer.readBuffer.texture;
    if (this.filming) this.develop();
  }

  /** Copia la imagen al lienzo que se graba, pasando por el del juego: es la única salida de la tarjeta sin esperar a que termine. */
  private develop() {
    const { renderer, film } = this, view = renderer.domElement;
    renderer.setRenderTarget(null);
    for (const t of tiles(film.width, film.height, view.width, view.height)) {
      this.copier.uniforms.uFrom.value.set(t.x, t.y);
      this.copy.render(renderer);
      // La tarjeta cuenta desde abajo y el lienzo, desde arriba.
      this.pen.drawImage(view, 0, view.height - t.h, t.w, t.h, t.x, film.height - t.y - t.h, t.w, t.h);
    }
    if (this.camcorder.running) this.camcorder.tick();
  }

  /** Reloj, acercamiento, botón y última toma. Solo se vuelve a pintar si algo cambió. */
  private label() {
    const on = this.filming, clock = tapeClock(this.seconds), blink = on && this.seconds % 1 < 0.6, zoom = zoomName(this.zoom);
    const state = [on, clock, blink, zoom, this.wide, this.taken].join();
    if (state === this.drawn) return;
    this.drawn = state;
    const { ink: g } = this, { w, h } = PIX, low = PIX.top + PIX.video;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, PIX.top);
    g.fillRect(0, low, w, h - low);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Con el celular acostado, los letreros giran para seguirse leyendo.
    const at = (x: number, y: number, f: () => void) => {
      g.save();
      g.translate(x, y);
      if (this.wide) g.rotate(Math.PI / 2);
      f();
      g.restore();
    };
    const pill = (text: string, bw: number, back: string, color: string, dot = false) => {
      g.fillStyle = back;
      g.beginPath();
      g.roundRect(-bw / 2, -23, bw, 46, 23);
      g.fill();
      g.fillStyle = color;
      g.font = '600 31px "Segoe UI", system-ui, sans-serif';
      g.fillText(text, dot ? 13 : 0, 2);
      if (!dot) return;
      g.beginPath();
      g.arc(-bw / 2 + 24, 0, 8, 0, 7);
      g.fill();
    };
    at(this.wide ? w - 38 : w / 2, this.wide ? h / 2 - 30 : 66, () => pill(clock, on ? 146 : 116, on ? '#d8261c' : 'rgb(0 0 0 / .5)', on && !blink ? '#ffb4ae' : '#fff', on));
    at(this.wide ? 38 : w / 2, this.wide ? h / 2 - 30 : low - 40, () => pill(zoom, 84, 'rgb(0 0 0 / .5)', '#ffd45e'));
    const y = low + (h - low) / 2;
    g.lineWidth = 5;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.arc(w / 2, y, 36, 0, 7);
    g.stroke();
    g.fillStyle = '#ff3b30';
    g.beginPath();
    if (on) g.roundRect(w / 2 - 14, y - 14, 28, 28, 6);
    else g.arc(w / 2, y, 29, 0, 7);
    g.fill();
    if (this.last && !on) at(66, y, () => {
      g.beginPath();
      g.roundRect(-28, -28, 56, 56, 10);
      g.clip();
      g.drawImage(this.last!, -28, -28, 56, 56);
    });
    this.faceMap.needsUpdate = true;
  }
}
