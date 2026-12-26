import * as THREE from 'three';

/** Cielo nocturno con estrellas, luna, cerros con luces y el resplandor de cada estallido. */
export function createSky() {
  const uniforms = {
    uGlow: { value: new THREE.Color(0, 0, 0) },
    uGlowDir: { value: new THREE.Vector3(0, 1, 0) },
    uTime: { value: 0 },
    /** Nublado: 0 despejado, 1 cubierto. */
    uCloud: { value: 0 },
    /** 1 al atardecer. */
    uDusk: { value: 0 },
    /** 1 cuando hay neblina, y su color. */
    uMist: { value: 0 },
    uHaze: { value: new THREE.Color() },
    /** Nieve en los cerros. */
    uSnow: { value: 0 },
    /** 1 en la playa: hacia el mar no hay luces bajo el horizonte. */
    uShore: { value: 0 },
    /** 1 si el lugar trae sus propios cerros: desde el dron, las luces pintadas se verían flotar detrás. */
    uHills: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uGlow, uGlowDir, uHaze;
      uniform float uTime, uCloud, uShore, uHills, uDusk, uMist, uSnow;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float ridge(float a) {
        return 0.105 + 0.035 * sin(a * 3.0 + 1.0) + 0.022 * sin(a * 7.0) + 0.009 * sin(a * 17.0 + 2.0) + 0.004 * sin(a * 41.0);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(vec3(0.036, 0.027, 0.052), vec3(0.0035, 0.0055, 0.018), pow(h, 0.45));
        c += vec3(0.05, 0.022, 0.008) * exp(-h * 9.0);
        // De noche cerrada el cielo casi se va a negro, para que la pirotecnia resalte.
        // Junto al horizonte queda algo de resplandor: sin él no se distinguen los cerros ni los edificios.
        float night = (1.0 - uDusk) * (1.0 - uMist);
        c *= mix(vec3(1.0), mix(vec3(0.3, 0.32, 0.38), vec3(0.62), exp(-h * 8.0)), night);
        if (uDusk > 0.0) {
          // El sol se acaba de meter al fondo: naranja de ese lado, morado del otro y azul arriba.
          float side = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(vec2(-0.55, -0.83)));
          vec3 low = mix(vec3(0.2, 0.085, 0.13), vec3(0.78, 0.27, 0.075), side * side * side);
          vec3 dusk = mix(low, mix(vec3(0.075, 0.045, 0.12), vec3(0.24, 0.09, 0.12), side), smoothstep(0.02, 0.38, h));
          dusk = mix(dusk, vec3(0.014, 0.024, 0.075), smoothstep(0.22, 0.95, h));
          // Nubes largas y acostadas: franjas que siguen el horizonte.
          float turn = atan(d.z, d.x);
          float streak = sin(h * 34.0 + sin(turn * 3.0) * 1.7 + sin(turn * 8.0 + 1.0) * 0.5) * 0.62 + sin(h * 77.0 - sin(turn * 5.0) * 1.4) * 0.26;
          streak *= 0.55 + 0.45 * sin(turn * 4.0 + h * 9.0 + sin(turn * 9.0));
          dusk += vec3(0.34, 0.11, 0.07) * smoothstep(0.35, 0.8, streak) * smoothstep(0.75, 0.2, h) * smoothstep(0.02, 0.12, h) * (0.15 + 0.85 * side) * 0.55;
          c = mix(c, dusk, uDusk);
        }
        c += vec3(0.008, 0.014, 0.028) * uMist;

        vec2 sp = vec2(atan(d.z, d.x) * 60.0 * max(sqrt(1.0 - d.y * d.y), 0.15), asin(clamp(d.y, -1.0, 1.0)) * 60.0);
        vec2 cell = floor(sp);
        float s = hash(cell);
        if (s > 0.86) {
          vec2 o = vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.7 + 0.15;
          float dist = length(fract(sp) - o);
          float tw = 0.75 + 0.25 * sin(uTime * (1.5 + s * 4.0) + s * 90.0);
          float mag = pow(hash(cell + 1.3), 5.0) * 1.1 + 0.1;
          c += vec3(0.85, 0.9, 1.0) * mag * tw * smoothstep(0.075, 0.0, dist) * smoothstep(0.1, 0.45, h) * (1.0 - uCloud) * (1.0 - 0.82 * uDusk) * (1.0 - 0.6 * uMist);
        }

        if (uCloud > 0.01) {
          vec2 q = d.xz / (h + 0.22) * 1.6 + uTime * 0.02;
          float n = 0.5 + 0.22 * sin(q.x * 1.7 + sin(q.y * 1.3)) + 0.16 * sin(q.y * 3.1 + sin(q.x * 2.3) * 1.4) + 0.08 * sin(q.x * 6.1 + q.y * 4.7);
          c = mix(c, vec3(0.03, 0.026, 0.036) * (1.0 - 0.55 * night) * (0.6 + n) + uGlow * n * 0.22, uCloud * 0.85);
        }

        vec3 md = normalize(vec3(0.55, 0.62, 0.42));
        float m = dot(d, md);
        float disc = smoothstep(0.99955, 0.99968, m);
        vec3 q = d - md;
        float crater = 0.82 + 0.18 * sin(q.x * 260.0 + 1.0) * sin(q.y * 210.0 + 2.0);
        c = mix(c, vec3(1.0, 0.95, 0.84) * 0.95 * crater, disc * (1.0 - uCloud * 0.97));
        c += (1.0 - 0.7 * uDusk) * vec3(0.5, 0.55, 0.75) * (0.06 * exp((m - 1.0) * 900.0) + 0.02 * exp((m - 1.0) * 60.0));

        c += uGlow * (0.12 + 0.88 * exp((dot(d, uGlowDir) - 1.0) * 5.0));

        float az = atan(d.z, d.x);
        float r = ridge(az);
        if (d.y < r) {
          c = mix(vec3(0.007, 0.007, 0.014), vec3(0.035, 0.018, 0.034), uDusk) + uGlow * 0.14;
          c += vec3(0.05, 0.056, 0.075) * uSnow * smoothstep(r * 0.3, r, d.y) * (0.88 + 0.12 * sin(az * 23.0 + sin(az * 61.0) * 1.5));
          // Mar adentro, hasta tocar los cerros del otro lado de la bahía.
          c += vec3(0.011, 0.010, 0.020) * uShore * (1.0 - uHills) * step(d.z, 0.0) * step(d.y, 0.0);
          vec2 g = vec2(az * 210.0, d.y * 260.0);
          vec2 gi = floor(g);
          float k = hash(gi + 11.0);
          float zone = smoothstep(r, r * 0.35, d.y) * (1.0 - uShore * step(d.z, 0.0) * step(d.y, 0.0))
            * (1.0 - uHills * max(1.0 - uShore, step(d.z, 0.0)));
          if (k > 1.0 - 0.2 * zone) {
            float b = smoothstep(0.42, 0.05, length(fract(g) - 0.5));
            c += mix(vec3(1.0, 0.6, 0.25), vec3(0.8, 0.9, 1.0), step(0.75, hash(gi))) * b * 0.55;
          }
        }
        // La neblina se traga el horizonte y se abre hacia arriba.
        c = mix(c, uHaze, max(uMist * 0.94 * exp(-h * 5.0), uSnow * 0.5 * exp(-h * 9.0)));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}
