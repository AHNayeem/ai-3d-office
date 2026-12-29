// The Navigate Group floor: rooms, walls, furniture, seats and the walking grid.
import { brand, fit as fitIn } from './brand.js';
import * as THREE from 'three';
import { M, Batch, Pen, screen, rng } from './kit.js';
import { site, setSite, put, mirrored } from './layouts.js';
import { clockBoard, leafGeo, painting, plaid } from './canada.js';
import { lookOf, dress } from './looks.js';
import { panes, crown, yard, counter, DESKS, corner } from './models.js';

export const W = 36, D = 23, FH = 3.3, STREET = 29.8, DOOR = 23.2; // metres; people come in at x=DOOR on the front (z=D)
// Rooms of the ground floor; rooms of upper floors (with f = 1, 2, …) are added by buildUpper.
export const ROOMS = [
  { id: 'dev', en: 'Software Development', bn: 'সফটওয়্যার ডেভেলপমেন্ট', r: [0, 6, 9.6, 22.6], floor: 'oakFloor', cam: [7.4, 9.4, 28] },
  { id: 'it', en: 'IT Room and Robot Bay', bn: 'আইটি রুম ও রোবট বে', r: [0, 0, 9.6, 5.6], floor: 'epoxy', cam: [6.4, 6.6, 12] },
  { id: 'hr', en: 'HR and Admin', bn: 'এইচআর ও অ্যাডমিন', r: [11.6, 0, 17.2, 5], floor: 'oakFloor', cam: [15.4, 5.6, 10.6] },
  { id: 'coffee', en: 'Coffee Shop', bn: 'কফি শপ', r: [11.4, 5.4, 17.6, 11.4], also: [17.6, 0, 24.4, 4.6], floor: null, cam: [20, 7.6, 14.6] },
  { id: 'work', en: 'Sales and Marketing', bn: 'সেলস ও মার্কেটিং', r: [18.2, 4.8, 27.6, 12.6], floor: 'carpetWarm', cam: [24, 7.4, 19] },
  { id: 'meet', en: 'Meeting Room', bn: 'মিটিং রুম', r: [24.8, 0, 31.4, 4.7], floor: 'oakFloor', cam: [28.8, 6.6, 10.6] },
  { id: 'lib', en: 'Library', bn: 'লাইব্রেরি', r: [31.6, 0, 36, 5.6], floor: 'oakFloor', cam: [32, 5.6, 11] },
  { id: 'fin', en: 'Finance', bn: 'ফাইন্যান্স', r: [28.2, 7, 36, 13.8], floor: 'carpetSage', cam: [30.4, 7, 20] },
  { id: 'ceo', en: 'Director / CEO', bn: 'ডিরেক্টর / সিইও', r: [11.6, 12.6, 19.2, 20.6], floor: 'oakFloor', cam: [17, 7.6, 27] },
  { id: 'recep', en: 'Reception', bn: 'রিসেপশন', r: [19.6, 13.4, 27.4, 23], floor: null, cam: [25.6, 5.6, 28.4] },
  { id: 'lounge', en: 'Lounge', bn: 'লাউঞ্জ', r: [28.2, 15, 36, 22.6], floor: 'oakFloor', cam: [29.6, 6.4, 29.4] },
];
for (const o of ROOMS) { o.std = { r: o.r, also: o.also, cam: o.cam }; o.m2 = [o.r, o.also].reduce((n, r) => r ? n + (r[2] - r[0]) * (r[3] - r[1]) : n, 0); }
const inside = (r, x, z) => r && x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
export const roomAt = (x, z, f = 0) => ROOMS.find(o => (o.f || 0) === f && (inside(o.r, x, z) || inside(o.also, x, z)));
export const LIFT = { x: 10.6, z: .7, front: 2.2 }, PUNCH = { x: 22.5, z: 21.2, rx: 21.85 }; // the lift, and where people stand to punch their card
/* ---------- department rooms ---------- */
const nums = (p, n) => Array.from({ length: n }, (_, i) => p + i);
const GROUND = [{ id: 'dev', room: 'dev', seats: nums('dev', 9) }, { id: 'fin', room: 'fin', seats: nums('fin', 3) }, { id: 'work', room: 'work', seats: nums('desk', 6) }, { id: 'admin', room: 'hr', seats: ['hr0', 'it0'] }, { id: 'lounge', room: 'lounge', seats: nums('flex', 6) }];
const UPPER = [[0, 0, 9.4, 10], [11.8, 0, 23.8, 10], [24, 0, 36, 10], [0, 12.6, 11.8, 23], [12, 12.6, 23.8, 23], [24, 12.6, 36, 23]], cols = k => Math.floor((UPPER[k][2] - UPPER[k][0] - .4) / 2.8);
// Rooms that a department can take on a floor (n = 0 is the ground floor, fid = the floor's id).
export const slotsOf = (n, fid) => n === 0 ? GROUND : UPPER.map((r, k) => ({ id: `${fid}-${k}`, room: `${fid}-${k}`, r: (site.upper || UPPER)[k], m2: (r[2] - r[0]) * (r[3] - r[1]), seats: nums(`${fid}-${k}-`, cols(k) * 3) }));
export const isOffice = n => /\bcto\b|technology officer/i.test(n || '');
export const seats = {};      // name -> {x,z,ry,pose,ax,az,room,cup?,plate?}
export const outer = [];      // outer walls that fold down when they face the camera
export const readers = [];    // face readers beside the department doors
export const doors = [];      // glass doors that slide open when somebody is near
export const lamps = {};      // room id -> {level}, for the floor on view
export const tall = [];      // per floor: furniture a camera must not stand behind
export const cuts = [];       // models whose walls are low from outside: {g, f, full}; full is what is only there when you are inside
export const heads = [];      // per floor: [x0, z0, x1, z1, top] of inner walls, filled up to the ceiling by ceiling.js
export function lightFloor(f) { for (const k in lamps) delete lamps[k]; for (const r of ROOMS) if ((r.f || 0) === f) lamps[r.id] = { level: 0 }; }

/* ---------- walking grid ---------- */
const C = .2, GW = Math.round((W + 20) / C), GH = Math.round((D + 10) / C), OX = -10, OZ = -1;
const grids = [new Uint8Array(GW * GH)]; let solid = grids[0], ground = null; const use = f => { solid = grids[f] ||= new Uint8Array(GW * GH); };
// The room that is being drawn: its measures are those of the first plan, cur moves them to where the room stands.
let cur = null; const into = room => { cur = site.rooms[room] || null; }, mx = x => cur ? cur[0] * x + cur[1] : x, back = () => cur?.[3] < 0, mz = z => cur ? (back() ? -z : z) + cur[2] : z, turn = a => back() ? (cur[0] < 0 ? a : -a) + Math.PI : cur?.[0] < 0 ? -a : a, rect = (a, c) => cur?.[0] < 0 ? [mx(c), mx(a)] : [mx(a), mx(c)];
class Moved extends Pen { at(x, z, ry = 0, y = 0) { return super.at(mx(x), mz(z), turn(ry), y); } put(g, m, x, y, z, rx = 0, ry = 0, rz = 0) { return super.put(g, m, mx(x), y, mz(z), back() ? -rx : rx, turn(ry), back() ? rz : cur?.[0] < 0 ? -rz : rz); } }
const block = (x0, z0, x1, z1, pad = .16) => { [x0, x1] = rect(x0, x1); [z0, z1] = [mz(z0), mz(z1)].sort((a, b) => a - b); for (let j = Math.max(0, Math.floor((z0 - pad - OZ) / C)); j <= Math.min(GH - 1, Math.floor((z1 + pad - OZ) / C)); j++) for (let i = Math.max(0, Math.floor((x0 - pad - OX) / C)); i <= Math.min(GW - 1, Math.floor((x1 + pad - OX) / C)); i++) solid[j * GW + i] = 1; };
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

export let look = lookOf(); // the model the office is built in
export const crowns = [];   // what stands above the back wall of the top floor on view
/* ---------- build ---------- */
const PI = Math.PI, FROST = [[.92, .035], [1.02, .2], [1.27, .035]]; // frosted bands on the glass walls
// An office chair that can be moved on its own: at the reception desk it rolls back when somebody stands up.
// where the keys and the mouse of a large desk with a laptop are, seen from the chair
const LAP = { d: .5, y: .76, kx: 0, half: .058, mx: -.27, md: .45 };
export function chairMesh() { const b = new Batch(); b.at().piece('task', (k, P) => P.taskChair(k), { fabChair: M.chairTeal }); return b.build(new THREE.Group()); }
export const isFree = (x, z, f = 0) => { use(f); const [i, j] = cell(x, z); return x > site.x0 + .4 && x < site.x1 - .4 && z > .4 && z < D - .4 && free(i, j) && free(i + 1, j) && free(i - 1, j) && free(i, j + 1) && free(i, j - 1); };
// Can somebody stand here? Used when the person at the computer walks around.
export const open = (x, z, f = 0) => { use(f); return x > -8 && x < 44 && z < 31.4 && z > -.5 && free(...cell(x, z)); };
export const dimScreens = k => { for (const m of Object.values(scr)) m.color?.setScalar(k); };
const scr = {}, S = k => scr[k] ||= /^face/.test(k) ? screen(k, 172, 300) : screen(k);
export const faceOf = ok => S(ok ? 'faceOk' : 'face');
export const lifts = []; // sliding doors per floor
// Everything needed to furnish one floor: b collects the geometry, parent holds the parts that move, f is the floor number.
function tools(b, parent, f) {
  // K: the height of the low walls. hi draws what is only there from inside, lo what closes the low walls
  const K = site.cut, sets = K ? [new Batch(f), new Batch()] : [], hi = K && new Moved(sets[0], new THREE.Matrix4()), lo = K && new Moved(sets[1], new THREE.Matrix4()), shut = () => sets.forEach((q, i) => { const g = new THREE.Group(); q.build(g); parent.add(g); cuts.push({ g, f, full: !i }); }), hang = p => { if (K) p.b = sets[0]; return p; }; // hang: on the upper part of a wall
  const over = heads[f] ||= []; const head = (x0, z0, x1, z1, h) => { [x0, x1] = rect(x0, x1); [z0, z1] = [mz(z0), mz(z1)].sort((a, b) => a - b); over.push([x0, z0, x1, z1, h]); };
  const o = new Moved(b, new THREE.Matrix4()), seat = (name, x, z, ry, pose, ax, az, room, more) => { const m = { ...more }; for (const k of ['cup', 'plate']) if (m[k]) m[k] = [mx(m[k][0]), mz(m[k][1])]; if (m.deskZ != null) m.deskZ = mz(m.deskZ); seats[name] = { x: mx(x), z: mz(z), ry: turn(ry), pose, ax: mx(ax), az: mz(az), room, f, ...m }; };
  /* glass walls with black frames and a warm light line on top */
  const H = 2.5, glassX = (x0, x1, z) => { for (const [y, h] of FROST) o.box(M.frost, x1 - x0, h, .004, (x0 + x1) / 2, y, z + .013); const n = Math.max(1, Math.round((x1 - x0) / 2.1)), w = (x1 - x0) / n, c = (x0 + x1) / 2, L = x1 - x0; o.box(M.glass, L, H - .1, .02, c, .05, z); for (let i = 0; i <= n; i++) o.box(M.steel, .055, H, .07, x0 + i * w, 0, z); for (const y of [0, H - .06]) o.box(M.steel, L, .06, .07, c, y, z); head(x0, z - .05, x1, z + .05, H); block(x0, z - .05, x1, z + .05); };
  const glassZ = (z0, z1, x) => { for (const [y, h] of FROST) o.box(M.frost, .004, h, z1 - z0, x + .013, y, (z0 + z1) / 2); const n = Math.max(1, Math.round((z1 - z0) / 2.1)), w = (z1 - z0) / n, c = (z0 + z1) / 2, L = z1 - z0; o.box(M.glass, .02, H - .1, L, x, .05, c); for (let i = 0; i <= n; i++) o.box(M.steel, .07, H, .055, x, 0, z0 + i * w); for (const y of [0, H - .06]) o.box(M.steel, .07, .06, L, x, y, c); head(x - .05, z0, x + .05, z1, H); block(x - .05, z0, x + .05, z1); };
  const fr = { slat: M.oak, brass: M.brass, pure: M.white }[look.build] || M.steel, way = look.build && panes(look.build, o, H), glazeX = way ? (x0, x1, z) => { way(x0, x1, z, 0); head(x0, z - .05, x1, z + .05, H); block(x0, z - .05, x1, z + .05); } : glassX, glazeZ = way ? (z0, z1, x) => { way(z0, z1, x, 1); head(x - .05, z0, x + .05, z1, H); block(x - .05, z0, x + .05, z1); } : glassZ;
  // a sliding glass door leaf; dx, dz say which way it slides
  const leafDoor = (x, z, w, along, dir, gate) => { const g = new THREE.Group(), q = new Batch(), p = q.at(); p.box(M.glass, w, H - .14, .02, 0, .04, 0); for (const [y, h] of look.build ? [] : FROST) p.box(M.frost, w - .1, h, .004, 0, y, .013); for (const s of [-1, 1]) p.box(fr, .05, H - .1, .04, s * (w / 2 - .025), .02, 0); for (const y of [.02, H - .12]) p.box(fr, w, .06, .04, 0, y, 0); p.box(M.chrome, .025, .5, .09, -dir * (w / 2 - .1), .85, 0); q.build(g); x = mx(x); z = mz(z); if (along === 'x' && cur?.[0] < 0) dir = -dir; g.position.set(x, 0, z); if (along === 'z') g.rotation.y = -PI / 2; parent.add(g); doors.push({ g, f, x, z, w, along, dir, k: 0, gate }); };
  const lintel = (x0, x1, z) => { head(x0, z - .05, x1, z + .05, H); o.box(fr, x1 - x0, .06, .07, (x0 + x1) / 2, H - .06, z); leafDoor((x0 + x1) / 2, z + .075, x1 - x0, 'x', -1); }, lintelZ = (z0, z1, x) => { head(x - .05, z0, x + .05, z1, H); o.box(fr, .07, .06, z1 - z0, x, H - .06, (z0 + z1) / 2); leafDoor(x + .075, (z0 + z1) / 2, z1 - z0, 'z', -1); };
  // main entrance: two wide leaves that swing outwards, opened by the gate keepers
  const entrance = (x0, x1, z) => { head(x0, z - .05, x1, z + .05, H); const w = (x1 - x0) / 2; o.box(fr, x1 - x0, .1, .1, (x0 + x1) / 2, H - .1, z); leafDoor(x0 + w / 2, z + .075, w, 'x', -1, 1); leafDoor(x1 - w / 2, z + .075, w, 'x', 1, 1); };
  // solid walls between the rooms: full height, a dark cap on top and a skirting board on both sides
  const T = .18, wallX = (x0, x1, z, mat = M.wall, h = H) => { const c = (x0 + x1) / 2, L = x1 - x0; if (K) { o.box(M.wall, L, K, T, c, 0, z); o.box(M.skirt, L + .02, .09, T + .025, c, 0, z); lo.box(M.cap, L + .1, .07, T + .07, c, K, z); hi.box(M.wall, L, h - K, T, c, K, z); head(x0, z - T / 2, x1, z + T / 2, h); return block(x0, z - T / 2, x1, z + T / 2); } o.box(mat, L, h, T, c, 0, z); o.box(M.skirt, L + .02, .09, T + .025, c, 0, z); o.box(M.cap, L + .05, .05, T + .05, c, h, z); head(x0, z - T / 2, x1, z + T / 2, h + .04); block(x0, z - T / 2, x1, z + T / 2); };
  const wallZ = (z0, z1, x, mat = M.wall, h = H) => { const c = (z0 + z1) / 2, L = z1 - z0; if (K) { o.box(M.wall, T, K, L, x, 0, c); o.box(M.skirt, T + .025, .09, L + .02, x, 0, c); lo.box(M.cap, T + .07, .07, L + .1, x, K, c); hi.box(M.wall, T, h - K, L, x, K, c); head(x - T / 2, z0, x + T / 2, z1, h); return block(x - T / 2, z0, x + T / 2, z1); } o.box(mat, T, h, L, x, 0, c); o.box(M.skirt, T + .025, .09, L + .02, x, 0, c); o.box(M.cap, T + .05, .05, L + .05, x, h, c); head(x - T / 2, z0, x + T / 2, z1, h + .04); block(x - T / 2, z0, x + T / 2, z1); };
  // a face reader beside a door: a dark post with the reader at eye height, turned the way ry says
  const reader = (id, x, z, ry, post) => { const p = o.at(x, z, ry); if (post) { p.box(M.dark, .34, .03, .34, 0, 0, 0, { r: .012 }); p.box(M.steel, .1, 1.5, .06, 0, .03, -.02, { r: .02 }); block(x - .18, z - .18, x + .18, z + .18, .02); } else p.box(M.steel, .24, H, .05, 0, 0, 0, { r: .01 }); p.box(M.dark, .2, .34, .045, 0, 1.28, .035, { r: .02 }); p.box(M.chrome, .205, .012, .05, 0, 1.268, .035);
    const g = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(.172, .3), S('face')), led = new THREE.Mesh(new THREE.BoxGeometry(.13, .016, .012), M.lampW); face.position.set(0, 1.45, .0595); led.position.set(0, 1.655, .045); led.userData.noAO = face.userData.noAO = true; g.add(face, led); x = mx(x); z = mz(z); ry = turn(ry); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g); readers.push({ id, f, x, z, g, face, led, t: 0 }); };

  /* furniture, each drawn facing +z */
  const chair = (p, mat = look.id === 'signature' ? M.leatherB : M.chair) => mat === M.leather || mat === M.leatherB ? p.piece('rib' + (mat === M.leather), (k, P) => P.ribChair(k, { high: mat === M.leather }), { leather: mat }) : p.piece('task', (k, P) => P.taskChair(k), { fabChair: mat });
  const bucket = (p, mat = M.cream) => p.piece('tub', (k, P) => P.tub(k), { shell: mat, seat: mat === M.leather ? M.leather : M.linen });
  // a wall display in a thin black frame
  const display = (p, kind, w, h, y) => { p.box(M.dark, w + .07, h + .07, .045, 0, y - .035, .02, { r: .012 }); p.box(S(kind), w, h, .006, 0, y, .042); };
  const monitor = (p, kind, w = .6) => { const h = w * .58; p.piece('mon' + w, (k, P) => P.monitorBody(k, w - .012, .17 + h / 2)); p.box(S(kind), w - .02, h - .02, .004, 0, .18, .0145); };
  const lamp = p => p.piece('lamp', (k, P) => P.deskLamp(k));
  const things = (p, i, w) => { const at = (x, z, ry = 0) => p.at(x, z, ry, .752); at(0, .235).piece('keys' + i % 2, (k, P) => P.keyboard(k, i % 2 ? 'white' : 'plast')); at(.3, .23, -.1).piece('mouse', (k, P) => P.mouse(k)); if (i % 3 === 0) lamp(at(-w / 2 + .16, -.22, .5)); if (i % 3 === 1) { at(w / 2 - .2, .1, .2).piece('book' + i % 4, (k, P) => P.notebook(k, ['#23405e', '#8c3b2e', '#2f5b4f', '#b98b3e'][i % 4])); at(w / 2 - .14, -.24).piece('pens', (k, P) => P.penPot(k)); } if (i % 3 === 2) plant(at(w / 2 - .14, -.22), .3, i + 5, 'snake'); if (i % 2) at(-w / 2 + .22, .16, .12).piece('papers' + i % 3, (k, P) => P.papers(k, 3, i % 3 + 2)); if (i % 4 === 2) at(-w / 2 + .2, -.16, -.2).piece('phone', (k, P) => P.phone(k)); if (i % 4 === 0) at(w / 2 - .16, -.2, .3).piece('frame', (k, P) => P.frame(k, .14, .19)); };
  const desk = (p, kind, i, w = 1.7) => { p.piece('desk' + w + (K ? 'b' : ''), (k, P) => P.desk(k, -w / 2, -.4, w / 2, .4, .752, { user: 'z0', top: 'oak', metal: K ? 'blackM' : 'plastW' })); p.at(w / 2 - .3, .02).piece('ped', (k, P) => P.pedestal(k, .38, .52, .6)); p.box([M.linen, M.chairTeal, M.sofaGrey][i % 3], w - .1, .36, .026, 0, .77, -.385, { r: .012 }); for (const s of [-1, 1]) p.box(M.alu, .03, .1, .04, s * (w / 2 - .25), .7, -.385); monitor(p.at(-.31, -.2, .13, .75), kind); monitor(p.at(.33, -.2, -.13, .75), ['chart', 'code', 'sheet'][i % 3]); things(p, i, w); };
  const plant = (p, s = 1, seed = 1, kind = 'palm', pot) => { const k = kind === 'leaf' ? ['ficus', 'palm', 'snake'][seed % 3] : kind === 'tree' ? 'ficus' : kind, n = seed % 4 + 3; p.piece(`plant${k}${n}${s}`, (q, P) => P.plant(q, s * (k === 'snake' ? 1.25 : 1.35), k, n), pot ? { potW: pot, potD: pot } : {}); };
  const bed = (x0, x1, z, w = .5, h = .42, seed = 3) => { o.box(M.potDark, x1 - x0, h, w, (x0 + x1) / 2, 0, z, { r: .02 }); const r = rng(seed); for (let x = x0 + .12; x < x1 - .05; x += .17) o.put(leaf(.42 + r() * .3, .3 + r() * .7), r() > .4 ? M.leaf : M.leafDark, x, h - .02, z + (r() - .5) * w * .6, 0, r() * 6.3, 0); block(x0, z - w / 2, x1, z + w / 2, .04); };
  const bedZ = (z0, z1, x, h = .42, seed = 3) => { o.box(M.potDark, .42, h, z1 - z0, x, 0, (z0 + z1) / 2, { r: .02 }); const r = rng(seed); for (let z = z0 + .12; z < z1 - .05; z += .17) o.put(leaf(.42 + r() * .3, .3 + r() * .7), r() > .4 ? M.leaf : M.leafDark, x + (r() - .5) * .25, h - .02, z, 0, r() * 6.3, 0); block(x - .21, z0, x + .21, z1, .04); };
  const sofa = (p, w, mat) => p.piece('sofa' + w, (k, P) => P.sofa(k, w, 'FAB', ['PA', 'PB']), { FAB: mat, PA: mat === M.sofaGold ? M.cream : M.mustard, PB: mat === M.sofaBlue ? M.cream : M.chairTeal });
  const books = (p, w, seed) => p.at(-w / 2, 0, PI).piece(`books${w.toFixed(2)}${seed % 7}`, (k, P) => P.bookRow(k, w, seed % 7 + 3, .27));
  const shelf = (p, w, h, seed, mat = M.walnut) => { const n = Math.round(h / .38); for (let i = 0; i <= n; i++) p.box(mat, w, .03, .3, 0, i * h / n - (i === n ? .03 : 0), 0); for (const s of [-1, 0, 1]) p.box(mat, .03, h, .3, s * (w / 2 - .015), 0, 0); p.box(mat, w, h, .015, 0, 0, -.145); for (let i = 0; i < n; i++) { p.box(M.led, w - .06, .008, .01, 0, (i + 1) * h / n - .04, .12); for (const s of [-1, 1]) if ((i * 3 + s + seed) % 5) books(p.at(s * w / 4, 0, 0, i * h / n + .03), w / 2 - .1, seed + i * 7 + s); else p.cyl(M.white, .05, .07, .16, s * w / 4, i * h / n + .03, 0); } };
  const slats = (p, w, h) => { p.box(M.steel, w, h, .05, 0, 0, 0); for (let i = 0; i < Math.floor(w / .07); i++) p.box(M.oak, .042, h, .034, -w / 2 + .035 + i * .07, 0, .042); };
  const rug = (mat, w, d, x, z) => o.box(mat, w, .016, d, x, .004, z, { r: .007 });
  const letters = (p, text, w, h, y, z, col = '#ffffff', wt = 700) => { const c = document.createElement('canvas'); c.width = 2048; c.height = Math.round(2048 * h / w); const x = c.getContext('2d'), paint = (text, logo, word) => { x.clearRect(0, 0, 2048, c.height); if (word) { const [w1, h1] = fitIn(logo, 1980, c.height * .8); return x.drawImage(logo, 1024 - w1 / 2, c.height * .98 - h1, w1, h1); } x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; const [lw, lh] = logo ? fitIn(logo, c.height * 1.6, c.height * .94) : [0, 0], gap = logo ? 60 : 0; let f = c.height * .82, tw; do { x.font = `${wt} ${f}px "Anek Latin",Arial,sans-serif`; f *= .95; } while ((tw = x.measureText(text).width) > 1960 - lw - gap); const l = 1024 - (lw + gap + tw) / 2; if (logo) x.drawImage(logo, l, (c.height - lh) / 2, lw, lh); x.fillText(text, l + lw + gap + tw / 2, c.height * .54); }; if (text) paint(text); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; for (let i = 0; i < 4; i++) { const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .4, color: i === 3 ? 0xffffff : 0x9c968c }); m.userData.tile = 0; p.put(new THREE.PlaneGeometry(w, h), m, 0, y, z + i * .014); } return (...a) => { paint(...a); t.needsUpdate = true; }; };
  // a desk with its chair and seat; face=1 looks towards +z
  let dn = 0; const station = (name, x, z, face, kind, room, w) => { const was = cur; [x, z] = [mx(x), mz(z)]; cur = null; const s = face > 0 ? -1 : 1; desk(o.at(x, z, face > 0 ? PI : 0), kind, dn++, w); chair(o.at(x, z + s * .78, face > 0 ? 0 : PI)); seat(name, x, z + s * .7, face > 0 ? 0 : PI, 'type', x + .95, z + s * .95, room, { mon: { x: x + face * .31, y: .75 + .18 + .174, z: z + face * .2 , ry: (face > 0 ? PI : 0) + .13 }, cup: [x + face * .52, z + s * .06], keys: { d: .465, y: .752, kx: .058, half: .072, mx: -.3, md: .47 } }); block(x - .85, z - .42, x + .85, z + .42, .02); block(x - .28, z + s * .5, x + .28, z + s * 1.05, 0); cur = was; };

  /* outer walls: permanent base plus an upper part that folds away */
  const base = (x0, z0, x1, z1, blind) => { const w = Math.max(.18, x1 - x0), d = Math.max(.18, z1 - z0);
    if (K) { // a white wall under a broad dark cap, with short windows between piers; from inside it runs up to the ceiling
      const al = x1 - x0 > z1 - z0, a = al ? x0 : z0, L = al ? x1 - x0 : z1 - z0, at = al ? z0 : x0, t = .26, TOP = 2.72, n = Math.max(1, Math.round(L / 5.4)), u = L / n, bar = (q, m, l, h, dd, s, y) => al ? q.box(m, l, h, dd, s, y, at) : q.box(m, dd, h, l, at, y, s);
      if (blind) { bar(o, M.wall, L, K, t, a + L / 2, 0); bar(lo, M.cap, L + t, .08, t + .1, a + L / 2, K); bar(hi, M.wall, L, TOP - K, t, a + L / 2, K); } else { bar(o, M.wall, L, .9, t, a + L / 2, 0); bar(o, M.white, L, .04, t + .03, a + L / 2, .9);
        for (let i = 0; i < n; i++) { const s = a + i * u, p = Math.min(u * .22, 1.2), m = u - 2 * p, c = s + u / 2; for (const q of [s + p / 2, s + u - p / 2]) { bar(o, M.wall, p, K - .9, t, q, .9); bar(lo, M.cap, p + .1, .08, t + .1, q, K); bar(hi, M.wall, p, TOP - K, t, q, K); } bar(o, M.glass, m, K - .96, .02, c, .94); bar(lo, M.alu, m, .05, .07, c, K - .02); bar(hi, M.glass, m, 2.3 - K, .02, c, K); bar(hi, M.wall, m, TOP - 2.34, t, c, 2.34); bar(hi, M.alu, m, .05, .08, c, 2.3); const k = Math.max(2, Math.round(m / 1.1)); for (let j = 0; j <= k; j++) { const q = s + p + m * j / k; bar(o, M.alu, .05, K - .94, .07, q, .94); bar(hi, M.alu, .05, 2.3 - K, .07, q, K); } } }
      return block(x0, z0, x1, z1, .1);
    } o.box(look.id === 'loft' ? M.brick : M.wall, w, .9, d, (x0 + x1) / 2, 0, (z0 + z1) / 2); o.box(M.cap, w + .05, .05, d + .05, (x0 + x1) / 2, .9, (z0 + z1) / 2); block(x0, z0, x1, z1, .1); };
  const up = (nx, nz, px, pz, fn) => { if (K) return null; const g = new THREE.Group(), B = new Batch(f); g.position.y = .95; fn(B.at()); B.build(g); for (const m of g.children) m.userData.fold = new THREE.Matrix4().makeTranslation(0, .95 + f * FH, 0); parent.add(g); outer.push({ g, f, n: new THREE.Vector3(nx, 0, nz), p: new THREE.Vector3(px, 0, pz), s: 1 }); return g; };
  const windows = (p, x, z1) => { if (look.build) return panes(look.build, p, 1.95, 1)(0, z1, x, 1); const n = Math.round(z1 / 1.6), w = z1 / n; p.box(M.glass, .02, 1.85, z1, x, 0, z1 / 2); for (let i = 0; i <= n; i++) p.box(M.steel, .08, 1.9, .06, x, 0, i * w); p.box(M.steel, .1, .07, z1, x, 1.88, z1 / 2); };
  const windowsX = (p, z, x1) => { if (look.build) return panes(look.build, p, 1.95, 1)(0, x1, z, 0); const n = Math.round(x1 / 1.6), w = x1 / n; p.box(M.glass, x1, 1.85, .02, x1 / 2, 0, z); for (let i = 0; i <= n; i++) p.box(M.steel, .06, 1.9, .08, i * w, 0, z); p.box(M.steel, x1, .07, .1, x1 / 2, 1.88, z); };
  // the lift: a shaft with sliding doors that open when somebody is near
  const lift = () => { cur = null; const { x } = LIFT; for (const s of [-1, 1]) o.box(M.greyWall, .12, 2.6, 1.4, x + s * .86, 0, .75); o.box(M.greyWall, 1.84, .5, .12, x, 2.1, 1.42); o.box(M.greyWall, 1.84, 2.6, .1, x, 0, .08); for (const s of [-1, 1]) o.box(M.greyWall, .32, 2.1, .12, x + s * .7, 0, 1.42); o.box(M.capL, 1.9, .06, 1.5, x, 2.6, .76); o.box(M.led, .8, .03, .5, x, 2.05, .75); o.box(M.steel, 1.1, .02, .16, x, 0, 1.42); o.box(M.dark, .34, .16, .02, x, 2.26, 1.49, { r: .01 }); o.box(M.glow, .1, .08, .01, x, 2.3, 1.503); o.box(M.dark, .09, .2, .02, x + .7, 1.05, 1.49, { r: .01 }); o.box(M.glow, .035, .035, .01, x + .7, 1.16, 1.503);
    const g = new THREE.Group(), l = [-1, 1].map(s => { const q = new Batch(), d = new THREE.Group(); q.at().box(M.chrome, .53, 2.08, .04, 0, .01, 0); q.build(d); d.position.set(x + s * .27, 0, 1.4); d.userData.s = s; g.add(d); return d; }); parent.add(g); lifts[f] = { l, k: 0 }; block(x - .92, 0, x + .92, 1.45, .02); };
  // Walls, doors and floors belong to the building; everything else is furniture.
  const as = (k, fn) => (...a) => { const was = b.fur; b.fur = k; try { return fn(...a); } finally { b.fur = was; } };
  return { o, seat, H, hi, lo, shut, hang, ...Object.fromEntries(Object.entries({ glazeX, glazeZ, lintel, lintelZ, wallX, wallZ, base, up, lift, entrance, reader }).map(([k, f]) => [k, as(0, f)])), as, chair, bucket, monitor, display, lamp, desk, plant, bed, bedZ, sofa, books, shelf, slats, rug, letters, station, windows, windowsX, head };
}
// The verandah on the east side: a wooden deck along finance and the lounge, open to the lawn and the street.
export const VERANDAH = { x0: 36.2, x1: 39.2, z0: 7.2, z1: 22.7, door: 15 };
function deck({ o, b, seat, plant }) {
  const { x0, x1, z0, z1 } = VERANDAH, c = (x0 + x1) / 2, zc = (z0 + z1) / 2, w = x1 - x0, L = z1 - z0; b.fur = 0;
  o.box(M.plinth, w + .1, .4, L + .1, c + .05, -.43, zc, { r: .02 }); o.box(M.oakFloor, w, .04, L, c, -.04, zc); o.box(M.led, .02, .03, L, x1 + .105, -.1, zc);
  // glass rail with dark posts and an oak hand rail
  const rail = (ax, az, bx, bz) => { const al = az === bz, n = Math.round(Math.hypot(bx - ax, bz - az) / 1.75), S = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2; o.box(M.glass, al ? S : .02, .84, al ? .02 : S, mx, .08, mz); o.box(M.oak, al ? S + .08 : .09, .045, al ? .09 : S + .08, mx, 1, mz, { r: .012 }); for (let i = 0; i <= n; i++) o.box(M.steel, .05, 1, .05, ax + (bx - ax) * i / n, 0, az + (bz - az) * i / n); block(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), .12); };
  rail(x1 - .05, z0 + .05, x1 - .05, z1 - .05); rail(x0 + .05, z0 + .05, x1 - .05, z0 + .05); rail(x0 + .05, z1 - .05, x1 - .05, z1 - .05);
  // slim posts with a string of warm lamps between them
  const P = [z0 + .1, zc - 2.6, zc + 2.6, z1 - .1]; for (const z of P) { o.box(M.steel, .07, 2.75, .07, x1 - .05, 0, z); } for (let i = 0; i < P.length - 1; i++) for (let k = 0; k <= 9; k++) { const t = k / 9, z = P[i] + (P[i + 1] - P[i]) * t, y = 2.68 - Math.sin(t * PI) * .34; if (k) { const q = (k - .5) / 9, d = (P[i + 1] - P[i]) / 9, y0 = 2.68 - Math.sin((k - 1) / 9 * PI) * .34; o.box(M.steel, .012, .012, Math.hypot(d, y - y0), x1 - .05, (y + y0) / 2, z - d / 2, { rx: -Math.atan2(y - y0, d) }); } if (k % 3) { o.cyl(M.steel, .012, .012, .05, x1 - .05, y - .05, z); o.ball(M.lampW, .038, x1 - .05, y - .085, z); } }
  b.fur = 1;
  // an armchair of oak slats with a teal cushion; it faces +z
  const chair = (p, col = M.chairTeal) => { for (const s of [-1, 1]) { p.box(M.oak, .05, .6, .06, s * .31, 0, .27, { r: .01 }); p.box(M.oak, .05, .6, .06, s * .31, 0, -.26, { r: .01 }); p.box(M.oak, .075, .035, .68, s * .31, .59, .01, { r: .012 }); p.box(M.oak, .04, .07, .5, s * .31, .27, 0); } for (let i = 0; i < 6; i++) p.box(M.oak, .58, .022, .07, 0, .335, -.21 + i * .088); for (let i = 0; i < 5; i++) p.box(M.oak, .58, .06, .022, 0, .47 + i * .095, -.275 - i * .02, { rx: -.2 }); p.box(col, .54, .1, .5, 0, .355, .02, { r: .04 }); p.box(col, .5, .4, .1, 0, .46, -.2, { r: .045, rx: -.2 }); };
  const tea = (x, z) => { o.cyl(M.white, .34, .34, .03, x, .47, z, { n: 36 }); o.cyl(M.steel, .025, .025, .46, x, .01, z); o.cyl(M.steel, .2, .21, .02, x, 0, z, { n: 28 }); };
  let n = 0; for (const z of [18, 21, 11.6]) { const X = 37.95; tea(X + .05, z); for (const s of [-1, 1]) { const ry = PI / 2 - s * .32; chair(o.at(X - .12, z + s * .92, ry), n > 3 ? M.mustard : M.chairTeal); seat('ver' + n++, X - .1, z + s * .92, ry, 'chair', X - .98, z + s * .92, 'ver'); } block(X - .5, z - 1.3, X + .4, z + 1.3, 0); o.cyl(M.white, .035, .03, .07, X - .05, .5, z + .1); o.cyl(M.potDark, .05, .04, .07, X + .17, .5, z - .08); for (let i = 0; i < 6; i++) o.put(leaf(.13, .7), M.leaf, X + .17, .56, z - .08, 0, i * 1.05, 0); }
  // a swing seat big enough for two, looking over the lawn
  { const X = 37.6, z = 8.55; for (const s of [-1, 1]) for (const e of [-1, 1]) o.box(M.steel, .05, 2.05, .05, X + e * .42, 0, z + s * .85, { rz: e * .2 }); o.box(M.steel, .05, .05, 1.8, X, 2, z); for (const s of [-1, 1]) for (const e of [-1, 1]) o.cyl(M.steel, .008, .008, 1.55, X + e * .12, .46, z + s * .66); const p = o.at(X, z, PI / 2); for (let i = 0; i < 6; i++) p.box(M.oak, 1.36, .022, .075, 0, .4, -.22 + i * .09); for (let i = 0; i < 4; i++) p.box(M.oak, 1.36, .07, .02, 0, .52 + i * .11, -.27); p.box(M.linen, 1.3, .09, .48, 0, .42, .01, { r: .04 }); for (const [x, m] of [[-.42, M.chairTeal], [.42, M.mustard]]) p.box(m, .36, .34, .1, x, .52, -.17, { r: .05, rx: -.2 }); block(X - .5, z - .95, X + .5, z + .95, 0); }
  // a high table along the rail with three stools
  { const X = 38.8, z = 14.6; o.box(M.oak, .42, .045, 2.5, X, 1.02, z, { r: .012 }); for (const s of [-1, 1]) { o.box(M.steel, .05, 1.02, .05, X - .12, 0, z + s * 1.1); o.box(M.steel, .05, .04, 2.2, X - .12, .3, z); } for (let i = 0; i < 3; i++) o.at(X - .55, z - .8 + i * .8).piece('stool', (k, P) => P.stool(k), { leatherT: M.leather }); block(X - .75, z - 1.25, X + .3, z + 1.25, 0); for (const s of [-1, 1]) seat('rail' + (s + 1) / 2, 38.72, z + s * 1.72, PI / 2, 'stand', 38.4, z + s * 1.72, 'ver'); }
  // planters in the corners and along the wall
  const box = (z, k) => { o.box(M.potDark, .38, .46, 1.15, 38.86, 0, z, { r: .02 }); const q = rng(k * 7 + 3); for (let i = 0; i < 16; i++) o.put(leaf(.4 + q() * .32, .35 + q() * .6), q() > .4 ? M.leaf : M.leafDark, 38.86 + (q() - .5) * .22, .44, z - .48 + i * .064, 0, q() * 6.3, 0); block(38.66, z - .58, 39.05, z + .58, .02); };
  [10.1, 19.5].forEach(box); for (const [x, z, k, s] of [[36.65, 7.75, 'palm', 1.15], [36.65, 22.2, 'palm', 1.2], [36.6, 13.3, 'ficus', 1], [36.6, 16.5, 'snake', 1]]) { plant(o.at(x, z), s, x * 3 + z | 0, k, k === 'snake' ? M.white : M.potDark); block(x - .25, z - .25, x + .25, z + .25, .02); }
}
// The balcony that is cut into the building beside the HR room: a white floor, a rail to the outside, three round tables.
function balconyRoom({ o, b, seat, plant, bucket, glazeZ, lintelZ, wallX }) {
  const x0 = site.x0, x1 = 3.55, z0 = 8.15, z1 = 15.3; b.fur = 0; o.box(M.white, x1 - x0, .012, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2); glazeZ(z0, 13.6, x1); lintelZ(13.6, 15, x1); glazeZ(15, z1, x1); wallX(x0, x1, z1 + .09);
  o.box(M.wall, .2, .5, z1 - z0, x0 - .06, 0, (z0 + z1) / 2); o.box(M.cap, .3, .06, z1 - z0, x0 - .06, .5, (z0 + z1) / 2); o.box(M.glass, .02, .5, z1 - z0, x0 - .06, .56, (z0 + z1) / 2); o.box(M.alu, .06, .05, z1 - z0, x0 - .06, 1.06, (z0 + z1) / 2); for (let i = 0; i <= 5; i++) o.box(M.alu, .05, .52, .05, x0 - .06, .55, z0 + .1 + i * (z1 - z0 - .2) / 5); block(x0 - .2, z0, x0 + .05, z1, .1);
  b.fur = 1; let n = 0; for (const z of [9.3, 11.6]) for (const s of [0]) { const X = 1.7; o.cyl(M.oak, .4, .4, .035, X, .7, z, { n: 36 }); o.cyl(M.steel, .03, .03, .7, X, 0, z); o.cyl(M.steel, .24, .26, .02, X, 0, z, { n: 30 }); o.cyl(M.white, .035, .03, .07, X - .1, .735, z + .1); for (const [q, r] of [[-1, 0], [1, PI], [0, PI / 2]]) { const cx = q ? X : X + .92, cz = z + q * .82; bucket(o.at(cx, cz, q ? r : -PI / 2), M.linen); seat('ver' + n++, cx - (q ? 0 : .05), cz + (q < 0 ? .05 : q ? -.05 : 0), q ? r : -PI / 2, 'chair', q ? X + .75 : 2.95, q ? cz : cz + .55, 'ver'); } block(X - .3, z - 1, X + .3, z + 1, 0); block(2.4, z - .25, 2.85, z + .25, 0); }
  for (const [k, z] of [[0, 13.5], [1, 14.7]]) seat('rail' + k, .75, z, -PI / 2, 'stand', .95, z, 'ver'); for (const [x, z, k] of [[.55, 12.95, 'snake'], [3, 8.6, 'palm']]) { plant(o.at(x, z), .9, 5, k); block(x - .22, z - .22, x + .22, z + .22, .02); }
}
const lampTall = (o, x, z) => { o.cyl(M.steel, .15, .16, .025, x, 0, z, { n: 32 }); o.cyl(M.brass, .012, .012, 1.5, x, .02, z); o.cyl(M.shade, .13, .19, .26, x, 1.42, z, { n: 36 }); block(x - .18, z - .18, x + .18, z + .18, 0); };
let house = null;
export function buildOffice(root, id) {
  look = lookOf(id); dress(look.id); setSite(look); LIFT.x = site.lift; into(''); for (const r of ROOMS) if (!r.f) { const s = r.std, t = site.rooms[r.id], v = site[r.id]; if (v) Object.assign(r, v); else if (t) { into(r.id); const q = ([a, b, c, d]) => { const [x0, x1] = rect(a, c); const [z0, z1] = [mz(b), mz(d)].sort((a, b) => a - b); return [x0, z0, x1, z1]; }; r.r = q(s.r); r.also = s.also && q(s.also); r.cam = [mx(s.cam[0]), s.cam[1], mz(s.cam[2])]; into(''); } else Object.assign(r, s); } if (house) { wipe(house); for (const l of [outer, doors, readers, crowns, cuts]) for (let i = l.length; i--;) if (!l[i].f) l.splice(i, 1); for (const k in seats) if (!seats[k].f) delete seats[k]; heads[0] = []; grids[0].fill(0); for (const p of house.userData.signs) brand.signs.delete(p); }
  const signs = new Set(brand.signs), scene = house = new THREE.Group(); root.add(scene);
  use(0); const b = new Batch(0), { o, seat, display, H, glazeX, glazeZ, lintel, lintelZ, wallX, wallZ, chair, bucket, monitor, lamp, desk, plant, bed, bedZ, sofa, books, shelf, slats, rug, letters, station, base, up, windows, windowsX, lift, entrance, reader, head, as, hi, lo, shut, hang } = tools(b, scene, 0), E = !!site.cut, verandah = () => { if (E) return balconyRoom({ o, b, seat, plant, bucket, glazeZ, lintelZ, wallX }); into('ver'); deck({ o, b, seat, plant }); into(''); }, X0 = site.x0, X1 = site.x1, SW = X1 - X0, SC = (X0 + X1) / 2;

  block(-10, 25.4, 20.8, 28.3, 0); block(25.8, 25.4, 46, 28.3, 0); // flower strips outside
  /* floor */
  o.box(M.plinth, SW + 1, .3, D + .6, SC, -.32, D / 2 + .1, { r: .04 }); o.box(M.tile, SW, .04, D, SC, -.04, D / 2); if (E) { o.box(M.jade, 19.9, .006, 7.15, 19.6, 0, 9.75); o.box(M.skirt, 19.9, .007, .05, 19.6, 0, 13.35); } else o.box(M.jade, 9.7, .006, 8.3, 24.4, 0, 18.35); for (const [w, d, x, z] of E ? [] : [[9.7, .06, 24.4, 14.2], [.06, 8.3, 19.55, 18.35], [.06, 8.3, 29.25, 18.35]]) o.box(M.brass, w, .008, d, x, 0, z);
  for (const r of ROOMS) if (!r.f && (E ? site.floors[r.id] : r.floor)) { const [x0, z0, x1, z1] = r.r; o.box(M[E ? site.floors[r.id] : r.floor], x1 - x0, .012, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2); }

  if (E) { base(X0, -.09, X1, -.09, 1); base(X0 - .09, 0, X0 - .09, 8.05); base(X0 - .09, 15.4, X0 - .09, 22.6); base(X1 + .09, 0, X1 + .09, 22.6); base(X0, 22.6, 6.7, 22.6, 1); base(6.7, 22.6, DOOR - 1.2, 22.6); base(DOOR + 1.2, 22.6, X1, 22.6); } else { base(X0, -.09, X1, -.09); base(-.09, 0, -.09, D); base(W + .09, 0, W + .09, 14.1); }
  // The displays that hang on the wall behind a room: on the back wall of the building, or on a wall of its own where the room stands elsewhere.
  const HANG = { meet: p => { p.box(M.dark, 2.8, 1.5, .05, 0, .2, .05, { r: .02 }); p.box(S('board'), 2.72, 1.42, .01, 0, .24, .08); }, hr: p => display(p.at(0, .01), 'people', 1.95, 1.097, .42), it: p => display(p.at(0, .01), 'ops', 2.3, 1.294, .1), lib: p => { p.box(M.dark, 1.5, .9, .05, 0, .7, .03, { r: .02 }); p.box(S('chart'), 1.44, .84, .01, 0, .73, .058); } }, HX = { meet: 28.1, hr: 14.4, it: 3.72, lib: 33.8 };
  up(0, -1, SC, 0, p => { p.box(M.wall, SW + .3, 1.95, .18, SC, 0, -.09); p.box(M.cap, SW + .4, .06, .26, SC, 1.95, -.09); p.box(M.led, SW - .4, .03, .03, SC, 1.86, .02);
    p.box(M.espresso, 6.4, 1.8, .05, 21, 0, .03); { const q = p.at(21, .06); letters(q, 'Coffee Shop', 3, .6, 1.42, .01); for (const s of [-1, 1]) q.put(leafGeo(.46, .04), M.red, s * 1.9, 1.43, .01); } for (const y of [.35, .8]) { p.box(M.oak, 4.6, .04, .26, 21, y, .18); for (let i = 0; i < 16; i++) p.cyl([M.white, M.coral, M.linen, M.dark][i % 4], .04, .035, .1 + (i % 3) * .05, 18.95 + i * .27, y + .04, .18); } p.box(M.led, 4.6, .02, .02, 21, .77, .3);
    for (const k in HANG) { const [x, z] = put(k, HX[k], 0); if (z < 1) HANG[k](p.at(x, 0)); } });
  up(-1, 0, X0, D / 2, p => windows(p, X0 - .09, D)); up(1, 0, X1, 7, p => windows(p, X1 + .09, 14.1));
  if (E) { wallX(X0, 9.5, 8.05); for (const k in HANG) { into(k); HANG[k](hang(o.at(HX[k], { meet: .14, it: .05 }[k] ?? .1, 0, .95))); into(''); } }

  b.fur = 1;
  /* Software Development: three rows, planter dividers */ into('dev');
  glazeZ(6, 8, 9.6); lintelZ(8, 9.4, 9.6); glazeZ(9.4, 11.1, 9.6); wallZ(11.1, 15.9, 9.6); glazeZ(15.9, 17.6, 9.6); lintelZ(17.6, 19, 9.6); wallZ(19, 22.6, 9.6); reader('dev', 9.7, 9.56, PI / 2); reader('dev2', 9.72, 19.16, PI / 2); (E ? wallX : glazeX)(0, 9.6, 22.6); wallX(0, 9.6, 5.8); if (E) { into('it'); wallX(0, 9.6, 5.8); wallZ(0, 5.8, 0); into('dev'); }
  DESKS(look.desks).dev.forEach(([x, z, f], i) => station('dev' + i, x, z, f, ['code', 'code', 'doc'][i % 3], 'dev'));
  corner('dev', { o, b, block, plant, bed, bucket, shelf, rug, books }); plant(o.at(.7, 21.9), 1.1, 43); block(.4, 21.6, 1, 22.2, .02); 
  { const p = hang(o.at(4.7, 5.88)); painting(p.at(3.2, .02), 2, 1.05, .95); for (const [x, c] of [[-3.55, '#2f6f73'], [-2.65, '#c98b4b']]) p.at(x, .02, PI, 1.5).piece('pic' + c, (k, P) => P.picture(k, .62, .82, 'walnut')); p.box(M.dark, 3, 1.35, .05, 0, .75, .02, { r: .02 }); p.box(S('board'), 2.92, 1.27, .01, 0, .79, .05); p.box(M.led, 9.2, .03, .03, .1, 2.24, .02); }

  /* IT and robot bay */ into('it');
  wallZ(0, 1.6, 9.6); lintelZ(1.6, 3.2, 9.6); wallZ(3.2, 5.89, 9.6); reader('it', 9.72, 3.36, PI / 2);
  for (let i = 0; i < 4; i++) { const p = o.at(.75, .7 + i * .7, PI / 2); p.piece('rack' + i % 2, (k, P) => P.rack(k, .66, .9, 2.1, 5 + i % 2 * 4)); } block(.2, .3, 1.3, 3.2); o.box(M.steel, .5, .06, 3, .75, 2.32, 1.75); for (let i = 0; i < 4; i++) o.box([M.coral, M.teal, M.glow, M.bookA][i], .025, .3, .025, .62 + i * .09, 2.05, .7 + i * .7);
  o.at(2.1, .55).piece('ups', (k, P) => P.ups(k, .45, .7, .95)); block(1.8, .2, 2.4, .95, .02);
  station('it0', 3.1, 2.6, 1, 'ops', 'it', 1.8);
  for (let i = 0; i < 4; i++) { const x = 5.3 + i * 1.1, p = o.at(x, .7); p.cyl(M.dark, .38, .42, .05, 0, 0, 0, { n: 36 }); p.cyl(M.glow, .32, .32, .008, 0, .05, 0, { n: 36 }); p.cyl(M.dark, .29, .29, .012, 0, .051, 0, { n: 36 }); p.box(M.white, .32, 1.3, .12, 0, 0, -.5, { r: .04 }); p.box(M.glow, .035, .75, .01, 0, .4, -.435); seat('dock' + i, x, .7, 0, 'stand', x, 1.6, 'it'); block(x - .4, 0, x + .4, 1.05, .02); }
  for (const [k, x] of [['dockV', 5.4], ['dockW', 6.6]]) { const p = o.at(x, 5.2); p.cyl(M.dark, .34, .36, .04, 0, 0, 0, { n: 36 }); p.box(M.white, .5, .5, .12, 0, 0, .42, { r: .04 }); seat(k, x, 5.05, PI, 'stand', x, 4.4, 'it'); }
  { const p = o.at(7.9, 5.2, PI); p.box(M.oak, 2, .05, .7, 0, .86, 0); for (const s of [-1, 1]) p.box(M.steel, .06, .86, .64, s * .9, 0, 0); p.box(M.coral, .4, .2, .24, -.6, .91, 0, { r: .02 }); p.cyl(M.dark, .1, .12, .1, .3, .91, 0); p.box(M.white, .08, .4, .08, .3, 1, 0, { r: .03, rz: .3 }); p.box(M.white, .07, .36, .07, .38, 1.3, 0, { r: .03, rz: -.9 }); block(6.8, 4.8, 9, 5.7, .02); }

  /* HR and Admin */ into('hr');
  reader('hr', 16.36, 5.1, 0); wallZ(0, 5, 11.6); wallZ(0, 4.6, 17.4); glazeX(11.6, 14.9, 5); lintel(14.9, 16.2, 5); glazeX(16.2, 17.4, 5);
  station('hr0', 13.5, 2.7, 1, 'sheet', 'hr', 1.9); for (const x of [13, 14.1]) bucket(o.at(x, 3.95, PI), M.linen); block(12.6, 3.6, 14.4, 4.3, 0); seat('hrV', 14.1, 3.9, PI, 'chair', 15, 4.1, 'hr');

  /* Coffee shop: counter on the back wall, tables in front */ into('coffee');
  if (E) { hang(o.at(21, 0)).box(M.espresso, 5.4, 1.1, .05, 0, 1.45, 0); letters(hang(o.at(21, .04)), 'Coffee Shop', 2.6, .5, 1.95, 0); }
  { const p = o.at(21, 1.5); p.box(M.white, 5.2, 1, .7, 0, 0, 0, { r: .01 }); p.box(M.walnut, 5.2, .7, .02, 0, .15, .36); p.box(M.stoneTop, 5.35, .05, .82, 0, 1, 0, { r: .012 }); p.box(M.led, 5.2, .025, .02, 0, .955, .36); p.at(-1.6, -.03, PI, 1.05).piece('coffee', (k, P) => P.coffeeMachine(k, .56, .5, .5)); p.at(-2.2, 0, 0, 1.05).piece('kettle', (k, P) => P.kettle(k)); for (let i = 0; i < 6; i++) p.cyl(M.white, .04, .032, .08, -.95 + i * .1, 1.05, .05 + (i % 2) * .1); p.box(M.glass, 1.5, .4, .5, 1.3, 1.05, 0); p.box(M.white, 1.5, .02, .5, 1.3, 1.45, 0); for (let i = 0; i < 10; i++) p.box([M.pastry, M.walnut, M.coral, M.cream][i % 4], .1, .06, .1, .7 + i * .13, 1.06, (i % 2) * .2 - .1, { r: .025 }); p.box(M.dark, .3, .22, .03, 2.3, 1.05, .1, { rx: -.3 }); block(18.3, 1.1, 23.7, 1.95, .02); }
  for (const x of [18.1, 23.9]) { o.at(x, .45).piece('fridge', (k, P) => P.fridge(k, .75, .7, 2)); block(x - .38, 0, x + .38, .85, .02); } seat('barista', 20.6, .85, 0, 'stand', 20.6, .85, 'coffee'); seat('serve', 19.2, 2.5, PI, 'stand', 19.2, 2.5, 'coffee'); seat('serve2', 22.8, 2.5, PI, 'stand', 22.8, 2.5, 'coffee'); seat('serve3', 21.6, 2.5, PI, 'stand', 21.6, 2.5, 'coffee'); seat('serve4', 24, 2.6, PI, 'stand', 24, 2.6, 'coffee');
  let tn = 0; for (const [tx, tz] of E ? [[14.9, 2.1], [14.9, 4.5], [18.3, 4.5], [21.9, 4.5]] : [[12.8, 6.9], [15.9, 6.9], [12.8, 9.9], [15.9, 9.9]]) { o.at(tx, tz).piece('cafe', (k, P) => P.roundTable(k, .56, .74, 'marbleT', 'brass'), { marbleT: M.stoneTop }); o.cyl(M.white, .035, .045, .12, tx, .74, tz); o.put(leaf(.16, .4), M.leaf, tx, .85, tz); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, go = E ? 1.25 : 1.4, x = tx + Math.sin(a) * .86, z = tz + Math.cos(a) * .86; bucket(o.at(x, z, a + PI), tn % 3 ? M.cream : M.linen); seat('cafe' + tn, x - Math.sin(a) * .06, z - Math.cos(a) * .06, a + PI, 'table', tx + Math.sin(a) * go, tz + Math.cos(a) * go, 'coffee', { plate: [tx + Math.sin(a) * .34, tz + Math.cos(a) * .34] }); tn++; } block(tx - .8, tz - .8, tx + .8, tz + .8, 0); }
 


  /* Sales and Marketing: open desks with plants between */ into('work');
  DESKS(look.desks).work.forEach(([x, z, f], i) => station('desk' + i, x, z, f, ['chart', 'doc', 'dash'][i % 3], 'work', 1.8));
  corner('work', { o, b, block, plant, bed, bucket, shelf, rug, books }); for (const [x, z, k] of DESKS(look.desks).tight ? [] : [[24.3, 10.7, 'leaf']]) { plant(o.at(x, z), .8, x * 3 | 0, k); block(x - .2, z - .2, x + .2, z + .2, .02); }

  /* Meeting room */ into('meet');
  wallZ(0, 4.7, 24.8, M.espresso); wallZ(0, 4.7, 31.4, M.espresso); painting(hang(o.at(24.91, 2.7, PI / 2)), 2, 1, 1.05); slats(hang(o.at(31.3, 2.45, -PI / 2)), 4.3, 2.66); hang(o.at(28.1, .16, PI, 1.06)).piece('bar', (k, P) => P.videoBar(k)); if (E) { wallX(24.8, 28.9, 4.7); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) o.box(i === 1 ? M.felt2 : M.felt, .6, .8, .05, 25.35 + i * 1.28 + j * .61, .42, 4.61, { r: .012 }); } else glazeX(24.8, 28.9, 4.7); lintel(28.9, 30.2, 4.7); glazeX(30.2, 31.4, 4.7); reader('meet', 30.36, 4.8, 0); rug(M.rugDark, 5.2, 3.7, 28.1, 2.45);
  { const p = o.at(28.1, 2.45); p.at(0, 0, PI / 2).piece('conf4', (k, P) => P.confTable(k, 1.3, 4, .76)); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = p.at(i - 1.5, s * .42, (s > 0 ? 0 : PI) + (i % 2 ? .1 : -.08), .76); i % 2 ? q.piece('book' + i, (k, P) => P.notebook(k, i > 2 ? '#8c3b2e' : '#23405e')) : q.piece('papers0', (k, P) => P.papers(k, 3, 2)); } p.cyl(M.dark, .09, .1, .03, 0, .76, 0); p.cyl(M.glow, .03, .03, .005, 0, .79, 0); }
  for (let i = 0; i < 4; i++) { const x = 26.6 + i; chair(o.at(x, 1.42), M.leatherB); chair(o.at(x, 3.48, PI), M.leatherB); seat('meet' + i, x, 1.46, 0, 'table', x, .72, 'meet', { cup: [x + .24, 2.02] }); seat('meet' + (i + 4), x, 3.44, PI, 'table', x, 4.15, 'meet', { cup: [x - .24, 2.88] }); } seat('note', 30.72, .78, -.99, 'note', 30.72, .78, 'meet'); seat('present', 25.5, .95, .9, 'talk', 25.6, 1.1, 'meet', { cup: [26.25, 2.25] }); block(26.05, 1.2, 30.15, 3.7, 0);

  /* Library */ into('lib'); if (E) { wallX(31.5, 36.1, 0); wallZ(0, 4.1, 36.1); }
  for (const [x, n] of [[32.6, 5], [34.7, 9]]) shelf(o.at(x, .28), 1.7, E ? 1.5 : 2.1, n); block(31.7, 0, 35.6, .5); shelf(o.at(35.75, 3, -PI / 2), 2.2, 2.1, 14); block(35.5, 1.8, 36, 4.2); rug(M.carpet, 3.6, 4.6, 33.9, 3.05);
  // a corner to read: four armchairs around a low table, a lamp, a plant and two people's places by the shelf
  for (const [x, z, a] of [[33, 2.35, PI / 2], [33, 3.75, PI / 2], [34.75, 2.35, -PI / 2], [34.75, 3.75, -PI / 2]]) bucket(o.at(x, z, a), E ? M.leather : M.cream); { const p = o.at(33.88, 3.05); p.cyl(M.walnut, .42, .42, .035, 0, .4, 0, { n: 40 }); p.cyl(M.dark, .03, .03, .4, 0, 0, 0); p.cyl(M.dark, .24, .26, .02, 0, 0, 0, { n: 30 }); p.at(-.12, .06, .3, .435).piece('book1', (k, P) => P.notebook(k, '#8c3b2e')); p.at(.16, -.1, -.2, .435).piece('book3', (k, P) => P.notebook(k, '#23405e')); block(33.45, 2.62, 34.3, 3.48, .02); } plant(o.at(32.2, 5), .95, 7, 'ficus'); block(31.95, 4.75, 32.45, 5.25, .02); for (const [x, z] of [[33, 2.35], [33, 3.75], [34.75, 2.35], [34.75, 3.75]]) block(x - .3, z - .3, x + .3, z + .3, 0);
 

  /* Finance */ into('fin');
  wallX(28.2, 36, 7); reader('fin', 28.1, 12.16, -PI / 2); glazeZ(7, 10.6, 28.2); lintelZ(10.6, 12, 28.2); wallZ(12, 13.8, 28.2); wallX(28.2, 36, 13.8);
  [[30.5, 9.6, 1], [33.4, 9.6, 1], [32, 12.2, -1]].forEach(([x, z, f], i) => station('fin' + i, x, z, f, ['sheet', 'chart', 'sheet'][i], 'fin', 1.8)); shelf(o.at(35.75, 10.6, -PI / 2), 2.6, 1.6, 21, M.oak); block(35.5, 9.2, 36, 12); { const p = hang(o.at(32.4, 7.09)); p.box(M.dark, 2, 1.1, .04, 0, .95, .02, { r: .02 }); p.box(S('money'), 1.94, 1.04, .01, 0, .98, .045); p.box(M.led, 6.4, .03, .03, .2, 2.24, .02); } o.box(M.steel, .8, 1, .6, 29.6, 0, 7.45, { r: .02 }); o.cyl(M.chrome, .09, .09, .04, 29.6, .55, 7.76, { rx: PI / 2 }); block(29.2, 7.1, 30, 7.8, .02);

  /* Director / CEO */ into('ceo');
  { const p = hang(o.at(15.4, 12.75)); as(0, () => { p.box(M.espresso, 7.6, 2.6, .16, 0, 0, -.06); p.box(M.cap, 7.7, .06, .24, 0, 2.6, -.06); })(); slats(p.at(0, .06), 3.4, 2.5); p.box(M.led, 7.4, .03, .03, 0, 2.5, .1); for (const [x, n] of [[12.65, 3], [18.15, 8]]) shelf(o.at(x, 12.97), 1.9, E ? 1.9 : 2.4, n, M.espresso); painting(p.at(0, .15), 2.7, 1.2, 1.1); block(11.6, 12.5, 19.2, 13.15, .02); }
  glazeZ(12.7, 14, 19.2); lintelZ(14, 15.4, 19.2); glazeZ(15.4, 20.6, 19.2); if (!E) wallZ(12.7, 20.6, 11.6); reader('ceo', 19.3, 15.56, PI / 2); if (!E) glazeX(11.6, 19.2, 20.6);
  rug(M.rugWarm, 5, 3.6, 15.4, 15.5); rug(M.rugDark, 5.6, 2.3, 15.4, 19.1);
  { const p = o.at(15.4, 15.1); p.piece('exec', (k, P) => P.execDesk(k, 2.3, 1, .76)); p.at(0, -.375, PI, .76).piece('laptop', (k, P) => P.laptop(k)); p.at(-.27, -.37, PI, .76).piece('mouse', (k, P) => P.mouse(k)); p.box(S('chart'), .29, .19, .003, 0, .782, -.243, { rx: .32, ry: PI }); p.at(.62, -.3, PI, .76).piece('pens', (k, P) => P.penPot(k)); p.at(-.55, .2, PI, .76).piece('phone', (k, P) => P.phone(k)); lamp(p.at(-.9, -.1, 0, .76)); p.at(.62, -.02, PI + .2, .76).piece('papers1', (k, P) => P.papers(k, 3, 3)); p.box(M.dark, .3, .06, .04, 0, .76, .36); }
  chair(o.at(15.4, 14.21), M.leather); seat('ceo', 15.4, 14.28, 0, 'type', 16.7, 14.1, 'ceo', { cup: [14.85, 14.95], keys: LAP }); for (const x of [14.8, 16]) chair(o.at(x, 16.35, PI), M.leather); seat('visitA', 14.8, 16.32, PI, 'chair', 14.8, 17.2, 'ceo'); block(14.2, 13.95, 16.6, 16.7, 0);
  sofa(o.at(12.5, 19.1, PI / 2), 1.9, M.sofaDark); block(12, 18.1, 13, 20.1, .02); sofa(o.at(15.4, 20.05, PI), 2.1, M.sofaGrey); block(14.3, 19.6, 16.5, 20.5, .02); o.box(M.oak, 1.1, .06, .6, 15.4, .36, 18.8, { r: .02 }); for (const s of [-1, 1]) o.box(M.dark, .06, .36, .5, 15.4 + s * .42, 0, 18.8); o.box(M.teal, .2, .03, .28, 15.2, .42, 18.8, { ry: .3 }); block(14.8, 18.45, 16, 19.15, .02); bucket(o.at(17.7, 19, -PI / 2), M.leather); block(17.4, 18.7, 18, 19.3, .02);
  for (const [x, z, k, n] of [[12.2, 16.6, 'leaf', 73]]) { plant(o.at(x, z), .85, n, k, n % 2 ? M.white : M.potDark); block(x - .25, z - .25, x + .25, z + .25, .02); }
  if (!E) { bed(11.6, 19.2, 21.5, 1.3, .3, 31); bed(11.6, 19.2, 21.15, .5, .34, 32); }

  /* Reception */ into('');
  { const p = o.at(23.5, 13.6); as(0, () => p.box(M.greyWall, 6.4, E ? 2.5 : 2.75, .5, 0, 0, -.12, { r: .02 }))(); slats(p.at(0, .15), 5.5, 2.45); p.box(M.led, 5.6, .05, .06, 0, 2.5, .18); { const sign = letters(p, '', 4.1, .86, 1.5, .25); brand.add(b => sign(b.name, b.logo, b.word)); } clockBoard(p.at(0, .24), 4.2, .36, 2.02); block(20.3, 13.2, 26.7, 13.95); }
  // between the hall and the lounge: a screen of oak battens with a framed display
  if (E) { const p = o.at(14.6, 14.05), w = 5; p.box(M.steel, w, .05, .1, 0, 0, 0); p.box(M.oak, w, .05, .09, 0, 1.36, 0); for (let i = 0; i <= 24; i++) p.box(M.oak, .05, 1.33, .07, -w / 2 + .025 + i * (w - .05) / 24, .04, 0); p.box(M.walnut, 1.9, 1.02, .07, .9, .42, .07, { r: .01 }); p.box(M.dark, 1.68, .82, .02, .9, .52, .1); p.box(S('board'), 1.62, .78, .008, .9, .54, .112); block(12.1, 13.98, 17.1, 14.17, .02); }
  // the touch table in the hall, with the whole office at a glance
  { const p = o.at(26.1, 18.1, PI / 2); p.piece('touch', (k, P) => P.touchTable(k, .76, 1.34)); p.box(S('touch'), 1.29, .003, .71, 0, .9015, 0, { ry: -PI / 2 }); block(25.45, 17.65, 26.75, 18.55, .06); }
  /* what makes the rooms lived in: pictures, sideboards, a corner to sit together, bins, clocks */
  { const pic = (x, y, z, ry, w = .62, h = .82, c = 'walnut') => hang(o.at(x, z, ry + PI, y)).piece(`pic${w}${h}${c}`, (k, P) => P.picture(k, w, h, c)), board = (x, z, ry, w = 1.6, h = .78, d = .42) => { const p = o.at(x, z, ry); p.at(0, 0, PI).piece('side' + w, (k, P) => P.cabinet(k, w, d, h, { top: 'oak', cols: Math.round(w / .5) })); const c = Math.abs(Math.cos(ry)) > .5; block(x - (c ? w : d) / 2, z - (c ? d : w) / 2, x + (c ? w : d) / 2, z + (c ? d : w) / 2, .04); return p; }, bin = (x, z) => { o.at(x, z).piece('bin', (k, P) => P.bin(k, .15, .32)); };
    // hall between the software room and the director's room
    into('dev');    for (const [z, c] of [[11.9, 'walnut'], [15.1, 'walnut']]) pic(9.71, 1.55, z, PI / 2, .62, .82, c); painting(hang(o.at(9.7, 13.5, PI / 2)), 1.7, .85, 1.12); { const p = board(9.92, 13.5, PI / 2, 1.6, .74, .32); plant(p.at(-.55, 0, 0, .74), .32, 5, 'snake'); p.at(.45, 0, .3, .74).piece('stack3', (k, P) => P.bookStack(k, 3, 4)); p.at(.1, 0, 0, .74).piece('vase', (k, P) => P.vase(k, 'white', .9)); }
    into(''); if (!E) { for (const z of [14.2, 16.4, 18.6]) pic(11.49, 1.55, z, -PI / 2, .82, .62); { const p = o.at(11.24, 17.5, -PI / 2); p.box(M.oak, 1.7, .07, .4, 0, .4, 0, { r: .015 }); for (const e of [-1, 1]) p.box(M.steel, .05, .4, .36, e * .7, 0, 0); p.box(M.chairTeal, .5, .05, .38, -.5, .47, 0, { r: .02 }); block(11.04, 16.6, 11.5, 18.4, .02); } plant(o.at(11.2, 20), .9, 5, 'ficus'); block(11, 19.75, 11.45, 20.25, .02); }
    // software: a corner to sit together, a printer, pictures over the glass
    into('dev');    rug(M.rugWarm, 3.6, 2.3, 2.6, 21.2); sofa(o.at(2.6, 22.05, PI), 1.9, M.sofaBlue); block(1.6, 21.6, 3.6, 22.5, .02); for (const [x, a] of [[1.2, .9], [4.1, -.9]]) { bucket(o.at(x, 20.8, a), M.linen); block(x - .3, 20.5, x + .3, 21.1, 0); } o.at(2.6, 20.95).piece('low', (k, P) => P.roundTable(k, .4, .4, 'oak', 'blackM')); o.at(2.5, 20.9, .4, .4).piece('book1', (k, P) => P.notebook(k, '#8c3b2e')); o.cyl(M.white, .035, .03, .08, 2.8, .4, 21.1); block(2.2, 20.6, 3, 21.35, 0);
    { const p = board(6.4, 22.25, PI, 2, .78); p.at(.6, 0, PI, .78).piece('mfpS', (k, P) => P.printerMfp(k, .5, .42, .42)); books(p.at(-.55, 0, 0, .78), .7, 4); plant(p.at(.05, 0, 0, .78), .3, 8, 'snake'); } pic(9.49, 1.55, 12.2, -PI / 2); pic(9.49, 1.55, 13.5, -PI / 2, .82, .62); pic(9.49, 1.55, 14.8, -PI / 2);
    into(''); for (const [x, z] of E ? [] : DESKS(look.desks).tight ? [[32, 9.9]] : [[3.3, 9.3], [6.05, 13.1], [3.3, 18.9], [6.05, 18.9], [21.3, 7.5], [24.3, 7.1], [32, 9.9]]) bin(x, z);
    // people: files along the wall, a rug, pictures
    into('hr');    { const p = board(17.05, 1.9, -PI / 2, 2.4, .95, .44); books(p.at(-.7, 0, 0, .95), .9, 2); books(p.at(.35, 0, 0, .95), .8, 6); plant(p.at(.98, 0, 0, .95), .3, 7, 'snake'); } rug(M.rugDark, 3.2, 2.6, 13.6, 3); pic(11.72, 1.6, 1.6, PI / 2); pic(11.72, 1.6, 2.7, PI / 2); plant(o.at(12.1, .5), .9, 6, 'ficus'); block(11.8, .2, 12.4, .8, .02);
    // finance: a rug, pictures, a sideboard with the files; the same wall seen from the hall
    into('fin');    rug(M.rugWarm, 6, 4.9, 31.9, 10.7); { const p = board(29.6, 13.45, PI, 1.6, .78); books(p.at(-.3, 0, 0, .78), .8, 9); plant(p.at(.5, 0, 0, .78), .34, 4, 'snake'); } for (const x of [32.6, 33.7, 34.8]) pic(x, 1.6, 13.69, PI); plant(o.at(35.4, 13.2), .95, 8, 'ficus'); block(35.1, 12.9, 35.7, 13.5, .02); for (const x of [30, 31.2]) pic(x, 1.55, 13.91, 0, .82, .62); painting(hang(o.at(33.2, 13.91)), 1.9, .95, 1.1); { const p = board(33.2, 14.1, 0, 1.6, .74, .34); p.at(-.5, 0, 0, .74).piece('vase', (k, P) => P.vase(k, 'white', .9)); p.at(.4, 0, .2, .74).piece('stack3', (k, P) => P.bookStack(k, 3, 4)); }
    // the director: pictures over the sofa and a tall lamp
    into('ceo'); if (!E) for (const z of [17.6, 18.7, 19.8]) pic(11.71, 1.6, z, PI / 2, .62, .82, 'brass'); lampTall(o, 18.7, 20.1); into('lounge'); lampTall(o, 34.6, 16.1); into('');
    // a sofa for those who wait in the reception
    sofa(o.at(20.05, 18.7, PI / 2), 1.9, M.sofaGrey); block(19.6, 17.7, 20.5, 19.7, .02); o.at(20.1, 17.35).piece('low2', (k, P) => P.roundTable(k, .24, .5, 'marbleT', 'brass'), { marbleT: M.stoneTop }); plant(o.at(20.1, 17.35, 0, .5), .26, 3, 'snake'); block(19.85, 17.1, 20.35, 17.6, 0);
    if (E) { hang(o.at(19.2, 7.3, -PI / 2, 1.9)).piece('clock', (k, P) => P.clock(k)); into('hr'); for (const x of [12.3, 13.4]) pic(x, 1.55, 5.1, 0, .82, .62); into('');
      for (const [x, z, s, k] of [[8.7, 6.4, 1.05, 'palm'], [28.6, 1, 1.15, 'palm'], [20.2, 8.2, 1, 'palm'], [10.2, 16.2, 1.1, 'ficus'], [28.1, 21.9, 1.15, 'palm'], [21.2, 21.8, .95, 'palm'], [6.9, 13.9, 1, 'ficus']]) { plant(o.at(x, z), s, x * 3 | 0, k); block(x - .3, z - .3, x + .3, z + .3, .02); }
    }
    else o.at(17.5, 5.1, PI / 2, 2).piece('clock', (k, P) => P.clock(k)); { const [cx, cz] = E ? [28.5, 16.2] : [18.05, 6.2], p = o.at(cx, cz); p.box(M.white, .34, 1.05, .34, 0, 0, 0, { r: .03 }); p.cyl(M.glass, .13, .13, .36, 0, 1.05, 0, { n: 28 }); p.cyl(M.glow, .12, .12, .26, 0, 1.06, 0, { n: 28 }); p.box(M.dark, .2, .12, .02, 0, .8, .17); block(cx - .2, cz - .2, cx + .2, cz + .2, .02); }
  }
  // welcome carpet with a leaf
  rug(M.rugDark, 2.6, 4.2, DOOR, 20.3);
  if (look.counter) { counter(look.counter, { o, block }); if (look.counter === 'marble') { const sign = letters(o.at(23.5, 16.33), '', 3, .56, .58, 0); brand.add(b => sign(b.name, b.logo, b.word)); } } else for (let i = 0; i < 17; i++) { const a = (i - 8) / 8 * .95, x = 23.5 + Math.sin(a) * 2.9, z = 13.35 + Math.cos(a) * 2.9; o.box(M.gloss, .36, 1.02, .12, x, 0, z, { ry: a }); o.box(M.gloss, .4, .05, .44, x - Math.sin(a) * .12, 1.02, z - Math.cos(a) * .12, { ry: a }); o.box(M.oak, .36, .035, .5, x - Math.sin(a) * .36, .72, z - Math.cos(a) * .36, { ry: a }); o.box(M.led, .36, .03, .02, x + Math.sin(a) * .07, .06, z + Math.cos(a) * .07, { ry: a }); block(x - .2, z - .3, x + .2, z + .15, .02); }
  monitor(o.at(22.6, 15.9, PI + .3, .75), 'sheet', .5); monitor(o.at(24.5, 15.9, PI - .3, .75), 'dash', .5); for (const [n, x, a] of [['recepA', 22.7, -.12], ['recepB', 24.4, .12]]) { const z = 15.1, at = (l, d) => o.at(x + Math.cos(a) * l + Math.sin(a) * d, z - Math.sin(a) * l + Math.cos(a) * d, a + PI, .755); at(0, .47).piece('keys1', (k, P) => P.keyboard(k, 'white')); at(-.3, .475).piece('mouse', (k, P) => P.mouse(k)); seat(n, x, z, a, 'type', x, 14.1, 'recep', { keys: { d: .47, y: .755, kx: .058, half: .072, mx: -.3, md: .475 } }); } seat('recep', 21.2, 18.4, .5, 'greet', 21.2, 18.4, 'recep'); seat('gateA', DOOR - 1.72, 23.5, .12, 'stand', DOOR - 1.72, 24, 'recep'); seat('gateB', DOOR + 1.72, 23.5, -.12, 'stand', DOOR + 1.72, 24, 'recep');
  for (const [x, z, k, n] of [[26.7, 15.2, 'leaf', 83], [20.2, 15.2, 'leaf', 84]]) { plant(o.at(x, z), .9, n, k, n > 84 ? M.white : M.potDark); block(x - .3, z - .3, x + .3, z + .3, .02); }
  { const p = o.at(25.4, 20.2, -.35); p.box(M.dark, .5, .03, .36, 0, 0, 0, { r: .012 }); p.box(M.white, .2, 1, .1, 0, .02, -.02, { r: .03 }); p.box(M.dark, .54, .84, .05, 0, .82, .06, { r: .02, rx: -.25 }); p.box(screen('welcome', 300, 480), .5, .8, .006, 0, .834, .09, { rx: -.25 }); block(25.1, 19.9, 25.7, 20.5, .02); }

  o.at(27.9, 14.3, PI).piece('mfp', (k, P) => P.printerMfp(k, .62, .62, 1.08)); block(27.55, 13.95, 28.25, 14.65, .02); for (const [x, z, a] of E ? [[27.45, 7.1, 0], [10.2, 6.05, 0]] : [[9.45, 6.05, 0], [19.35, 20.75, 0], [17.55, .2, 0]]) o.at(x, z, a).piece('ext', (k, P) => P.extinguisher(k));
  /* front glass of the lounge; what stands inside comes from furnishLounge */
  into('lounge'); if (E) into(''); else { glazeX(29.4, 36, 22.6); lintelZ(14.2, 15.8, 36); glazeZ(15.8, 22.6, 36); } into('work'); reader('work', 18.05, 9.3, -PI / 2, 1); into('');
  /* front of the building with the main entrance */
  if (!E) { glazeX(9.6, 11.6, 22.6); glazeZ(20.6, 22.6, 11.6); glazeZ(20.6, 22.6, 19.2); glazeX(19.2, DOOR - 1.2, 22.6); } entrance(DOOR - 1.2, DOOR + 1.2, 22.6); if (!E) glazeX(DOOR + 1.2, 29.4, 22.6);
  lift();
  { const p = o.at(PUNCH.rx, PUNCH.z, PI / 2); p.box(M.dark, .34, .03, .3, 0, 0, 0, { r: .012 }); p.box(M.chrome, .08, 1.02, .06, 0, .03, 0, { r: .02 }); p.box(M.white, .3, .42, .06, 0, 1, .02, { r: .025, rx: -.22 }); p.box(screen('punch', 256, 340), .25, .33, .006, 0, 1.045, .056, { rx: -.22 }); block(PUNCH.rx - .2, PUNCH.z - .2, PUNCH.rx + .2, PUNCH.z + .2, .02); }

  verandah(); b.fur = 0; yard({ o, b, block, plant, rng, leaf }); if (look.crown) crowns.push({ g: crown(scene, 0), f: 0 });
  tall[0] = [['ceo', 11.6, 12.6, 19.2, 13], ['', 20.3, 13.2, 26.7, 13.9], ['lounge', 29.4, 15.4, 29.7, 18.6], ['it', .2, .2, 1.3, 3.3], ['lib', 31.7, 0, 35.6, .45], ['lib', 35.55, 1.8, 36, 4.2], ['', 17.7, 0, 18.5, .8], ['', 23.5, 0, 24.3, .8]].map(([k, a, b, c, d]) => { into(k); const [x0, x1] = rect(a, c), [z0, z1] = [mz(b), mz(d)].sort((a, b) => a - b); into(''); return [x0, z0, x1, z1]; });
  b.build(scene); shut();

  ground = grids[0].slice(); house.userData.signs = [...brand.signs].filter(p => !signs.has(p)); if (loungeGroup) { wipe(loungeGroup); loungeGroup = null; }
}

const wipe = g => { g.removeFromParent(); g.traverse(m => { m.geometry?.dispose(); const q = m.material; if (q?.isMeshBasicMaterial && q.map?.isCanvasTexture && !Object.values(scr).includes(q)) { q.map.dispose(); q.dispose(); } }); };
let loungeGroup = null, terrace = null; const uppers = [];
// The lounge on the ground floor turns into a department room when one is placed there.
export function furnishLounge(scene, used) {
  if (loungeGroup?.userData.used === !!used) return; if (loungeGroup) wipe(loungeGroup); for (const k of Object.keys(seats)) if (/^(sofa|flex)\d/.test(k)) delete seats[k]; grids[0].set(ground); use(0);
  const g = loungeGroup = new THREE.Group(), b = new Batch(0), { o, seat, display, station, sofa, bucket, plant, rug } = tools(b, g, 0); g.userData.used = !!used; b.fur = 1; into('lounge');
  if (used) { rug(M.carpet, 7.6, 7.2, 32.1, 18.8); [29.9, 32.2, 34.5].forEach((x, i) => { station('flex' + i, x, 17.2, 1, 'dash', 'lounge'); station('flex' + (i + 3), x, 20.6, 1, 'doc', 'lounge'); }); for (const [x, z] of [[28.8, 21.9]]) { plant(o.at(x, z), .85, x | 0, 'leaf', M.white); block(x - .25, z - .25, x + .25, z + .25, .02); } }
  else {
  rug(M.rugWarm, 6, 5.4, 32.4, 18.8); { display(o.at(29.46, 17, -PI / 2), 'brand', 1.9, 1.069, 1.02); const q = o.at(29.55, 17); for (let i = 0; i < 17; i++) q.box(M.oak, .16, 2.66, .045, 0, 0, -1.5 + i * .1875); q.box(M.steel, .18, .05, 3.12, 0, 0, 0); q.box(M.steel, .18, .05, 3.12, 0, 2.64, 0); block(29.4, 15.4, 29.7, 18.6, .02); } for (let i = 0; i < 3; i++) { o.at(26.9 + i * .85, 21.9, PI).piece('plinth' + i, (k, P) => P.plinth(k, .42, .42, 1.02, i)); block(26.65 + i * .85, 21.65, 27.15 + i * .85, 22.2, .02); } sofa(o.at(32.2, 16.5), 3.4, M.sofaGold); block(30.5, 16, 33.9, 17, .02); sofa(o.at(35.2, 18.6, -PI / 2), 2.6, M.sofaBlue); block(34.7, 17.3, 35.7, 19.9, .02); o.box(M.mahog, 1.3, .08, .8, 32.2, .32, 18.7, { r: .02 }); for (const s of [-1, 1]) o.box(M.dark, .06, .32, .7, 32.2 + s * .5, 0, 18.7); o.cyl(M.white, .05, .06, .1, 32, .4, 18.6); block(31.5, 18.25, 32.9, 19.15, .02); for (const x of [31.4, 33]) { bucket(o.at(x, 20.7, PI), M.leather); block(x - .3, 20.4, x + .3, 21, 0); } 
  seat('sofa0', 31.2, 16.62, 0, 'chair', 30.1, 17.4, 'lounge'); seat('sofa1', 32.9, 16.62, 0, 'chair', 34.3, 17.3, 'lounge'); seat('sofa2', 31.4, 20.64, PI, 'chair', 30.6, 20.6, 'lounge'); seat('sofa3', 33, 20.64, PI, 'chair', 33.9, 20.6, 'lounge'); for (const [x, z, n] of [[35.3, 21.8, 92]]) { plant(o.at(x, site.cut ? 20.4 : z), .9, n, 'leaf', M.white); block(x - .3, (site.cut ? 20.4 : z) - .3, x + .3, (site.cut ? 20.4 : z) + .3, .02); }
  }
  into(''); b.build(g); scene.add(g);
}
// Floors above the ground floor. list = [{id, label, slots: [{id, name, dept}]}]; every floor is one plate with six rooms, a corridor and the lift.
// The balcony in front of the middle room of the first upper floor. Without an upper floor the same corner is a small terrace beside the entrance.
export const BALCONY = { x0: 13.4, x1: 22, z0: 23.1, z1: 25.1, door: 17.9, bin: [20.6, 24.4], stand: [19.55, 24.1] };
function balcony(o, b, y) {
  const { x0, x1, z0, z1, door } = BALCONY, c = (x0 + x1) / 2, w = x1 - x0, d = z1 - z0, zc = (z0 + z1) / 2; o.box(M.plinth, w, .22, d, c, y - .24, zc, { r: .02 }); o.box(M.oak, w - .1, .03, d - .1, c, y - .02, zc); o.box(M.led, w, .03, .02, c, y - .16, z1 + .015);
  o.box(M.glass, w, .95, .02, c, y + .05, z1 - .06); for (const x of [x0 + .06, x1 - .06]) o.box(M.glass, .02, .95, d, x, y + .05, zc); o.box(M.steel, w, .05, .06, c, y + 1, z1 - .06); for (const x of [x0 + .06, x1 - .06]) o.box(M.steel, .06, .05, d, x, y + 1, zc); for (let i = 0; i <= 6; i++) o.box(M.steel, .05, 1, .05, x0 + .06 + i * (w - .12) / 6, y, z1 - .06);
  for (const s of [-1, 1]) o.box(M.chrome, .07, 2.2, .1, door + s * .62, y, z0 + .02); o.box(M.chrome, 1.3, .07, .1, door, y + 2.15, z0 + .02);
  b.fur = 1; o.cyl(M.oak, .34, .34, .03, 15, y + .66, zc, { n: 30 }); o.cyl(M.dark, .025, .025, .66, 15, y, zc); for (const s of [-1, 1]) { const p = o.at(15 + s * .75, zc, -s * PI / 2, y); p.box(M.linen, .44, .05, .44, 0, .42, 0, { r: .02 }); p.box(M.linen, .44, .45, .04, 0, .47, -.21, { r: .02, rx: -.12 }); for (const q of [-1, 1]) for (const e of [-1, 1]) p.cyl(M.dark, .014, .014, .42, q * .18, 0, e * .18); }
  { const [x, z] = BALCONY.bin; o.cyl(M.steel, .2, .16, .5, x, y, z, { n: 24 }); o.cyl(M.dark, .21, .21, .03, x, y + .5, z, { n: 24 }); } b.fur = 0;
}
// Experience centre: a wide screen wall, a model of the building on a table, three stands to try things, and a corner for VR.
function experience(o, { c, y, x0, x1, monitor, bucket, rug, letters }) {
  const p = o.at(c, y + 1.15); p.box(M.dark, 5.4, 2.25, .12, 0, .1, 0, { r: .03 }); for (let i = 0; i < 3; i++) p.box(S(['ops', 'board', 'solar'][i]), 1.72, 1.5, .01, (i - 1) * 1.76, .55, .066); p.box(M.led, 5.4, .03, .04, 0, 2.37, .02); letters(p.at(0, .07), 'Experience Centre', 3.4, .26, 2.2, 0); block(c - 2.8, y + .9, c + 2.8, y + 1.4, .02); tall.at(-1)?.push([c - 2.7, y + 1, c + 2.7, y + 1.3]);
  const q = o.at(c, y + 5); q.box(M.white, 2.6, .8, 1.7, 0, 0, 0, { r: .03 }); q.box(M.led, 2.62, .02, 1.72, 0, .1, 0); q.box(M.leafDark, 2.4, .02, 1.5, 0, .8, 0); q.box(M.stone, 1.5, .05, .95, 0, .82, 0); for (let i = 0; i < 3; i++) { const h = .87 + i * .27; q.box(M.white, 1.36, .03, .84, 0, h, 0); q.box(M.glass, 1.3, .24, .78, 0, h + .03, 0); q.box(M.led, 1.1, .01, .6, 0, h + .04, 0); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) q.box(M.steel, .02, .24, .02, -.65 + k * .26, h + .03, s * .39); } q.box(M.steel, 1.36, .03, .84, 0, 1.68, 0); for (const [x, z] of [[-.95, .5], [-.95, -.4], [.95, .55], [.95, -.5], [-.4, .62], [.45, .62]]) q.ball(M.leaf, .09, x, .92, z); block(c - 1.4, y + 4.1, c + 1.4, y + 5.9, .02);
  for (const [i, x] of [[0, c - 3.4], [1, c + 3.4]].filter(([, x]) => x > x0 + 1 && x < x1 - 1)) { const e = o.at(x, y + 4.2, i ? -PI / 2 : PI / 2); for (const s of [-1, 1]) e.at(s * .45, 0).piece('plinth' + (i + (s + 1) / 2), (k, P) => P.plinth(k, .42, .42, 1.02, i + (s + 1) / 2)); block(x - .35, y + 3.4, x + .35, y + 5, .02); }
  o.at(c + .9, y + 2.6, PI / 2).piece('touch', (k, P) => P.touchTable(k, .72, 1.3)); o.at(c + .9, y + 2.6).box(S('touch'), 1.25, .003, .67, 0, .9015, 0); block(c + .2, y + 2.2, c + 1.6, y + 3, .02);
  rug(M.rugDark, 2.4, 2.4, c - 2.6, y + 7.6); { const v = o.at(c - 2.6, y + 7.6); v.cyl(M.glow, .9, .9, .006, 0, .022, 0, { n: 48 }); v.cyl(M.rugDark, .84, .84, .008, 0, .022, 0, { n: 48 }); } { const v = o.at(c - 4.1, y + 8.2); v.cyl(M.dark, .16, .18, .03, 0, 0, 0); v.cyl(M.chrome, .02, .02, 1.2, 0, .02, 0); v.box(M.white, .26, .14, .16, 0, 1.2, 0, { r: .05 }); v.box(M.dark, .24, .1, .03, 0, 1.22, .085, { r: .03 }); block(c - 4.3, y + 8, c - 3.9, y + 8.4, .02); }
  for (const s of [0, 1, 2]) { bucket(o.at(c + 1.2 + s * 1.05, y + 8, PI), M.linen); } block(c + .8, y + 7.7, c + 3.7, y + 8.3, 0);
}
// What makes a room the tender team's: a wall with the bids in columns, and the shelf with the document sets.
function tenderWall(o, x0, x1, zd, back, shelf) {
  const c = (x0 + x1) / 2, p = o.at(c - (x1 - x0) / 4 - .5, back ? zd - .09 : zd + .09, back ? PI : 0); p.box(M.dark, 3.4, 1.5, .05, 0, .75, 0, { r: .02 }); p.box(S('board'), 3.3, 1.4, .01, 0, .8, .03);
  const q = o.at(x1 - 1.4, back ? .35 : 22.75, back ? 0 : PI); q.box(M.walnut, 1.9, .04, .4, 0, .9, 0); q.box(M.white, 1.9, .9, .4, 0, 0, 0, { r: .01 }); for (let i = 0; i < 9; i++) q.box([M.teal, M.coral, M.paper, M.bookA][i % 4], .14, .3, .28, -.78 + i * .19, .94, 0, { r: .01 });
}
// The rooms of the business floor: a live wall screen and the furniture that belongs to the work.
const KITS = [[/^account/i, 'books'], [/payroll/i, 'wages'], [/\berp\b/i, 'erp'], [/^marketing/i, 'market']];
function workWall(o, x0, x1, zd, back, kind, letters) {
  const c = (x0 + x1) / 2, p = o.at(c - (x1 - x0) / 4 - .5 + (back ? .9 : 0), back ? .14 : zd + .09); p.box(M.dark, 3.4, 1.5, .05, 0, .75 + (back ? .3 : 0), 0, { r: .02 }); if (back) p.at(0, 0, 0, .3).box(S(kind), 3.3, 1.4, .01, 0, .8, .03); else p.box(S(kind), 3.3, 1.4, .01, 0, .8, .03);
  const q = o.at(x1 - 1.4, back ? .35 : 22.75, back ? 0 : PI), bind = (n, y, x = 0, l = [M.teal, M.bookA, M.paper, M.coral]) => { for (let i = 0; i < n; i++) q.box(l[i % l.length], .1, .3, .26, x - n * .06 + i * .125, y, 0, { r: .01 }); };
  if (kind === 'books') { for (const y of [0, .45, .9, 1.35]) { q.box(M.walnut, 1.3, .03, .32, -.3, y, 0); if (y < 1.3) bind(9, y + .03, -.3); } for (const s of [-.95, .35]) q.box(M.walnut, .03, 1.38, .32, s, 0, 0); q.box(M.dark, .55, .75, .5, .72, 0, .05, { r: .02 }); q.box(M.steel, .47, .67, .02, .72, .04, .31, { r: .01 }); q.cyl(M.chrome, .07, .07, .03, .72, .4, .33, { n: 24, rx: PI / 2 }); }
  else if (kind === 'wages') { for (let i = 0; i < 4; i++) { q.box(M.white, .46, 1.32, .46, -.75 + i * .5, 0, 0, { r: .012 }); for (let k = 0; k < 4; k++) { q.box(M.linen, .42, .29, .015, -.75 + i * .5, .03 + k * .32, .236, { r: .006 }); q.box(M.steel, .14, .018, .02, -.75 + i * .5, .22 + k * .32, .25); } } bind(7, 1.33, -.4); }
  else if (kind === 'erp') { for (let i = 0; i < 3; i++) { q.box(M.dark, .62, 1.95, .6, -.7 + i * .68, 0, .05, { r: .015 }); q.box(M.glass, .54, 1.8, .012, -.7 + i * .68, .08, .36); for (let k = 0; k < 9; k++) q.box(k % 3 === i ? M.glow : M.led, .4 - (k * 7 + i * 3) % 4 * .07, .012, .006, -.72 + i * .68, .2 + k * .19, .352); } }
  else { for (let i = 0; i < 3; i++) { q.box(M.oak, .56, .8, .03, -.7 + i * .7, 1.05, -.1, { r: .01 }); q.box([M.teal, M.mustard, M.coral][i], .5, .74, .01, -.7 + i * .7, 1.08, -.08); q.box(M.white, .3, .05, .006, -.76 + i * .7, 1.18, -.072); q.cyl(M.white, .11, .11, .006, -.62 + i * .7, 1.52, -.072, { n: 28, rx: PI / 2 }); } q.box(M.oak, 2, .04, .4, 0, .78, .02); for (const s of [-1, 1]) q.box(M.oak, .04, .78, .38, s * .97, 0, .02); bind(4, .82, .6); q.cyl(M.chrome, .012, .02, .5, -.5, .82, .02); q.box(M.dark, .16, .1, .1, -.5, 1.3, .04, { r: .02 }); }
  block(x1 - 2.6, back ? 0 : 22.3, x1 - .3, back ? .75 : 23, .02);
}
// The CTO's own room: a large desk in front of a screen wall, three desks for the people who work with them, and a corner to sit down.
function office(o, { s, c, x0, x1, back, station, chair, seat, sofa, shelf, rug, bucket }) {
  const z0 = back ? .35 : 12.78, cx = back ? c : x0 + 2.95, W0 = back ? 6.6 : 4.9, p = o.at(cx, z0), Z = d => z0 + d;
  p.box(M.espresso, W0, 2.5, .12, 0, 0, -.08); p.box(M.dark, 3.5, 1.6, .05, 0, .82, .01, { r: .02 }); p.box(S('tech'), 3.4, 1.48, .01, 0, .88, .042); p.box(M.led, W0 - .2, .03, .03, 0, 2.42, .01); if (back) for (const q of [-2.6, 2.6]) shelf(p.at(q, .14), 1.2, 2.2, q > 0 ? 4 : 9, M.espresso); block(cx - W0 / 2, z0 - .3, cx + W0 / 2, Z(.45), .02);
  rug(M.rugWarm, 4.2, 3.2, cx, Z(2.6)); const D = o.at(cx, Z(2.35)); D.piece('exec', (k, P) => P.execDesk(k, 2.3, 1, .76)); D.at(0, -.375, PI, .76).piece('laptop', (k, P) => P.laptop(k)); D.at(-.27, -.37, PI, .76).piece('mouse', (k, P) => P.mouse(k)); D.box(S('code'), .29, .19, .003, 0, .782, -.243, { rx: .32, ry: PI }); D.at(.62, -.3, PI, .76).piece('pens', (k, P) => P.penPot(k)); D.at(.62, -.02, PI + .2, .76).piece('papers1', (k, P) => P.papers(k, 3, 3));
  chair(o.at(cx, Z(1.46)), M.leather); seat(`${s.id}-0`, cx, Z(1.53), 0, 'type', cx + 1.35, Z(1.35), s.id, { cup: [cx - .55, Z(2.2)], keys: LAP }); for (const q of [-.6, .6]) chair(o.at(cx + q, Z(3.6), PI), M.leather); block(cx - 1.2, Z(1.1), cx + 1.2, Z(3.9), 0);
  for (const [i, x, d] of [[1, x1 - 1.6, 2.9], [2, x1 - 1.6, 6.3], [3, x1 - 4.2, 6.3]]) station(`${s.id}-${i}`, x, Z(d), 1, ['dash', 'code', 'doc'][i - 1], s.id);
  rug(M.rugDark, 2.6, 2.6, x0 + 1.7, Z(7.2)); sofa(o.at(x0 + .75, Z(7.2), PI / 2), 1.9, M.sofaDark); block(x0 + .3, Z(6.2), x0 + 1.25, Z(8.2), .02); o.cyl(M.oak, .36, .36, .03, x0 + 1.95, .4, Z(7.2), { n: 30 }); o.cyl(M.dark, .025, .025, .4, x0 + 1.95, 0, Z(7.2)); block(x0 + 1.6, Z(6.84), x0 + 2.3, Z(7.56), .02);
}
export function buildUpper(scene, list) {
  while (uppers.length) wipe(uppers.pop()); for (const l of [outer, doors, readers, crowns, cuts]) for (let i = l.length; i--;) if (l[i].f) l.splice(i, 1); for (let i = ROOMS.length; i--;) if (ROOMS[i].f) ROOMS.splice(i, 1); for (const k in seats) if (seats[k].f) delete seats[k]; grids.length = 1; lifts.length = 1;
  const E = !!site.cut, X0 = site.x0, X1 = site.x1, SW = X1 - X0, SC = (X0 + X1) / 2; into(''); list.forEach((fl, i) => {
    const f = i + 1, g = new THREE.Group(), b = new Batch(f); heads[f] = []; tall[f] = []; use(f); g.position.y = f * FH; const { o, seat, H, glazeX, glazeZ, lintel, wallZ, wallX, chair, bucket, plant, bed, sofa, shelf, rug, letters, station, base, up, windows, windowsX, lift, slats, books, monitor, reader, head, shut, hang } = tools(b, g, f);
    o.box(M.plinth, SW + .5, .3, D + .4, SC, -.33, D / 2, { r: .03 }); o.box(M.tile, SW, .04, D, SC, -.04, D / 2); o.box(M.led, SW + .3, .03, .02, SC, -.2, D + .21);
    base(X0, -.09, X1, -.09); base(X0 - .09, 0, X0 - .09, D); base(X1 + .09, 0, X1 + .09, D); if (i) base(X0, D + .09, X1, D + .09); else { base(X0, D + .09, BALCONY.door - .62, D + .09); base(BALCONY.door + .62, D + .09, X1, D + .09); }
    up(0, -1, SC, 0, p => windowsX(p.at(X0, 0), -.09, SW)); up(-1, 0, X0, D / 2, p => windows(p, X0 - .09, D)); up(1, 0, X1, D / 2, p => windows(p, X1 + .09, D)); up(0, 1, SC, D, p => { windowsX(p.at(X0, 0), D + .09, SW); if (fl.label) letters(p.at(W / 2, D + .16), fl.label, 7, .8, 1.98, 0); });
    lift(); if (site.walls) for (const [a, c, x, e] of site.walls) wallZ(a, c, x, e ? M.espresso : M.wall); else { wallZ(0, 10, 9.4); wallZ(0, 10, 11.8); wallZ(0, 10, 23.9, M.espresso); wallZ(12.6, 23, 11.9); wallZ(12.6, 23, 23.9, M.espresso); }
    fl.slots.forEach((s, k) => {
      const r = (site.upper || UPPER)[k], [x0, z0, x1, z1] = r, back = k < 3, zd = back ? z1 : z0, c = (x0 + x1) / 2, n = cols(k), w = x1 - x0; ROOMS.push({ id: s.id, f, m2: (UPPER[k][2] - UPPER[k][0]) * (UPPER[k][3] - UPPER[k][1]), kind: s.dept ? '' : s.kind, en: s.name[0], bn: s.name[1], r, cam: [c - 1, 9.5, z1 + (back ? 9 : 7)] });
      glazeX(x0, c - .8, zd); lintel(c - .8, c + .8, zd); glazeX(c + .8, x1, zd); if (s.dept) reader(s.id, c + .98, zd + (back ? .1 : -.1), back ? 0 : PI); if (E ? s.kind === 'meet' || isOffice(s.name[0]) : s.dept || s.kind === 'meet') o.box(E ? M.oakFloor : [M.carpetSage, M.oakFloor, M.carpetWarm][k % 3], w - .2, .012, z1 - z0 - .2, c, 0, (z0 + z1) / 2);
      if (s.dept) { o.box(M.espresso, 3, .42, .06, c, H, zd, { r: .02 }); for (const q of [1, -1]) letters(o.at(c, zd + q * .045, q > 0 ? 0 : PI), s.name[0], 2.8, .4, H + .21, 0); }
      b.fur = 1; const pots = l => l.forEach(([x, z, kind], q) => { plant(o.at(x, z), .85, k * 7 + q + f * 3, kind, q % 2 ? M.white : M.potDark); block(x - .28, z - .28, x + .28, z + .28, .02); });
      if (s.dept && isOffice(s.name[0])) { office(o, { s, c, x0, x1, back, station, chair, seat, sofa, shelf, rug, bucket }); pots([[x1 - .5, back ? 9.4 : 13.2, 'leaf']]); }
      else if (s.dept) {
        const gap = (w - .5) / n, zs = back ? [2, 4.9, 7.8] : [3.3, 6.2, 9].map(z => z + 12.6); let q = 0; const isl = DESKS(look.desks).tight; for (const [z, face] of isl ? [[zs[0] + .7, 1], [zs[0] + 1.52, -1], [zs[2] - .2, 1]] : zs.map(z => [z, 1])) for (let i = 0; i < n; i++) station(`${s.id}-${q}`, isl ? c - n * .87 + 1.74 * (i + .5) : x0 + .25 + gap * (i + .5), z, face, ['code', 'chart', 'doc', 'sheet', 'dash'][(q++ + k) % 5], s.id);
        pots([[x0 + .5, back ? 9.4 : 13.2, 'leaf']]); if (/tender|টেন্ডার/i.test(s.name.join(' '))) tenderWall(o, x0, x1, zd, back, shelf); const kit = KITS.find(q => q[0].test(s.name[0])); if (kit) workWall(o, x0, x1, zd, back, kit[1], letters);
      } else {
        const m = s.kind, y = back ? 0 : 12.6; pots([[x0 + .6, y + 9.2, 'leaf']]); if (i || k !== 4) bed(x0 + 1.4, x1 - 1.4, back ? .45 : 22.5, .5, .4, k + f * 7);
        if (m === 'xp') experience(o, { c, y, x0, x1, monitor, bucket, rug, letters });
        else if (m === 'lounge') { rug(M.rugDark, 6.4, 5, c, y + 5); sofa(o.at(c, y + 3), 3.4, M.sofaGrey); block(c - 1.7, y + 2.5, c + 1.7, y + 3.5, .02); o.box(M.mahog, 1.3, .08, .8, c, .32, y + 4.9, { r: .02 }); for (const q of [-1, 1]) { o.box(M.dark, .06, .32, .7, c + q * .5, 0, y + 4.9); bucket(o.at(c + q * .9, y + 6.8, PI), M.leather); } block(c - 1.4, y + 4.4, c + 1.4, y + 7.2, 0); }
        else if (m === 'meet') { o.at(c, y + 5, PI / 2).piece('conf44', (k, P) => P.confTable(k, 1.4, 4.4, .76)); for (let i = 0; i < 4; i++) { chair(o.at(c - 1.65 + i * 1.1, y + 3.9), M.leatherB); chair(o.at(c - 1.65 + i * 1.1, y + 6.1, PI), M.leatherB); seat(`${s.id}-m${i}`, c - 1.65 + i * 1.1, y + 3.94, 0, 'table', c - 1.65 + i * 1.1, y + 3.1, s.id, { cup: [c - 1.42 + i * 1.1, y + 4.55] }); seat(`${s.id}-m${i + 4}`, c - 1.65 + i * 1.1, y + 6.06, PI, 'table', c - 1.65 + i * 1.1, y + 6.9, s.id, { cup: [c - 1.88 + i * 1.1, y + 5.45] }); } seat(s.id + '-note', c + 2.7, y + 2.7, -.86, 'note', c + 2.7, y + 2.7, s.id); block(c - 2.3, y + 3.5, c + 2.3, y + 6.5, 0); }
        else if (m === 'lib') { for (const q of [-1, 0, 1]) { shelf(o.at(c + q * 2.1, y + 1.3), 1.9, 2.1, 5 + q + f); } block(c - 3.2, y, c + 3.2, y + 1.6); rug(M.rug, 4, 3.4, c, y + 5); for (const q of [-1, 1]) bucket(o.at(c + q * 1, y + 5, -q * PI / 2), M.cream); o.cyl(M.oak, .4, .4, .03, c, .44, y + 5, { n: 30 }); o.cyl(M.dark, .025, .025, .44, c, 0, y + 5); block(c - 1.4, y + 4.5, c + 1.4, y + 5.5, 0); }
        else { for (const [q, z] of [[-1, 3], [1, 3], [-1, 6.6], [1, 6.6]]) { const x = c + q * 1.9; o.at(x, y + z).piece('cafe5', (k, P) => P.roundTable(k, .5, .74, 'marbleT', 'brass'), { marbleT: M.stoneTop }); for (const e of [-1, 1]) bucket(o.at(x + e * .85, y + z, -e * PI / 2), M.linen); block(x - 1.1, y + z - .6, x + 1.1, y + z + .6, 0); } }
      }
    });
    b.fur = 0; if (look.crown) crowns.push({ g: crown(g, f), f }); if (!i) balcony(o, b, 0); b.build(g); shut(); scene.add(g); uppers.push(g);
  });
  if (terrace) { wipe(terrace); terrace = null; } if (!list.length) { terrace = new THREE.Group(); const b = new Batch(); balcony(b.at(), b, 0); b.build(terrace); scene.add(terrace); }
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
