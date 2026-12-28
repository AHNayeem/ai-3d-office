// Shapes for furniture: bevelled boxes, turned and bent parts, cushions, sheets. Metres, y is up.
// Pieces are collected per material name; piece() in kit.js puts them into the office.
import * as THREE from 'three';
const T = THREE, V3 = T.Vector3, M4 = T.Matrix4, M3 = T.Matrix3, tv = new V3(), tn = new V3(), PI = Math.PI;
export class Shape {
  constructor() { this.b = {}; this.m = new M4(); this.nm = new M3(); this.st = []; }
  bucket(name) { return this.b[name] || (this.b[name] = { p: [], n: [], u: [], c: [], i: [], col: false }); }
  /* transform stack: move, then turn about y, then scale */
  push(x, y, z, ry, s) { this.st.push(this.m.clone()); const m = new M4().makeRotationY(ry || 0); if (s) m.scale(typeof s === 'number' ? tv.set(s, s, s) : tv.set(s[0], s[1], s[2])); m.setPosition(x || 0, y || 0, z || 0); this.m.multiply(m); this.nm.getNormalMatrix(this.m); return this; }
  pushM(m) { this.st.push(this.m.clone()); this.m.multiply(m); this.nm.getNormalMatrix(this.m); return this; }
  tilt(rx, rz) { const m = new M4().makeRotationFromEuler(new T.Euler(rx || 0, 0, rz || 0)); this.m.multiply(m); this.nm.getNormalMatrix(this.m); return this; }
  pop() { this.m = this.st.pop(); this.nm.getNormalMatrix(this.m); return this; }
  vert(b, x, y, z, nx, ny, nz, u, v, c) {
    tv.set(x, y, z).applyMatrix4(this.m); tn.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    b.p.push(tv.x, tv.y, tv.z); b.n.push(tn.x, tn.y, tn.z); b.u.push(u, v);
    if (c) { b.col = true; b.c.push(c[0], c[1], c[2]); } else b.c.push(1, 1, 1);
    return b.p.length / 3 - 1;
  }
  /* Box from corner to corner. o: r bevel radius, seg bevel steps, c colour (paint materials), grain axis for wood, skip faces, lm false to leave unbaked */
  box(mat, x0, y0, z0, x1, y1, z1, o) {
    o = o || {}; const b = this.bucket(mat), w = x1 - x0, h = y1 - y0, d = z1 - z0; if (w <= 0 || h <= 0 || d <= 0) return this;
    let r = o.r === undefined ? 0.003 : o.r; if (Math.min(w, h, d) < 0.016 && !o.seg) r = 0; /* fine parts stay plain */ r = Math.min(r, w * 0.49, h * 0.49, d * 0.49); const sg = r > 0 ? (o.seg || 1) : 0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const long = o.grain || (w >= h && w >= d ? 'x' : d >= h ? 'z' : 'y'), uo = o.uv || [((x0 * 13.7 + z0 * 7.1) % 1 + 1) % 1, ((y0 * 9.3 + z1 * 3.7) % 1 + 1) % 1];
    const H = [w / 2, h / 2, d / 2], C = [cx, cy, cz], F = [['px', 0, 1, 2, 1, 1], ['nx', 0, -1, 2, 1, -1], ['py', 1, 1, 0, 2, 1], ['ny', 1, -1, 0, 2, -1], ['pz', 2, 1, 0, 1, -1], ['nz', 2, -1, 0, 1, 1]];
    for (const f of F) {
      if (o.skip && o.skip.indexOf(f[0]) >= 0) continue;
      const ax = f[1], sn = f[2], ua = f[3], va = f[4], hu = H[ua], hv = H[va], ha = H[ax], fw = hu * 2, fh = hv * 2;
      const grid = (hh) => { const a = []; if (!sg) return [[-hh, 0], [hh, 0]]; for (let i = 0; i <= sg; i++) a.push([-(hh - r), Math.tan(-PI / 4 * (1 - i / sg))]); for (let i = 0; i <= sg; i++) a.push([hh - r, Math.tan(PI / 4 * (i / sg))]); return a; };
      const gu = grid(hu), gv = grid(hv), base = [];
      for (let j = 0; j < gv.length; j++) for (let i = 0; i < gu.length; i++) {
        const D = [0, 0, 0], P = [0, 0, 0]; D[ax] = sn; D[ua] = gu[i][1]; D[va] = gv[j][1]; const L = Math.hypot(D[0], D[1], D[2]); D[0] /= L; D[1] /= L; D[2] /= L;
        P[ax] = C[ax] + sn * (ha - (sg ? r : 0)) + (sg ? D[ax] * r : 0); P[ua] = C[ua] + gu[i][0] + (sg ? D[ua] * r : 0); P[va] = C[va] + gv[j][0] + (sg ? D[va] * r : 0);
        const a = P[ua] - C[ua] + hu, e = P[va] - C[va] + hv, flip = long === 'xyz'[va] || (long === 'xyz'[ax] && fh > fw); 
        base.push(this.vert(b, P[0], P[1], P[2], D[0], D[1], D[2], (flip ? e : a) + uo[0], (flip ? a : e) + uo[1], o.c));
      }
      const nu = gu.length, up = f[5] > 0;
      for (let j = 0; j < gv.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const A = base[j * nu + i], B = base[j * nu + i + 1], Cc = base[(j + 1) * nu + i], Dd = base[(j + 1) * nu + i + 1]; if (up) b.i.push(A, Cc, B, B, Cc, Dd); else b.i.push(A, B, Cc, B, Dd, Cc); }
    }
    return this;
  }
  /* one flat rectangle: corner p, edges U and V (normal = U x V). grow: how far it reaches under its neighbours, so that no pinholes of light show where flat pieces meet */
  quad(mat, p, U, V, o) {
    o = o || {}; const b = this.bucket(mat), P = new V3(...p), u = new V3(...U), v = new V3(...V), n = new V3().crossVectors(u, v).normalize(), w = u.length(), h = v.length(), k = [];
    const t = o.t || [0, 0, w, h], g = o.grow || 0; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(q => { const qu = q[0] + (q[0] ? g : -g) / w, qv = q[1] + (q[1] ? g : -g) / h, x = P.clone().addScaledVector(u, qu).addScaledVector(v, qv); k.push(this.vert(b, x.x, x.y, x.z, n.x, n.y, n.z, t[0] + (t[2] - t[0]) * qu, t[1] + (t[3] - t[1]) * qv, o.c)); });
    b.i.push(k[0], k[1], k[2], k[1], k[3], k[2]); return this;
  }
  /* turned shape: profile [[radius, height], ...] from bottom to top, sharp where it bends more than 35 degrees */
  lathe(mat, x, y, z, prof, o) {
    o = o || {}; const b = this.bucket(mat), sg = o.seg || 24, pts = [], sx = o.sx || 1, sz = o.sz || 1;
    const nrm = []; for (let i = 0; i < prof.length - 1; i++) { const dx = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], L = Math.hypot(dx, dy) || 1; nrm.push([dy / L, -dx / L]); }
    let run = 0; for (let i = 0; i < prof.length; i++) { const a = nrm[i - 1], c = nrm[i]; if (i) run += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); const e = { r: prof[i][0], y: prof[i][1], v: run }; if (!a) pts.push({ ...e, n: c, cut: true }); else if (!c) pts.push({ ...e, n: a }); else if (a[0] * c[0] + a[1] * c[1] < 0.82) { pts.push({ ...e, n: a }); pts.push({ ...e, n: c, cut: true }); } else { const q = [a[0] + c[0], a[1] + c[1]], L = Math.hypot(q[0], q[1]); pts.push({ ...e, n: [q[0] / L, q[1] / L] }); } }
    const rows = pts.map(p => { const k = []; for (let i = 0; i <= sg; i++) { const a = i / sg * PI * 2, c = Math.cos(a), s = Math.sin(a); k.push(this.vert(b, x + c * p.r * sx, y + p.y, z + s * p.r * sz, c * p.n[0], p.n[1], s * p.n[0], i / sg * PI * 2 * Math.max(p.r, 0.02), p.v, o.c)); } return k; });
    for (let j = 0; j < pts.length - 1; j++) { if (pts[j + 1].cut) continue; for (let i = 0; i < sg; i++) { const A = rows[j][i], B = rows[j][i + 1], C = rows[j + 1][i], D = rows[j + 1][i + 1]; b.i.push(A, C, B, B, C, D); } }
    return this;
  }
  /* upright cylinder or cone with softened rims */
  cyl(mat, x, y, z, r0, r1, h, o) { o = o || {}; const e = Math.min(o.r === undefined ? 0.002 : o.r, h * 0.4, Math.max(r0, r1) * 0.5), p = []; if (!o.open) p.push([0, 0]); if (e > 0) p.push([Math.max(r0 - e, 0), 0], [r0, e]); else p.push([r0, 0]); if (e > 0) p.push([r1, h - e], [Math.max(r1 - e, 0), h]); else p.push([r1, h]); if (!o.open) p.push([0, h]); return this.lathe(mat, x, y, z, p, o); }
  /* round bar along a path */
  tube(mat, path, r, o) {
    o = o || {}; const b = this.bucket(mat), sg = o.seg || 10, P = (o.smooth ? new T.CatmullRomCurve3(path.map(p => new V3(...p)), !!o.closed, 'centripetal').getPoints(o.smooth) : path.map(p => new V3(...p))), n = P.length, cl = !!o.closed && !o.smooth; const tan = i => { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)]; return (o.closed && (i === 0 || i === n - 1) ? P[1].clone().sub(P[n - 2]) : c.clone().sub(a)).normalize(); };
    let t0 = tan(0), nn = Math.abs(t0.y) > 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0); nn.sub(t0.clone().multiplyScalar(nn.dot(t0))).normalize(); const rows = []; let run = 0;
    const flat = o.flat || 1; for (let i = 0; i < n; i++) { const t = tan(i); nn.sub(t.clone().multiplyScalar(nn.dot(t))).normalize(); const bi = new V3().crossVectors(t, nn), R = typeof r === 'function' ? r(i / (n - 1)) : r; if (i) run += P[i].distanceTo(P[i - 1]); const k = []; for (let j = 0; j <= sg; j++) { const a = j / sg * PI * 2, c = Math.cos(a) * flat, s = Math.sin(a), q = nn.clone().multiplyScalar(c).addScaledVector(bi, s), N = nn.clone().multiplyScalar(Math.cos(a) / flat).addScaledVector(bi, s).normalize(); k.push(this.vert(b, P[i].x + q.x * R, P[i].y + q.y * R, P[i].z + q.z * R, N.x, N.y, N.z, run, j / sg * 2 * PI * R, o.c)); } rows.push(k); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < sg; j++) { const A = rows[i][j], B = rows[i][j + 1], C = rows[i + 1][j], D = rows[i + 1][j + 1]; b.i.push(A, B, C, B, D, C); }
    if (!o.closed && !o.open) [0, n - 1].forEach(i => { const t = tan(i).multiplyScalar(i ? 1 : -1), c = this.vert(b, P[i].x, P[i].y, P[i].z, t.x, t.y, t.z, 0, 0, o.c), rg = []; for (let j = 0; j <= sg; j++) { const q = rows[i][j]; rg.push(b.p.length / 3); b.p.push(b.p[q * 3], b.p[q * 3 + 1], b.p[q * 3 + 2]); tn.copy(t).applyMatrix3(this.nm).normalize(); b.n.push(tn.x, tn.y, tn.z); b.u.push(0, 0); const cc = o.c || [1, 1, 1]; b.c.push(cc[0], cc[1], cc[2]); } for (let j = 0; j < sg; j++) if (i) b.i.push(c, rg[j], rg[j + 1]); else b.i.push(c, rg[j + 1], rg[j]); });
    return this;
  }
  /* flat top with any convex outline (points x, z going round), rounded rim */
  slab(mat, pts, y0, y1, o) {
    o = o || {}; const b = this.bucket(mat), n = pts.length, r = Math.min(o.r === undefined ? 0.004 : o.r, (y1 - y0) * 0.45), area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), P = area > 0 ? pts.slice().reverse() : pts;
    const nor = P.map((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n], e1 = [p[0] - a[0], p[1] - a[1]], e2 = [c[0] - p[0], c[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1, N = [-(e1[1] / l1 + e2[1] / l2), (e1[0] / l1 + e2[0] / l2)], L = Math.hypot(...N) || 1; return [N[0] / L, N[1] / L]; });
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; P.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }); const swap = o.grain ? o.grain === 'z' : (z1 - z0) > (x1 - x0), uv = (x, z) => swap ? [z - z0, x - x0] : [x - x0, z - z0];
    const cap = (y, s) => { const w = x1 - x0, d = z1 - z0, mid = [(x0 + x1) / 2, (z0 + z1) / 2], put = (x, z) => { const q = uv(x, z); return this.vert(b, x, y, z, 0, s, 0, q[0], q[1], o.c); }; const c = put(mid[0], mid[1]), k = P.map((p, i) => put(p[0] - nor[i][0] * r, p[1] - nor[i][1] * r)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (s > 0) b.i.push(c, k[i], k[j]); else b.i.push(c, k[j], k[i]); } };
    cap(y1, 1); if (!o.nobottom) cap(y0, -1);
    const rings = [[y0, -r, -1, 0], [y0 + r, 0, 0, 1], [y1 - r, 0, 0, 1], [y1, -r, 1, 0]].map(q => { let run = 0; const k = []; for (let i = 0; i <= n; i++) { const p = P[i % n], m = nor[i % n]; if (i) run += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); k.push(this.vert(b, p[0] + m[0] * q[1], q[0], p[1] + m[1] * q[1], m[0] * (q[3] || 0.001), q[2], m[1] * (q[3] || 0.001), run, q[0], o.c)); } return k; });
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const A = rings[j][i], B = rings[j][i + 1], C = rings[j + 1][i], D = rings[j + 1][i + 1]; b.i.push(A, B, C, B, D, C); }
    return this;
  }
  /* soft or moulded form: a cube grid pushed through fn([x,y,z] in -1..1) -> [x,y,z]; smooth normals */
  blob(mat, n, fn, o) {
    o = o || {}; const b = this.bucket(mat), key = new Map(), P = [], tri = [], ref = [];
    for (let ax = 0; ax < 3; ax++) for (let sn = -1; sn <= 1; sn += 2) { const ua = (ax + 1) % 3, va = (ax + 2) % 3, id = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const q = [0, 0, 0]; q[ax] = sn; q[ua] = -1 + 2 * i / n; q[va] = -1 + 2 * j / n; const k = q.map(v => Math.round(v * 1000)).join(); let t = key.get(k); if (t === undefined) { t = P.length; key.set(k, t); P.push(new V3(...fn(q))); } id.push(t); ref.push([t, ax]); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const A = id[j * (n + 1) + i], B = id[j * (n + 1) + i + 1], C = id[(j + 1) * (n + 1) + i], D = id[(j + 1) * (n + 1) + i + 1]; if (sn > 0) tri.push(A, B, C, B, D, C); else tri.push(A, C, B, B, C, D); tri.ax = tri.ax || []; tri.ax.push(ax, ax); } }
    const N = P.map(() => new V3()), e1 = new V3(), e2 = new V3(); for (let i = 0; i < tri.length; i += 3) { e1.subVectors(P[tri[i + 1]], P[tri[i]]); e2.subVectors(P[tri[i + 2]], P[tri[i]]); e1.cross(e2); N[tri[i]].add(e1); N[tri[i + 1]].add(e1); N[tri[i + 2]].add(e1); }
    const made = new Map(); for (let i = 0; i < tri.length; i++) { const t = tri[i], ax = tri.ax[Math.floor(i / 3)], k = t * 3 + ax; let id = made.get(k); if (id === undefined) { const p = P[t], m = N[t]; id = this.vert(b, p.x, p.y, p.z, m.x, m.y, m.z, ax === 0 ? p.z : p.x, ax === 1 ? p.z : p.y, o.c); made.set(k, id); } b.i.push(id); }
    return this;
  }
  /* cushion: rounded block that swells in the middle. e: roundness (4 soft .. 14 crisp), puff: swell in metres */
  cushion(mat, x0, y0, z0, x1, y1, z1, o) {
    o = Object.assign({ e: 7, puff: 0.02, n: 10 }, o); const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], big = Math.max(...h), e = o.e, thin = h.indexOf(Math.min(...h));
    return this.blob(mat, Math.min(o.n, big < .06 ? 3 : big < .2 ? 5 : big < .35 ? 8 : 10), q => { const p = q.map(v => Math.sign(v) * Math.pow(Math.abs(v), 0.86)), L = Math.pow(Math.pow(Math.abs(p[0]), e) + Math.pow(Math.abs(p[1]), e) + Math.pow(Math.abs(p[2]), e), 1 / e), r = p.map((v, i) => v / L * h[i]); const a = (thin + 1) % 3, d = (thin + 2) % 3, k = Math.max(0, 1 - q[a] * q[a]) * Math.max(0, 1 - q[d] * q[d]); r[thin] += q[thin] * o.puff * Math.pow(k, 0.7); if (o.wrinkle) r[thin] += o.wrinkle * k * (Math.sin(r[a] * 31 + x0 * 7) * Math.sin(r[d] * 23 + z0 * 5)); const out = [c[0] + r[0], c[1] + r[1], c[2] + r[2]]; return o.bend ? o.bend(out) : out; }, o);
  }
  /* open surface from fn(s, t) -> [x,y,z], s and t in 0..1 */
  sheet(mat, nu, nv, fn, o) {
    o = o || {}; const b = this.bucket(mat), id = [], E = 1e-3; const at = (s, t) => new V3(...fn(s, t));
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = at(s, t), a = at(Math.min(1, s + E), t).sub(at(Math.max(0, s - E), t)), c = at(s, Math.min(1, t + E)).sub(at(s, Math.max(0, t - E))), n = a.cross(c).normalize(); if (o.flip) n.negate(); const q = o.uv ? o.uv(s, t, p) : [s, t]; id.push(this.vert(b, p.x, p.y, p.z, n.x, n.y, n.z, q[0], q[1], typeof o.c === 'function' ? o.c(s, t) : o.c)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = id[j * (nu + 1) + i], B = A + 1, C = A + nu + 1, D = C + 1; if (o.flip) b.i.push(A, C, B, B, C, D); else b.i.push(A, B, C, B, D, C); }
    return this;
  }
  /* geometries by material name */
  geometries() {
    const out = {}; Object.keys(this.b).forEach(k => { const b = this.b[k]; if (!b.i.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); if (b.col) g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setIndex(b.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(b.i, 1) : new T.Uint16BufferAttribute(b.i, 1)); out[k] = g; }); return out;
  }
}
export const hex = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export const rrect = (x0, z0, x1, z1, r, n) => { n = n || 6; const p = []; [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]].forEach(c => { for (let i = 0; i <= n; i++) { const a = (c[2] + i / n) * PI / 2; p.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); } }); return p; };
/* repeatable random numbers, so the same chair or plant is built the same way every time */
export const rng = seed => { let s = seed || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
