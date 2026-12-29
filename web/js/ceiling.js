// The ceiling of one floor: a low ring with downlights, a raised tray with hidden light strips and two light lines, oak slats in the IT and meeting rooms, AC grilles.
// It also says where the lamps are, so that bake.js can work out how they light the rooms.
import * as THREE from 'three';
import { M, Batch } from './kit.js';
import { ROOMS, roomAt, heads, D, FH, LIFT } from './plan.js';
import { site } from './layouts.js';
import { roomLit } from './field.js';

export const LOW = 2.72, HIGH = 2.94;
const kind = o => /^(it|meet)$/.test(o.id) || o.kind === 'meet' || o.kind === 'xp' ? 'slats' : 'tray';
// Tray of a room as [x0, z0, x1, z1].
const tray = o => { const [a, b, c, d] = o.r, k = Math.min(c - a, d - b) > 6 ? 1.25 : .85; return [a + k, b + k, c - k, d - k]; };
function plan(f) {
  const X0 = site.x0, W = site.x1, rooms = ROOMS.filter(o => (o.f || 0) === f), out = { trays: [], slats: [], spots: [], lines: [] };
  for (const o of rooms) {
    const [a, b, c, d] = o.r, w = c - a, h = d - b, t = tray(o); if (kind(o) === 'slats') { out.slats.push([a + .22, b + .22, c - .22, d - .22]); const n = h > 4.4 ? 2 : 1; for (let i = 0; i < n; i++) { const z = b + h * (i + 1) / (n + 1) + (n > 1 ? (i ? .5 : -.5) : 0); out.lines.push([a + .6, z, c - .6, z, LOW - .1]); } if (n === 1) out.lines.push([a + .6, b + .55, c - .6, b + .55, LOW - .1]); continue; }
    out.trays.push(t); const long = w > h, tw = t[2] - t[0], th = t[3] - t[1], n = Math.max(2, Math.round((long ? th : tw) / 2.2)); for (let i = 0; i < n; i++) { const k = (i + 1) / (n + 1); long ? out.lines.push([t[0] + .5, t[1] + th * k, t[2] - .5, t[1] + th * k, HIGH - .004]) : out.lines.push([t[0] + tw * k, t[1] + .5, t[0] + tw * k, t[3] - .5, HIGH - .004]); }
    const e = (t[0] - a) / 2 + .04, nx = Math.max(2, Math.round((w - 2 * e) / 1.9)), nz = Math.max(2, Math.round((h - 2 * e) / 1.9)); for (let i = 0; i <= nx; i++) for (const z of [b + e, d - e]) out.spots.push([a + e + (w - 2 * e) * i / nx, z]); for (let i = 1; i < nz; i++) for (const x of [a + e, c - e]) out.spots.push([x, b + e + (h - 2 * e) * i / nz]);
  }
  const near = (x, z) => (heads[f] || []).some(q => x > q[0] - .45 && x < q[2] + .45 && z > q[1] - .45 && z < q[3] + .45); for (let x = X0 + 1.2; x < W; x += 1.2) for (let z = 1.2; z < D; z += 1.2) if ((!roomAt(x, z, f) || rooms.some(o => o.also && x > o.also[0] && x < o.also[2] && z > o.also[1] && z < o.also[3])) && !near(x, z) && !(Math.abs(x - LIFT.x) < 1.1 && z < 1.7) && !out.spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 1.75)) out.spots.push([x, z]);
  return out;
}
export function lampsOf(f) {
  const p = plan(f), l = p.spots.map(([x, z]) => ({ x, y: 2.6, z, p: 5.2, c: [1, .92, .82] })); for (const [a, b, c, d] of p.lines) { const n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 1)); for (let i = 0; i < n; i++) l.push({ x: a + (c - a) * (i + .5) / n, y: 2.62, z: b + (d - b) * (i + .5) / n, p: 5.4, c: [1, .94, .86], wide: 1, r: 5.2 }); } return l;
}
const quad = (g, a, b, c, d, y, col) => { g.p.push(a, y, b, c, y, b, a, y, d, c, y, b, c, y, d, a, y, d); if (col) g.c.push(...col); };
const geo = g => { const q = new THREE.BufferGeometry(), n = g.p.length / 3; q.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => i % 3 === 1 ? -1 : 0), 3)); if (g.c.length) q.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); else q.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [g.p[i * 3] / 1.3, g.p[i * 3 + 2] / 1.3]).flat(), 2)); return q; };
let lampM, glowM;
export function buildCeiling(f) {
  lampM ||= roomLit(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .95, .87).multiplyScalar(4.2) })); glowM ||= roomLit(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const X0 = site.x0, W = site.x1, SW = W - X0, SC = (W + X0) / 2; const g = new THREE.Group(), p = plan(f), b = new Batch(), o = b.at(), flat = { p: [], c: [] }, glow = { p: [], c: [] }; g.position.y = f * FH;
  /* the low ceiling with holes for the trays */
  const xs = [...new Set([X0, W, ...p.trays.flatMap(t => [t[0], t[2]])])].sort((x, y) => x - y), zs = [...new Set([0, D, ...p.trays.flatMap(t => [t[1], t[3]])])].sort((x, y) => x - y); for (let j = 0; j < zs.length - 1; j++) { let from = null; for (let i = 0; i < xs.length; i++) { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2, hole = i === xs.length - 1 || p.trays.some(t => x > t[0] && x < t[2] && z > t[1] && z < t[3]); if (!hole && from === null) from = xs[i]; if (hole && from !== null) { quad(flat, from, zs[j], xs[i], zs[j + 1], LOW); from = null; } } }
  for (const [a, z0, c, z1] of p.trays) { // the strip hides behind the edge and washes over the raised part
    const k = .1; quad(flat, a - k, z0 - k, c + k, z1 + k, HIGH); for (const [w, d, x, z] of [[c - a + .04, .02, (a + c) / 2, z0], [c - a + .04, .02, (a + c) / 2, z1], [.02, z1 - z0 + .04, a, (z0 + z1) / 2], [.02, z1 - z0 + .04, c, (z0 + z1) / 2]]) o.box(M.ceil, w, .06, d, x, LOW - .004, z);
    const B = [2.6, 2.1, 1.45], N = [0, 0, 0], y = HIGH - .003, r = .75, add = (q, cols) => { for (const i of [0, 1, 2, 0, 2, 3]) { glow.p.push(q[i][0], y, q[i][1]); glow.c.push(...cols[i]); } }, A = [[a - k, z0 - k], [c + k, z0 - k], [c + k, z1 + k], [a - k, z1 + k]], I = [[a + r, z0 + r], [c - r, z0 + r], [c - r, z1 - r], [a + r, z1 - r]], H = A.map((v, i) => [v[0] + (I[i][0] - v[0]) * .3, v[1] + (I[i][1] - v[1]) * .3]), F = B.map(v => v * .3); for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; add([A[i], A[n], H[n], H[i]], [B, B, F, F]); add([H[i], H[n], I[n], I[i]], [F, F, N, N]); }
    for (const [w, d, x, z] of [[c - a, .012, (a + c) / 2, z0 - k + .01], [c - a, .012, (a + c) / 2, z1 + k - .01], [.012, z1 - z0, a - k + .01, (z0 + z1) / 2], [.012, z1 - z0, c + k - .01, (z0 + z1) / 2]]) o.box(lampM, w, .05, d, x, LOW + .06, z);
  }
  for (const [a, z0, c, z1] of p.slats) for (let z = z0; z < z1 - .04; z += .105) o.box(M.oak, c - a, .06, .05, (a + c) / 2, LOW - .068, z + .025);
  for (const [a, z0, c, z1, y] of p.lines) { const L = Math.hypot(c - a, z1 - z0), al = z0 === z1, s = y < LOW; o.box(lampM, al ? L : .06, .012, al ? .06 : L, (a + c) / 2, y - .012, (z0 + z1) / 2); if (s) for (const e of [-1, 1]) o.box(M.ceil, L, .03, .012, (a + c) / 2, y - .012, z0 + e * .036); }
  for (const [x, z] of p.spots) { o.cyl(M.white, .062, .062, .01, x, LOW - .009, z, { n: 24 }); o.cyl(lampM, .046, .046, .004, x, LOW - .0125, z, { n: 20 }); }
  /* air: a dark slot along two sides of a room, or square grilles over the open floor; small round sensors */
  for (const o1 of ROOMS) if ((o1.f || 0) === f) { const [a, z0, c, z1] = o1.r, x = (a + c) / 2, L = Math.min(2.4, (c - a) * .4), sl = kind(o1) === 'slats', y = sl ? LOW - .072 : LOW - .006; for (const s of [-1, 1]) { const z = s < 0 ? z0 + .3 : z1 - .3; o.box(M.white, L + .06, .008, .16, x, y - .004, z); for (const q of [-.045, 0, .045]) o.box(M.dark, L, .006, .022, x, y - .009, z + q); } o.cyl(M.white, .055, .048, .035, x + L / 2 + .5, y - .034, z0 + .32, { n: 24 }); o.cyl(M.glassDark, .024, .018, .012, x + L / 2 + .5, y - .045, z0 + .32, { n: 18 }); o.cyl(M.white, .06, .05, .03, x - L / 2 - .5, y - .03, z1 - .32, { n: 24 }); }
  /* walls and glass go on up to the ceiling, with a small moulding */
  for (const [a, z0, c, z1, h] of heads[f] || []) if (h < LOW) o.box(M.wall, Math.max(.11, c - a), LOW - h + .01, Math.max(.11, z1 - z0), (a + c) / 2, h, (z0 + z1) / 2);
  for (const o1 of ROOMS) if ((o1.f || 0) === f) { const [a, z0, c, z1] = o1.r; for (const [w, d, x, z] of [[c - a, .05, (a + c) / 2, z0 + .1], [c - a, .05, (a + c) / 2, z1 - .1], [.05, z1 - z0, a + .1, (z0 + z1) / 2], [.05, z1 - z0, c - .1, (z0 + z1) / 2]]) o.box(M.ceil, w, .035, d, x, LOW - .035, z); }
  b.build(g, false);
  const top = new THREE.Mesh(new THREE.BoxGeometry(SW + .3, .02, D + .3), M.slab); top.position.set(SC, HIGH + .02, D / 2); top.castShadow = true; g.add(top); const c1 = new THREE.Mesh(geo(flat), M.ceil), c2 = new THREE.Mesh(geo(glow), glowM); c1.receiveShadow = true; c2.userData.noAO = true; g.add(c1, c2); return g;
}
