// Materials, textures and the static-geometry batcher used to draw the office.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

function marble() {
  const n = noise(7), m = noise(19);
  const c = paint(1024, 1024, (u, v) => {
    const w = n(u, v, 4, 4, 5), vein = Math.abs(m(u + w * .22, v + w * .3, 4, 4, 4) - .5) * 2;
    const k = Math.pow(1 - Math.min(1, vein * 3.2), 5) * .42 + (n(u, v, 8, 8, 4) - .5) * .22;
    return mix([238, 233, 224], [182, 166, 143], Math.max(0, Math.min(1, k + .04)));
  });
  const x = c.getContext('2d'); x.strokeStyle = 'rgba(120,108,92,.42)'; x.lineWidth = 2;
  for (let i = 0; i <= 2; i++) { x.strokeRect(i * 512 - 512, -9, 512, 1050); x.strokeRect(-9, i * 512 - 512, 1050, 512); }
  return c;
}
function wood(a, b, planks) {
  const n = noise(31), m = noise(5);
  const c = paint(512, 512, (u, v) => {
    const p = planks ? Math.floor(u * planks) : 0, vv = v + p * .37;
    const g = n(u, vv % 1, planks ? 32 : 16, 2, 3), f = m(u, v, 64, 8, 1);
    return mix(a, b, Math.min(1, Math.max(0, (g - .3) * 1.5 + (f - .5) * .3 + (planks ? ((p * 7) % 5) / 14 : 0))));
  });
  if (planks) { const x = c.getContext('2d'); x.fillStyle = 'rgba(40,22,8,.5)'; for (let i = 0; i < planks; i++) { x.fillRect(i * 512 / planks, 0, 1.5, 512); x.fillRect(i * 512 / planks, (i * 197) % 512, 512 / planks, 1.5); } }
  return c;
}
function travertine() {
  const n = noise(23), m = noise(8), c = paint(1024, 1024, (u, v) => { const t = ((Math.floor(u * 4) * 5 + Math.floor(v * 4) * 3) % 7) / 7 - .4, g = n(u, v, 6, 6, 5), f = m(u, v, 32, 32, 2); return mix([206, 188, 164], [166, 144, 118], Math.max(0, Math.min(1, (g - .35) * 1.3 + t * .28 + (f - .5) * .3))); });
  const x = c.getContext('2d'); x.strokeStyle = 'rgba(96,78,60,.55)'; x.lineWidth = 2.5; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * 256); x.lineTo(1024, i * 256); x.stroke(); for (let j = 0; j <= 4; j++) { const o = i % 2 * 128; x.beginPath(); x.moveTo(j * 256 + o, i * 256); x.lineTo(j * 256 + o, i * 256 + 256); x.stroke(); } } return c;
}
export function speckle(a, b, seed = 4, f = 16) { const n = noise(seed), r = rng(seed); return paint(512, 512, (u, v) => mix(a, b, Math.min(1, Math.max(0, n(u, v, f, f, 4) * .8 + r() * .35 - .1)))); }
function carpet(a, b) { const n = noise(11), r = rng(3); return paint(512, 512, (u, v) => mix(a, b, Math.min(1, Math.max(0, n(u, v, 8, 8, 4) * .6 + r() * .5 - .1)))); }

/* ---------- materials ---------- */
const std = (o, tile) => { const m = new THREE.MeshStandardMaterial(o); m.userData.tile = tile || 0; return m; };
export const M = {};
export function makeMaterials() {
  Object.assign(M, {
    marble: std({ map: tex(marble()), roughness: .32, metalness: 0 }, 2.4),
    oak: std({ map: tex(wood([206, 164, 112], [150, 104, 60])), roughness: .55 }, 1.2),
    oakFloor: std({ map: tex(wood([214, 178, 130], [168, 124, 78], 8)), roughness: .48 }, 1.6),
    walnut: std({ map: tex(wood([122, 80, 52], [66, 38, 24])), roughness: .45 }, 1.2),
    carpet: std({ map: tex(carpet([78, 98, 106], [48, 66, 74])), roughness: .98 }, 1.8),
    carpetWarm: std({ map: tex(carpet([196, 178, 152], [160, 142, 118])), roughness: .98 }, 1.8),
    matA: std({ color: 0x1f6b57, roughness: 1 }), matB: std({ color: 0x7c2f3b, roughness: 1 }),
    rug: std({ map: tex(carpet([32, 116, 118], [16, 84, 90])), roughness: 1 }, 1.4),
    epoxy: std({ color: 0xb9c3c6, roughness: .28 }),
    wall: std({ color: 0xf1ede6, roughness: .9 }),
    cap: std({ color: 0x153742, roughness: .55 }),
    steel: std({ color: 0x17191c, roughness: .42, metalness: .55 }),
    chrome: std({ color: 0xc9ced2, roughness: .22, metalness: .95 }),
    dark: std({ color: 0x24282d, roughness: .6 }),
    plastic: std({ color: 0x3a4148, roughness: .55 }),
    white: std({ color: 0xf4f5f4, roughness: .38 }),
    paper: std({ color: 0xfbfaf6, roughness: .9 }),
    stone: std({ color: 0x9a9791, roughness: .42 }),
    chair: std({ color: 0x23506a, roughness: .85 }),
    chairTeal: std({ color: 0x137f80, roughness: .85 }),
    mustard: std({ color: 0xd69a2d, roughness: .92 }),
    leather: std({ color: 0x5b3524, roughness: .5 }),
    cream: std({ color: 0xe6ddcd, roughness: .95 }),
    teal: std({ color: 0x0f8f8c, roughness: .5 }),
    coral: std({ color: 0xc8261c, roughness: .6 }),
    red: std({ color: 0xc02a22, roughness: .4 }),
    leaf: std({ color: 0x3c7d3a, roughness: .62, side: THREE.DoubleSide }),
    leafDark: std({ color: 0x25603a, roughness: .55, side: THREE.DoubleSide }),
    soil: std({ color: 0x3a2a1e, roughness: 1 }),
    slab: std({ color: 0xd9dbd8, roughness: .85 }),
    pave: std({ color: 0xc4c9c7, roughness: .92 }),
    glow: new THREE.MeshBasicMaterial({ color: 0x4fe3d6 }),
    glowWarm: new THREE.MeshBasicMaterial({ color: 0xffe2b0 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe6e8, roughness: .06, metalness: 0, transparent: true, opacity: .17, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
  });
  Object.assign(M, {
    tile: std({ map: tex(travertine()), roughness: .3 }, 4.8), plinth: std({ color: 0x5d5a55, roughness: .8 }), capL: std({ color: 0xc9ccd0, roughness: .5 }), led: new THREE.MeshBasicMaterial({ color: 0xffdca6 }), shade: new THREE.MeshBasicMaterial({ color: 0xffe3b5 }), linen: std({ color: 0xcdbfa9, roughness: .95 }), pastry: std({ color: 0xc98a45, roughness: .8 }), stoneTop: std({ color: 0xe4dfd6, roughness: .25 }), potDark: std({ color: 0x24262a, roughness: .6 }), bark: std({ color: 0x5b4432, roughness: .95 }), bookA: std({ color: 0x27405e, roughness: .8 }), bookB: std({ color: 0xb48a3a, roughness: .8 }), bookC: std({ color: 0x7c2f2b, roughness: .8 }), espresso: std({ map: tex(wood([84, 56, 42], [44, 28, 21])), roughness: .5 }, 1.4), mahog: std({ map: tex(wood([150, 82, 48], [92, 44, 24])), roughness: .35 }, 1.2), rugWarm: std({ map: tex(carpet([132, 112, 98], [98, 80, 70])), roughness: 1 }, 1.5), rugDark: std({ map: tex(carpet([96, 86, 84], [66, 58, 58])), roughness: 1 }, 1.5), sofaDark: std({ color: 0x25272b, roughness: .75 }), sofaGrey: std({ color: 0xa39c97, roughness: .95 }), greyWall: std({ color: 0xaab2c0, roughness: .6 }), gloss: std({ color: 0xf7f6f3, roughness: .16 }),
  });
  M.chair.color.set(0x26282c); M.carpet.map = tex(carpet([112, 102, 94], [82, 74, 68])); M.rug.map = tex(carpet([92, 84, 82], [64, 58, 58])); M.epoxy.color.set(0xb5b1a9); M.wall.color.set(0xe6ddd0); M.leaf.color.set(0x4b8f3c); M.leafDark.color.set(0x2a6a35); M.glass.color.set(0xbfd0d0); M.glass.opacity = .12;
  M.glass.userData.tile = 0;
  return M;
}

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
export class Batch {
  constructor() { this.map = new Map(); }
  add(geo, mat, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(matrix); g.morphAttributes = {};
    if (mat.userData.tile || !g.attributes.uv) worldUV(g, mat.userData.tile || 1);
    if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push(g);
  }
  at(x = 0, z = 0, ry = 0, y = 0) { return new Pen(this, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); }
  build(parent, shadow = true) {
    for (const [mat, list] of this.map) {
      const g = mergeGeometries(list, false), m = new THREE.Mesh(g, mat);
      const clear = mat === M.glass; m.castShadow = shadow && !clear && !mat.isMeshBasicMaterial; m.receiveShadow = !clear; if (clear) { m.userData.noAO = true; m.renderOrder = 5; }
      m.matrixAutoUpdate = false; parent.add(m);
    }
    this.map.clear(); return parent;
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
  world(x, z, y = 0) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
}

/* ---------- screens: one canvas per kind ---------- */
export function screen(kind, w = 512, h = 288) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), r = rng(kind.length * 97 + w);
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b2a3a'); g.addColorStop(1, '#0d4a54'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const T = (s, px, py, size, col = '#eafcfb', wt = 600) => { x.fillStyle = col; x.font = `${wt} ${size}px "Anek Bangla",sans-serif`; x.fillText(s, px, py); };
  if (kind === 'code') { x.fillStyle = '#101a22'; x.fillRect(0, 0, w, h); for (let i = 0; i < 15; i++) { let px = 24 + (i % 4) * 14; for (let k = 0; k < 4; k++) { const l = 24 + r() * 80; x.fillStyle = ['#59d6c8', '#8ea6ff', '#f0b45c', '#8295a0'][Math.floor(r() * 4)]; x.fillRect(px, 18 + i * 18, l, 7); px += l + 10; } } }
  else if (kind === 'sheet') { x.fillStyle = '#f6f9f9'; x.fillRect(0, 0, w, h); x.fillStyle = '#0f8f8c'; x.fillRect(0, 0, w, 34); for (let i = 0; i < 12; i++) for (let k = 0; k < 7; k++) { x.fillStyle = k ? '#c9d5d8' : '#7e939b'; x.fillRect(16 + k * 70, 50 + i * 20, 24 + r() * 34, 7); } }
  else if (kind === 'doc') { x.fillStyle = '#dfe7e8'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(w * .2, 16, w * .6, h); for (let i = 0; i < 13; i++) { x.fillStyle = i ? '#a6b4b9' : '#163742'; x.fillRect(w * .26, 38 + i * 19, (i ? .3 + r() * .18 : .25) * w, i ? 6 : 11); } }
  else if (kind === 'punch') { x.fillStyle = '#0c1b22'; x.fillRect(0, 0, w, h); T('CARD PUNCH', w * .12, h * .15, w * .108); x.strokeStyle = '#4fe3d6'; x.lineWidth = w * .03; x.strokeRect(w * .24, h * .32, w * .52, h * .22); x.fillStyle = '#4fe3d6'; x.fillRect(w * .24, h * .37, w * .52, h * .045); T('Tap your card', w * .2, h * .74, w * .1, '#9fe9e2', 500); T('কার্ড ছোঁয়ান', w * .24, h * .87, w * .1, '#9fe9e2', 500); }
  else if (kind === 'welcome') { x.fillStyle = '#0d4a54'; x.fillRect(0, 0, w, h); T('স্বাগতম', w * .1, h * .2, w * .15); T('Welcome', w * .1, h * .3, w * .11, '#9fe9e2', 400); x.strokeStyle = '#4fe3d6'; x.lineWidth = w * .018; x.beginPath(); x.arc(w / 2, h * .52, w * .19, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, h * .49, w * .07, 0, 7); x.stroke(); x.beginPath(); x.arc(w / 2, h * .63, w * .13, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); T('Check in', w * .3, h * .82, w * .11); }
  else if (kind === 'chart') { x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, w, h); x.fillStyle = '#dfe3e2'; for (let i = 1; i < 5; i++) x.fillRect(30, i * 52, w - 60, 2); for (let i = 0; i < 8; i++) { const v = 50 + i * 17 + r() * 38; x.fillStyle = ['#35a66b', '#3b82c4', '#e8833a', '#d64f7c'][i % 4]; x.fillRect(48 + i * 54, h - 26 - v, 34, v); } x.strokeStyle = '#d9402f'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 8; i++) x.lineTo(65 + i * 54, h - 80 - i * 18 - r() * 22); x.stroke(); }
  else if (kind === 'board') { x.fillStyle = '#0c2140'; x.fillRect(0, 0, w, h); ['To do', 'Doing', 'Done'].forEach((s, i) => { T(s, 26 + i * 160, 38, 22); for (let k = 0; k < 4 - i % 2; k++) { x.fillStyle = 'rgba(120,170,235,.24)'; x.fillRect(24 + i * 160, 54 + k * 54, 144, 44); x.fillStyle = ['#6fb1ff', '#ffc46b', '#5fe0a5'][i]; x.fillRect(34 + i * 160, 66 + k * 54, 50 + r() * 60, 7); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(34 + i * 160, 82 + k * 54, 100, 5); } }); }
  else if (kind === 'notes') { x.fillStyle = '#fdfdfb'; x.fillRect(0, 0, w, h); x.lineWidth = 4; for (let i = 0; i < 5; i++) { x.strokeStyle = ['#2f6fb0', '#c4483a', '#2f8a5a'][i % 3]; x.beginPath(); x.moveTo(40, 50 + i * 44); for (let k = 1; k < 9; k++) x.lineTo(40 + k * 28, 50 + i * 44 + (r() - .5) * 14); x.stroke(); } for (let i = 0; i < 4; i++) { x.fillStyle = ['#ffe27a', '#a8e6c1', '#ffb7a1', '#b9d4ff'][i]; x.fillRect(320 + (i % 2) * 84, 44 + (i >> 1) * 100, 68, 68); } }
  else { // dashboard
    T(kind === 'ops' ? 'Systems' : 'Office today', 24, 44, 27);
    for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(24 + i * 158, 62, 146, 62); x.fillStyle = ['#4fe3d6', '#aeb6ff', '#ffc46b'][i]; x.fillRect(36 + i * 158, 78, 44 + r() * 50, 14); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(36 + i * 158, 102, 84, 6); }
    for (let i = 0; i < 13; i++) { const v = 30 + r() * 92; x.fillStyle = i % 4 === 3 ? '#ffc46b' : '#35bdb4'; x.fillRect(26 + i * 23, h - 22 - v, 14, v); }
    x.strokeStyle = '#aeb6ff'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i < 9; i++) x.lineTo(345 + i * 17, h - 40 - r() * 80 - i * 3); x.stroke();
  }
  const t = tex(c, false); const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); m.color.setScalar(.92); m.userData.tile = 0; return m;
}
