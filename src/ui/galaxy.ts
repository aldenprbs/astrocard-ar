import { logError } from '../utils/logger';
import type { Cleanup } from './router';

/**
 * Medan bintang WebGL2 untuk latar hero (port vanilla TypeScript dari Galaxy, React Bits).
 * Beda dari versi aslinya, supaya ringan dan rapi di hero:
 * - Selalu transparan dan berwarna dari palet. Mode terang, hue shift, dan fokus kustom dibuang.
 * - Hanya dua varian shader: dasar, dan aktif (tolakan kursor + warp) yang dipakai hanya saat dibutuhkan.
 * - Resolusi dibatasi 1,5x. Berhenti menggambar saat di luar layar, tab tersembunyi, atau tidak ada gerak.
 * - Reduced motion: satu frame statis tanpa intro, tanpa respons kursor.
 * Mengembalikan null jika WebGL2 tidak tersedia atau shader gagal, supaya pemanggil memakai latar statis.
 */

const MAX_LAYERS = 8;
const MAX_COLORS = 4;
const MAX_DPR = 1.5;
const INTRO_SECONDS = 2.2;

const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform float uTime;
uniform vec2 uResolution;
uniform float uGloss;
uniform float uDepth;
uniform float uDensity;
uniform float uSpeed;
uniform vec2 uMouse;
uniform float uStarGlow;
uniform float uFlareGain;
uniform float uSquash;
uniform float uTwinkleIntensity;
uniform float uRotationAngle;
uniform float uRepulsionStrength;
uniform float uMouseActiveFactor;
uniform int uLayers;
uniform vec3 uColors[${MAX_COLORS}];
uniform int uColorCount;
uniform float uWarp;
uniform float uReveal;
uniform float uOpacity;
out vec4 outColor;

#define MAT45 mat2(0.7071, -0.7071, 0.7071, 0.7071)
#define PERIOD 3.0

float Hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float tri(float x) {
  return abs(fract(x) * 2.0 - 1.0);
}

float tris(float x) {
  float t = fract(x);
  return 1.0 - smoothstep(0.0, 1.0, abs(2.0 * t - 1.0));
}

float trisn(float x) {
  float t = fract(x);
  return 2.0 * (1.0 - smoothstep(0.0, 1.0, abs(2.0 * t - 1.0))) - 1.0;
}

float Star(vec2 uv, float flare, vec2 radial, float invReach) {
#ifdef WARP
  float along = dot(uv, radial);
  float d = sqrt(max(dot(uv, uv) - uSquash * along * along, 0.0));
#else
  float d = length(uv);
#endif
  float m = uStarGlow / d;
  float rays = smoothstep(0.0, 1.0, 1.0 - abs(uv.x * uv.y * 1000.0));
  m += rays * flare * uFlareGain;
  uv *= MAT45;
  rays = smoothstep(0.0, 1.0, 1.0 - abs(uv.x * uv.y * 1000.0));
  m += rays * 0.3 * flare * uFlareGain;
  m *= smoothstep(1.0, 0.2, d * invReach);
#ifdef WARP
  m *= mix(1.0, smoothstep(1.0, 0.55, length(uv) * invReach), min(uWarp * 4.0, 1.0));
#endif
  return m;
}

vec3 StarLayer(vec2 uv, vec2 radial, vec2 repelAt, float pushCells, float spread) {
  vec3 col = vec3(0.0);
  vec2 gv = fract(uv) - 0.5;
  vec2 id = floor(uv);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 offset = vec2(float(x), float(y));
      vec2 si = id + offset;
      float seed = Hash21(si);
      float size = fract(seed * 345.32);
      float glossLocal = tri(uGloss / (PERIOD * seed + 1.0));
      float flareSize = smoothstep(0.9, 1.0, size) * glossLocal;

      float pick = Hash21(si + 7.0) * float(uColorCount);
      vec3 base = uColors[int(min(floor(pick), float(uColorCount - 1)))];

      vec2 pad = vec2(tris(seed * 34.0 + uTime * uSpeed / 10.0), tris(seed * 38.0 + uTime * uSpeed / 30.0)) - 0.5;
      vec2 shift = vec2(0.0);
      float invReach = 1.0;
#ifdef REPEL
      vec2 away = si + 0.5 + pad - repelAt;
      float dist = length(away);
      float q = dist * spread;
      float cells = pushCells * exp(-q * q);
      float moved = cells * inversesqrt(1.0 + cells * cells * 2.78);
      shift = away * (moved / max(dist, 0.0001));
      invReach = 1.0 / (1.0 - moved);
#endif
      float star = Star(gv - offset - pad - shift, flareSize, radial, invReach);
      float twinkle = trisn(uTime * uSpeed + seed * 6.2831) * 0.5 + 1.0;
      twinkle = mix(1.0, twinkle, uTwinkleIntensity);
      col += star * twinkle * size * base;
    }
  }
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  vec2 repelAt = (uMouse * uResolution - 0.5 * uResolution) / uResolution.y;
  float strength = max(uRepulsionStrength, 0.0);
  float push = strength * 0.05 * uMouseActiveFactor;
  float radius = 0.16 + 0.04 * strength;

  vec2 radial = length(uv) > 0.0001 ? normalize(uv) : vec2(1.0, 0.0);
  float angle = uRotationAngle;
  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  uv = rot * uv;
  radial = rot * radial;
  repelAt = rot * repelAt;

  vec3 col = vec3(0.0);
  float layers = float(uLayers);
  for (int k = 0; k < ${MAX_LAYERS}; k++) {
    if (k >= uLayers) break;
    float i = float(k) / layers;
    float depth = fract(i + uDepth);
    float scale = mix(20.0 * uDensity, 0.5 * uDensity, depth);
    float fade = depth * smoothstep(1.0, 0.9, depth);
    vec2 offset = vec2(i * 453.32);
    col += StarLayer(uv * scale + offset, radial, repelAt * scale + offset, push * scale, 1.0 / (scale * radius)) * fade;
  }
  col *= uReveal;

  float alpha = min(smoothstep(0.0, 0.3, length(col)), 1.0) * uOpacity;
  outColor = vec4(col * alpha, alpha);
}`;

export interface GalaxyOptions {
  /** Sampai empat warna hex (#rgb atau #rrggbb). Ulangi warna untuk memperbesar porsinya. */
  readonly colors: readonly string[];
  readonly density?: number;
  readonly glowIntensity?: number;
  readonly flareIntensity?: number;
  readonly twinkleIntensity?: number;
  /** Kecepatan terbang menembus bintang. */
  readonly starSpeed?: number;
  readonly rotationSpeed?: number;
  readonly repulsionStrength?: number;
  readonly layers?: number;
  readonly opacity?: number;
  /** Klik melompat maju dengan kecepatan warp. */
  readonly clickWarp?: boolean;
  /** Keluar dari kecepatan warp saat pertama muncul. */
  readonly intro?: boolean;
}

export interface Galaxy {
  readonly element: HTMLElement;
  readonly dispose: Cleanup;
}

interface Variant {
  readonly program: WebGLProgram;
  readonly uniforms: ReadonlyMap<string, WebGLUniformLocation>;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

function hexToRgb(hex: string): [number, number, number] {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  const value = Number.parseInt(full, 16);
  if (full.length !== 6 || Number.isNaN(value)) return [1, 1, 1];
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function buildVariant(gl: WebGL2RenderingContext, defines: string): Variant | null {
  const program = gl.createProgram();
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  if (!program || !vertex || !fragment) return null;

  gl.shaderSource(vertex, VERTEX);
  // Define harus berada setelah baris #version.
  gl.shaderSource(fragment, FRAGMENT.replace('\n', `\n${defines}`));
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.linkProgram(program);

  const linked = gl.getProgramParameter(program, gl.LINK_STATUS) === true;
  if (!linked) logError('galaxy-shader-failed', new Error(gl.getProgramInfoLog(program) ?? 'link gagal'));
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!linked) {
    gl.deleteProgram(program);
    return null;
  }

  const uniforms = new Map<string, WebGLUniformLocation>();
  const count = Number(gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS));
  for (let i = 0; i < count; i += 1) {
    const info = gl.getActiveUniform(program, i);
    const location = info ? gl.getUniformLocation(program, info.name) : null;
    if (info && location) uniforms.set(info.name.replace('[0]', ''), location);
  }
  return { program, uniforms };
}

export function createGalaxy(options: GalaxyOptions): Galaxy | null {
  const {
    density = 1,
    glowIntensity = 0.3,
    flareIntensity = 1,
    twinkleIntensity = 0.3,
    starSpeed = 0.5,
    rotationSpeed = 0.1,
    repulsionStrength = 2,
    clickWarp = true,
    intro = true,
  } = options;
  const layers = clamp(Math.round(options.layers ?? 4), 2, MAX_LAYERS);
  const opacity = clamp(options.opacity ?? 1, 0, 1);
  const palette = options.colors.slice(0, MAX_COLORS);
  if (palette.length === 0) return null;

  const canvas = document.createElement('canvas');
  canvas.className = 'galaxy-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;

  const base = buildVariant(gl, '');
  // Varian aktif opsional: tanpanya kursor dan warp dinonaktifkan, bintang tetap tampil.
  const active = base ? buildVariant(gl, '#define REPEL\n#define WARP\n') : null;
  if (!base) return null;

  const element = document.createElement('div');
  element.className = 'hero-galaxy';
  element.setAttribute('aria-hidden', 'true');
  element.append(canvas);

  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const colors = new Float32Array(MAX_COLORS * 3);
  palette.forEach((hex, i) => colors.set(hexToRgb(hex), i * 3));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: 0.5, y: 0.5, inside: false };
  const state = {
    time: 0,
    gloss: 0,
    depth: 0,
    angle: 0,
    mx: 0.5,
    my: 0.5,
    active: 0,
    boost: 0,
    reveal: intro && !reduceMotion ? 0 : 1,
  };
  let raf = 0;
  let last = 0;
  let visible = true;
  let alive = true;

  const render = (): void => {
    const useActive = active !== null && (state.active > 0 || state.boost > 0);
    const variant = useActive && active ? active : base;
    const u = (name: string): WebGLUniformLocation | null => variant.uniforms.get(name) ?? null;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(variant.program);
    gl.bindVertexArray(vao);
    gl.uniform1f(u('uTime'), state.time);
    gl.uniform2f(u('uResolution'), canvas.width, canvas.height);
    gl.uniform1f(u('uGloss'), state.gloss);
    gl.uniform1f(u('uDepth'), state.depth);
    gl.uniform1f(u('uDensity'), density);
    gl.uniform1f(u('uSpeed'), 1);
    gl.uniform2f(u('uMouse'), state.mx, state.my);
    const stretch = 1 + state.boost * 5;
    gl.uniform1f(u('uStarGlow'), (0.05 * glowIntensity) / Math.pow(stretch, 0.6));
    gl.uniform1f(u('uFlareGain'), glowIntensity * flareIntensity);
    gl.uniform1f(u('uSquash'), 1 - 1 / (stretch * stretch));
    gl.uniform1f(u('uTwinkleIntensity'), twinkleIntensity);
    gl.uniform1f(u('uRotationAngle'), state.angle);
    gl.uniform1f(u('uRepulsionStrength'), repulsionStrength);
    gl.uniform1f(u('uMouseActiveFactor'), state.active);
    gl.uniform1i(u('uLayers'), layers);
    gl.uniform3fv(u('uColors'), colors);
    gl.uniform1i(u('uColorCount'), palette.length);
    gl.uniform1f(u('uWarp'), state.boost);
    const fade = Math.min(1, state.reveal / 0.35);
    gl.uniform1f(u('uReveal'), fade * fade * (3 - 2 * fade));
    gl.uniform1f(u('uOpacity'), opacity);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const frame = (now: number): void => {
    raf = 0;
    if (!alive || !visible || document.hidden) return;
    const dt = last ? clamp((now - last) / 1000, 0.0005, 0.05) : 1 / 60;
    last = now;
    const motion = reduceMotion ? 0 : 1;

    if (intro && !reduceMotion && state.reveal < 1) {
      state.reveal = Math.min(1, state.reveal + dt / INTRO_SECONDS);
      state.boost = Math.max(state.boost, (1 - state.reveal) ** 2 * 1.4);
    } else {
      state.reveal = 1;
    }

    const flight = starSpeed / 10;
    state.time += dt * motion;
    state.gloss += dt * flight * motion;
    state.depth += dt * flight * motion * (1 + state.boost * 14);
    state.angle += dt * rotationSpeed * motion;
    state.boost *= Math.exp(-dt * 1.3);
    if (state.boost < 0.001) state.boost = 0;

    const follow = 1 - Math.exp(-dt / 0.325);
    const engaged = pointer.inside && !reduceMotion;
    if (engaged) {
      state.mx += (pointer.x - state.mx) * follow;
      state.my += (pointer.y - state.my) * follow;
    }
    const target = engaged ? 1 : 0;
    state.active += (target - state.active) * follow;
    if (Math.abs(target - state.active) < 0.001) state.active = target;

    render();
    const busy = motion > 0 || state.boost > 0 || state.active !== target || state.reveal < 1;
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  };

  const wake = (): void => {
    if (raf === 0 && alive && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };

  const resize = (): void => {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.max(1, Math.round(Math.max(1, element.clientWidth) * ratio));
    canvas.height = Math.max(1, Math.round(Math.max(1, element.clientHeight) * ratio));
    render();
    wake();
  };

  // Kursor dibaca dari window karena konten hero berada di atas kanvas dan menangkap event.
  const locate = (event: PointerEvent): void => {
    const rect = element.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    pointer.x = x / Math.max(1, rect.width);
    pointer.y = 1 - y / Math.max(1, rect.height);
  };

  const onPointerMove = (event: PointerEvent): void => {
    locate(event);
    wake();
  };

  const onPointerDown = (event: PointerEvent): void => {
    locate(event);
    if (!pointer.inside || !clickWarp || reduceMotion || !active) return;
    state.boost = Math.min(1.6, state.boost + 1);
    wake();
  };

  const onPointerUp = (event: PointerEvent): void => {
    if (event.pointerType !== 'mouse') pointer.inside = false;
  };

  const onPointerLeave = (): void => {
    pointer.inside = false;
  };

  const onVisibility = (): void => {
    last = 0;
    wake();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(element);
  const intersection = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible) {
      last = 0;
      wake();
    }
  });
  intersection.observe(element);

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('visibilitychange', onVisibility);

  const dispose: Cleanup = () => {
    alive = false;
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    intersection.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    gl.deleteProgram(base.program);
    if (active) gl.deleteProgram(active.program);
    gl.deleteBuffer(buffer);
    gl.deleteVertexArray(vao);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };

  return { element, dispose };
}
