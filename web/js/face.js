// Living faces: people blink, look about, follow their work with their eyes, smile a little and move their lips when they speak.
import * as THREE from 'three';
let data = null; const all = () => data ||= import('../people/faces.js').then(m => m.default).catch(() => ({}));
export const MOVES = ['blink', 'left', 'right', 'up', 'down', 'smile', 'brow', 'aa', 'oh', 'pp', 'ee'];
// Small movements of the face, kept as differences to the resting face; the eyeballs are marked so that they can shine.
export async function features(id, g) {
  const s = (await all())[id]; if (!s) return; const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  const { names, sc, n } = JSON.parse(new TextDecoder().decode(b.subarray(0, 320))), at = new Uint16Array(b.buffer, 320, n), d = new Int8Array(b.buffer, 320 + n * 2), N = g.attributes.position.count, eye = new Uint8Array(N), out = MOVES.map(m => { const k = names.indexOf(m), a = new Float32Array(N * 3); for (let q = 0; q < n; q++) for (let c = 0; c < 3; c++) a[at[q] * 3 + c] = d[(k * n + q) * 3 + c] / 127 * sc[k]; return a; });
  const [bl, le] = out, len = (a, i) => Math.hypot(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]); let top = 0; for (const i of at) top = Math.max(top, len(le, i)); for (const i of at) if (len(le, i) > top * .3 && len(bl, i) < .0006) eye[i] = 255;
  g.setAttribute('eye', new THREE.BufferAttribute(eye, 1, true)); g.morphAttributes.position = out.map(a => new THREE.BufferAttribute(a, 3)); g.morphTargetsRelative = true;
}
const hash = n => { const s = Math.sin(n * 91.7 + 3.3) * 43758.5453; return s - Math.floor(s); }, I = Object.fromEntries(MOVES.map((m, i) => [m, i]));
// a: the actor; talk: speaks now; desk: works at a screen.
export function alive(a, dt, t, talk, desk) {
  const w = a.av.mesh.morphTargetInfluences; if (!w?.length) return; const o = a.o, F = a.face3 ||= { blink: 1 + o % 3, x: 0, y: 0, tx: 0, ty: 0, next: 0, mood: .18 + hash(o * 3) * .25, lip: 0 }, k = Math.min(1, dt * 9), ease = (i, v, q = k) => { w[i] += (v - w[i]) * q; };
  F.blink -= dt; if (F.blink < -.17) F.blink = hash(t + o) < .14 ? .12 : 1.8 + hash(t * 3 + o) * 4; w[I.blink] = F.blink < 0 ? Math.sin(Math.min(1, -F.blink / .17) * Math.PI) ** .7 : 0;
  // the eyes jump from one point to the next, they do not drift
  F.next -= dt; if (F.next < 0) { const r = hash(t * 7 + o), q = hash(t * 5 + o * 2); F.next = desk ? .35 + r * 1.3 : .8 + r * 2.4; F.tx = (q - .5) * (desk ? .7 : .5); F.ty = desk ? (hash(t * 11 + o) < .16 ? -.55 : .04 - r * .12) : (r - .45) * .2; if (F.blink > .5 && Math.abs(F.tx - F.x) > .4) F.blink = 0; }
  const e = Math.min(1, dt * 24); F.x += (F.tx - F.x) * e; F.y += (F.ty - F.y) * e; w[I.left] = Math.max(0, F.x); w[I.right] = Math.max(0, -F.x); w[I.up] = Math.max(0, F.y); w[I.down] = Math.max(0, -F.y);
  F.lip += ((talk ? 1 : 0) - F.lip) * Math.min(1, dt * 7); const L = F.lip, b = t * 7.5 + o, n = Math.floor(b), x = b - n, s = i => { const h = hash(i + o), g = hash(i * 1.7 + o); return [h < .4 ? .25 + g * .4 : 0, h >= .4 && h < .62 ? .3 + g * .4 : 0, h >= .62 && h < .76 ? .8 : 0, h >= .76 ? .3 + g * .4 : 0]; }, A = s(n), B = s(n + 1), f = x * x * (3 - 2 * x);
  [I.aa, I.oh, I.pp, I.ee].forEach((i, j) => { w[i] = L * (A[j] + (B[j] - A[j]) * f); }); ease(I.smile, talk ? F.mood + .22 : a.hail > 0 ? .85 : F.mood * (desk ? .7 : 1), Math.min(1, dt * 3)); ease(I.brow, (talk ? Math.max(0, Math.sin(t * 1.3 + o)) * .45 : 0) + (a.hail > 0 ? .5 : 0), Math.min(1, dt * 5));
}
/* ---------- finer pictures for whoever stands close to the eye ---------- */
const load = async (n, srgb) => { const r = await fetch(new URL(`../people/near/${n}.webp`, import.meta.url)); if (!r.ok) throw Error(n); const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
export class Near {
  constructor(r) { this.r = r; this.on = new Map(); this.wait = 0; this.busy = false; }
  // people: actors on this floor; max: how many different figures may be fine at once.
  tick(dt, cam, people, max) {
    if ((this.wait -= dt) > 0 || this.busy) return; this.wait = .4; const best = new Map(); for (const a of people) if (a.on && a.av && a.group.visible) { const d = Math.hypot(a.pos.x - cam.x, a.pos.y + 1.3 - cam.y, a.pos.z - cam.z), id = a.look3.id; if (d < (this.on.has(id) ? 5 : 3.6) && d < (best.get(id)?.d ?? 99)) best.set(id, { d, look: a.look3 }); }
    const want = [...best].sort((p, q) => p[1].d - q[1].d).slice(0, max); for (const [id, u] of this.on) if (!want.some(w => w[0] === id) && (this.on.size > max || !best.has(id) && (u.idle = (u.idle || 0) + 1) > 20)) this.drop(id); else if (best.has(id)) u.idle = 0;
    const next = want.find(([id]) => !this.on.has(id)); if (next && this.on.size < max) this.add(next[1].look);
  }
  async add(look) {
    this.busy = true; const id = look.id, H = look.meta.mats.indexOf('head'), B = look.meta.mats.indexOf('body'), u = { look, set: [], made: [] }; this.on.set(id, u);
    try { for (const [i, k, n, srgb] of [[H, 'map', '_head', true], [H, 'normalMap', '_head_n', false], [B, 'map', '_body', true]]) { if (i < 0) continue; const t = await load(id + n, srgb); await new Promise(r => setTimeout(r, 30)); this.r.initTexture(t); u.set.push([look.mats[i], k, look.mats[i][k]]); u.made.push(t); look.mats[i][k] = t; } } catch { /* the ordinary pictures stay */ } this.busy = false;
  }
  drop(id) { const u = this.on.get(id); this.on.delete(id); for (const [m, k, old] of u.set) m[k] = old; for (const t of u.made) { t.dispose(); t.image?.close?.(); } }
}
