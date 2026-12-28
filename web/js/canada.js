// The Canadian look: flags, maple leaves, the parliament style building, mountains, spruces, clocks and wall art.
import { taken } from './town.js';
import * as THREE from 'three';
import { M, Batch, tex, rng } from './kit.js';

const PI = Math.PI, mat = (o, tile = 0) => { const m = new THREE.MeshStandardMaterial(o); m.userData.tile = tile; return m; };
// Outline of the leaf on the flag, in steps from the foot of the stem; it is 4030 units high.
const STEPS = [[45, -863], [-111, -98], [-859, 151], [116, -320], [-20, -73], [-941, -762], [212, -99], [34, -79], [-186, -572], [542, 115], [73, -38], [105, -247], [423, 454], [111, -57], [-204, -1052], [327, 189], [91, -27], [332, -652], [332, 652], [91, 27], [327, -189], [-204, 1052], [111, 57], [423, -454], [105, 247], [73, 38], [542, -115], [-186, 572], [34, 79], [212, 99], [-941, 762], [-20, 73], [116, 320], [-859, -151], [-111, 98], [45, 863]];
const LEAF = (() => { let x = -90, y = 2030; const l = [[x, y]]; for (const [a, b] of STEPS) l.push([x += a, y += b]); return l.map(([a, b]) => [a / 4030, b / 4030]); })();
export const RED = '#d52b1e';
export function drawLeaf(g, x, y, h, col = RED) { g.fillStyle = col; g.beginPath(); LEAF.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * h, y + b * h)); g.closePath(); g.fill(); }
const shape = h => new THREE.Shape(LEAF.map(([a, b]) => new THREE.Vector2(a * h, -b * h)));
export const leafGeo = (h, depth = .03) => new THREE.ExtrudeGeometry(shape(h), { depth, bevelEnabled: false });
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function flagTex() { const [c, g] = canvas(768, 384); g.fillStyle = '#fff'; g.fillRect(0, 0, 768, 384); g.fillStyle = RED; g.fillRect(0, 0, 192, 384); g.fillRect(576, 0, 192, 384); drawLeaf(g, 384, 192, 330); return tex(c, false); }
let cloth; const flagMat = () => cloth ||= mat({ map: flagTex(), side: THREE.DoubleSide, roughness: .8 });

// Flags outside wave; wave(t) moves all of them.
const waving = [];
export function flagPole(scene, pen, x, z, h, w, y = -.3) {
  pen.cyl(M.chrome, .04, .07, h, x, y, z); pen.ball(M.gold ||= mat({ color: 0xd9a72b, roughness: .3, metalness: .8 }), .1, x, y + h + .06, z);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2, 18, 1), flagMat()); f.position.set(x + w / 2 + .05, y + h - w / 4 - .12, z); f.castShadow = true; scene.add(f); waving.push({ f, w, o: x });
}
export function wave(t) { for (const { f, w, o } of waving) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getX(i) / w + .5; p.setZ(i, Math.sin(k * 7 - t * 4 + o) * .07 * w * k); } p.needsUpdate = true; } }
/* ---------- pictures ---------- */
export function peaks(g, w, h) { // mountains behind a turquoise lake, with spruces
  const sky = g.createLinearGradient(0, 0, 0, h * .6); sky.addColorStop(0, '#5d9fd0'); sky.addColorStop(1, '#f6d9b8'); g.fillStyle = sky; g.fillRect(0, 0, w, h); const r = rng(12);
  const ridge = (y, a, col, snow) => { const pts = []; for (let i = 0; i <= 14; i++) pts.push([i * w / 14, y - a * (i % 2 ? .55 + r() * .45 : r() * .35)]); g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (const q of pts) g.lineTo(...q); g.lineTo(w, h); g.fill(); if (snow) for (let i = 1; i < 14; i += 2) { const [x, t] = pts[i], d = a * .3, l = pts[i - 1], n = pts[i + 1], kl = Math.min(1, d / (l[1] - t)), kr = Math.min(1, d / (n[1] - t)); g.fillStyle = '#fbfcff'; g.beginPath(); g.moveTo(x, t); g.lineTo(x + (l[0] - x) * kl, t + (l[1] - t) * kl); g.lineTo(x - w * .012, t + d * .6); g.lineTo(x + w * .006, t + d * .95); g.lineTo(x + w * .016, t + d * .55); g.lineTo(x + (n[0] - x) * kr, t + (n[1] - t) * kr); g.fill(); } };
  ridge(h * .62, h * .5, '#7488a3', true); ridge(h * .66, h * .28, '#4d6480', true); const lake = g.createLinearGradient(0, h * .64, 0, h); lake.addColorStop(0, '#7fd6d2'); lake.addColorStop(1, '#1f8f9d'); g.fillStyle = lake; g.fillRect(0, h * .64, w, h * .36);
  for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : 0, x = side ? w * (.72 + r() * .3) : w * (r() * .28), b = h * (.7 + r() * .3), s = h * (.12 + r() * .16); g.fillStyle = r() > .5 ? '#1f4a35' : '#17392a'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, b - s * (.55 + k * .15)); g.lineTo(x - s * (.24 - k * .045), b - s * k * .2); g.lineTo(x + s * (.24 - k * .045), b - s * k * .2); g.fill(); } }
}
export function painting(pen, w, h, y) { const [c, g] = canvas(1024, Math.round(1024 * h / w)); peaks(g, c.width, c.height); pen.box(M.dark, w + .1, h + .1, .05, 0, y - .05, 0, { r: .01 }); pen.put(new THREE.PlaneGeometry(w, h), mat({ map: tex(c, false), roughness: .7 }), 0, y + h / 2, .031); }
// Red and black checks, like a lumberjack shirt.
export function plaid() { const [c, g] = canvas(256, 256), r = rng(4); g.fillStyle = '#a81e1a'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(16,14,14,.56)'; g.fillRect(0, 0, 128, 256); g.fillRect(0, 0, 256, 128); for (let i = 0; i < 5200; i++) { g.fillStyle = r() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; g.fillRect(r() * 256, r() * 256, 5, 1.4); } return mat({ map: tex(c), roughness: 1 }, 1.1); }

/* ---------- world clocks and the tower clock ---------- */
const CITIES = [['TORONTO', 'America/Toronto'], ['VANCOUVER', 'America/Vancouver'], ['CALGARY', 'America/Edmonton']]; let board, face, shown;
export function clockBoard(pen, w, h, y) { const [c, g] = canvas(1536, Math.round(1536 * h / w)); board = { c, g, t: tex(c, false) }; const m = new THREE.MeshBasicMaterial({ map: board.t, toneMapped: false }); m.userData.tile = 0; pen.box(M.dark, w + .06, h + .06, .06, 0, y - .03, 0, { r: .015 }); pen.put(new THREE.PlaneGeometry(w, h), m, 0, y + h / 2, .034); }
export function clocks(date, min) {
  if (!date || shown === date + Math.floor(min)) return; shown = date + Math.floor(min); const at = new Date(Date.parse(date + 'T00:00:00+06:00') + Math.floor(min) * 6e4);
  if (board) { const { c, g } = board, n = CITIES.length, w = c.width / n, h = c.height; g.fillStyle = '#111315'; g.fillRect(0, 0, c.width, h); g.textAlign = 'center'; g.textBaseline = 'middle'; CITIES.forEach(([name, zone], i) => { g.fillStyle = '#ff6a5c'; g.font = `700 ${h * .27}px "Anek Bangla",Arial,sans-serif`; g.fillText(name, w * (i + .5), h * .24); g.fillStyle = '#fff'; g.font = `700 ${h * .47}px "Anek Bangla",Arial,sans-serif`; g.fillText(at.toLocaleTimeString('en-CA', { timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\./g, '').toUpperCase(), w * (i + .5), h * .68); }); board.t.needsUpdate = true; }
  if (face) { const { g, t } = face, o = 128; g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#2b2a28'; g.lineWidth = 10; g.beginPath(); g.arc(o, o, 118, 0, 7); g.stroke(); const hand = (a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(o, o); g.lineTo(o + Math.sin(a) * l, o - Math.cos(a) * l); g.stroke(); }; for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.lineWidth = 9; g.beginPath(); g.moveTo(o + Math.sin(a) * 92, o - Math.cos(a) * 92); g.lineTo(o + Math.sin(a) * 108, o - Math.cos(a) * 108); g.stroke(); } hand(min / 720 * 2 * PI, 58, 13); hand(min % 60 / 60 * 2 * PI, 90, 8); t.needsUpdate = true; }
}

/* ---------- outside ---------- */
// One bay of the stone front: a pointed window on every storey.
function bay(stories) {
  const [c, g] = canvas(256, 320 * stories), r = rng(8); g.fillStyle = '#c9b48f'; g.fillRect(0, 0, 256, c.height); for (let y = 0; y < c.height; y += 20) for (let x = -(y / 20 % 2) * 21; x < 256; x += 42) { const k = r(); g.fillStyle = `rgb(${186 + k * 34},${165 + k * 32},${128 + k * 30})`; g.fillRect(x + 1, y + 1, 40, 18); }
  for (let s = 0; s < stories; s++) { const y = s * 320; g.fillStyle = '#ded0b2'; g.fillRect(0, y + 300, 256, 20); for (const x of [72, 184]) { const arch = (w, t, b) => { g.beginPath(); g.moveTo(x - w, y + b); g.lineTo(x - w, y + t + 60); g.quadraticCurveTo(x - w, y + t + 22, x, y + t); g.quadraticCurveTo(x + w, y + t + 22, x + w, y + t + 60); g.lineTo(x + w, y + b); g.closePath(); }; arch(43, 40, 272); g.fillStyle = '#e8dcc2'; g.fill(); arch(31, 62, 262); const q = g.createLinearGradient(0, y + 60, 0, y + 262); q.addColorStop(0, '#6f8fa6'); q.addColorStop(1, '#22384a'); g.fillStyle = q; g.fill(); g.fillStyle = '#e8dcc2'; g.fillRect(x - 3, y + 80, 6, 182); g.fillRect(x - 31, y + 170, 62, 6); } }
  return c;
}
// A steep roof over a rectangle: s says how much of the length stays at the ridge.
function hip(w, d, h, sx, sz) { const a = w / 2, b = d / 2, c = a * sx, e = b * sz, v = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-c, h, -e], [c, h, -e], [c, h, e], [-c, h, e]], p = []; for (const [i, j, k, l] of [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [5, 4, 7, 6]]) p.push(...v[i], ...v[j], ...v[k], ...v[i], ...v[k], ...v[l]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
// A long building with green copper roofs and a clock tower, in the style of the parliament in Ottawa. The front looks to -z.
export function parliament(scene, p, wx, wz) {
  const stone = mat({ color: 0xcdb994, roughness: .85 }), trim = mat({ color: 0xe3d6ba, roughness: .8 }), copper = mat({ color: 0x5e9c84, roughness: .6, metalness: .15 }), dark = mat({ color: 0x4a7f6b, roughness: .6, metalness: .15 }), front = bay(2);
  const faces = (w, d, h, n, m, x, z, y = 0) => { for (const [L, k, dx, dz, ry] of [[w, n, 0, -d / 2, PI], [w, n, 0, d / 2, 0], [d, m, w / 2, 0, PI / 2], [d, m, -w / 2, 0, -PI / 2]]) { const t = tex(front); t.repeat.set(k, 1); p.put(new THREE.PlaneGeometry(L, h), mat({ map: t, roughness: .85 }), x + dx, y + h / 2, z + dz, 0, ry, 0); } };
  const H = 7.4; p.box(trim, 37, .5, 14, 0, -.3, 0); faces(34, 11, H, 11, 4, 0, 0, .1); p.box(trim, 34.6, .4, 11.6, 0, H, 0); p.put(hip(34.4, 11.4, 3.6, .86, .32), copper, 0, H + .4, 0);
  for (let x = -13.5; x <= 13.6; x += 3) if (Math.abs(x) > 3.4) { p.box(stone, 1.1, 1.2, 1.4, x, H + .5, -4.7); p.box(M.dark, .5, .7, .05, x, H + .7, -5.41); p.put(hip(1.5, 1.8, 1.1, 0, .9), dark, x, H + 1.7, -4.7); }
  for (const s of [-1, 1]) { faces(6, 13, H + 1, 2, 4, s * 16, 0, .1); p.box(trim, 6.5, .4, 13.5, s * 16, H + 1, 0); p.put(hip(6.4, 13.4, 5, .3, .55), copper, s * 16, H + 1.4, 0); for (const q of [-1, 1]) { p.cyl(stone, .5, .5, H + 2.6, s * 16 + q * 3, 0, -6.5, { n: 8 }); p.put(new THREE.ConeGeometry(.72, 2.4, 8), dark, s * 16 + q * 3, H + 3.7, -6.5); } }
  // the tower
  const T = 17, tz = -5; for (const [dx, dz, ry] of [[0, -2.41, PI], [0, 2.41, 0], [2.41, 0, PI / 2], [-2.41, 0, -PI / 2]]) { const t = tex(front); t.repeat.set(1.5, 2); p.put(new THREE.PlaneGeometry(4.8, T), mat({ map: t, roughness: .85 }), dx, T / 2, tz + dz, 0, ry, 0); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { p.box(trim, .8, T + 1.4, .8, a * 2.3, 0, tz + b * 2.3); p.put(new THREE.ConeGeometry(.55, 1.8, 4), dark, a * 2.3, T + 2.3, tz + b * 2.3, 0, PI / 4, 0); } p.box(trim, 5.6, .5, 5.6, 0, T, tz); p.box(trim, 5.3, .3, 5.3, 0, 9.2, tz);
  const [c, g] = canvas(256, 256); face = { g, t: tex(c, false) }; const fm = mat({ map: face.t, roughness: .6, emissive: 0xffffff, emissiveMap: face.t, emissiveIntensity: .25 }); for (const [dx, dz, ry] of [[0, -2.75, PI], [0, 2.75, 0], [2.75, 0, PI / 2], [-2.75, 0, -PI / 2]]) { p.put(new THREE.CircleGeometry(1.5, 40), fm, dx, T - 2.4, tz + dz, 0, ry, 0); p.put(new THREE.RingGeometry(1.5, 1.78, 40), trim, dx, T - 2.4, tz + dz * 1.002, 0, ry, 0); }
  p.put(hip(5, 5, 5.6, .1, .1), copper, 0, T + .5, tz); flagPole(scene, p.at(0, tz).b.at(), wx, wz + tz, 3.6, 2.6, T + 5.8);
  // entrance: three arches and steps
  p.box(stone, 7.4, 4.4, 2.4, 0, 0, tz - 3.2); p.box(trim, 7.8, .4, 2.8, 0, 4.4, tz - 3.2); for (const x of [-2.3, 0, 2.3]) { p.box(M.dark, 1.5, 2.1, .1, x, .3, tz - 4.42); p.cyl(M.dark, .75, .75, .1, x, 2.35, tz - 4.42, { rx: PI / 2, n: 30 }); p.box(M.oak, .7, 1.8, .06, x - .36, .3, tz - 4.47); p.box(M.oak, .7, 1.8, .06, x + .36, .3, tz - 4.47); } for (let i = 0; i < 3; i++) p.box(trim, 8.6 + i * .7, .14, .5, 0, .1 - i * .14, tz - 4.6 - i * .45); p.put(leafGeo(.8, .06), M.red, 0, 3.86, tz - 4.4, 0, PI, 0);
}
// Snow mountains and a spruce forest far away. They stand behind the haze, not near the office.
export function wilds(scene) {
  const P = [], C = [], r = rng(31), N = 220, R = 7, col = new THREE.Color(), hs = Array.from({ length: N + 1 }, (_, i) => { const t = i / N * 2 * PI; return .5 + .22 * Math.sin(t * 9 + 1) + .2 * Math.sin(t * 23 + 2) + .16 * Math.sin(t * 51) + r() * .26; }); hs[N] = hs[0];
  const pt = (i, k) => { const a = i / N * 2 * PI, q = k / R, h = hs[i], back = 1 + .35 * Math.max(0, -Math.sin(a)), j = (Math.sin(i * 3.7 + k * 2.1) + Math.sin(i * 1.3 + k * 5.7)) * .02; return [20 + Math.cos(a) * (185 + q * 60), -4 + (q ** 1.25 + j * (k ? 1 : 0)) * 46 * h * back, 20 + Math.sin(a) * (185 + q * 60)]; };
  const tri = (a, b, c) => { P.push(...a, ...b, ...c); const y = (a[1] + b[1] + c[1]) / 3; for (const v of [a, b, c]) { const s = v[1] > 19 + Math.sin(v[0] * .5) * 3; col.set(s ? 0xf4f8fd : y > 9 ? 0x6f7f92 : 0x3f5f55).offsetHSL(0, 0, (r() - .5) * .03); C.push(col.r, col.g, col.b); } };
  for (let i = 0; i < N; i++) for (let k = 0; k < R; k++) { const a = pt(i, k), b = pt(i + 1, k), c = pt(i + 1, k + 1), d = pt(i, k + 1); tri(a, b, c); tri(a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const far = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, fog: false })); far.userData.noAO = true; far.frustumCulled = false; scene.add(far); scene.userData.far = far.material;
  const cone = []; for (let k = 0; k < 4; k++) cone.push(new THREE.ConeGeometry(2.1 - k * .45, 3.1 - k * .3, 7).translate(0, 2.3 + k * 1.75, 0).toNonIndexed()); const tp = cone.flatMap(q => [...q.attributes.position.array]), tn = cone.flatMap(q => [...q.attributes.normal.array]), tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(tn, 3));
  const n = 620, wood = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 }), n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { let x, z; do { const a = r() * 2 * PI, d = 78 + r() ** 1.4 * 95; x = 20 + Math.cos(a) * d; z = 20 + Math.sin(a) * d; } while (Math.abs(z - 38) < 13 || taken(x, z)); const s = .8 + r() * .9; q.position.set(x, -.6, z); q.rotation.y = r() * 6; q.scale.set(s, s * (.9 + r() * .4), s); q.updateMatrix(); wood.setMatrixAt(i, q.matrix); wood.setColorAt(i, col.setHSL(.38 + r() * .05, .34, .13 + r() * .07)); } wood.userData.noAO = true; wood.frustumCulled = false; scene.add(wood);
}
// Three stacked stones and more, the way the Inuit mark a path.
export function inuksuk(p) { const s = mat({ color: 0x8b8f92, roughness: .95 }), d = mat({ color: 0x73787c, roughness: .95 }); for (const x of [-.36, .36]) { p.box(s, .36, .5, .4, x, 0, 0, { r: .07, ry: x }); p.box(d, .32, .42, .36, x * .95, .49, 0, { r: .07 }); } p.box(s, 1.24, .24, .46, 0, .9, 0, { r: .08 }); p.box(d, .62, .42, .42, 0, 1.13, 0, { r: .09 }); p.box(s, 1.7, .22, .4, 0, 1.54, 0, { r: .08, rz: .02 }); p.box(d, .36, .34, .34, 0, 1.75, 0, { r: .1 }); }
export function schoolBus() {
  const g = new THREE.Group(), B = new Batch(), p = B.at(), y = mat({ color: 0xf2a900, roughness: .35 }), glass = mat({ color: 0x18232b, roughness: .1, metalness: .4 });
  p.box(y, 6.2, 1.9, 2.1, -.6, .55, 0, { r: .16 }); p.box(y, 1.5, 1, 1.9, 3.1, .5, 0, { r: .14 }); p.box(glass, .06, .85, 1.8, 2.5, 1.42, 0); for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) p.box(glass, .68, .62, .03, -3.1 + i * .78, 1.55, s * 1.045); for (const q of [.75, 1.2]) p.box(M.dark, 6.1, .06, .03, -.6, q, s * 1.05); for (const x of [-2.2, 2.7]) { p.cyl(M.dark, .48, .48, .3, x, .33, s * .85, { rx: PI / 2, n: 26 }); p.cyl(M.chrome, .2, .2, .32, x, .33, s * .86, { rx: PI / 2 }); } p.box(M.shade, .06, .18, .26, 3.86, .85, s * .62); p.box(M.red, .06, .16, .2, -3.72, .8, s * .8); }
  p.box(M.dark, .1, .24, 2, 3.86, .42, 0); p.box(M.dark, .05, .4, 1.2, 3.85, .8, 0); const [c, x] = canvas(512, 96); x.fillStyle = '#f2a900'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#111'; x.font = '700 70px Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SCHOOL BUS', 256, 52); const sm = mat({ map: tex(c, false), roughness: .5 }); p.put(new THREE.PlaneGeometry(1.7, .3), sm, 2.53, 2.28, 0, 0, PI / 2, 0); p.put(new THREE.PlaneGeometry(1.7, .3), sm, -3.72, 2.2, 0, 0, -PI / 2, 0); return B.build(g);
}
// A red letter box and a green street sign.
export function street(p) {
  const post = p.at(27.6, 28.9, 0); post.box(M.red, .6, 1.05, .55, 0, -.1, 0, { r: .05 }); post.box(M.dark, .42, .05, .02, 0, .72, -.28); post.put(leafGeo(.3, .01), M.white, 0, .4, -.285, 0, PI, 0); post.put(leafGeo(.3, .01), M.white, 0, .4, .28); for (const x of [-.22, .22]) post.box(M.dark, .06, .1, .4, x, -.18, 0);
  const s = p.at(20.2, 29.1), [c, x] = canvas(512, 112); x.fillStyle = '#0b6b3a'; x.fillRect(0, 0, 512, 112); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(7, 7, 498, 98); drawLeaf(x, 62, 56, 66, '#fff'); x.fillStyle = '#fff'; x.font = '700 62px "Anek Bangla",Arial,sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText('Maple Avenue', 294, 60); const m = mat({ map: tex(c, false), roughness: .5 }); s.cyl(M.steel, .035, .04, 3, 0, -.2, 0); for (const q of [0, PI]) s.put(new THREE.PlaneGeometry(1.7, .37), m, 0, 2.6, q ? -.045 : .045, 0, q, 0); s.box(M.steel, 1.72, .39, .05, 0, 2.41, 0);
}
