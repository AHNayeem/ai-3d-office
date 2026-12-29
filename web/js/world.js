// Outside the office: lawn, trees, pavement, the road with moving cars, the parliament style building opposite and the mountains far away.
import * as THREE from 'three';
import { M, Batch, tex, speckle, rng } from './kit.js';
import { leaf, W, D } from './plan.js';
import { buildLot, Lot } from './facility3d.js';
import { flagPole, inuksuk, parliament, schoolBus, street, wave, wilds } from './canada.js';
import { town } from './town.js';

const PI = Math.PI, ROAD0 = 33.6, ROAD1 = 43.2, MID = (ROAD0 + ROAD1) / 2;
export const LANES = [{ z: ROAD0 + 2.5, dir: -1 }, { z: ROAD1 - 2.5, dir: 1 }]; // Canada drives on the right
const mat = (o, tile = 0) => { const m = new THREE.MeshStandardMaterial(o); m.userData.tile = tile; return m; };

function treeGeo(seed) { // leaf cards spread over several round clumps, with normals that point outwards
  const r = rng(seed), p = [], n = [], c = [], col = new THREE.Color(), clumps = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i ? .9 + r() * 1.1 : 0; clumps.push([Math.cos(a) * q, 4.6 + r() * 1.7 + (i ? 0 : 1), Math.sin(a) * q, 1.15 + r() * .55]); }
  const v = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3();
  for (const [x, y, z, R] of clumps) for (let i = 0; i < 105; i++) { d.set(r() * 2 - 1, r() * 2 - .85, r() * 2 - 1).normalize(); v.set(x, y, z).addScaledVector(d, R * (.72 + r() * .34)); u.set(r() - .5, r() - .5, r() - .5).cross(d).normalize(); w.crossVectors(d, u).addScaledVector(d, (r() - .5) * 1.1).normalize(); const L = .2 + r() * .17, k = L * .62; const A = [v.x - u.x * L, v.y - u.y * L, v.z - u.z * L], B = [v.x + w.x * k, v.y + w.y * k, v.z + w.z * k], C = [v.x + u.x * L, v.y + u.y * L, v.z + u.z * L], E = [v.x - w.x * k, v.y - w.y * k, v.z - w.z * k]; p.push(...A, ...B, ...C, ...A, ...C, ...E); col.setHSL(r() * .065, .82 + r() * .14, Math.max(.07, .17 + r() * .1 + d.y * .07)); for (let q = 0; q < 6; q++) { n.push(d.x * .8, d.y * .8 + .35, d.z * .8); c.push(col.r, col.g, col.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
// Shell made of smooth cross-sections along the car; pick(x, k) says which material each strip gets (k: 0 sill .. 1 middle of the roof).
function shell(B, len, n, ring, pick) {
  const K = 28, P = []; for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * len, r = []; for (let k = 0; k <= K; k++) { const [y, z] = ring(x, k / K * PI); r.push([x, y, z]); } P.push(r); }
  const sets = new Map(), N = (i, k) => { const a = P[Math.max(0, i - 1)][k], b = P[Math.min(n, i + 1)][k], c = P[i][Math.max(0, k - 1)], d = P[i][Math.min(K, k + 1)], u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2]); return v.cross(u).normalize(); }, nm = P.map((r, i) => r.map((_, k) => N(i, k)));
  for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const x = (P[i][k][0] + P[i + 1][k][0]) / 2, m = pick(x, 1 - Math.abs((k + .5) / K * 2 - 1)); if (!m) continue; if (!sets.has(m)) sets.set(m, [[], []]); const [p, q] = sets.get(m); for (const [a, b] of [[i, k], [i, k + 1], [i + 1, k], [i + 1, k], [i, k + 1], [i + 1, k + 1]]) { p.push(...P[a][b]); const v = nm[a][b]; q.push(v.x, v.y, v.z); } }
  for (const [m, [p, q]] of sets) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); B.put(g, m, 0, 0, 0); }
}
const curve = (pts, x) => { let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++; const a = pts[i - 1], b = pts[i], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
function carMesh(color, kind) {
  const g = new THREE.Group(), B = new Batch(), p = B.at(), paint = mat({ color, roughness: .24, metalness: .3, side: THREE.DoubleSide }), glass = mat({ color: 0x0f161b, roughness: .06, metalness: .4, side: THREE.DoubleSide }), van = kind === 'van', suv = kind === 'suv', h = van ? 2.4 : 2.25, H = van ? 1.95 : suv ? 1.68 : 1.44, belt = van ? 1.08 : suv ? 1.02 : .9, wd = .9;
  const top = [[-h, .5], [-h + .14, belt - .1], [-h + .6, belt + .02], [h - 1.3, belt], [h - .35, belt - .16], [h - .08, belt - .3], [h, .46]], sq = (a, e) => Math.sign(a) * Math.abs(a) ** e;
  shell(p, h, 60, (x, a) => { const e = Math.abs(x / h), w = wd * (1 - .2 * e ** 5 - .12 * e ** 22), y1 = curve(top, x), y0 = .26 + .14 * e ** 10, c = -Math.cos(a); return [y0 + (y1 - y0) * sq(Math.sin(a), .42), w * sq(c, .3)]; }, () => paint);
  const roof = van ? [[-h + .1, belt - .05], [-h + .32, H - .04], [-.2, H], [h - 1.75, H - .08], [h - .7, belt - .06]] : suv ? [[-h + .12, belt - .05], [-h + .62, H - .05], [-.4, H], [.25, H - .06], [h - 1.0, belt - .06]] : [[-h + .3, belt - .05], [-h + 1.25, H - .05], [-.35, H], [.2, H - .06], [h - 1.05, belt - .06]], a0 = roof[0][0], a1 = roof[4][0], posts = van ? [-1.35, -.25, .75] : suv ? [-1.25, -.2] : [-.3];
  const mid = (a0 + a1) / 2, half = (a1 - a0) / 2; const side = x => { for (const q of posts) if (Math.abs(x - q) < .05) return true; return x < roof[1][0] - .02 && x > roof[1][0] - .2 || x > roof[3][0] + .08 && x < roof[3][0] + .2; };
  const sub = { put: (geo, m) => p.put(geo.translate(mid, 0, 0), m, 0, 0, 0) }; shell(sub, half, 70, (x, a) => { const X = x + mid, y1 = curve(roof, X), k = Math.sin(a); return [belt - .1 + (y1 - belt + .1) * sq(k, .5), (wd - .06 - .2 * Math.max(0, sq(k, .5) * (y1 - belt) / (H - belt))) * sq(-Math.cos(a), .34)]; }, (x, k) => { const X = x + mid; return X > roof[1][0] && X < roof[3][0] && k > .52 || side(X) && k < .6 ? paint : glass; });
  for (const s of [-1, 1]) { for (const x of [-h + .85, h - .87]) { p.cyl(M.dark, .4, .4, .06, x, .33, s * (wd - .045), { rx: PI / 2, n: 28 }); p.cyl(M.dark, .33, .33, .24, x, .2, s * (wd - .1), { rx: PI / 2, n: 28 }); p.cyl(M.chrome, .21, .21, .25, x, .2, s * (wd - .095), { rx: PI / 2, n: 20 }); p.cyl(M.dark, .06, .06, .26, x, .2, s * (wd - .095), { rx: PI / 2, n: 10 }); } p.box(M.shade, .2, .1, .34, h - .2, belt - .37, s * .56, 0); p.box(M.red, .1, .13, .3, -h + .11, belt - .3, s * .56); p.box(paint, .16, .11, .2, h - 1.35, belt + .04, s * (wd + .04)); p.box(M.chrome, .16, .025, .03, .1, belt - .14, s * (wd - .01)); }
  p.box(M.dark, .06, .13, .8, h - .03, .5, 0); p.box(M.white || M.shade, .03, .1, .44, h + .01, .36, 0); p.box(M.white || M.shade, .03, .1, .44, -h - .01, .5, 0); p.box(M.dark, h * 1.7, .12, 1.5, 0, .2, 0);
  return B.build(g);
}

// Sky dome with moving clouds, and rain that falls around the building. set() takes cloud, rain and fog from 0 to 1.
export function buildSky(scene) {
  const U = { t: { value: 0 }, cover: { value: 0 }, day: { value: 1 }, low: { value: new THREE.Color() } }, dome = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 20), new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform float t, cover, day; uniform vec3 low; float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec3 v = normalize(d); float up = max(v.y, 0.); vec3 c = mix(low, mix(vec3(.004, .008, .02), vec3(.1, .27, .62), day), smoothstep(0., .55, up) * (1. - cover * .85)); vec2 p = v.xz / (up + .12) * 1.1 + vec2(t * .006, t * .002); float f = n(p) * .5 + n(p * 2.1 + 7.) * .27 + n(p * 4.3 + 3.) * .15 + n(p * 8.7) * .08;
        float e = mix(.78, .22, cover), k = smoothstep(e, e + .24, f) * smoothstep(.02, .2, up); vec3 w = mix(vec3(.012, .015, .022), mix(vec3(.95), vec3(.42, .45, .49), cover * (.45 + .55 * f)), day); gl_FragColor = vec4(mix(c, w, k * .92), 1.); }` })); dome.renderOrder = -5; dome.frustumCulled = false; dome.userData.noAO = true; scene.add(dome);
  const N = 5200, a = new Float32Array(N * 6), r = rng(9); for (let i = 0; i < N; i++) { let x, z; do { x = -34 + r() * 108; z = -22 + r() * 82; } while (x > -3.2 && x < W + 3.8 && z > -.8 && z < D + .9); const y = r() * 20; a.set([x, y, z, x, y, z], i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('end', new THREE.BufferAttribute(Float32Array.from({ length: N * 2 }, (_, i) => i % 2), 1));
  const R = { t: { value: 0 }, wind: { value: .1 }, a: { value: 0 } }, rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: R, vertexShader: 'attribute float end; uniform float t, wind; void main() { vec3 p = position; p.y = mod(p.y - t * 15., 20.) - .3 + end * .55; p.x += end * wind * .55; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform float a; void main() { gl_FragColor = vec4(.72, .8, .88, a); }' })); rain.frustumCulled = false; rain.userData.noAO = true; rain.visible = false; scene.add(rain);
  return { show(on) { dome.visible = on; if (!on) rain.visible = false; this.on = on; }, set(w, day, low, cam, t) { U.t.value = R.t.value = t; U.cover.value = w.cloud; U.day.value = day; U.low.value.copy(low); dome.position.set(cam.x, 0, cam.z); rain.visible = this.on !== false && w.rain > .02; R.a.value = (.16 + w.rain * .34) * (.35 + day * .65); R.wind.value = Math.min(.5, w.wind / 60); g.setDrawRange(0, Math.floor(N * (.3 + w.rain * .7)) * 2); for (const [m, r0] of wet) m.roughness = r0 - Math.min(1, w.rain * 1.6) * (r0 - .28); } };
}
const wet = [];
export function buildWorld(all) {
  const scene = new THREE.Group(); scene.userData = all.userData; all.add(scene); // everything outside, so that it can be left away
  const b = new Batch(), o = b.at(), grass = mat({ map: tex(speckle([126, 146, 96], [92, 116, 72], 9, 16)), roughness: 1 }, 7), pave = mat({ map: tex(speckle([190, 183, 172], [160, 153, 143], 6, 12)), roughness: .9 }, 3), asphalt = mat({ map: tex(speckle([88, 91, 94], [64, 67, 70], 12, 32)), roughness: .92 }, 4), bike = mat({ map: tex(speckle([66, 158, 98], [44, 128, 76], 14, 24)), roughness: .85 }, 4); wet.push([pave, .9], [asphalt, .92], [bike, .85]); const white = mat({ color: 0xf1f1ec, roughness: .8 }), yellow = mat({ color: 0xf0b429, roughness: .8 }), kerb = mat({ color: 0xaaa79f, roughness: .9 });
  const X0 = -110, XL = 260, cx = 20;
  o.box(grass, 420, .1, 420, cx, -.46, 20); o.box(pave, W + 8, .14, 2.3, W / 2, -.2, D + 1.25); o.box(pave, 4.8, .14, 3.4, 23.3, -.2, D + 3.7); o.box(pave, XL, .16, 2.8, cx, -.24, 29.8); o.box(pave, 5, .12, D + 6, -2.9 + -1.2, -.4, 14);
  o.box(bike, XL, .1, 1.9, cx, -.24, 32.2); o.box(kerb, XL, .18, .22, cx, -.26, 33.35); o.box(asphalt, XL, .1, ROAD1 - ROAD0, cx, -.3, MID); o.box(kerb, XL, .18, .25, cx, -.26, ROAD1 + .15); o.box(pave, XL, .16, 3, cx, -.24, ROAD1 + 1.8);
  for (let x = X0; x < X0 + XL; x += 5) { if (Math.abs(x - 23) > 3.5) for (const s of [-.14, .14]) o.box(yellow, s < 0 ? 5 : 2.6, .01, .1, x, -.198, MID + s); o.box(white, 1.2, .01, .08, x, -.138, 32.2); } for (const z of [ROAD0 + .35, ROAD1 - .35]) o.box(white, XL, .01, .1, cx, -.198, z);
  for (let i = 0; i < 9; i++) o.box(white, 3.6, .012, .55, 23.3, -.199, ROAD0 + .75 + i * 1.02);
  // flower strips
  const r = rng(77), bud = [0xf4d35e, 0xf5f5f0, 0xe07aa0, 0xd9574a, 0x9a7be0], stem = new THREE.InstancedMesh(leaf(.42, .5), M.leaf, 1500), fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.065, 0), mat({ color: 0xffffff, roughness: .8 }), 900), q = new THREE.Object3D(), col = new THREE.Color();
  const spot = () => { let x; do x = -30 + r() * 100; while (x > 20.6 && x < 26); return [x, 25.6 + r() * 2.6]; };
  for (let i = 0; i < 1500; i++) { const [x, z] = spot(); q.position.set(x, -.36, z); q.rotation.set(0, r() * 6.3, 0); q.scale.setScalar(.6 + r() * .8); q.updateMatrix(); stem.setMatrixAt(i, q.matrix); } for (let i = 0; i < 900; i++) { const [x, z] = spot(); q.position.set(x, -.1 + r() * .14, z); q.scale.setScalar(.7 + r() * .7); q.updateMatrix(); fl.setMatrixAt(i, q.matrix); fl.setColorAt(i, col.set(bud[Math.floor(r() * 5)])); } stem.receiveShadow = true; for (const m of [stem, fl]) { m.frustumCulled = false; scene.add(m); }
  // solar street lamps, benches, side parking
  const lamps = []; for (let x = -28; x < 72; x += 11.5) { if (Math.abs(x - 23) < 3) continue; const p = o.at(x, 28.5); p.cyl(M.dark, .05, .08, 4.8, 0, -.3, 0); p.box(M.dark, 1.5, .06, .08, .7, 4.35, 0); p.box(M.shade, .6, .05, .16, 1.2, 4.29, 0); p.box(M.dark, 1.2, .05, .8, 0, 4.7, 0, { rx: .5 }); p.box(M.bookA, 1.12, .012, .72, 0, 4.752, 0, { rx: .5 }); lamps.push([x + 1.2, 28.5]); }
  for (const x of [8, 32]) { const p = o.at(x, 24.7, PI); p.box(M.oak, 1.8, .06, .45, 0, .3, 0); for (const s of [-1, 1]) p.box(M.dark, .08, .4, .4, s * .7, -.1, 0); }

  // The solar plant behind the office: four rows of panels that face the sun, the inverter and the battery.
  { const cell = document.createElement('canvas'); cell.width = 128; cell.height = 192; const g = cell.getContext('2d'); g.fillStyle = '#c9d2da'; g.fillRect(0, 0, 128, 192); const gr = g.createLinearGradient(0, 0, 128, 192); gr.addColorStop(0, '#17386b'); gr.addColorStop(1, '#0d2347'); for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) { g.fillStyle = gr; g.fillRect(4 + i * 20.2, 4 + j * 20.6, 19, 19.4); g.fillStyle = 'rgba(190,212,235,.35)'; g.fillRect(4 + i * 20.2 + 9, 4 + j * 20.6, 1, 19.4); }
    const pv = new THREE.MeshStandardMaterial({ map: tex(cell, false), roughness: .18, metalness: .35 }); pv.userData.tile = 0; const n = 15, geo = new THREE.PlaneGeometry(1.1, 1.7), rows = new THREE.InstancedMesh(geo, pv, n * 4), q = new THREE.Object3D(); q.rotation.order = 'YXZ';
    for (let k = 0; k < 4; k++) { const z = -5.4 - k * 2.9; for (let i = 0; i < n; i++) { q.position.set(9.9 + i * 1.16, .5, z); q.rotation.set(-Math.PI / 2 + .42, 0, 0); q.updateMatrix(); rows.setMatrixAt(k * n + i, q.matrix); } const p = o.at(18.02, z); p.box(M.chrome, n * 1.16 + .1, .05, 1.74, 0, .44, 0, { rx: .42 }); for (let i = 0; i <= 5; i++) { p.box(M.steel, .07, 1.3, .07, -8 + i * 3.2, -.42, -.62); p.box(M.steel, .07, .66, .07, -8 + i * 3.2, -.42, .62); } }
    rows.castShadow = rows.receiveShadow = true; rows.frustumCulled = false; rows.userData.solar = true; scene.add(rows); scene.userData.solar = rows;
    const p = o.at(4.8, -5); p.box(pave, 3.4, .12, 1.8, 0, -.42, 0); p.box(M.white, .95, 1.5, .5, -.75, -.3, 0, { r: .05 }); p.box(M.dark, .5, .3, .02, -.75, .7, .26); p.box(M.glow, .34, .05, .02, -.75, .84, .275); p.box(M.white, 1.1, 1.35, .6, .72, -.3, 0, { r: .05 }); for (let i = 0; i < 3; i++) p.box(M.dark, .9, .03, .02, .72, 0 + i * .34, .31); p.box(M.led, .5, .04, .02, .72, .92, .31); }

  /* across the road: a building in the style of the parliament in Ottawa */
  o.box(pave, 46, .14, 9, 23, -.26, 49.8); parliament(scene, o.at(23, 60), 23, 60);
  for (let x = 4; x < 43; x += 2.2) if (Math.abs(x - 23) > 5) o.box(M.leafDark, 1.9, .9, .8, x, -.3, 46.6, { r: .25 }); for (const x of [-1.5, 47.5]) o.box(kerb, 1, 1.2, 10, x, -.3, 52, { r: .05 });
  /* in front of the office: flags, letter box, street sign and stone figure */
  flagPole(scene, o, 20.35, 28.1, 6.4, 2.3); flagPole(scene, o, 25.95, 28.1, 6.4, 2.3); street(o); inuksuk(o.at(31, 26.9, 0, -.36));
  buildLot(o, scene, asphalt, white, kerb); b.build(scene); wilds(scene); town(scene, pave); const lot = new Lot(scene, carMesh);

  /* trees */
  // Only a few small ones, away from the walls, so that nothing stands in front of the office.
  const rt = rng(5), spots = [[-6.5, 3, .5], [-7.5, 17, .55], [55.5, 5, .55], [56, 18, .5], [-3, -7, .5], [35.5, -8, .55], [-2, 48, .5], [49, 48, .55]];
  const trunk = new THREE.CylinderGeometry(.1, .2, 4.6, 8).translate(0, 2.1, 0), foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, emissive: 0x4a1006, emissiveIntensity: .25 }); scene.userData.foliage = foliage; foliage.onBeforeCompile = c => { c.fragmentShader = c.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  for (let k = 0; k < 2; k++) { const l = spots.filter((_, i) => i % 2 === k), a = new THREE.InstancedMesh(treeGeo(k + 3), foliage, l.length), t = new THREE.InstancedMesh(trunk, M.bark, l.length); l.forEach(([x, z, s], i) => { q.position.set(x, -.4, z); q.rotation.set(0, rt() * 6.3, 0); q.scale.set(s, s * (.9 + rt() * .25), s); q.updateMatrix(); a.setMatrixAt(i, q.matrix); t.setMatrixAt(i, q.matrix); }); a.userData.noAO = true; for (const m of [a, t]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); } }

  /* traffic: cars keep their distance and wrap around out of sight */
  const cars = [], cols = [0x2f5f8f, 0xe9e9e6, 0xb3261e, 0x1d1f22, 0x3f8f6a, 0x8d9297, 0xd9a02b, 0xf3f3f0, 0x27405e, 0x6b2d2a]; for (let i = 0; i < 10; i++) { const m = i === 6 ? schoolBus() : carMesh(cols[i], ['sedan', 'suv', 'sedan', 'van', 'suv'][i % 5]), lane = LANES[i % 2]; m.position.set(-60 + Math.floor(i / 2) * 27 + rt() * 9, -.24, lane.z); m.rotation.y = lane.dir > 0 ? 0 : PI; scene.add(m); cars.push({ m, lane, v: 7, top: 6.5 + rt() * 3.5 }); }
  for (const [x, i] of [[8.5, 1], [35, 3]]) { const m = carMesh(cols[i + 5], 'sedan'); m.position.set(x, -.14, 50.5); m.rotation.y = PI / 2 * (i === 1 ? 1 : -1); scene.add(m); }
  // A studio in place of the town: plain light ground, a landing with stairs and the lift block before the door.
  const plain = studio(); all.add(plain); const solar = scene.userData.solar; const show = on => { scene.visible = !on; plain.visible = on; (on ? all : scene).add(solar); };
  return { lamps, lot, show, update(dt, t) {
    if (!scene.visible) return;
    lot.update(dt);
    for (const c of cars) { let gap = 99; for (const k of cars) if (k !== c && k.lane === c.lane) { let g = (k.m.position.x - c.m.position.x) * c.lane.dir; if (g < 0) g += 150; gap = Math.min(gap, g); } const want = gap < 8 ? 0 : Math.min(c.top, (gap - 7) * .9); c.v += Math.max(-9 * dt, Math.min(3 * dt, want - c.v)); c.m.position.x += c.v * c.lane.dir * dt; if (c.m.position.x > 85) c.m.position.x -= 150; if (c.m.position.x < -65) c.m.position.x += 150; }
    wave(t);
  } };
}
function studio() {
  const g = new THREE.Group(), b = new Batch(), o = b.at(), stone = mat({ color: 0x8a7b6a, roughness: .7 }), step = mat({ color: 0x7f8b9e, roughness: .75 }), block = mat({ color: 0x8792a4, roughness: .7 }), dark = mat({ color: 0x4b3b30, roughness: .6 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(260, 64), mat({ color: 0xe9e7e4, roughness: 1 })); floor.rotation.x = -PI / 2; floor.position.set(20, -.06, 12); floor.receiveShadow = true; g.add(floor);
  o.box(stone, 5.4, .05, 6, 23.2, -.055, 26); for (let i = 0; i < 9; i++) o.box(step, .55, .15 + i * .15, 4.4, 26.3 + i * .55, -.06, 26.2); o.box(step, 2.2, 1.5, 4.4, 32.3, -.06, 26.2);
  o.box(block, 6, 2.5, 4.6, 17.3, -.06, 26.4); o.box(dark, .06, 2.1, 1.1, 20.32, -.04, 25.6); o.box(dark, .06, 2.1, 1.1, 20.32, -.04, 27.2); for (const z of [25.6, 27.2]) { o.box(M.chrome, .03, 1.95, .95, 20.35, 0, z); o.box(M.steel, .035, 1.95, .02, 20.355, 0, z); }
  for (let k = 0; k < 4; k++) { const p = o.at(18.02, -5.4 - k * 2.9); p.box(M.chrome, 15 * 1.16 + .1, .05, 1.74, 0, .44, 0, { rx: .42 }); for (let i = 0; i <= 5; i++) { p.box(M.steel, .07, .95, .07, -8 + i * 3.2, -.06, -.62); p.box(M.steel, .07, .3, .07, -8 + i * 3.2, -.06, .62); } }
  { const p = o.at(4.8, -5); p.box(M.white, .95, 1.3, .5, -.75, -.06, 0, { r: .05 }); p.box(M.dark, .5, .3, .02, -.75, .7, .26); p.box(M.white, 1.1, 1.2, .6, .72, -.06, 0, { r: .05 }); p.box(M.led, .5, .04, .02, .72, .92, .31); }
  b.build(g); g.visible = false; return g;
}
