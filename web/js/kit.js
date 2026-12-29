// Materials, textures and the static-geometry batcher used to draw the office.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Shape } from './shape.js';
import { P } from './pieces.js';

/* ---------- procedural textures ---------- */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Tiling value noise, summed over octaves.
function noise(seed) {
  const r = rng(seed), N = 64, g = new Float32Array(N * N).map(() => r());
  const at = (x, y, p) => g[((y % p + p) % p) * N + ((x % p + p) % p)];
  const one = (x, y, p) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (at(i, j, p) * (1 - u) + at(i + 1, j, p) * u) * (1 - v) + (at(i, j + 1, p) * (1 - u) + at(i + 1, j + 1, p) * u) * v; };
  return (u, v, px, py = px, oct = 4) => { let s = 0, a = .5, t = 0; for (let o = 0; o < oct; o++) { const p = Math.min(64, px << o); s += a * one(u * p, v * (py << o), Math.min(64, Math.max(p, py << o))); t += a; a *= .5; } return s / t; };
}
function paint(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const p = fn(i / w, j / h); im.data[k] = p[0]; im.data[k + 1] = p[1]; im.data[k + 2] = p[2]; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0); return c;
}
export function tex(canvas, repeat = true) {
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function speckle(a, b, seed = 4, f = 16) { const n = noise(seed), r = rng(seed); return paint(512, 512, (u, v) => mix(a, b, Math.min(1, Math.max(0, n(u, v, f, f, 4) * .8 + r() * .35 - .1)))); }
/* ---------- materials ---------- */
// field.js puts the stored light into every standard material; materials with a change of their own call hooks.lit.
export const hooks = { lit: () => {} };
const std = (o, tile) => { const m = new THREE.MeshStandardMaterial(o); m.userData.tile = tile || 0; return m; };
const loader = new THREE.TextureLoader(), pics = {}, MEAN = { stone: [.687, .648, .593], planks: [.469, .296, .149], oak: [.542, .346, .169], walnut: [.159, .073, .035], carpet: [.519, .519, .519], fabric: [.552, .552, .552] };
export const ready = []; // pictures still loading
const pic = (n, colour) => pics[n] ||= (() => { let ok; ready.push(new Promise(r => ok = r)); const t = loader.load(`tex/${n}.webp`, ok, undefined, ok); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; })();
// A material with a picture. For the grey ones (cloth, carpet) the colour is the colour you see.
const pict = (n, tile, o = {}, bump = 1) => { const { color, ...q } = o, m = std({ map: pic(n, true), normalMap: pic(n + '_n'), roughness: .8, ...q }, tile), k = MEAN[n]; m.normalScale.setScalar(bump); if (color != null) { m.color.set(color); if (k[0] === k[2]) m.color.multiplyScalar(1 / k[0]); } m.userData.avg = k; if (n === 'oak' || n === 'walnut') m.userData.wood = true; return m; };
const skin = (n, tile, o, bump = 1) => { const m = std({ normalMap: pic(n + '_n'), ...o }, tile); m.normalScale.setScalar(bump); return m; };
export const dressed = std, picOf = n => ({ map: pic(n, true), normalMap: pic(n + '_n'), avg: MEAN[n] });
const light = (c, k) => { const m = new THREE.MeshBasicMaterial({ color: c }); m.color.multiplyScalar(k); return m; };
export const M = {};
export function makeMaterials() {
  const cloth = (c, t = .42) => pict('fabric', t, { color: c, roughness: 1 }, 1.1), hide = c => skin('leather', .32, { color: c, roughness: .44 }, .9);
  Object.assign(M, {
    marble: pict('stone', 4.8, { roughness: .2, color: 0xfffaf2 }, .5), tile: pict('stone', 4.8, { roughness: .19, color: 0xfff3e2 }, .5), stoneTop: pict('stone', 2.4, { roughness: .2, color: 0xffffff }, .1), stone: std({ color: 0x9a9791, roughness: .42 }),
    oak: pict('oak', 1.1, { roughness: .55, color: 0xfff4e6 }, .5), oakFloor: pict('planks', 1.6, { roughness: .42, color: 0xfff0dc }, .6), walnut: pict('walnut', 1.1, { roughness: .5, color: 0xffffff }, .5), espresso: pict('walnut', 1.1, { roughness: .55, color: 0xb9a79c }, .5), mahog: pict('walnut', 1.2, { roughness: .4, color: 0xffeadb }, .4),
    carpet: pict('carpet', 1.1, { color: 0x6f7d88, roughness: 1 }, 1.2), carpetSage: pict('carpet', 1.1, { color: 0x8fa598, roughness: 1 }, 1.2), carpetWarm: pict('carpet', 1.1, { color: 0xb5a48c, roughness: 1 }, 1.2), rug: pict('carpet', .9, { color: 0x3c7f80, roughness: 1 }, 1.3), rugRed: pict('carpet', .9, { color: 0x86302b, roughness: 1 }, 1.4), rugWarm: pict('carpet', .9, { color: 0xb9ab97, roughness: 1 }, 1.4), rugDark: pict('carpet', .9, { color: 0x6b655f, roughness: 1 }, 1.4),
    felt: cloth(0x6a4a86, .5), felt2: cloth(0xa99ac0, .5), matA: pict('carpet', .6, { color: 0x1f6b57, roughness: 1 }), matB: pict('carpet', .6, { color: 0x7c2f3b, roughness: 1 }), epoxy: std({ color: 0xa9adab, roughness: .3 }),
    wall: skin('plaster', 1, { color: 0xf0e9dc, roughness: .93 }, .35), ceil: skin('plaster', 1.3, { color: 0xf5f3ee, roughness: .96 }, .2), wallExt: skin('plaster', .7, { color: 0xd8d3c8, roughness: .95 }, .8), accent: skin('plaster', 1, { color: 0x8fa3a6, roughness: .93 }, .35), greyWall: skin('plaster', 1, { color: 0xb6bcc4, roughness: .8 }, .3),
    cap: std({ color: 0x17343a, roughness: .5 }), skirt: std({ color: 0xcfc8bb, roughness: .55 }), jade: pict('stone', 2.4, { roughness: .2, color: 0xc9e3d3 }, .3), capL: std({ color: 0xe4e2dc, roughness: .6 }), plinth: std({ color: 0x5d5a55, roughness: .8 }), slab: std({ color: 0xd9dbd8, roughness: .85 }), pave: std({ color: 0xc4c9c7, roughness: .92 }),
    steel: std({ color: 0x1d1f23, roughness: .44, metalness: .3 }), dark: std({ color: 0x202327, roughness: .55 }), plastic: std({ color: 0x3a4148, roughness: .55 }), chrome: std({ color: 0xdadcdd, roughness: .16, metalness: 1 }), brushed: std({ color: 0xc6c8ca, roughness: .38, metalness: 1 }), alu: std({ color: 0xc9ccd0, roughness: .36, metalness: .92 }), brass: std({ color: 0xc8a468, roughness: .3, metalness: 1 }), greyM: std({ color: 0x7e858c, roughness: .44, metalness: .35 }), server: std({ color: 0x3c4148, roughness: .42, metalness: .4 }),
    white: std({ color: 0xf1efea, roughness: .42 }), gloss: std({ color: 0xf5f3ee, roughness: .16 }), paper: std({ color: 0xf4f2ec, roughness: .92 }), card: std({ color: 0xb08d60, roughness: .95 }), rubber: std({ color: 0x202226, roughness: .78 }), glassDark: std({ color: 0x0a0d12, roughness: .12 }),
    chair: cloth(0x3d434c, .34), chairTeal: cloth(0x3f7f86, .34), chairNavy: cloth(0x2f4a78, .34), chairRust: cloth(0xa85a3c, .34), mustard: cloth(0xcfa14c), linen: cloth(0xd8cfbf), cream: cloth(0xe8e0d2), sofaGrey: cloth(0xb9b2a8, .5), sofaDark: hide(0x2a2523), sofaGold: cloth(0xcfa765, .5), sofaBlue: cloth(0x4a8583, .5), leather: hide(0x7b4c2c), leatherB: hide(0x26211f),
    teal: std({ color: 0x0f8f8c, roughness: .5 }), coral: std({ color: 0xc2452f, roughness: .6 }), red: std({ color: 0xb3261e, roughness: .32 }), tint: std({ vertexColors: true, roughness: .5 }),
    leaf: std({ color: 0x4f8f3e, roughness: .5, side: THREE.DoubleSide }), leafDark: std({ color: 0x2d6b38, roughness: .5, side: THREE.DoubleSide }), leafV: std({ color: 0x4c8a40, roughness: .46, side: THREE.DoubleSide, vertexColors: true }), stem: std({ color: 0x7c9a46, roughness: .6 }), soil: std({ color: 0x3a2a1e, roughness: 1 }), potDark: skin('plaster', .4, { color: 0x3b3f44, roughness: .55 }, .8), potW: std({ color: 0xe9e6df, roughness: .38 }), bark: std({ color: 0x6b5038, roughness: .9 }),
    pastry: std({ color: 0xc98a45, roughness: .8 }), bookA: std({ color: 0x27405e, roughness: .8 }), bookB: std({ color: 0xb48a3a, roughness: .8 }), bookC: std({ color: 0x7c2f2b, roughness: .8 }),
    glow: light(0x35b8ee, 1.5), glowWarm: light(0xffe2b0, 2.2), led: light(0xffdba8, 2.6), shade: light(0xffe3b5, 1.8), lampW: light(0xffeed6, 5), ledG: light(0x35e08a, 1.4), ledB: light(0x35b8ee, 1.8),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xd9e8e5, roughness: .05, metalness: 0, transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }),
  });
  const mesh = M.mesh = std({ color: 0x2a2e35, roughness: .85, side: THREE.DoubleSide }); mesh.alphaToCoverage = true; mesh.defines = { ...mesh.defines, USE_UV: '' }; // the woven back of a chair, with real holes from near
  mesh.onBeforeCompile = s => { hooks.lit(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec2 mq = vUv * vec2(230., 165.); mq.x += .5 * mod(floor(mq.y), 2.); vec2 mf = abs(fract(mq) - .5); float mw = max(length(dFdx(mq)), length(dFdy(mq))), hole = 1. - smoothstep(.24 - mw * .4, .3 + mw * .4, length(mf)); diffuseColor.a = mix(.74, 1. - hole, smoothstep(.62, .22, mw));').replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);'); };
  M.frost = new THREE.MeshStandardMaterial({ color: 0xf2f6f5, roughness: .7, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide }); M.frost.userData.tile = 0; M.glass.userData.tile = 0; return M;
}
// Names used by pieces.js, and what they are made of here.
const NAMES = () => ({ plast: M.dark, blackM: M.steel, aluD: M.greyM, plastW: M.white, lacq: M.white, fabChair: M.chair, screenDark: M.glassDark, paint: M.tint, paintM: M.tint, glowW: M.lampW, glow: M.led, led: M.ledG, leatherT: M.leather, steel: M.brushed, leaf: M.leafV, potD: M.potDark, twig: M.bark, pampas: M.linen, acryl: M.glass, stone: M.stoneTop, granite: M.stoneTop });

/* ---------- batching ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function worldUV(g, tile) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let a, b;
    if (ay >= ax && ay >= az) { a = p.getX(i); b = p.getZ(i); } else if (ax > az) { a = p.getZ(i); b = p.getY(i); } else { a = p.getX(i); b = p.getY(i); }
    uv[i * 2] = a / tile; uv[i * 2 + 1] = b / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
// Wood: the grain runs along the longest side of each part, and no two boards show the same picture.
let board = 0;
function woodUV(g, tile) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), v = new THREE.Vector3(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) { const q = p.array[i * 3 + k]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; }
  const d = hi.map((h, k) => h - lo[k]), L = d.indexOf(Math.max(...d)), du = (board = (board + .371) % 1), dv = (board * 7.3) % 1;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(n, i); const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)], A = a.indexOf(Math.max(...a)), q = [p.getX(i), p.getY(i), p.getZ(i)], [e, f] = A === L ? [(L + 1) % 3, (L + 2) % 3] : [3 - A - L, L]; uv[i * 2] = q[e] / tile + du; uv[i * 2 + 1] = q[f] / tile + dv; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
export class Batch {
  // fur: what is drawn now is furniture; it gets meshes of its own, so that the empty office can be shown.
  constructor(part) { this.sets = [new Map(), new Map()]; this.fur = 0; this.part = part; } // part: the floor it belongs to, for the stored light
  // own: the shape brings a surface measured in metres
  add(geo, mat, matrix, own) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); const vc = mat.vertexColors, wood = mat.userData.wood, tile = mat.userData.tile;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(vc ? ['color'] : [])].includes(k)) g.deleteAttribute(k); if (vc && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    if (own) { const u = g.attributes.uv, k = tile || 1; if (tile) for (let i = 0; i < u.count; i++) { const a = u.getX(i), b = u.getY(i); wood ? u.setXY(i, b / k, a / k) : u.setXY(i, a / k, b / k); } } else if (wood) woodUV(g, tile);
    g.applyMatrix4(matrix); g.morphAttributes = {};
    if (!own && !wood && (tile || !g.attributes.uv)) worldUV(g, tile || 1);
    const map = this.sets[this.fur]; if (!map.has(mat)) map.set(mat, []); map.get(mat).push(g);
  }
  at(x = 0, z = 0, ry = 0, y = 0) { return new Pen(this, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); }
  build(parent, shadow = true) {
    for (const [fur, map] of this.sets.entries()) for (const [mat, list] of map) {
      const g = mergeGeometries(list, false), m = new THREE.Mesh(g, mat);
      const clear = mat.transparent; m.castShadow = shadow && !clear && !mat.isMeshBasicMaterial; m.receiveShadow = !clear; if (clear) { m.userData.noAO = true; m.renderOrder = 5; }
      if (fur) m.userData.fur = true; if (this.part != null) m.userData.part = this.part; m.matrixAutoUpdate = false; parent.add(m);
    }
    this.sets.forEach(m => m.clear()); return parent;
  }
}
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// Pen: draws primitives in a local frame. y is always the bottom of the shape.
export class Pen {
  constructor(b, m) { this.b = b; this.m = m; }
  at(x, z, ry = 0, y = 0) { return new Pen(this.b, this.m.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z))); }
  put(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) { _q.setFromEuler(_e.set(rx, ry, rz)); _m.compose(_v.set(x, y, z), _q, _s); this.b.add(geo, mat, _m.premultiply(this.m)); return this; }
  box(mat, w, h, d, x, y, z, o = {}) {
    const r = o.r ?? 0;
    const g = r ? memo(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01))) : memo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
    return this.put(g, mat, x, y + h / 2, z, o.rx, o.ry, o.rz);
  }
  cyl(mat, r1, r2, h, x, y, z, o = {}) { return this.put(memo(`c${r1},${r2},${h},${o.n || 20}`, () => new THREE.CylinderGeometry(r1, r2, h, o.n || 20)), mat, x, y + h / 2, z, o.rx, o.ry, o.rz); }
  ball(mat, r, x, y, z) { return this.put(memo('s' + r, () => new THREE.SphereGeometry(r, 18, 12)), mat, x, y, z); }
  // One of the shapes from pieces.js, turned so that its front looks towards +z. key names the shape with its sizes, swap gives other materials.
  piece(key, fn, swap = {}) {
    const g = memo('p' + key, () => { const k = new Shape(); fn(k, P); return k.geometries(); }), N = NAMES(), m = _m.makeRotationY(Math.PI).premultiply(this.m).clone();
    for (const [n, geo] of Object.entries(g)) this.b.add(geo, swap[n] || N[n] || M[n], m, true); return this;
  }
  world(x, z, y = 0) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
}

/* ---------- screens: one canvas per kind ---------- */
export const panels = new Map(); // the displays that show live figures, painted by displays.js: kind -> { c, t }
const LIVE = { ops: [1280, 720], books: [1280, 543], wages: [1280, 543], erp: [1280, 543], market: [1280, 543], tech: [1280, 557], touch: [1280, 704], brand: [1280, 720], board: [1280, 557], money: [1280, 686], people: [1280, 720], solar: [1280, 720] };
export function screen(kind, w = 512, h = 288) {
  const live = LIVE[kind], c = document.createElement('canvas'); [c.width, c.height] = live || [w * 2, h * 2]; const x = c.getContext('2d'), r = rng(kind.length * 97 + w);
  if (live) { x.fillStyle = kind === 'brand' ? '#fff' : '#08303a'; x.fillRect(0, 0, c.width, c.height); const t = tex(c, false), m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); m.userData.tile = 0; panels.set(kind, { c, t }); return m; }
  x.scale(2, 2);
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b2a3a'); g.addColorStop(1, '#0d4a54'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const T = (s, px, py, size, col = '#eafcfb', wt = 600) => { x.fillStyle = col; x.font = `${wt} ${size}px "Anek Latin",sans-serif`; x.fillText(s, px, py); };
  if (kind === 'code') { x.fillStyle = '#101a22'; x.fillRect(0, 0, w, h); for (let i = 0; i < 15; i++) { let px = 24 + (i % 4) * 14; for (let k = 0; k < 4; k++) { const l = 24 + r() * 80; x.fillStyle = ['#59d6c8', '#8ea6ff', '#f0b45c', '#8295a0'][Math.floor(r() * 4)]; x.fillRect(px, 18 + i * 18, l, 7); px += l + 10; } } }
  else if (kind === 'sheet') { x.fillStyle = '#f6f9f9'; x.fillRect(0, 0, w, h); x.fillStyle = '#0f8f8c'; x.fillRect(0, 0, w, 34); for (let i = 0; i < 12; i++) for (let k = 0; k < 7; k++) { x.fillStyle = k ? '#c9d5d8' : '#7e939b'; x.fillRect(16 + k * 70, 50 + i * 20, 24 + r() * 34, 7); } }
  else if (kind === 'doc') { x.fillStyle = '#dfe7e8'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(w * .2, 16, w * .6, h); for (let i = 0; i < 13; i++) { x.fillStyle = i ? '#a6b4b9' : '#163742'; x.fillRect(w * .26, 38 + i * 19, (i ? .3 + r() * .18 : .25) * w, i ? 6 : 11); } }
  else if (kind === 'punch') { x.fillStyle = '#0c1b22'; x.fillRect(0, 0, w, h); T('FACE + CARD', w * .12, h * .15, w * .108); x.strokeStyle = '#4fe3d6'; x.lineWidth = w * .03; x.strokeRect(w * .24, h * .32, w * .52, h * .22); x.fillStyle = '#4fe3d6'; x.fillRect(w * .24, h * .37, w * .52, h * .045); T('Look or tap', w * .2, h * .78, w * .115, '#9fe9e2', 500); }
  else if (kind === 'face' || kind === 'faceOk') { // the face reader: waiting, and somebody recognised
    const ok = kind === 'faceOk', c1 = ok ? '#4df0a0' : '#5fe7dc'; x.fillStyle = ok ? '#0b3324' : '#08242a'; x.fillRect(0, 0, w, h); x.strokeStyle = c1; x.lineWidth = 7; x.lineCap = 'round'; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = w / 2 + a * 62, Y = 122 + b * 74; x.beginPath(); x.moveTo(X - a * 26, Y); x.lineTo(X, Y); x.lineTo(X, Y - b * 26); x.stroke(); }
    x.lineWidth = 6; x.beginPath(); x.ellipse(w / 2, 116, 34, 44, 0, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, 196, 52, Math.PI * 1.13, Math.PI * 1.87); x.stroke(); if (ok) { x.lineWidth = 13; x.beginPath(); x.moveTo(w / 2 - 24, 250); x.lineTo(w / 2 - 6, 268); x.lineTo(w / 2 + 28, 230); x.stroke(); } else { x.fillRect(w / 2 - 58, 112, 116, 5); x.fillStyle = c1; x.fillRect(w / 2 - 56, 114, 112, 4); T('FACE ID', w / 2 - 46, 262, 27, c1, 700); }
  }
  else if (kind === 'welcome') { x.fillStyle = '#0d4a54'; x.fillRect(0, 0, w, h); T('Welcome', w * .1, h * .22, w * .17); x.strokeStyle = '#4fe3d6'; x.lineWidth = w * .018; x.beginPath(); x.arc(w / 2, h * .52, w * .19, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, h * .49, w * .07, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, h * .63, w * .13, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); T('Check in', w * .3, h * .82, w * .11); }
  else if (kind === 'chart') { x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, w, h); x.fillStyle = '#dfe3e2'; for (let i = 1; i < 5; i++) x.fillRect(30, i * 52, w - 60, 2); for (let i = 0; i < 8; i++) { const v = 50 + i * 17 + r() * 38; x.fillStyle = ['#35a66b', '#3b82c4', '#e8833a', '#d64f7c'][i % 4]; x.fillRect(48 + i * 54, h - 26 - v, 34, v); } x.strokeStyle = '#d9402f'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 8; i++) x.lineTo(65 + i * 54, h - 80 - i * 18 - r() * 22); x.stroke(); }
  else if (kind === 'notes') { x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, w, h); x.lineWidth = 4; for (let i = 0; i < 5; i++) { x.strokeStyle = ['#2f6fb0', '#c4483a', '#2f8a5a'][i % 3]; x.beginPath(); x.moveTo(40, 50 + i * 44); for (let k = 1; k < 9; k++) x.lineTo(40 + k * 28, 50 + i * 44 + (r() - .5) * 14); x.stroke(); } for (let i = 0; i < 4; i++) { x.fillStyle = ['#ffe27a', '#a8e6c1', '#ffb7a1', '#b9d4ff'][i]; x.fillRect(320 + (i % 2) * 84, 44 + (i >> 1) * 100, 68, 68); } }
  else { // dashboard
    T('Office today', 24, 44, 27);
    for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(24 + i * 158, 62, 146, 62); x.fillStyle = ['#4fe3d6', '#aeb6ff', '#ffc46b'][i]; x.fillRect(36 + i * 158, 78, 44 + r() * 50, 14); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(36 + i * 158, 102, 84, 6); }
    for (let i = 0; i < 13; i++) { const v = 30 + r() * 92; x.fillStyle = i % 4 === 3 ? '#ffc46b' : '#35bdb4'; x.fillRect(26 + i * 23, h - 22 - v, 14, v); }
    x.strokeStyle = '#aeb6ff'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i < 9; i++) x.lineTo(345 + i * 17, h - 40 - r() * 80 - i * 3); x.stroke();
  }
  const t = tex(c, false); const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); m.color.setScalar(.92); m.userData.tile = 0; return m;
}
