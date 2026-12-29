// Stored light for one floor: how daylight and the lamps spread through the rooms, off walls, floors and furniture.
// The floor is turned into small blocks; rays are sent through them, and every free block remembers how much light arrives and from where.
// It runs in a worker (or in small slices on the page, if a worker is not allowed) and is used by field.js.
export const CELL = .125, OX = -3.25, OZ = -.25, NX = 340, NZ = 190, NY = 24, TOP = 23; // blocks of 12.5 cm; from TOP on it is ceiling
const G = 2, PX = NX / G, PZ = NZ / G, PY = NY / G, RAYS = 40, REACH = 72, PI = Math.PI;

// How bright a surface with this direction is, from mean light and main direction (r, up to 1 long).
const facing = (x, y, z, nx, ny, nz) => { const l = Math.min(1, Math.hypot(x, y, z)); if (l < 1e-4) return 1; const q = .5 + .5 * (x * nx + y * ny + z * nz) / l, p = 1 + 2 * l, a = (1 - l) / (1 + l); return a + (1 - a) * (p + 1) * Math.pow(Math.max(0, q), p); };

export function* bake({ parts, lamps }) {
  const N = NX * NZ * NY, solid = new Uint8Array(N), tint = new Uint16Array(N), under = new Uint16Array(NX * NZ).fill(0xaa9), at = (i, j, k) => (k * NZ + j) * NX + i; let work = 0;
  /* the furnished floor as blocks */
  for (const { pos, col } of parts) {
    const c = col.map(v => Math.max(0, Math.min(15, Math.round(v * 15)))), t = c[0] << 8 | c[1] << 4 | c[2];
    for (let i = 0; i < pos.length; i += 9) {
      const ax = pos[i], ay = pos[i + 1], az = pos[i + 2], bx = pos[i + 3] - ax, by = pos[i + 4] - ay, bz = pos[i + 5] - az, cx = pos[i + 6] - ax, cy = pos[i + 7] - ay, cz = pos[i + 8] - az, n = Math.max(1, Math.ceil(Math.max(Math.hypot(bx, by, bz), Math.hypot(cx, cy, cz), Math.hypot(bx - cx, by - cy, bz - cz)) / .09));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const u = a / n, v = b / n, y = ay + by * u + cy * v, I = Math.floor((ax + bx * u + cx * v - OX) / CELL), J = Math.floor((az + bz * u + cz * v - OZ) / CELL); if (I < 0 || J < 0 || I >= NX || J >= NZ || y < -.06 || y > 2.95) continue; if (y < .035) under[J * NX + I] = t; else { const q = at(I, J, Math.floor(y / CELL)); solid[q] = 1; tint[q] = t; } }
      if ((work += n * n) > 60000) { work = 0; yield; }
    }
  }
  /* the lamps, seen from every free block */
  const L0 = new Float32Array(N * 3), L1 = new Float32Array(N * 3), W = 8, buckets = Array.from({ length: Math.ceil(NX / W) * Math.ceil(NZ / W) }, () => []), BX = Math.ceil(NX / W);
  const R = 4.6; for (const l of lamps) for (let bj = 0; bj * W < NZ; bj++) for (let bi = 0; bi < BX; bi++) { const x = OX + (bi + .5) * W * CELL, z = OZ + (bj + .5) * W * CELL; if (Math.hypot(x - l.x, z - l.z) < (l.r || R) + .7) buckets[bj * BX + bi].push(l); }
  const seen = (x, y, z, X, Y, Z) => { const dx = X - x, dy = Y - y, dz = Z - z, n = Math.ceil(Math.hypot(dx, dy, dz) / .11); for (let s = 1; s < n; s++) { const u = s / n, k = Math.floor((y + dy * u) / CELL); if (k >= TOP) return true; const i = Math.floor((x + dx * u - OX) / CELL), j = Math.floor((z + dz * u - OZ) / CELL); if (i >= 0 && j >= 0 && i < NX && j < NZ && k >= 0 && solid[at(i, j, k)]) return false; } return true; };
  const spot = (pi, pj, pk) => { for (let c = 0; c < 8; c++) { const i = pi * G + (c & 1), j = pj * G + (c >> 1 & 1), k = pk * G + (c >> 2); if (k < TOP && !solid[at(i, j, k)]) return [i, j, k]; } return null; };
  // what a lamp reaches is asked once for eight blocks together, how strong it is for each of them
  for (let pk = 0; pk < PY; pk++) for (let pj = 0; pj < PZ; pj++) {
    for (let pi = 0; pi < PX; pi++) {
      const l = buckets[Math.floor(pj * G / W) * BX + Math.floor(pi * G / W)], s = l.length && spot(pi, pj, pk); if (!s) continue; const sx = OX + (s[0] + .5) * CELL, sy = (s[2] + .5) * CELL, sz = OZ + (s[1] + .5) * CELL, on = l.filter(o => { const R1 = (o.r || R) + .3, dx = o.x - sx, dy = o.y - sy, dz = o.z - sz, d2 = dx * dx + dy * dy + dz * dz; return d2 < R1 * R1 && dy > -.2 && (o.wide || dy * dy > d2 * .012) && seen(sx, sy, sz, o.x, o.y, o.z); }); if (!on.length) continue;
      for (let c8 = 0; c8 < 8; c8++) {
        const i = pi * G + (c8 & 1), j = pj * G + (c8 >> 1 & 1), k = pk * G + (c8 >> 2), q = at(i, j, k); if (k >= TOP || solid[q]) continue; const x = OX + (i + .5) * CELL, y = (k + .5) * CELL, z = OZ + (j + .5) * CELL; let r = 0, g = 0, b = 0, X = 0, Y = 0, Z = 0;
        for (const o of on) { const dx = o.x - x, dy = o.y - y, dz = o.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); if (d > (o.r || R) || d < .02) continue; const c = dy / d; if (c < .05) continue; const w = o.wide ? 0 : Math.min(1, Math.max(0, (c - .58) / .34)), v = o.p * (o.wide ? c : w * w * (3 - 2 * w) + .1 * c) / (d2 + .06) * Math.min(1, ((o.r || R) - d) * 1.5) / (4 * PI); r += v * o.c[0]; g += v * o.c[1]; b += v * o.c[2]; X += v * dx / d; Y += v * dy / d; Z += v * dz / d; }
        L0[q * 3] = r; L0[q * 3 + 1] = g; L0[q * 3 + 2] = b; L1[q * 3] = X; L1[q * 3 + 1] = Y; L1[q * 3 + 2] = Z;
      }
    } if (pj % 4 === 0) yield;
  }
  /* rays from every second block in all directions; what they hit is remembered once and used for every bounce */
  const P = PX * PZ * PY, live = new Uint8Array(P), hit = new Int32Array(P * RAYS), what = new Uint16Array(P * RAYS), dirs = [], pat = (i, j, k) => (k * PZ + j) * PX + i, open = new Float32Array(P);
  for (let s = 0; s < 8; s++) { const D = [], a0 = s * .7853, t0 = s * .39; for (let i = 0; i < RAYS; i++) { const y = 1 - 2 * (i + .5) / RAYS, r = Math.sqrt(1 - y * y), a = i * 2.399963 + a0; let v = [Math.cos(a) * r, y, Math.sin(a) * r]; const c = Math.cos(t0 * .4), q = Math.sin(t0 * .4); v = [v[0], v[1] * c - v[2] * q, v[1] * q + v[2] * c]; D.push(v); } dirs.push(D); }
  for (let pk = 0; pk < PY; pk++) for (let pj = 0; pj < PZ; pj++) {
    for (let pi = 0; pi < PX; pi++) {
      const p = pat(pi, pj, pk), f = spot(pi, pj, pk); if (!f) continue; live[p] = 1; const D = dirs[(pi & 1) | (pj & 1) << 1 | (pk & 1) << 2]; let up = 0, sum = 0;
      for (let n = 0; n < RAYS; n++) {
        const [dx, dy, dz] = D[n]; let i = f[0], j = f[1], k = f[2], ax = 0; const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, tx = Math.abs(1 / (dx || 1e-9)), ty = Math.abs(1 / (dy || 1e-9)), tz = Math.abs(1 / (dz || 1e-9)); let ux = tx * .5, uy = ty * .5, uz = tz * .5, end = 0, li = i, lj = j, lk = k;
        for (let s = 0; s < REACH; s++) { li = i; lj = j; lk = k; if (ux < uy && ux < uz) { ux += tx; i += sx; ax = sx > 0 ? 1 : 0; } else if (uy < uz) { uy += ty; k += sy; ax = sy > 0 ? 3 : 2; } else { uz += tz; j += sz; ax = sz > 0 ? 5 : 4; } if (k < 0) { end = 1; break; } if (k >= TOP) { end = 2; break; } if (i < 0 || j < 0 || i >= NX || j >= NZ) { end = 3; break; } if (solid[at(i, j, k)]) { end = 4; break; } }
        const o = p * RAYS + n; hit[o] = end === 3 ? -1 : pat(li >> 1, lj >> 1, lk >> 1); what[o] = end === 3 ? (dy > .03 ? 1 : 0) : ax << 12 | (end === 1 ? under[j * NX + i] : end === 2 ? 0xccb : end === 4 ? tint[at(i, j, k)] : 0x777); if (dy > 0) { sum += dy; if (end === 2 || end === 3) up += dy; }
      } open[p] = up / sum;
    } if (pj % 3 === 0) yield;
  }
  const nx = [1, -1, 0, 0, 0, 0], ny = [0, 0, 1, -1, 0, 0], nz = [0, 0, 0, 0, 1, -1]; // the side of the block that was met looks back at the ray
  const face = new Float32Array(P * 18);
  const gather = function* (src0, src1, sky) { // one bounce: src is light at the coarse points (mean and direction)
    for (let h = 0; h < P; h++) { if (!live[h]) continue; const q = h * 3, m = src0[q] * .3 + src0[q + 1] * .6 + src0[q + 2] * .1, o = h * 18; if (m < 1e-6) { face.fill(0, o, o + 18); continue; } const X = src1[q] / m, Y = src1[q + 1] / m, Z = src1[q + 2] / m; for (let s = 0; s < 6; s++) { const f = facing(X, Y, Z, nx[s], ny[s], nz[s]) / 15; face[o + s * 3] = src0[q] * f; face[o + s * 3 + 1] = src0[q + 1] * f; face[o + s * 3 + 2] = src0[q + 2] * f; } if (h % 20000 === 0) yield; }
    const a = new Float32Array(P * 3), b = new Float32Array(P * 3), FD = dirs.map(D => Float32Array.from(D.flat())); for (let p = 0; p < P; p++) {
      if (!live[p]) continue; const D = FD[(p % PX & 1) | (Math.floor(p / PX) % PZ & 1) << 1 | (Math.floor(p / (PX * PZ)) & 1) << 2]; let r = 0, g = 0, l = 0, X = 0, Y = 0, Z = 0;
      for (let n = 0; n < RAYS; n++) { const o = p * RAYS + n, h = hit[o], w = what[o]; let R, Gr, B; if (h < 0) { if (!sky) continue; const s = w ? sky[0] : sky[1]; R = s[0]; Gr = s[1]; B = s[2]; } else { if (!live[h]) continue; const e = h * 18 + (w >> 12) * 3; R = face[e] * (w >> 8 & 15); Gr = face[e + 1] * (w >> 4 & 15); B = face[e + 2] * (w & 15); } r += R; g += Gr; l += B; const m = R * .3 + Gr * .6 + B * .1, d = n * 3; X += m * D[d]; Y += m * D[d + 1]; Z += m * D[d + 2]; }
      const q = p * 3; a[q] = r / RAYS; a[q + 1] = g / RAYS; a[q + 2] = l / RAYS; b[q] = X / RAYS; b[q + 1] = Y / RAYS; b[q + 2] = Z / RAYS; if (p % 6000 === 0) yield;
    } return [a, b];
  };
  const add = (x, y) => { for (let i = 0; i < x.length; i++) x[i] += y[i]; };
  const coarse = () => { const a = new Float32Array(P * 3), b = new Float32Array(P * 3); for (let k = 0; k < PY; k++) for (let j = 0; j < PZ; j++) for (let i = 0; i < PX; i++) { let n = 0; const p = pat(i, j, k) * 3; for (let c = 0; c < 8; c++) { const q = at(i * 2 + (c & 1), j * 2 + (c >> 1 & 1), k * 2 + (c >> 2)); if (solid[q] || k * 2 + (c >> 2) >= TOP) continue; n++; for (let e = 0; e < 3; e++) { a[p + e] += L0[q * 3 + e]; b[p + e] += L1[q * 3 + e]; } } if (n) for (let e = 0; e < 3; e++) { a[p + e] /= n; b[p + e] /= n; } } return [a, b]; };
  // even out the grain of the few rays, only between free neighbours
  const soft = (a, w) => { const o = new Float32Array(a.length), S = [[1, 1], [-1, 1], [PX, 1], [-PX, 1], [PX * PZ, .7], [-PX * PZ, .7]]; for (let p = 0; p < P; p++) { if (!live[p]) continue; let n = 1.4; for (let e = 0; e < w; e++) o[p * w + e] = a[p * w + e] * 1.4; for (const [d, k] of S) { const q = p + d; if (q < 0 || q >= P || !live[q]) continue; n += k; for (let e = 0; e < w; e++) o[p * w + e] += a[q * w + e] * k; } for (let e = 0; e < w; e++) o[p * w + e] /= n; } return o; };
  const bounce = function* (s0, s1, sky, times) { let [a, b] = yield* gather(s0, s1, sky); const A = a.slice(), B = b.slice(); for (let i = 1; i < times; i++) { [a, b] = yield* gather(a, b, null); add(A, a); add(B, b); } return [soft(soft(A, 3), 3), soft(soft(B, 3), 3)]; };
  const zero = new Float32Array(P * 3), day = yield* bounce(zero, zero, [[1.02, 1.12, 1.26], [.40, .40, .34]], 3), c = coarse(), lamp = yield* bounce(c[0], c[1], null, 3), sky = soft(soft(open, 1), 1);
  /* everything back on the fine blocks, packed into bytes */
  const pack = function* (I0, I1, d0, d1, alpha, K) {
    const A = new Uint8Array(N * 4), B = new Uint8Array(N * 4), f = new Float32Array(N * 7), ok = new Uint8Array(N);
    for (let k = 0; k < NY; k++) for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) {
      const q = at(i, j, k); if (solid[q] || k >= TOP) continue; const x = i / 2 - .25, y = k / 2 - .25, z = j / 2 - .25, x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), u = x - x0, v = y - y0, t = z - z0; let W = 0, o = q * 7;
      for (let c = 0; c < 8; c++) { const a = x0 + (c & 1), b = z0 + (c >> 1 & 1), e = y0 + (c >> 2); if (a < 0 || b < 0 || e < 0 || a >= PX || b >= PZ || e >= PY) continue; const p = pat(a, b, e); if (!live[p]) continue; const w = (c & 1 ? u : 1 - u) * (c >> 1 & 1 ? t : 1 - t) * (c >> 2 ? v : 1 - v) + 1e-4; W += w; for (let n = 0; n < 3; n++) { f[o + n] += I0[p * 3 + n] * w; f[o + 3 + n] += I1[p * 3 + n] * w; } f[o + 6] += alpha ? alpha[p] * w : 0; }
      if (!W) continue; for (let n = 0; n < 7; n++) f[o + n] /= W; if (d0) for (let n = 0; n < 3; n++) { f[o + n] += d0[q * 3 + n]; f[o + 3 + n] += d1[q * 3 + n]; } ok[q] = 1;
    } if (j % 16 === 0) yield; }
    // blocks inside things take the light of their free neighbours, so that surfaces do not pick up black
    for (let s = 1; s < 4; s++) { for (let k = 0; k < NY; k++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const q = at(i, j, k); if (ok[q]) continue; let W = 0; const o = q * 7; for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const a = i + di, b = j + dj, e = k + dk; if (a < 0 || b < 0 || e < 0 || a >= NX || b >= NZ || e >= NY) continue; const p = at(a, b, e); if (!ok[p] || ok[p] > s) continue; W++; for (let n = 0; n < 7; n++) f[o + n] += f[p * 7 + n]; } if (W) { for (let n = 0; n < 7; n++) f[o + n] /= W; ok[q] = s + 1; } } yield; }
    for (let q = 0; q < N; q++) { const o = q * 7, p = q * 4, m = f[o] * .3 + f[o + 1] * .6 + f[o + 2] * .1 || 1; for (let n = 0; n < 3; n++) { A[p + n] = Math.min(255, Math.sqrt(f[o + n] / K) * 255 + .5); B[p + n] = Math.max(0, Math.min(255, (f[o + 3 + n] / m * .5 + .5) * 255 + .5)); } A[p + 3] = f[o + 6] * 255; B[p + 3] = 255; }
    return [A, B];
  };
  const [da, db] = yield* pack(day[0], day[1], null, null, sky, 1.3); yield; const [la, lb] = yield* pack(lamp[0], lamp[1], L0, L1, null, 2.4); return { da, db, la, lb };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { const t = performance.now(), g = bake(e.data); let r; while (!(r = g.next()).done); const v = r.value; self.postMessage({ id: e.data.id, ...v, ms: performance.now() - t }, [v.da.buffer, v.db.buffer, v.la.buffer, v.lb.buffer]); };
