// The Navigate Group Canada floor: rooms, walls, furniture, seats and the walking grid.
import { brand, fit as fitIn } from './brand.js';
import * as THREE from 'three';
import { M, Batch, screen, rng } from './kit.js';
import { clockBoard, leafGeo, painting, plaid } from './canada.js';

export const W = 36, D = 23, FH = 3.3, STREET = 29.8, DOOR = 23.2; // metres; people come in at x=DOOR on the front (z=D)
// Rooms of the ground floor; rooms of upper floors (with f = 1, 2, …) are added by buildUpper.
export const ROOMS = [
  { id: 'dev', en: 'Software Development', bn: 'সফটওয়্যার ডেভেলপমেন্ট', r: [0, 6, 9.6, 22.6], floor: 'carpet', cam: [7.4, 9.4, 28] },
  { id: 'it', en: 'IT and Robot Bay', bn: 'আইটি ও রোবট বে', r: [0, 0, 9.6, 5.6], floor: 'epoxy', cam: [6.4, 6.6, 12] },
  { id: 'hr', en: 'HR and Admin', bn: 'এইচআর ও অ্যাডমিন', r: [11.6, 0, 17.2, 5], floor: null, cam: [15.4, 5.6, 10.6] },
  { id: 'coffee', en: 'Coffee Shop', bn: 'কফি শপ', r: [11.4, 5.4, 17.6, 11.4], also: [17.6, 0, 24.4, 4.6], floor: null, cam: [20, 7.6, 14.6] },
  { id: 'work', en: 'Sales and Marketing', bn: 'সেলস ও মার্কেটিং', r: [18.2, 4.8, 27.6, 12.6], floor: null, cam: [24, 7.4, 19] },
  { id: 'meet', en: 'Meeting Room', bn: 'মিটিং রুম', r: [24.8, 0, 31.4, 4.7], floor: 'carpet', cam: [28.8, 6.6, 10.6] },
  { id: 'lib', en: 'Library and Prayer Room', bn: 'লাইব্রেরি ও নামাজের জায়গা', r: [31.6, 0, 36, 5.6], floor: null, cam: [32, 5.6, 11] },
  { id: 'fin', en: 'Finance', bn: 'ফাইন্যান্স', r: [28.2, 7, 36, 13.8], floor: 'carpet', cam: [30.4, 7, 20] },
  { id: 'ceo', en: 'Director / CEO', bn: 'ডিরেক্টর / সিইও', r: [11.6, 12.6, 19.2, 20.6], floor: null, cam: [17, 7.6, 27] },
  { id: 'recep', en: 'Reception', bn: 'রিসেপশন', r: [19.6, 13.4, 27.4, 23], floor: null, cam: [25.6, 5.6, 28.4] },
  { id: 'lounge', en: 'Lounge', bn: 'লাউঞ্জ', r: [28.2, 15, 36, 22.6], floor: null, cam: [29.6, 6.4, 29.4] },
];
const inside = (r, x, z) => r && x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
export const roomAt = (x, z, f = 0) => ROOMS.find(o => (o.f || 0) === f && (inside(o.r, x, z) || inside(o.also, x, z)));
export const LIFT = { x: 10.6, z: .7, front: 2.2 }, PUNCH = { x: 22.5, z: 21.2, rx: 21.85 }; // the lift, and where people stand to punch their card
/* ---------- department rooms ---------- */
const nums = (p, n) => Array.from({ length: n }, (_, i) => p + i);
const GROUND = [{ id: 'dev', room: 'dev', seats: nums('dev', 9) }, { id: 'fin', room: 'fin', seats: nums('fin', 3) }, { id: 'work', room: 'work', seats: nums('desk', 6) }, { id: 'admin', room: 'hr', seats: ['hr0', 'it0'] }, { id: 'lounge', room: 'lounge', seats: nums('flex', 6) }];
const UPPER = [[0, 0, 9.4, 10], [11.8, 0, 23.8, 10], [24, 0, 36, 10], [0, 12.6, 11.8, 23], [12, 12.6, 23.8, 23], [24, 12.6, 36, 23]], cols = r => Math.floor((r[2] - r[0] - .4) / 2.8);
// Rooms that a department can take on a floor (n = 0 is the ground floor, fid = the floor's id).
export const slotsOf = (n, fid) => n === 0 ? GROUND : UPPER.map((r, k) => ({ id: `${fid}-${k}`, room: `${fid}-${k}`, r, seats: nums(`${fid}-${k}-`, cols(r) * 3) }));
export const seats = {};      // name -> {x,z,ry,pose,ax,az,room,cup?,plate?}
export const outer = [];      // outer walls that fold down when they face the camera
export const doors = [];      // glass doors that slide open when somebody is near
export const lamps = {};      // room id -> {light, level}, for the floor on view
const bulbs = [];             // a fixed set of lights, moved to the floor on view
export function lightFloor(f) { for (const k in lamps) delete lamps[k]; bulbs.forEach(L => L.intensity = 0); ROOMS.filter(r => (r.f || 0) === f).forEach((r, i) => { const L = bulbs[i], [x0, z0, x1, z1] = r.r; if (!L) return; L.distance = Math.max(x1 - x0, z1 - z0) * 1.2; L.position.set((x0 + x1) / 2, f * FH + 2.9, (z0 + z1) / 2); lamps[r.id] = { light: L, level: 0 }; }); }

/* ---------- walking grid ---------- */
const C = .2, GW = Math.round((W + 20) / C), GH = Math.round((D + 10) / C), OX = -10, OZ = -1;
const grids = [new Uint8Array(GW * GH)]; let solid = grids[0], ground = null; const use = f => { solid = grids[f] ||= new Uint8Array(GW * GH); };
const block = (x0, z0, x1, z1, pad = .16) => { for (let j = Math.max(0, Math.floor((z0 - pad - OZ) / C)); j <= Math.min(GH - 1, Math.floor((z1 + pad - OZ) / C)); j++) for (let i = Math.max(0, Math.floor((x0 - pad - OX) / C)); i <= Math.min(GW - 1, Math.floor((x1 + pad - OX) / C)); i++) solid[j * GW + i] = 1; };
const cell = (x, z) => [Math.min(GW - 1, Math.max(0, Math.floor((x - OX) / C))), Math.min(GH - 1, Math.max(0, Math.floor((z - OZ) / C)))];
const free = (i, j) => i >= 0 && j >= 0 && i < GW && j < GH && !solid[j * GW + i];
function nearest(x, z) { const [a, b] = cell(x, z); for (let r = 0; r < 14; r++) for (let j = b - r; j <= b + r; j++) for (let i = a - r; i <= a + r; i++) if (Math.max(Math.abs(i - a), Math.abs(j - b)) === r && free(i, j)) return [i, j]; return [a, b]; }
function clear(a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2.5); for (let k = 0; k <= n; k++) if (!free(Math.round(a[0] + (b[0] - a[0]) * k / n), Math.round(a[1] + (b[1] - a[1]) * k / n))) return false; return true; }
export function findPath(x0, z0, x1, z1, f = 0) {
  use(f);
  const s = nearest(x0, z0), g = nearest(x1, z1), key = c => c[1] * GW + c[0], goal = key(g);
  const cost = new Float32Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), buckets = [];
  const push = (k, f) => { const b = Math.floor(f); (buckets[b] ||= []).push(k); };
  const h = (i, j) => { const a = Math.abs(i - g[0]), b = Math.abs(j - g[1]); return Math.max(a, b) + .414 * Math.min(a, b); };
  cost[key(s)] = 0; push(key(s), h(...s)); let ok = false;
  for (let b = 0; b < buckets.length && !ok; b++) while (buckets[b]?.length) {
    const k = buckets[b].pop(); if (k === goal) { ok = true; break; }
    const i = k % GW, j = (k - i) / GW;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj || !free(i + di, j + dj) || (di && dj && (!free(i + di, j) || !free(i, j + dj)))) continue;
      const q = (j + dj) * GW + i + di, c = cost[k] + (di && dj ? 1.414 : 1);
      if (c < cost[q] - 1e-4) { cost[q] = c; from[q] = k; push(q, Math.max(b, c + h(i + di, j + dj))); }
    }
  }
  if (!ok) return [{ x: x1, z: z1 }];
  const cells = []; for (let k = goal; k >= 0; k = from[k]) cells.unshift([k % GW, Math.floor(k / GW)]);
  const out = [cells[0]]; let a = 0; while (a < cells.length - 1) { let b = cells.length - 1; while (b > a + 1 && !clear(cells[a], cells[b])) b--; out.push(cells[b]); a = b; }
  return out.map(([i, j]) => ({ x: OX + (i + .5) * C, z: OZ + (j + .5) * C }));
}

/* ---------- build ---------- */
const PI = Math.PI;
export const isFree = (x, z, f = 0) => { use(f); const [i, j] = cell(x, z); return x > .4 && x < W - .4 && z > .4 && z < D - .4 && free(i, j) && free(i + 1, j) && free(i - 1, j) && free(i, j + 1) && free(i, j - 1); };
// Can somebody stand here? Used when the person at the computer walks around.
export const open = (x, z, f = 0) => { use(f); return x > -8 && x < 44 && z < 31.4 && z > -.5 && free(...cell(x, z)); };
export const dimScreens = k => { for (const m of Object.values(scr)) m.color?.setScalar(k); };
const scr = {}, S = k => scr[k] ||= screen(k);
export const lifts = []; // sliding doors per floor
// Everything needed to furnish one floor: b collects the geometry, parent holds the parts that move, f is the floor number.
function tools(b, parent, f) {
  const o = b.at(), seat = (name, x, z, ry, pose, ax, az, room, more) => { seats[name] = { x, z, ry, pose, ax, az, room, f, ...more }; };
  /* glass walls with black frames and a warm light line on top */
  const H = 2.5, glazeX = (x0, x1, z, solidBase = 0) => { const n = Math.max(1, Math.round((x1 - x0) / 1.3)), w = (x1 - x0) / n, c = (x0 + x1) / 2, L = x1 - x0; o.box(M.glass, L, H - .1, .02, c, .05, z); for (let i = 0; i <= n; i++) o.box(M.steel, .055, H, .07, x0 + i * w, 0, z); for (const y of [0, 1.02, H - .06]) o.box(M.steel, L, .06, .07, c, y, z); block(x0, z - .05, x1, z + .05); };
  const glazeZ = (z0, z1, x) => { const n = Math.max(1, Math.round((z1 - z0) / 1.3)), w = (z1 - z0) / n, c = (z0 + z1) / 2, L = z1 - z0; o.box(M.glass, .02, H - .1, L, x, .05, c); for (let i = 0; i <= n; i++) o.box(M.steel, .07, H, .055, x, 0, z0 + i * w); for (const y of [0, 1.02, H - .06]) o.box(M.steel, .07, .06, L, x, y, c); block(x - .05, z0, x + .05, z1); };
  // a sliding glass door leaf; dx, dz say which way it slides
  const leafDoor = (x, z, w, along, dir, gate) => { const g = new THREE.Group(), q = new Batch(), p = q.at(); p.box(M.glass, w, H - .14, .02, 0, .04, 0); for (const s of [-1, 1]) p.box(M.steel, .05, H - .1, .04, s * (w / 2 - .025), .02, 0); for (const y of [.02, H - .12]) p.box(M.steel, w, .06, .04, 0, y, 0); p.box(M.chrome, .025, .5, .09, -dir * (w / 2 - .1), .85, 0); q.build(g); g.position.set(x, 0, z); if (along === 'z') g.rotation.y = -PI / 2; parent.add(g); doors.push({ g, f, x, z, w, along, dir, k: 0, gate }); };
  const lintel = (x0, x1, z) => { o.box(M.steel, x1 - x0, .06, .07, (x0 + x1) / 2, H - .06, z); leafDoor((x0 + x1) / 2, z + .075, x1 - x0, 'x', -1); }, lintelZ = (z0, z1, x) => { o.box(M.steel, .07, .06, z1 - z0, x, H - .06, (z0 + z1) / 2); leafDoor(x + .075, (z0 + z1) / 2, z1 - z0, 'z', -1); };
  // main entrance: two wide leaves that swing outwards, opened by the gate keepers
  const entrance = (x0, x1, z) => { const w = (x1 - x0) / 2; o.box(M.steel, x1 - x0, .1, .1, (x0 + x1) / 2, H - .1, z); leafDoor(x0 + w / 2, z + .075, w, 'x', -1, 1); leafDoor(x1 - w / 2, z + .075, w, 'x', 1, 1); };
  const wallX = (x0, x1, z, mat = M.wall, h = 2.3) => { o.box(mat, x1 - x0, h, .14, (x0 + x1) / 2, 0, z); o.box(M.capL, x1 - x0 + .04, .06, .2, (x0 + x1) / 2, h, z); block(x0, z - .07, x1, z + .07); };
  const wallZ = (z0, z1, x, mat = M.wall, h = 2.3) => { o.box(mat, .14, h, z1 - z0, x, 0, (z0 + z1) / 2); o.box(M.capL, .2, .06, z1 - z0 + .04, x, h, (z0 + z1) / 2); block(x - .07, z0, x + .07, z1); };

  /* furniture, each drawn facing +z */
  const chair = (p, mat = M.chair) => { p.cyl(M.dark, .03, .03, .3, 0, .1, 0); for (let i = 0; i < 5; i++) { const a = i * PI * .4; p.box(M.dark, .05, .035, .27, Math.sin(a) * .14, .055, Math.cos(a) * .14, { ry: a }); p.ball(M.dark, .032, Math.sin(a) * .27, .032, Math.cos(a) * .27); } p.box(mat, .5, .09, .5, 0, .39, 0, { r: .04 }); p.box(mat, .47, .62, .07, 0, .54, -.27, { r: .035, rx: -.1 }); p.box(mat, .28, .14, .06, 0, 1.17, -.33, { r: .03, rx: -.1 }); p.box(M.dark, .05, .3, .03, 0, .4, -.29); for (const s of [-1, 1]) { p.box(M.dark, .04, .2, .04, s * .28, .46, -.02); p.box(M.dark, .06, .03, .26, s * .28, .66, .02, { r: .012 }); } };
  const bucket = (p, mat = M.cream) => { p.cyl(mat, .3, .24, .12, 0, .36, 0, { n: 28 }); p.cyl(M.linen, .25, .25, .06, 0, .44, .02, { n: 28 }); for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * .36; p.box(mat, .125, .4 - Math.abs(i - 4) * .035, .06, Math.sin(a) * .28, .4, Math.cos(a) * .28, { ry: a, r: .028 }); } for (const s of [-1, 1]) for (const t of [-1, 1]) p.cyl(M.walnut, .016, .011, .37, s * .17, 0, t * .17); };
  const monitor = (p, kind, w = .6) => { const h = w * .58; p.box(M.dark, w, h, .025, 0, .17, 0, { r: .01 }); p.box(S(kind), w - .02, h - .02, .004, 0, .18, .0145); p.box(M.chrome, .05, .2, .03, 0, 0, -.03); p.box(M.chrome, .22, .012, .16, 0, 0, -.02); };
  const lamp = (p) => { p.cyl(M.dark, .07, .07, .015, 0, 0, 0); p.cyl(M.chrome, .01, .01, .34, 0, .01, 0); p.cyl(M.shade, .07, .11, .13, 0, .3, 0); };
  const desk = (p, kind, i, w = 1.7) => { p.box(M.oak, w, .04, .8, 0, .71, 0, { r: .012 }); p.box(M.white, .05, .71, .74, -w / 2 + .05, 0, 0); p.box(M.dark, .05, .71, .74, w / 2 - .05, 0, 0); p.box(M.dark, w - .1, .3, .03, 0, .38, -.3); p.box(M.white, .38, .54, .5, w / 2 - .3, .05, .02, { r: .015 }); for (let k = 0; k < 3; k++) p.box(M.stone, .12, .012, .012, w / 2 - .3, .18 + k * .16, .276);
    monitor(p.at(-.31, -.2, .13, .75), kind); monitor(p.at(.33, -.2, -.13, .75), ['chart', 'code', 'sheet'][i % 3]); p.box(M.white, .42, .014, .14, 0, .75, .14, { r: .006 }); p.box(M.white, .06, .022, .1, .31, .75, .14, { r: .01 }); if (i % 3 === 0) lamp(p.at(-w / 2 + .14, -.24, 0, .75)); if (i % 3 === 1) { p.box(M.teal, .16, .03, .22, w / 2 - .16, .75, .1, { ry: .2 }); p.box(M.paper, .15, .025, .21, w / 2 - .16, .78, .1, { ry: -.1 }); } if (i % 3 === 2) plant(p.at(w / 2 - .12, -.22, 0, .75), .28, i + 5, 'leaf'); };
  const plant = (p, s = 1, seed = 1, kind = 'palm', pot = M.potDark) => { p.box(pot, .4 * s, .42 * s, .4 * s, 0, 0, 0, { r: .025 * s }); p.box(M.soil, .35 * s, .02, .35 * s, 0, .41 * s, 0); const r = rng(seed);
    if (kind === 'tree') { p.cyl(M.bark, .022 * s, .035 * s, .85 * s, 0, .4 * s, 0); for (let i = 0; i < 26; i++) { const h = .75 + r() * .75; p.put(leaf(.36 * s + r() * .16 * s, .35 + r() * .55), i % 3 ? M.leaf : M.leafDark, Math.sin(i) * .05 * s, h * s, Math.cos(i) * .05 * s, 0, i * 2.4 + r(), 0); } return; }
    const n = kind === 'palm' ? 12 : 16; for (let i = 0; i < n; i++) p.put(kind === 'palm' ? frond(.75 * s + r() * .35 * s, .5 + r() * .7) : leaf(.5 * s + r() * .28 * s, .25 + r() * .8), i % 3 ? M.leaf : M.leafDark, 0, .4 * s, 0, 0, i * 2.4 + r() * .5, 0); };
  const bed = (x0, x1, z, w = .5, h = .42, seed = 3) => { o.box(M.potDark, x1 - x0, h, w, (x0 + x1) / 2, 0, z, { r: .02 }); const r = rng(seed); for (let x = x0 + .12; x < x1 - .05; x += .17) o.put(leaf(.42 + r() * .3, .3 + r() * .7), r() > .4 ? M.leaf : M.leafDark, x, h - .02, z + (r() - .5) * w * .6, 0, r() * 6.3, 0); block(x0, z - w / 2, x1, z + w / 2, .04); };
  const bedZ = (z0, z1, x, h = .42, seed = 3) => { o.box(M.potDark, .42, h, z1 - z0, x, 0, (z0 + z1) / 2, { r: .02 }); const r = rng(seed); for (let z = z0 + .12; z < z1 - .05; z += .17) o.put(leaf(.42 + r() * .3, .3 + r() * .7), r() > .4 ? M.leaf : M.leafDark, x + (r() - .5) * .25, h - .02, z, 0, r() * 6.3, 0); block(x - .21, z0, x + .21, z1, .04); };
  const sofa = (p, w, mat) => { p.box(mat, w, .24, .86, 0, .13, 0, { r: .06 }); p.box(mat, w, .5, .2, 0, .32, -.34, { r: .08 }); for (const s of [-1, 1]) p.box(mat, .18, .44, .86, s * (w / 2 - .09), .13, 0, { r: .07 }); const n = Math.round((w - .34) / .66), cw = (w - .38) / n; for (let i = 0; i < n; i++) p.box(mat, cw - .015, .14, .6, -w / 2 + .19 + cw * (i + .5), .34, .1, { r: .05 }); p.box(M.coral, .36, .34, .1, w / 2 - .42, .48, -.14, { r: .05, rx: -.3 }); };
  const books = (p, w, seed) => { const r = rng(seed); let x = -w / 2; const mats = [M.bookA, M.coral, M.walnut, M.bookB, M.linen, M.bookC, M.white, M.teal]; while (x < w / 2 - .06) { const t = .022 + r() * .028, h = .19 + r() * .09; if (r() > .1) p.box(mats[Math.floor(r() * 8)], t, h, .17, x + t / 2, 0, 0); x += t + .003; } };
  const shelf = (p, w, h, seed, mat = M.walnut) => { const n = Math.round(h / .38); for (let i = 0; i <= n; i++) p.box(mat, w, .03, .3, 0, i * h / n - (i === n ? .03 : 0), 0); for (const s of [-1, 0, 1]) p.box(mat, .03, h, .3, s * (w / 2 - .015), 0, 0); p.box(mat, w, h, .015, 0, 0, -.145); for (let i = 0; i < n; i++) { p.box(M.led, w - .06, .008, .01, 0, (i + 1) * h / n - .04, .12); for (const s of [-1, 1]) if ((i * 3 + s + seed) % 5) books(p.at(s * w / 4, 0, 0, i * h / n + .03), w / 2 - .1, seed + i * 7 + s); else p.cyl(M.white, .05, .07, .16, s * w / 4, i * h / n + .03, 0); } };
  const slats = (p, w, h) => { p.box(M.espresso, w, h, .06, 0, 0, 0); for (let i = 0; i < w / .13; i++) p.box(M.walnut, .065, h, .06, -w / 2 + .065 + i * .13, 0, .05); };
  const rug = (mat, w, d, x, z) => o.box(mat, w, .016, d, x, .004, z, { r: .007 });
  const letters = (p, text, w, h, y, z, col = '#ffffff', wt = 700) => { const c = document.createElement('canvas'); c.width = 2048; c.height = Math.round(2048 * h / w); const x = c.getContext('2d'), paint = (text, logo) => { x.clearRect(0, 0, 2048, c.height); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; const [lw, lh] = logo ? fitIn(logo, c.height * 1.6, c.height * .94) : [0, 0], gap = logo ? 60 : 0; let f = c.height * .82, tw; do { x.font = `${wt} ${f}px "Anek Bangla",Arial,sans-serif`; f *= .95; } while ((tw = x.measureText(text).width) > 1960 - lw - gap); const l = 1024 - (lw + gap + tw) / 2; if (logo) x.drawImage(logo, l, (c.height - lh) / 2, lw, lh); x.fillText(text, l + lw + gap + tw / 2, c.height * .54); }; if (text) paint(text); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; for (let i = 0; i < 4; i++) { const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .4, color: i === 3 ? 0xffffff : 0x9c968c }); m.userData.tile = 0; p.put(new THREE.PlaneGeometry(w, h), m, 0, y, z + i * .014); } return (text, logo) => { paint(text, logo); t.needsUpdate = true; }; };
  // a desk with its chair and seat; face=1 looks towards +z
  let dn = 0; const station = (name, x, z, face, kind, room, w) => { const s = face > 0 ? -1 : 1; desk(o.at(x, z, face > 0 ? PI : 0), kind, dn++, w); chair(o.at(x, z + s * .78, face > 0 ? 0 : PI)); seat(name, x, z + s * .7, face > 0 ? 0 : PI, 'type', x + .95, z + s * .95, room, { mon: { x: x + face * .31, y: .75 + .18 + .174, z: z + face * .2 , ry: (face > 0 ? PI : 0) + .13 }, cup: [x + face * .52, z + s * .06], kz: s * .14, deskZ: z }); block(x - .85, z - .42, x + .85, z + .42, .02); block(x - .28, z + s * .5, x + .28, z + s * 1.05, 0); };

  /* outer walls: permanent base plus an upper part that folds away */
  const base = (x0, z0, x1, z1) => { const w = Math.max(.18, x1 - x0), d = Math.max(.18, z1 - z0); o.box(M.wall, w, .9, d, (x0 + x1) / 2, 0, (z0 + z1) / 2); o.box(M.capL, w + .05, .05, d + .05, (x0 + x1) / 2, .9, (z0 + z1) / 2); block(x0, z0, x1, z1, .1); };
  const up = (nx, nz, px, pz, fn) => { const g = new THREE.Group(), B = new Batch(); g.position.y = .95; fn(B.at()); B.build(g); parent.add(g); outer.push({ g, f, n: new THREE.Vector3(nx, 0, nz), p: new THREE.Vector3(px, 0, pz), s: 1 }); };
  const windows = (p, x, z1) => { const n = Math.round(z1 / 1.6), w = z1 / n; p.box(M.glass, .02, 1.85, z1, x, 0, z1 / 2); for (let i = 0; i <= n; i++) p.box(M.steel, .08, 1.9, .06, x, 0, i * w); p.box(M.steel, .1, .07, z1, x, 1.88, z1 / 2); };
  const windowsX = (p, z, x1) => { const n = Math.round(x1 / 1.6), w = x1 / n; p.box(M.glass, x1, 1.85, .02, x1 / 2, 0, z); for (let i = 0; i <= n; i++) p.box(M.steel, .06, 1.9, .08, i * w, 0, z); p.box(M.steel, x1, .07, .1, x1 / 2, 1.88, z); };
  // the lift: a shaft with sliding doors that open when somebody is near
  const lift = () => { const { x } = LIFT; for (const s of [-1, 1]) o.box(M.greyWall, .12, 2.6, 1.4, x + s * .86, 0, .75); o.box(M.greyWall, 1.84, .5, .12, x, 2.1, 1.42); o.box(M.greyWall, 1.84, 2.6, .1, x, 0, .08); for (const s of [-1, 1]) o.box(M.greyWall, .32, 2.1, .12, x + s * .7, 0, 1.42); o.box(M.capL, 1.9, .06, 1.5, x, 2.6, .76); o.box(M.led, .8, .03, .5, x, 2.05, .75); o.box(M.steel, 1.1, .02, .16, x, 0, 1.42); o.box(M.dark, .34, .16, .02, x, 2.26, 1.49, { r: .01 }); o.box(M.glow, .1, .08, .01, x, 2.3, 1.503); o.box(M.dark, .09, .2, .02, x + .7, 1.05, 1.49, { r: .01 }); o.box(M.glow, .035, .035, .01, x + .7, 1.16, 1.503);
    const g = new THREE.Group(), l = [-1, 1].map(s => { const q = new Batch(), d = new THREE.Group(); q.at().box(M.chrome, .53, 2.08, .04, 0, .01, 0); q.build(d); d.position.set(x + s * .27, 0, 1.4); d.userData.s = s; g.add(d); return d; }); parent.add(g); lifts[f] = { l, k: 0 }; block(x - .92, 0, x + .92, 1.45, .02); };
  return { o, seat, H, glazeX, glazeZ, lintel, lintelZ, wallX, wallZ, chair, bucket, monitor, lamp, desk, plant, bed, bedZ, sofa, books, shelf, slats, rug, letters, station, base, up, windows, windowsX, lift, entrance };
}
export function buildOffice(scene) {
  use(0); const b = new Batch(), { o, seat, H, glazeX, glazeZ, lintel, lintelZ, wallX, wallZ, chair, bucket, monitor, lamp, desk, plant, bed, bedZ, sofa, books, shelf, slats, rug, letters, station, base, up, windows, windowsX, lift, entrance } = tools(b, scene, 0);

  block(-10, 25.4, 20.8, 28.3, 0); block(25.8, 25.4, 46, 28.3, 0); // flower strips outside
  /* floor */
  o.box(M.plinth, W + 1, .3, D + .6, W / 2, -.32, D / 2 + .1, { r: .04 }); o.box(M.tile, W, .04, D, W / 2, -.04, D / 2);
  for (const r of ROOMS) if (r.floor) { const [x0, z0, x1, z1] = r.r; o.box(M[r.floor], x1 - x0, .012, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2); }

  base(0, -.09, W, -.09); base(-.09, 0, -.09, D); base(W + .09, 0, W + .09, 14.8);
  up(0, -1, W / 2, 0, p => { p.box(M.wall, W + .3, 1.95, .18, W / 2, 0, -.09); p.box(M.capL, W + .4, .06, .26, W / 2, 1.95, -.09); p.box(M.led, W - .4, .03, .03, W / 2, 1.86, .02);
    p.box(M.espresso, 6.4, 1.8, .05, 21, 0, .03); { const q = p.at(21, .06); letters(q, 'Coffee Shop', 3, .6, 1.42, .01); for (const s of [-1, 1]) q.put(leafGeo(.46, .04), M.red, s * 1.9, 1.43, .01); } for (const y of [.35, .8]) { p.box(M.oak, 4.6, .04, .26, 21, y, .18); for (let i = 0; i < 16; i++) p.cyl([M.white, M.coral, M.linen, M.dark][i % 4], .04, .035, .1 + (i % 3) * .05, 18.95 + i * .27, y + .04, .18); } p.box(M.led, 4.6, .02, .02, 21, .77, .3);
    p.box(M.dark, 2.8, 1.5, .05, 28.1, .2, .05, { r: .02 }); p.box(S('board'), 2.72, 1.42, .01, 28.1, .24, .08); p.box(M.white, 2.2, 1.2, .04, 14.4, .4, .03, { r: .01 }); p.box(S('notes'), 2.1, 1.1, .01, 14.4, .45, .055); p.box(M.dark, 1.5, .9, .05, 33.8, .7, .03, { r: .02 }); p.box(S('chart'), 1.44, .84, .01, 33.8, .73, .058); });
  up(-1, 0, 0, D / 2, p => windows(p, -.09, D)); up(1, 0, W, 7, p => windows(p, W + .09, 14.8));

  /* Software Development: three rows, planter dividers */
  glazeZ(6, 8, 9.6); lintelZ(8, 9.4, 9.6); glazeZ(9.4, 17.6, 9.6); lintelZ(17.6, 19, 9.6); glazeZ(19, 22.6, 9.6); glazeX(0, 9.6, 22.6); wallX(0, 9.6, 5.8);
  [[1.9, 9, 1], [4.7, 9, 1], [7.4, 9, 1], [1.9, 13.4, -1], [4.7, 13.4, -1], [7.4, 13.4, -1], [1.9, 18.6, 1], [4.7, 18.6, 1], [7.4, 18.6, 1]].forEach(([x, z, f], i) => station('dev' + i, x, z, f, ['code', 'code', 'doc'][i % 3], 'dev'));
  bed(.6, 7.9, 11.05, .42, .5, 11); bed(.6, 7.9, 16.1, .42, .5, 12); plant(o.at(.7, 21.9), 1.1, 43); block(.4, 21.6, 1, 22.2, .02); 
  { const p = o.at(4.7, 5.88); painting(p.at(3.2, .02), 2, 1.05, .95); p.put(leafGeo(1, .04), M.red, -3.1, 1.45, .02); p.box(M.dark, 3, 1.35, .05, 0, .75, .02, { r: .02 }); p.box(S('board'), 2.92, 1.27, .01, 0, .79, .05); p.box(M.led, 9.2, .03, .03, .1, 2.24, .02); }

  /* IT and robot bay */
  glazeZ(0, 1.6, 9.6); lintelZ(1.6, 3.2, 9.6); glazeZ(3.2, 5.7, 9.6);
  for (let i = 0; i < 4; i++) { const p = o.at(.75, .7 + i * .7, PI / 2); p.box(M.steel, .66, 2.1, .9, 0, 0, 0, { r: .015 }); for (let k = 0; k < 11; k++) { p.box(M.dark, .56, .13, .02, 0, .12 + k * .175, .455); for (let q = 0; q < 4; q++) p.box((i * 5 + k * 3 + q) % 7 ? M.glow : M.coral, .018, .018, .01, -.2 + q * .045, .18 + k * .175, .468); } } block(.2, .3, 1.3, 3.2);
  station('it0', 3.1, 2.6, 1, 'ops', 'it', 1.8);
  for (let i = 0; i < 4; i++) { const x = 5.3 + i * 1.1, p = o.at(x, .7); p.cyl(M.dark, .38, .42, .05, 0, 0, 0, { n: 36 }); p.cyl(M.glow, .32, .32, .008, 0, .05, 0, { n: 36 }); p.cyl(M.dark, .29, .29, .012, 0, .051, 0, { n: 36 }); p.box(M.white, .32, 1.3, .12, 0, 0, -.5, { r: .04 }); p.box(M.glow, .035, .75, .01, 0, .4, -.435); seat('dock' + i, x, .7, 0, 'stand', x, 1.6, 'it'); block(x - .4, 0, x + .4, 1.05, .02); }
  for (const [k, x] of [['dockV', 5.4], ['dockW', 6.6]]) { const p = o.at(x, 5.2); p.cyl(M.dark, .34, .36, .04, 0, 0, 0, { n: 36 }); p.box(M.white, .5, .5, .12, 0, 0, .42, { r: .04 }); seat(k, x, 5.05, PI, 'stand', x, 4.4, 'it'); }
  { const p = o.at(7.9, 5.2, PI); p.box(M.oak, 2, .05, .7, 0, .86, 0); for (const s of [-1, 1]) p.box(M.steel, .06, .86, .64, s * .9, 0, 0); p.box(M.coral, .4, .2, .24, -.6, .91, 0, { r: .02 }); p.cyl(M.dark, .1, .12, .1, .3, .91, 0); p.box(M.white, .08, .4, .08, .3, 1, 0, { r: .03, rz: .3 }); p.box(M.white, .07, .36, .07, .38, 1.3, 0, { r: .03, rz: -.9 }); block(6.8, 4.8, 9, 5.7, .02); }

  /* HR and Admin */
  wallZ(0, 5, 11.6); wallZ(0, 4.6, 17.4); glazeX(11.6, 14.9, 5); lintel(14.9, 16.2, 5); glazeX(16.2, 17.4, 5);
  station('hr0', 13.5, 2.7, 1, 'sheet', 'hr', 1.9); for (const x of [13, 14.1]) bucket(o.at(x, 3.95, PI), M.linen); block(12.6, 3.6, 14.4, 4.3, 0); seat('hrV', 14.1, 3.9, PI, 'chair', 15, 4.1, 'hr');

  /* Coffee shop: counter on the back wall, tables in front */
  { const p = o.at(21, 1.5); p.box(M.white, 5.2, 1, .7, 0, 0, 0, { r: .01 }); p.box(M.walnut, 5.2, .7, .02, 0, .15, .36); p.box(M.stoneTop, 5.35, .05, .82, 0, 1, 0, { r: .012 }); p.box(M.led, 5.2, .025, .02, 0, .955, .36); p.box(M.dark, .62, .42, .46, -1.6, 1.05, -.05, { r: .04 }); p.box(M.chrome, .5, .05, .3, -1.6, 1.1, .2); p.box(M.glow, .1, .05, .01, -1.6, 1.36, .19); for (let i = 0; i < 6; i++) p.cyl(M.white, .04, .032, .08, -.95 + i * .1, 1.05, .05 + (i % 2) * .1); p.box(M.glass, 1.5, .4, .5, 1.3, 1.05, 0); p.box(M.white, 1.5, .02, .5, 1.3, 1.45, 0); for (let i = 0; i < 10; i++) p.box([M.pastry, M.walnut, M.coral, M.cream][i % 4], .1, .06, .1, .7 + i * .13, 1.06, (i % 2) * .2 - .1, { r: .025 }); p.box(M.dark, .3, .22, .03, 2.3, 1.05, .1, { rx: -.3 }); block(18.3, 1.1, 23.7, 1.95, .02); }
  for (const x of [18.1, 23.9]) { o.box(M.dark, .75, 2, .7, x, 0, .5, { r: .03 }); block(x - .38, 0, x + .38, .85, .02); } seat('barista', 20.6, .85, 0, 'stand', 20.6, .85, 'coffee'); seat('serve', 19.2, 2.5, PI, 'stand', 19.2, 2.5, 'coffee'); seat('serve2', 22.8, 2.5, PI, 'stand', 22.8, 2.5, 'coffee');
  let tn = 0; for (const [tx, tz] of [[12.8, 6.9], [15.9, 6.9], [12.8, 9.9], [15.9, 9.9]]) { o.cyl(M.oak, .56, .56, .04, tx, .7, tz, { n: 44 }); o.cyl(M.dark, .035, .035, .7, tx, 0, tz); o.cyl(M.dark, .3, .32, .02, tx, 0, tz); o.cyl(M.white, .035, .045, .12, tx, .74, tz); o.put(leaf(.16, .4), M.leaf, tx, .85, tz); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, x = tx + Math.sin(a) * .86, z = tz + Math.cos(a) * .86; bucket(o.at(x, z, a + PI), tn % 3 ? M.cream : M.linen); seat('cafe' + tn, x - Math.sin(a) * .06, z - Math.cos(a) * .06, a + PI, 'table', tx + Math.sin(a) * 1.4, tz + Math.cos(a) * 1.4, 'coffee', { plate: [tx + Math.sin(a) * .34, tz + Math.cos(a) * .34] }); tn++; } block(tx - .8, tz - .8, tx + .8, tz + .8, 0); }
 

  /* Sales and Marketing: open desks with plants between */
  [[19.8, 7.2, 1], [22.8, 7.2, -1], [25.8, 7.2, 1], [19.8, 10.7, -1], [22.8, 10.7, 1], [25.8, 10.7, -1]].forEach(([x, z, f], i) => station('desk' + i, x, z, f, ['chart', 'doc', 'dash'][i % 3], 'work', 1.8));
  for (const [x, z, k] of [[24.3, 10.7, 'leaf']]) { plant(o.at(x, z), .8, x * 3 | 0, k); block(x - .2, z - .2, x + .2, z + .2, .02); }

  /* Meeting room */
  wallZ(0, 4.7, 24.8, M.espresso); wallZ(0, 4.7, 31.4, M.espresso); o.put(leafGeo(1.3, .05), M.red, 24.88, 1.3, 2.5, 0, PI / 2, 0); o.put(leafGeo(1.3, .05), M.red, 31.32, 1.3, 2.5, 0, -PI / 2, 0); glazeX(24.8, 28.9, 4.7); lintel(28.9, 30.2, 4.7); glazeX(30.2, 31.4, 4.7);
  { const p = o.at(28.1, 2.45); p.box(M.oak, 4, .06, 1.3, 0, .7, 0, { r: .028 }); for (const s of [-1, 1]) p.box(M.dark, .1, .7, .9, s * 1.5, 0, 0); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) p.box(i % 2 ? M.dark : M.paper, .28, .016, .2, i - 1.5, .76, s * .42, { ry: i * .2 }); p.cyl(M.dark, .09, .1, .03, 0, .76, 0); p.cyl(M.glow, .03, .03, .005, 0, .79, 0); }
  for (let i = 0; i < 4; i++) { const x = 26.6 + i; chair(o.at(x, 1.42)); chair(o.at(x, 3.48, PI)); seat('meet' + i, x, 1.46, 0, 'table', x, .72, 'meet', { cup: [x + .24, 2.02] }); seat('meet' + (i + 4), x, 3.44, PI, 'table', x, 4.15, 'meet', { cup: [x - .24, 2.88] }); } seat('note', 30.72, .78, -.99, 'note', 30.72, .78, 'meet'); seat('present', 25.5, .95, .9, 'talk', 25.6, 1.1, 'meet', { cup: [26.25, 2.25] }); block(26.05, 1.2, 30.15, 3.7, 0);

  /* Library */
  shelf(o.at(32.6, .28), 1.7, 2.1, 5); shelf(o.at(34.7, .28), 1.7, 2.1, 9); block(31.7, 0, 35.6, .5); shelf(o.at(35.75, 3, -PI / 2), 2.2, 2.1, 14); block(35.5, 1.8, 36, 4.2); rug(M.carpet, 3.6, 4.6, 33.9, 3.05);
  // prayer mats in two rows, facing west: the afternoon sun stands on that side of the building
  for (let i = 0; i < 10; i++) { const x = i < 5 ? 34.75 : 33.3, z = 1.25 + (i % 5) * .82; o.box(i % 2 ? M.matB : M.matA, 1.18, .012, .64, x, .017, z, { r: .005 }); o.box(M.linen, 1.06, .003, .5, x, .0285, z); o.box(i % 2 ? M.matB : M.matA, .98, .003, .42, x, .031, z); o.cyl(M.linen, .13, .13, .003, x + .22, .0335, z, { n: 24 }); o.box(M.linen, .34, .003, .26, x + .04, .0335, z); seat('mat' + i, x - .32, z, PI / 2, 'pray', x - .86, z, 'lib'); }
 

  /* Finance */
  wallX(29.4, 36, 7, M.wall, 2.3); glazeZ(7, 10.6, 28.2); lintelZ(10.6, 12, 28.2); glazeZ(12, 13.8, 28.2); glazeX(28.2, 36, 13.8); glazeX(28.2, 29.4, 7);
  [[30.5, 9.6, 1], [33.4, 9.6, 1], [32, 12.2, -1]].forEach(([x, z, f], i) => station('fin' + i, x, z, f, ['sheet', 'chart', 'sheet'][i], 'fin', 1.8)); shelf(o.at(35.75, 10.6, -PI / 2), 2.6, 1.6, 21, M.oak); block(35.5, 9.2, 36, 12); { const p = o.at(32.4, 7.09); p.box(M.dark, 2, 1.1, .04, 0, .95, .02, { r: .02 }); p.box(S('chart'), 1.94, 1.04, .01, 0, .98, .045); p.box(M.led, 6.4, .03, .03, .2, 2.24, .02); } o.box(M.steel, .8, 1, .6, 29.6, 0, 7.45, { r: .02 }); o.cyl(M.chrome, .09, .09, .04, 29.6, .55, 7.76, { rx: PI / 2 }); block(29.2, 7.1, 30, 7.8, .02);

  /* Director / CEO */
  { const p = o.at(15.4, 12.75); p.box(M.espresso, 7.6, 2.6, .16, 0, 0, -.06); p.box(M.capL, 7.7, .06, .24, 0, 2.6, -.06); slats(p.at(0, .06), 3.4, 2.5); p.box(M.led, 7.4, .03, .03, 0, 2.5, .1); shelf(p.at(-2.75, .22), 1.9, 2.4, 3, M.espresso); shelf(p.at(2.75, .22), 1.9, 2.4, 8, M.espresso); painting(p.at(0, .15), 2.7, 1.2, 1.1); block(11.6, 12.5, 19.2, 13.15, .02); }
  glazeZ(12.7, 14, 19.2); lintelZ(14, 15.4, 19.2); glazeZ(15.4, 20.6, 19.2); glazeZ(12.7, 20.6, 11.6); glazeX(11.6, 19.2, 20.6);
  rug(M.rugWarm, 5, 3.6, 15.4, 15.5); rug(M.rugDark, 5.6, 2.3, 15.4, 19.1);
  { const p = o.at(15.4, 15.1); p.box(M.mahog, 2.3, .07, 1, 0, .69, 0, { r: .018 }); for (const s of [-1, 1]) p.box(M.mahog, .5, .69, .86, s * .82, 0, 0, { r: .01 }); p.box(M.mahog, 1.2, .5, .04, 0, .15, .3); p.box(M.dark, .34, .016, .24, 0, .76, -.18); p.box(S('chart'), .34, .22, .012, 0, .775, -.05, { rx: .3, ry: PI }); lamp(p.at(-.9, -.1, 0, .76)); p.box(M.paper, .22, .02, .3, .6, .76, -.05, { ry: .2 }); p.box(M.dark, .3, .06, .04, 0, .76, .36); }
  chair(o.at(15.4, 14.15), M.leather); seat('ceo', 15.4, 14.22, 0, 'type', 16.7, 14.1, 'ceo', { cup: [14.85, 14.95], kz: -.3, deskZ: 15.1 }); for (const x of [14.8, 16]) chair(o.at(x, 16.35, PI), M.leather); seat('visitA', 14.8, 16.32, PI, 'chair', 14.8, 17.2, 'ceo'); block(14.2, 13.95, 16.6, 16.7, 0);
  sofa(o.at(12.5, 19.1, PI / 2), 1.9, M.sofaDark); block(12, 18.1, 13, 20.1, .02); sofa(o.at(15.4, 20.05, PI), 2.1, M.sofaGrey); block(14.3, 19.6, 16.5, 20.5, .02); o.box(M.oak, 1.1, .06, .6, 15.4, .36, 18.8, { r: .02 }); for (const s of [-1, 1]) o.box(M.dark, .06, .36, .5, 15.4 + s * .42, 0, 18.8); o.box(M.teal, .2, .03, .28, 15.2, .42, 18.8, { ry: .3 }); block(14.8, 18.45, 16, 19.15, .02); bucket(o.at(17.7, 19, -PI / 2), M.leather); block(17.4, 18.7, 18, 19.3, .02);
  for (const [x, z, k, n] of [[12.2, 16.6, 'leaf', 73]]) { plant(o.at(x, z), .85, n, k, n % 2 ? M.white : M.potDark); block(x - .25, z - .25, x + .25, z + .25, .02); }
  bed(11.6, 19.2, 21.5, 1.3, .3, 31); bed(11.6, 19.2, 21.15, .5, .34, 32); 

  /* Reception */
  { const p = o.at(23.5, 13.6); p.box(M.greyWall, 6.4, 2.75, .5, 0, 0, -.12, { r: .02 }); slats(p.at(0, .15), 5.5, 2.45); p.box(M.led, 5.6, .05, .06, 0, 2.5, .18); { const sign = letters(p, '', 4.1, .86, 1.5, .25); brand.add(b => sign(b.name, b.logo)); } clockBoard(p.at(0, .24), 4.2, .36, 2.02); block(20.3, 13.2, 26.7, 13.95); }
  // welcome carpet with a leaf
  rug(M.redRug ||= new THREE.MeshStandardMaterial({ color: 0xb3221c, roughness: 1 }), 2.6, 4.2, DOOR, 20.3);
  for (let i = 0; i < 17; i++) { const a = (i - 8) / 8 * .95, x = 23.5 + Math.sin(a) * 2.9, z = 13.35 + Math.cos(a) * 2.9; o.box(M.gloss, .36, 1.02, .12, x, 0, z, { ry: a }); o.box(M.gloss, .4, .05, .44, x - Math.sin(a) * .12, 1.02, z - Math.cos(a) * .12, { ry: a }); o.box(M.oak, .36, .035, .5, x - Math.sin(a) * .36, .72, z - Math.cos(a) * .36, { ry: a }); o.box(M.led, .36, .03, .02, x + Math.sin(a) * .07, .06, z + Math.cos(a) * .07, { ry: a }); block(x - .2, z - .3, x + .2, z + .15, .02); }
  monitor(o.at(22.7, 15.75, PI + .3, .75), 'sheet', .5); monitor(o.at(24.4, 15.75, PI - .3, .75), 'dash', .5); seat('recepA', 22.75, 15, -.12, 'greet', 22.75, 14.6, 'recep'); seat('recepB', 24.25, 15, .12, 'greet', 24.25, 14.6, 'recep'); seat('recep', 21.2, 18.4, .5, 'greet', 21.2, 18.4, 'recep'); seat('gateA', DOOR - 1.72, 23.5, .12, 'stand', DOOR - 1.72, 24, 'recep'); seat('gateB', DOOR + 1.72, 23.5, -.12, 'stand', DOOR + 1.72, 24, 'recep');
  for (const [x, z, k, n] of [[26.7, 15.2, 'leaf', 83], [20.2, 15.2, 'leaf', 84]]) { plant(o.at(x, z), .9, n, k, n > 84 ? M.white : M.potDark); block(x - .3, z - .3, x + .3, z + .3, .02); }
  { const p = o.at(25.4, 20.2, -.35); p.box(M.dark, .5, .03, .36, 0, 0, 0, { r: .012 }); p.box(M.white, .2, 1, .1, 0, .02, -.02, { r: .03 }); p.box(M.dark, .54, .84, .05, 0, .82, .06, { r: .02, rx: -.25 }); p.box(screen('welcome', 300, 480), .5, .8, .006, 0, .834, .09, { rx: -.25 }); block(25.1, 19.9, 25.7, 20.5, .02); }

  /* front glass of the lounge; what stands inside comes from furnishLounge */
  glazeX(29.4, 36, 22.6); glazeZ(20.6, 22.6, 36);
  /* front of the building with the main entrance */
  glazeX(9.6, 11.6, 22.6); glazeZ(20.6, 22.6, 11.6); glazeZ(20.6, 22.6, 19.2); glazeX(19.2, DOOR - 1.2, 22.6); entrance(DOOR - 1.2, DOOR + 1.2, 22.6); glazeX(DOOR + 1.2, 29.4, 22.6);
  lift();
  { const p = o.at(PUNCH.rx, PUNCH.z, PI / 2); p.box(M.dark, .34, .03, .3, 0, 0, 0, { r: .012 }); p.box(M.chrome, .08, 1.02, .06, 0, .03, 0, { r: .02 }); p.box(M.white, .3, .42, .06, 0, 1, .02, { r: .025, rx: -.22 }); p.box(screen('punch', 256, 340), .25, .33, .006, 0, 1.045, .056, { rx: -.22 }); block(PUNCH.rx - .2, PUNCH.z - .2, PUNCH.rx + .2, PUNCH.z + .2, .02); }

  b.build(scene);

  ground = grids[0].slice();
  for (let i = 0; i < 11; i++) { const L = new THREE.PointLight(0xffd9a8, 0, 10, 1.25); scene.add(L); bulbs.push(L); }
}

const wipe = g => { g.removeFromParent(); g.traverse(m => { m.geometry?.dispose(); const q = m.material; if (q?.isMeshBasicMaterial && q.map?.isCanvasTexture && !Object.values(scr).includes(q)) { q.map.dispose(); q.dispose(); } }); };
let loungeGroup = null; const uppers = [];
// The lounge on the ground floor turns into a department room when one is placed there.
export function furnishLounge(scene, used) {
  if (loungeGroup?.userData.used === !!used) return; if (loungeGroup) wipe(loungeGroup); for (const k of Object.keys(seats)) if (/^(sofa|flex)\d/.test(k)) delete seats[k]; grids[0].set(ground); use(0);
  const g = loungeGroup = new THREE.Group(), b = new Batch(), { o, seat, station, sofa, bucket, plant, rug } = tools(b, g, 0); g.userData.used = !!used;
  if (used) { rug(M.carpet, 7.6, 7.2, 32.1, 18.8); [29.9, 32.2, 34.5].forEach((x, i) => { station('flex' + i, x, 17.2, 1, 'dash', 'lounge'); station('flex' + (i + 3), x, 20.6, 1, 'doc', 'lounge'); }); for (const [x, z] of [[28.8, 21.9]]) { plant(o.at(x, z), .85, x | 0, 'leaf', M.white); block(x - .25, z - .25, x + .25, z + .25, .02); } }
  else {
  rug(M.plaid ||= plaid(), 6.4, 5.6, 32.2, 18.8); sofa(o.at(32.2, 16.5), 3.4, M.sofaGrey); block(30.5, 16, 33.9, 17, .02); sofa(o.at(35.2, 18.6, -PI / 2), 2.6, M.sofaGrey); block(34.7, 17.3, 35.7, 19.9, .02); o.box(M.mahog, 1.3, .08, .8, 32.2, .32, 18.7, { r: .02 }); for (const s of [-1, 1]) o.box(M.dark, .06, .32, .7, 32.2 + s * .5, 0, 18.7); o.cyl(M.white, .05, .06, .1, 32, .4, 18.6); block(31.5, 18.25, 32.9, 19.15, .02); for (const x of [31.4, 33]) { bucket(o.at(x, 20.7, PI), M.leather); block(x - .3, 20.4, x + .3, 21, 0); } 
  seat('sofa0', 31.2, 16.62, 0, 'chair', 30.1, 17.4, 'lounge'); seat('sofa1', 32.9, 16.62, 0, 'chair', 34.3, 17.3, 'lounge'); seat('sofa2', 31.4, 20.64, PI, 'chair', 30.6, 20.6, 'lounge'); seat('sofa3', 33, 20.64, PI, 'chair', 33.9, 20.6, 'lounge'); for (const [x, z, n] of [[35.3, 21.8, 92]]) { plant(o.at(x, z), .9, n, 'leaf', M.white); block(x - .3, z - .3, x + .3, z + .3, .02); }
  }
  b.build(g); scene.add(g);
}
// Floors above the ground floor. list = [{id, label, slots: [{id, name, dept}]}]; every floor is one plate with six rooms, a corridor and the lift.
export function buildUpper(scene, list) {
  while (uppers.length) wipe(uppers.pop()); for (const l of [outer, doors]) for (let i = l.length; i--;) if (l[i].f) l.splice(i, 1); for (let i = ROOMS.length; i--;) if (ROOMS[i].f) ROOMS.splice(i, 1); for (const k in seats) if (seats[k].f) delete seats[k]; grids.length = 1; lifts.length = 1;
  list.forEach((fl, i) => {
    const f = i + 1, g = new THREE.Group(), b = new Batch(); use(f); g.position.y = f * FH; const { o, seat, H, glazeX, glazeZ, lintel, wallZ, wallX, chair, bucket, plant, bed, sofa, shelf, rug, letters, station, base, up, windows, windowsX, lift, slats, books } = tools(b, g, f);
    o.box(M.plinth, W + .5, .3, D + .4, W / 2, -.33, D / 2, { r: .03 }); o.box(M.tile, W, .04, D, W / 2, -.04, D / 2); o.box(M.led, W + .3, .03, .02, W / 2, -.2, D + .21);
    base(0, -.09, W, -.09); base(-.09, 0, -.09, D); base(W + .09, 0, W + .09, D); base(0, D + .09, W, D + .09);
    up(0, -1, W / 2, 0, p => windowsX(p, -.09, W)); up(-1, 0, 0, D / 2, p => windows(p, -.09, D)); up(1, 0, W, D / 2, p => windows(p, W + .09, D)); up(0, 1, W / 2, D, p => { windowsX(p, D + .09, W); if (fl.label) letters(p.at(W / 2, D + .16), fl.label, 7, .8, 1.98, 0); });
    lift(); glazeZ(0, 10, 9.4); glazeZ(0, 10, 11.8); wallZ(0, 10, 23.9, M.espresso, 2.4); glazeZ(12.6, 23, 11.9); wallZ(12.6, 23, 23.9, M.espresso, 2.4);
    fl.slots.forEach((s, k) => {
      const r = UPPER[k], [x0, z0, x1, z1] = r, back = k < 3, zd = back ? z1 : z0, c = (x0 + x1) / 2, n = cols(r), w = x1 - x0; ROOMS.push({ id: s.id, f, en: s.name[0], bn: s.name[1], r, cam: [c - 1, 9.5, z1 + (back ? 9 : 7)] });
      glazeX(x0, c - .8, zd); lintel(c - .8, c + .8, zd); glazeX(c + .8, x1, zd); if (s.dept || s.kind === 'meet') o.box(M.carpet, w - .2, .012, z1 - z0 - .2, c, 0, (z0 + z1) / 2);
      if (s.dept) { o.box(M.espresso, 3, .42, .06, c, H, zd, { r: .02 }); for (const q of [1, -1]) letters(o.at(c, zd + q * .045, q > 0 ? 0 : PI), s.name[0], 2.8, .4, H + .21, 0); }
      const pots = l => l.forEach(([x, z, kind], q) => { plant(o.at(x, z), .85, k * 7 + q + f * 3, kind, q % 2 ? M.white : M.potDark); block(x - .28, z - .28, x + .28, z + .28, .02); });
      if (s.dept) {
        const gap = (w - .5) / n, zs = back ? [2, 4.9, 7.8] : [3.3, 6.2, 9].map(z => z + 12.6); let q = 0; for (const z of zs) for (let i = 0; i < n; i++) station(`${s.id}-${q}`, x0 + .25 + gap * (i + .5), z, 1, ['code', 'chart', 'doc', 'sheet', 'dash'][(q++ + k) % 5], s.id);
        pots([[x0 + .5, back ? 9.4 : 13.2, 'leaf']]);
      } else {
        const m = s.kind, y = back ? 0 : 12.6; pots([[x0 + .6, y + 9.2, 'leaf']]); bed(x0 + 1.4, x1 - 1.4, back ? .45 : 22.5, .5, .4, k + f * 7);
        if (m === 'lounge') { rug(M.rugDark, 6.4, 5, c, y + 5); sofa(o.at(c, y + 3), 3.4, M.sofaGrey); block(c - 1.7, y + 2.5, c + 1.7, y + 3.5, .02); o.box(M.mahog, 1.3, .08, .8, c, .32, y + 4.9, { r: .02 }); for (const q of [-1, 1]) { o.box(M.dark, .06, .32, .7, c + q * .5, 0, y + 4.9); bucket(o.at(c + q * .9, y + 6.8, PI), M.leather); } block(c - 1.4, y + 4.4, c + 1.4, y + 7.2, 0); }
        else if (m === 'meet') { o.box(M.oak, 4.4, .06, 1.4, c, .7, y + 5, { r: .028 }); for (const q of [-1, 1]) o.box(M.dark, .1, .7, .9, c + q * 1.6, 0, y + 5); for (let i = 0; i < 4; i++) { chair(o.at(c - 1.65 + i * 1.1, y + 3.9)); chair(o.at(c - 1.65 + i * 1.1, y + 6.1, PI)); seat(`${s.id}-m${i}`, c - 1.65 + i * 1.1, y + 3.94, 0, 'table', c - 1.65 + i * 1.1, y + 3.1, s.id, { cup: [c - 1.42 + i * 1.1, y + 4.55] }); seat(`${s.id}-m${i + 4}`, c - 1.65 + i * 1.1, y + 6.06, PI, 'table', c - 1.65 + i * 1.1, y + 6.9, s.id, { cup: [c - 1.88 + i * 1.1, y + 5.45] }); } seat(s.id + '-note', c + 2.7, y + 2.7, -.86, 'note', c + 2.7, y + 2.7, s.id); block(c - 2.3, y + 3.5, c + 2.3, y + 6.5, 0); }
        else if (m === 'lib') { for (const q of [-1, 0, 1]) { shelf(o.at(c + q * 2.1, y + 1.3), 1.9, 2.1, 5 + q + f); } block(c - 3.2, y, c + 3.2, y + 1.6); rug(M.rug, 4, 3.4, c, y + 5); for (const q of [-1, 1]) bucket(o.at(c + q * 1, y + 5, -q * PI / 2), M.cream); o.cyl(M.oak, .4, .4, .03, c, .44, y + 5, { n: 30 }); o.cyl(M.dark, .025, .025, .44, c, 0, y + 5); block(c - 1.4, y + 4.5, c + 1.4, y + 5.5, 0); }
        else { for (const [q, z] of [[-1, 3], [1, 3], [-1, 6.6], [1, 6.6]]) { const x = c + q * 1.9; o.cyl(M.oak, .5, .5, .04, x, .7, y + z, { n: 40 }); o.cyl(M.dark, .035, .035, .7, x, 0, y + z); o.cyl(M.dark, .28, .3, .02, x, 0, y + z); for (const e of [-1, 1]) bucket(o.at(x + e * .85, y + z, -e * PI / 2), M.linen); block(x - 1.1, y + z - .6, x + 1.1, y + z + .6, 0); } }
      }
    });
    b.build(g); scene.add(g); uppers.push(g);
  });
  return uppers;
}

/* ---------- leaves ---------- */
function strip(len, rise, widths, cup = .25) { const n = widths.length - 1, p = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, a = 1.35 - t * rise * 1.9, y = len * (Math.sin(1.35) * t - t * t * rise * .75), z = len * (t * (.25 + rise * .75)); const w = widths[i] * len; p.push(-w, y + w * cup, z, 0, y, z, w, y + w * cup, z); if (i < n) { const k = i * 3; ix.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
export const leaf = (len, rise) => strip(len, rise, [.015, .02, .09, .17, .2, .17, .1, .005], .3);
function frond(len, rise) {
  const pos = []; const pt = t => [len * (.98 * t - t * t * rise * .75), len * t * (.25 + rise * .75)];
  for (let i = 0; i < 15; i++) { const t = .22 + i * .052, [y, z] = pt(t), [y2, z2] = pt(Math.min(1, t + .05)), l = len * .42 * Math.sin(Math.PI * Math.min(.96, .18 + i / 17)), w = len * .02; for (const s of [-1, 1]) { const ex = s * l * .8, ey = y2 - l * .3, ez = z2 + l * .55; pos.push(0, y, z, s * l * .4, y + w * .6 + l * .06, z + l * .22 - w, s * l * .4, y + w + l * .06, z + l * .32 + w, s * l * .4, y + w * .6 + l * .06, z + l * .22 - w, ex, ey, ez, s * l * .4, y + w + l * .06, z + l * .32 + w); } }
  for (let i = 0; i < 8; i++) { const [y, z] = pt(i / 8), [y2, z2] = pt((i + 1) / 8), w = .007; pos.push(-w, y, z, w, y, z, w, y2, z2, -w, y, z, w, y2, z2, -w, y2, z2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
