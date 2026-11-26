/**
 * Alat lokal (hanya `npm run dev`, tidak ikut build) yang membuat gambar kartu dari model GLB asli.
 * Berjalan tanpa three.js: parser glTF dan renderer WebGL2 kecil ada di file ini, dekoder Draco
 * dimuat dari public/draco/gltf. Latar, bintang, bracket, dan barcode berasal dari tools/card-bg/*.svg,
 * semua teks digambar dengan font sans (Inter).
 *
 * Keluaran: cards/<id>.png (1000x1400) dan cards/thumb/<id>.webp (640x896).
 */
const CARD_W = 1000;
const CARD_H = 1400;
const THUMB_W = 640;
const THUMB_H = 896;
const GL_SIZE = 1200;
const ART_SIZE = 600; // diameter bola pas-muat (zoom 1) di kartu, dalam piksel
const FRAME = 1.5; // bingkai render 1,5x lebih lebar agar cincin atau panel surya tidak terpotong
const ART_CENTER = { x: 500, y: 640 };
const FOV = (28 * Math.PI) / 180;
const SANS = 'Inter, "Segoe UI", Roboto, Arial, sans-serif';
const COLOR = { accent: '#d9f94b', text: '#f4f4f5', soft: '#8a8f98' };

/** Sudut awal per kartu (derajat). Atur lewat slider di halaman; nilai ini hanya titik mulai. */
const START_VIEW = {
  sun: { unlit: true },
  earth: { yaw: -110 },
  pluto: { yaw: -20, pitch: 40 },
  saturn: { pitch: 55, zoom: 1.3 },
  rocket: { yaw: 20, roll: -35, zoom: 1.35 },
  iss: { yaw: 35, pitch: 20, zoom: 1.3 },
};
const startView = (id) => ({ yaw: 0, pitch: 0, roll: 0, zoom: 1, unlit: false, ...(START_VIEW[id] ?? {}) });

/* ---------- Matriks 4x4 (column-major) ---------- */
const DEG = Math.PI / 180;
const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + r] * b[c * 4 + k];
      out[c * 4 + r] = sum;
    }
  }
  return out;
}
function translation(x, y, z) {
  const m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}
function scaling(s) {
  const m = identity();
  m[0] = s;
  m[5] = s;
  m[10] = s;
  return m;
}
function rotX(a) {
  const m = identity();
  const c = Math.cos(a);
  const s = Math.sin(a);
  m[5] = c;
  m[6] = s;
  m[9] = -s;
  m[10] = c;
  return m;
}
function rotY(a) {
  const m = identity();
  const c = Math.cos(a);
  const s = Math.sin(a);
  m[0] = c;
  m[2] = -s;
  m[8] = s;
  m[10] = c;
  return m;
}
function rotZ(a) {
  const m = identity();
  const c = Math.cos(a);
  const s = Math.sin(a);
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  return m;
}
function fromTRS(t, q, s) {
  const [x, y, z, w] = q;
  const m = identity();
  m[0] = (1 - 2 * (y * y + z * z)) * s[0];
  m[1] = 2 * (x * y + w * z) * s[0];
  m[2] = 2 * (x * z - w * y) * s[0];
  m[4] = 2 * (x * y - w * z) * s[1];
  m[5] = (1 - 2 * (x * x + z * z)) * s[1];
  m[6] = 2 * (y * z + w * x) * s[1];
  m[8] = 2 * (x * z + w * y) * s[2];
  m[9] = 2 * (y * z - w * x) * s[2];
  m[10] = (1 - 2 * (x * x + y * y)) * s[2];
  m[12] = t[0];
  m[13] = t[1];
  m[14] = t[2];
  return m;
}
function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}
const eulerXYZ = (rx, ry, rz) => multiply(rotX(rx), multiply(rotY(ry), rotZ(rz)));

/* ---------- Pembaca glTF/GLB ---------- */
const COMPONENT = {
  5120: ['getInt8', 1, 127],
  5121: ['getUint8', 1, 255],
  5122: ['getInt16', 2, 32767],
  5123: ['getUint16', 2, 65535],
  5125: ['getUint32', 4, 1],
  5126: ['getFloat32', 4, 1],
};
const TYPE_SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

async function fetchGlb(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error(`${url}: bukan file GLB`);
  let offset = 12;
  let json = null;
  let bin = null;
  while (offset < buffer.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, start, length)));
    else if (type === 0x004e4942) bin = buffer.slice(start, start + length);
    offset = start + length;
  }
  if (!json || !bin) throw new Error(`${url}: GLB tidak lengkap`);
  return { json, bin };
}

function readAccessor(gltf, index, asIndices = false) {
  const acc = gltf.json.accessors[index];
  const size = TYPE_SIZE[acc.type];
  const [getter, bytes, norm] = COMPONENT[acc.componentType];
  const out = asIndices ? new Uint32Array(acc.count * size) : new Float32Array(acc.count * size);
  if (acc.bufferView === undefined) return out;
  const bv = gltf.json.bufferViews[acc.bufferView];
  const base = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const stride = bv.byteStride ?? size * bytes;
  const view = new DataView(gltf.bin);
  const scale = acc.normalized && !asIndices ? 1 / norm : 1;
  for (let i = 0; i < acc.count; i += 1) {
    for (let k = 0; k < size; k += 1) out[i * size + k] = view[getter](base + i * stride + k * bytes, true) * scale;
  }
  return out;
}

let dracoPromise = null;
function loadDraco() {
  dracoPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/draco/gltf/draco_decoder.js';
    script.onload = () => {
      // Jangan di-await langsung: objek modul Emscripten punya `then` dan bisa menggantung.
      // eslint-disable-next-line no-undef
      DracoDecoderModule({}).then((module) => resolve(module), reject);
    };
    script.onerror = () => reject(new Error('draco_decoder.js gagal dimuat dari /draco/gltf/'));
    document.head.append(script);
  });
  return dracoPromise;
}

async function decodeDraco(gltf, ext) {
  const draco = await loadDraco();
  const bv = gltf.json.bufferViews[ext.bufferView];
  const bytes = new Int8Array(gltf.bin, bv.byteOffset ?? 0, bv.byteLength);
  const decoder = new draco.Decoder();
  const buffer = new draco.DecoderBuffer();
  buffer.Init(bytes, bytes.length);
  const mesh = new draco.Mesh();
  const status = decoder.DecodeBufferToMesh(buffer, mesh);
  if (!status.ok() || mesh.ptr === 0) throw new Error('Dekode Draco gagal');

  const points = mesh.num_points();
  const attributes = {};
  for (const [name, id] of Object.entries(ext.attributes)) {
    const attribute = decoder.GetAttributeByUniqueId(mesh, id);
    const size = attribute.num_components();
    const data = new draco.DracoFloat32Array();
    decoder.GetAttributeFloatForAllPoints(mesh, attribute, data);
    const array = new Float32Array(points * size);
    for (let i = 0; i < array.length; i += 1) array[i] = data.GetValue(i);
    draco.destroy(data);
    attributes[name] = array;
  }
  const count = mesh.num_faces() * 3;
  const pointer = draco._malloc(count * 4);
  decoder.GetTrianglesUInt32Array(mesh, count * 4, pointer);
  const indices = new Uint32Array(draco.HEAPU32.buffer, pointer, count).slice();
  draco._free(pointer);
  draco.destroy(mesh);
  draco.destroy(buffer);
  draco.destroy(decoder);
  return { attributes, indices };
}

function smoothNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const e1 = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
    const e2 = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k += 1) normals[v + k] += n[k];
  }
  return normals;
}

/* ---------- Renderer WebGL2 ---------- */
const glCanvas = document.createElement('canvas');
glCanvas.width = GL_SIZE;
glCanvas.height = GL_SIZE;
const gl = glCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
if (!gl) throw new Error('WebGL2 tidak tersedia di browser ini');

const VERTEX = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aUv;
uniform mat4 uModel; uniform mat4 uView; uniform mat4 uProj;
out vec3 vNormal; out vec2 vUv;
void main(){
  mat4 mv = uView * uModel;
  vNormal = mat3(mv) * aNormal;
  vUv = aUv;
  gl_Position = uProj * mv * vec4(aPos, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vNormal; in vec2 vUv;
uniform vec4 uBase; uniform vec3 uEmissive; uniform float uMetal; uniform float uCutoff; uniform bool uUnlit;
uniform sampler2D uBaseTex; uniform bool uHasBase; uniform sampler2D uEmTex; uniform bool uHasEm;
out vec4 outColor;
vec3 toLinear(vec3 c){ return pow(c, vec3(2.2)); }
vec3 toSrgb(vec3 c){ return pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2)); }
void main(){
  vec4 base = uBase;
  if (uHasBase) { vec4 t = texture(uBaseTex, vUv); base *= vec4(toLinear(t.rgb), t.a); }
  if (uCutoff > 0.0 && base.a < uCutoff) discard;
  vec3 emissive = uEmissive;
  if (uHasEm) emissive *= toLinear(texture(uEmTex, vUv).rgb);
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 color;
  if (uUnlit) {
    color = base.rgb * 1.15 + emissive;
  } else {
    vec3 key = normalize(vec3(-0.55, 0.45, 0.7));
    vec3 fill = normalize(vec3(0.8, -0.2, -0.5));
    float diffuse = max(dot(n, key), 0.0);
    float back = max(dot(n, fill), 0.0);
    float sky = 0.5 + 0.5 * n.y;
    vec3 ambient = mix(vec3(0.16, 0.17, 0.2), vec3(0.34, 0.36, 0.42), sky);
    vec3 half_ = normalize(key + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(n, half_), 0.0), 36.0) * (0.12 + 0.35 * uMetal);
    color = base.rgb * (ambient + vec3(1.05) * diffuse + vec3(0.18, 0.22, 0.32) * back) + vec3(spec) + emissive;
  }
  float alpha = base.a;
  outColor = vec4(toSrgb(color) * alpha, alpha);
}`;

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}
const program = gl.createProgram();
gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
gl.linkProgram(program);
if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
const U = Object.fromEntries(
  ['uModel', 'uView', 'uProj', 'uBase', 'uEmissive', 'uMetal', 'uCutoff', 'uUnlit', 'uBaseTex', 'uHasBase', 'uEmTex', 'uHasEm'].map((name) => [name, gl.getUniformLocation(program, name)]),
);

function createTexture(bitmap) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return texture;
}

async function loadTexture(gltf, textureIndex, cache) {
  if (textureIndex === undefined) return null;
  if (cache.has(textureIndex)) return cache.get(textureIndex);
  const def = gltf.json.textures[textureIndex];
  const source = def.source ?? def.extensions?.EXT_texture_webp?.source ?? def.extensions?.KHR_texture_basisu?.source;
  const image = gltf.json.images[source];
  let blob;
  if (image.bufferView !== undefined) {
    const bv = gltf.json.bufferViews[image.bufferView];
    blob = new Blob([gltf.bin.slice(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength)], { type: image.mimeType });
  } else {
    blob = await (await fetch(image.uri)).blob();
  }
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const texture = createTexture(bitmap);
  cache.set(textureIndex, texture);
  return texture;
}

function uploadPrimitive(positions, normals, uvs, indices) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const attach = (location, data, size) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  };
  attach(0, positions, 3);
  attach(1, normals, 3);
  attach(2, uvs, 2);
  const index = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return vao;
}

async function buildMaterial(gltf, index, cache) {
  const def = index === undefined ? {} : gltf.json.materials[index];
  const pbr = def.pbrMetallicRoughness ?? {};
  return {
    base: pbr.baseColorFactor ?? [1, 1, 1, 1],
    baseTex: await loadTexture(gltf, pbr.baseColorTexture?.index, cache),
    emissive: def.emissiveFactor ?? [0, 0, 0],
    emissiveTex: await loadTexture(gltf, def.emissiveTexture?.index, cache),
    metal: pbr.metallicFactor ?? 0,
    blend: def.alphaMode === 'BLEND',
    cutoff: def.alphaMode === 'MASK' ? (def.alphaCutoff ?? 0.5) : 0,
  };
}

/** Memuat GLB menjadi daftar primitive siap gambar, beserta titik pusat dan radius dalam ruang terputar. */
async function loadModel(card) {
  const gltf = await fetchGlb(`/${card.visual.src}`);
  const { json } = gltf;
  const [rx, ry, rz] = card.visual.rotationDeg ?? [0, 0, 0];
  const base = eulerXYZ(rx * DEG, ry * DEG, rz * DEG);
  const textureCache = new Map();
  const primitives = [];

  const visit = async (nodeIndex, parent) => {
    const node = json.nodes[nodeIndex];
    const local = node.matrix
      ? Float32Array.from(node.matrix)
      : fromTRS(node.translation ?? [0, 0, 0], node.rotation ?? [0, 0, 0, 1], node.scale ?? [1, 1, 1]);
    const world = multiply(parent, local);
    if (node.mesh !== undefined) {
      for (const prim of json.meshes[node.mesh].primitives) {
        if ((prim.mode ?? 4) !== 4) continue;
        let positions;
        let normals;
        let uvs;
        let indices;
        const draco = prim.extensions?.KHR_draco_mesh_compression;
        if (draco) {
          const decoded = await decodeDraco(gltf, draco);
          positions = decoded.attributes.POSITION;
          normals = decoded.attributes.NORMAL;
          uvs = decoded.attributes.TEXCOORD_0;
          indices = decoded.indices;
        } else {
          positions = readAccessor(gltf, prim.attributes.POSITION);
          normals = prim.attributes.NORMAL === undefined ? undefined : readAccessor(gltf, prim.attributes.NORMAL);
          uvs = prim.attributes.TEXCOORD_0 === undefined ? undefined : readAccessor(gltf, prim.attributes.TEXCOORD_0);
          indices = prim.indices === undefined ? Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) : readAccessor(gltf, prim.indices, true);
        }
        normals ??= smoothNormals(positions, indices);
        uvs ??= new Float32Array((positions.length / 3) * 2);
        const material = await buildMaterial(gltf, prim.material, textureCache);
        const vao = uploadPrimitive(positions, normals, uvs, indices);
        primitives.push({ positions, world: multiply(base, world), vao, count: indices.length, material });
      }
    }
    for (const child of node.children ?? []) await visit(child, world);
  };
  const scene = json.scenes[json.scene ?? 0];
  for (const root of scene.nodes) await visit(root, identity());
  if (primitives.length === 0) throw new Error(`Model ${card.id} tidak berisi mesh`);

  // Pusat = tengah kotak pembatas, radius = vertex terjauh dari pusat (sama seperti di AR).
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const eachVertex = (visitor) => {
    for (const prim of primitives) {
      const m = prim.world;
      const p = prim.positions;
      for (let i = 0; i < p.length; i += 3) {
        visitor(
          m[0] * p[i] + m[4] * p[i + 1] + m[8] * p[i + 2] + m[12],
          m[1] * p[i] + m[5] * p[i + 1] + m[9] * p[i + 2] + m[13],
          m[2] * p[i] + m[6] * p[i + 1] + m[10] * p[i + 2] + m[14],
        );
      }
    }
  };
  eachVertex((x, y, z) => {
    min[0] = Math.min(min[0], x); max[0] = Math.max(max[0], x);
    min[1] = Math.min(min[1], y); max[1] = Math.max(max[1], y);
    min[2] = Math.min(min[2], z); max[2] = Math.max(max[2], z);
  });
  const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  let radius = 0;
  eachVertex((x, y, z) => {
    radius = Math.max(radius, Math.hypot(x - center[0], y - center[1], z - center[2]));
  });
  return { primitives, center, radius };
}

function renderModel(model, view) {
  gl.viewport(0, 0, GL_SIZE, GL_SIZE);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(program);

  const distance = (FRAME / Math.sin(FOV / 2)) / view.zoom;
  gl.uniformMatrix4fv(U.uView, false, translation(0, 0, -distance));
  gl.uniformMatrix4fv(U.uProj, false, perspective(FOV, 1, 0.1, 100));
  const pivot = multiply(rotZ(view.roll * DEG), multiply(rotX(view.pitch * DEG), rotY(view.yaw * DEG)));
  const fit = multiply(pivot, multiply(scaling(1 / model.radius), translation(-model.center[0], -model.center[1], -model.center[2])));

  const ordered = [...model.primitives].sort((a, b) => Number(a.material.blend) - Number(b.material.blend));
  for (const prim of ordered) {
    const mat = prim.material;
    gl.depthMask(!mat.blend);
    gl.uniformMatrix4fv(U.uModel, false, multiply(fit, prim.world));
    gl.uniform4fv(U.uBase, mat.base);
    gl.uniform3fv(U.uEmissive, mat.emissive);
    gl.uniform1f(U.uMetal, mat.metal);
    gl.uniform1f(U.uCutoff, mat.cutoff);
    gl.uniform1i(U.uUnlit, view.unlit ? 1 : 0);
    gl.uniform1i(U.uHasBase, mat.baseTex ? 1 : 0);
    gl.uniform1i(U.uHasEm, mat.emissiveTex ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mat.baseTex);
    gl.uniform1i(U.uBaseTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, mat.emissiveTex);
    gl.uniform1i(U.uEmTex, 1);
    gl.bindVertexArray(prim.vao);
    gl.drawElements(gl.TRIANGLES, prim.count, gl.UNSIGNED_INT, 0);
  }
  gl.depthMask(true);
}

/* ---------- Kartu ---------- */
function drawText(ctx, value, x, y, font, color, align = 'left', spacing = '0px') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.letterSpacing = spacing;
  ctx.fillText(value, x, y);
}

function drawLabels(ctx, card, total) {
  const serial = `#${String(card.targetIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  drawText(ctx, serial, 60, 190, `600 26px ${SANS}`, COLOR.accent, 'left', '1px');
  drawText(ctx, card.category.toUpperCase(), 940, 190, `500 22px ${SANS}`, COLOR.soft, 'right', '1.5px');
  drawText(ctx, card.name, 60, 1100, `700 92px ${SANS}`, COLOR.text, 'left', '-3px');
  card.facts.slice(0, 2).forEach((fact, i) => {
    const y = 1196 + i * 34;
    drawText(ctx, fact.label, 60, y, `400 24px ${SANS}`, COLOR.soft);
    drawText(ctx, fact.value, 940, y, `600 24px ${SANS}`, COLOR.text, 'right');
  });
  drawText(ctx, 'AstroCard AR', 840, 1326, `500 20px ${SANS}`, COLOR.soft, 'right', '0.5px');
}

async function loadBackground(card) {
  const image = new Image();
  image.src = `/tools/card-bg/${String(card.targetIndex).padStart(2, '0')}-${card.id}.svg`;
  await image.decode();
  return image;
}

let totalCards = 0;
function drawCard(slot) {
  const ctx = slot.canvas.getContext('2d');
  if (!slot.background) return;
  ctx.clearRect(0, 0, CARD_W, CARD_H);
  ctx.drawImage(slot.background, 0, 0, CARD_W, CARD_H);
  if (slot.model) {
    renderModel(slot.model, slot.view);
    const frame = ART_SIZE * FRAME;
    ctx.drawImage(glCanvas, ART_CENTER.x - frame / 2, ART_CENTER.y - frame / 2, frame, frame);
  }
  drawLabels(ctx, slot.card, totalCards);
}

function slider(label, min, max, step, value, onInput) {
  const row = document.createElement('label');
  const name = document.createElement('span');
  name.textContent = label;
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min, max, step, value });
  const out = document.createElement('output');
  out.textContent = String(value);
  input.addEventListener('input', () => {
    out.textContent = input.value;
    onInput(Number(input.value));
  });
  row.append(name, input, out);
  return row;
}

function createSlot(card, grid) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const slot = { card, canvas, view: startView(card.id), model: null, background: null };
  let queued = false;
  const redraw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      drawCard(slot);
    });
  };
  const caption = document.createElement('figcaption');
  caption.textContent = `${card.name} (${card.id})`;
  const figure = document.createElement('figure');
  figure.append(
    canvas,
    caption,
    slider('Putar', -180, 180, 5, slot.view.yaw, (v) => { slot.view.yaw = v; redraw(); }),
    slider('Miring', -80, 80, 5, slot.view.pitch, (v) => { slot.view.pitch = v; redraw(); }),
    slider('Roll', -180, 180, 5, slot.view.roll, (v) => { slot.view.roll = v; redraw(); }),
    slider('Zoom', 0.5, 1.8, 0.05, slot.view.zoom, (v) => { slot.view.zoom = v; redraw(); }),
  );
  grid.append(figure);
  slot.redraw = redraw;
  return slot;
}

/* ---------- ZIP tanpa kompresi (metode store) ---------- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(data) {
  let c = 0xffffffff;
  for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function buildZip(entries) {
  const encoder = new TextEncoder();
  const body = [];
  const directory = [];
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  let offset = 0;
  let directorySize = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const size = entry.data.length;
    const crc = crc32(entry.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    body.push(local.buffer, name, entry.data);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(12, time, true);
    central.setUint16(14, date, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, size, true);
    central.setUint32(24, size, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    directory.push(central.buffer, name);
    offset += 30 + name.length + size;
    directorySize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...body, ...directory, end.buffer], { type: 'application/zip' });
}

function canvasBytes(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error(`Gagal membuat ${type}`));
      else blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)));
    }, type, quality);
  });
}

async function exportEntries(slots) {
  const thumb = document.createElement('canvas');
  thumb.width = THUMB_W;
  thumb.height = THUMB_H;
  const ctx = thumb.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const entries = [];
  for (const slot of slots) {
    drawCard(slot);
    entries.push({ name: `cards/${slot.card.id}.png`, data: await canvasBytes(slot.canvas, 'image/png') });
    ctx.clearRect(0, 0, THUMB_W, THUMB_H);
    ctx.drawImage(slot.canvas, 0, 0, THUMB_W, THUMB_H);
    entries.push({ name: `cards/thumb/${slot.card.id}.webp`, data: await canvasBytes(thumb, 'image/webp', 0.9) });
  }
  return entries;
}

async function loadCards() {
  const response = await fetch('/src/data/cards.json');
  if (!response.ok) throw new Error('src/data/cards.json tidak bisa dimuat');
  return JSON.parse(await response.text());
}

async function main() {
  const grid = document.getElementById('grid');
  const status = document.getElementById('status');
  const download = document.getElementById('download');

  await Promise.all(['400 24px Inter', '500 22px Inter', '600 26px Inter', '700 92px Inter'].map((font) => document.fonts.load(font)));
  const cards = (await loadCards()).sort((a, b) => a.targetIndex - b.targetIndex);
  totalCards = cards.length;
  const slots = cards.map((card) => createSlot(card, grid));

  let done = 0;
  for (const slot of slots) {
    try {
      slot.background = await loadBackground(slot.card);
      slot.model = await loadModel(slot.card);
      drawCard(slot);
    } catch (error) {
      console.error(`Kartu ${slot.card.id} gagal dirender`, error);
      status.textContent = `Gagal pada ${slot.card.name}: ${error.message}`;
      window.__cardsError = `${slot.card.id}: ${error.message}`;
      return;
    }
    done += 1;
    status.textContent = `Memuat ${done} dari ${slots.length}...`;
  }

  status.textContent = `${slots.length} kartu siap.`;
  download.disabled = false;
  download.addEventListener('click', async () => {
    download.disabled = true;
    status.textContent = 'Menyusun ZIP...';
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(buildZip(await exportEntries(slots)));
      link.download = 'astrocard-kartu.zip';
      link.click();
      URL.revokeObjectURL(link.href);
      status.textContent = 'ZIP terunduh. Ekstrak ke folder public/.';
    } catch (error) {
      console.error(error);
      status.textContent = 'Gagal membuat ZIP, lihat console.';
    } finally {
      download.disabled = false;
    }
  });

  // Dipakai skrip otomatis (tanpa klik) untuk mengatur sudut dan mengambil hasil.
  window.__cards = {
    setView(id, patch) {
      const slot = slots.find((s) => s.card.id === id);
      Object.assign(slot.view, patch);
      drawCard(slot);
    },
    views: () => Object.fromEntries(slots.map((s) => [s.card.id, { ...s.view }])),
    async exportBase64() {
      const entries = await exportEntries(slots);
      return entries.map((e) => ({ name: e.name, b64: btoa(Array.from(e.data, (b) => String.fromCharCode(b)).join('')) }));
    },
  };
  window.__cardsReady = true;
}

main().catch((error) => {
  console.error(error);
  window.__cardsError = String(error);
  document.getElementById('status').textContent = `Gagal: ${error.message}`;
});
