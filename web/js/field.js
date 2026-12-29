// Puts the stored light of bake.js on everything inside the building, instead of a lamp in every room:
// one lookup per point on the screen, the same cost with one lamp or a hundred.
import * as THREE from 'three';
import { bake, CELL, OX, OZ, NX, NZ, NY } from './bake.js';
import { ROOMS, D, FH } from './plan.js';
import { site } from './layouts.js';
import { hooks } from './kit.js';

const RX = 85, RZ = 48, SX = NX * CELL, SZ = NZ * CELL, SY = NY * CELL;
const empty = () => { const t = new THREE.Data3DTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, 1); t.needsUpdate = true; return t; };
const map = new THREE.DataTexture(new Uint8Array(RX * RZ), RX, RZ, THREE.RedFormat); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
export const F = { fDA: { value: empty() }, fDB: { value: empty() }, fLA: { value: empty() }, fLB: { value: empty() }, fRoom: { value: map }, fY: { value: 0 }, fOn: { value: 0 }, fDay: { value: 1 }, fLamp: { value: 1 }, fSky: { value: new THREE.Color(1, 1, 1) }, fOpen: { value: 1 }, fEnv: { value: 1 }, fBox: { value: new THREE.Vector2(0, 36) } };
const HEAD = `
uniform highp sampler3D fDA, fDB, fLA, fLB; uniform sampler2D fRoom; uniform float fY, fOn, fDay, fLamp, fOpen, fEnv; uniform vec3 fSky; uniform vec2 fBox;
float fFace(vec3 r, vec3 n) { float l = min(length(r), .98); if (l < .001) return 1.; float q = .5 + .5 * dot(r, n) / l, p = 1. + 2. * l, a = (1. - l) / (1. + l); return a + (1. - a) * (p + 1.) * pow(max(q, .0001), p); }
`;
const BODY = `
#ifdef STANDARD
if (fOn > 0.) {
  vec3 fP = cameraPosition - vViewPosition * mat3(viewMatrix), fG = inverseTransformDirection(nonPerturbedNormal, viewMatrix), fN = inverseTransformDirection(normal, viewMatrix);
  vec3 q = vec3(fP.x, fP.y - fY, fP.z) + fG * .1;
  float fIn = fOn * step(fBox.x - .02, fP.x) * step(fP.x, fBox.y + .02) * step(-.02, fP.z) * step(fP.z, ${D}.02) * step(-.08, fP.y - fY) * step(fP.y - fY, 3.);
  if (fIn > 0.) {
    vec3 t = vec3((q.x - ${OX.toFixed(3)}) / ${SX.toFixed(3)}, (q.z - ${OZ.toFixed(3)}) / ${SZ.toFixed(3)}, clamp(q.y, .063, 2.8) / ${SY.toFixed(3)});
    vec4 a = texture(fDA, t), b = texture(fLA, t); vec3 day = a.rgb * a.rgb * 1.3, lamp = b.rgb * b.rgb * 2.4;
    day *= fFace(texture(fDB, t).rgb * 2. - 1., fN) * fDay; lamp *= fFace(texture(fLB, t).rgb * 2. - 1., fN) * fLamp * texture2D(fRoom, t.xy).r;
    vec3 all = day + lamp + fSky * (fOpen * a.a * (.45 + .55 * fN.y));
    irradiance = mix(irradiance, all * PI, fIn);
    #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
      iblIrradiance *= 1. - fIn; radiance *= mix(1., clamp(dot(all, vec3(.3, .6, .1)) * fEnv, .01, 2. * fEnv), fIn);
      #ifdef USE_CLEARCOAT
        clearcoatRadiance *= mix(1., clamp(dot(all, vec3(.3, .6, .1)) * fEnv, .01, 2. * fEnv), fIn);
      #endif
    #endif
  }
}
#endif
`;
// Every standard material takes part. Materials with a change of their own call lit() themselves.
export function lit(s) { Object.assign(s.uniforms, F); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + HEAD).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + BODY).replace('#include <opaque_fragment>', 'if (!(dot(outgoingLight, vec3(1.)) < 180.)) outgoingLight = min(diffuseColor.rgb, vec3(1.)) * .3;\n#include <opaque_fragment>'); } // a point without a proper normal must not spread as a white or black spot
THREE.MeshStandardMaterial.prototype.onBeforeCompile = lit; hooks.lit = lit;

// Lamps and lit strips are as bright as the lamps of their room.
export function roomLit(m) { m.onBeforeCompile = s => { s.uniforms.fRoom = F.fRoom; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 rw = modelMatrix * vec4(transformed, 1.); vRoom = vec2((rw.x - ' + `${OX.toFixed(3)}) / ${SX.toFixed(3)}, (rw.z - ${OZ.toFixed(3)}) / ${SZ.toFixed(3)});`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom; uniform sampler2D fRoom;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .015 + .985 * texture2D(fRoom, vRoom).r;'); }; m.customProgramCacheKey = () => 'roomLit'; return m; }
const tex3 = d => { const t = new THREE.Data3DTexture(d, NX, NZ, NY); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
const avg = m => { const c = m.color, k = m.userData.avg; return k ? [c.r * k[0], c.g * k[1], c.b * k[2]] : [c.r, c.g, c.b]; };

export class Field {
  constructor(r) { this.r = r; this.done = new Map(); this.want = null; this.busy = null; this.rooms = new Float32Array(RX * RZ); this.floor = -1; }
  // The still parts of one floor as plain triangles, measured from its own floor.
  parts(root, f) {
    const l = [], v = new THREE.Vector3(), move = new Set(); root.traverse(o => {
      if (!o.isMesh || o.userData.part !== f) return; const m = o.material; if (m.isMeshBasicMaterial || m.transparent || m.metalness > .6) return; o.updateWorldMatrix(true, false); const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, a = new Float32Array(n * 3); // folded walls are taken at full height
      const w = o.matrixWorld, flat = o.userData.fold || w; for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(flat); a[i * 3] = v.x; a[i * 3 + 1] = v.y - f * FH; a[i * 3 + 2] = v.z; } l.push({ pos: a, col: avg(m) });
    }); return l;
  }
  // Show the light of floor f; works it out first when the rooms changed (key).
  async show(root, f, key, lamps) {
    this.floor = f; F.fY.value = f * FH; F.fBox.value.set(site.x0, site.x1); const id = f + '|' + key, got = this.done.get(f); if (got?.id === id) return this.use(got); F.fOn.value = got ? 1 : 0; if (got) this.use(got); this.want = { id, f }; if (this.busy === id) return; this.busy = id;
    const v = await this.work({ id, parts: this.parts(root, f), lamps }); if (this.busy === id) this.busy = null; if (!v) return; const o = this.keep(f, id, v); if (this.floor === f) { this.use(o); this.onReady?.(f); }
  }
  // The rooms were built anew: forget the light, and what still waits in the line to be worked out.
  reset() { for (const o of this.done.values()) for (const t of o.t) t.dispose(); this.done.clear(); this.busy = null; this.ahead?.clear(); this.w?.terminate(); this.w = null; this.line = null; this.turn = (this.turn || 0) + 1; F.fOn.value = 0; }
  keep(f, id, v) { const old = this.done.get(f); if (old) for (const t of old.t) t.dispose(); const t = [v.da, v.db, v.la, v.lb].map(tex3), o = { id, t, ms: v.ms }; for (const x of t) this.r.initTexture(x); this.done.set(f, o); return o; }
  use(o) { [F.fDA.value, F.fDB.value, F.fLA.value, F.fLB.value] = o.t; F.fOn.value = 1; }
  // The other floors are worked out beforehand, one after the other, so that a change of floor never waits.
  async prep(root, f, key, lamps) { const id = f + '|' + key; if (this.done.get(f)?.id === id || (this.ahead ||= new Set()).has(id)) return; this.ahead.add(id); const v = await this.work({ id, parts: this.parts(root, f), lamps }); this.ahead.delete(id); if (v) this.keep(f, id, v); }
  work(job) { const n = this.turn; return this.line = (this.line || Promise.resolve()).then(() => n === this.turn ? this.one(job) : null).then(v => n === this.turn ? v : null); }
  one(job) {
    return new Promise(ok => {
      const here = () => { const g = bake(job), t0 = performance.now(), go = () => { const t = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t < 7); if (r.done) ok({ id: job.id, ...r.value, ms: performance.now() - t0 }); else setTimeout(go, 4); }; go(); };
      try { const w = this.w ||= new Worker(new URL('./bake.js', import.meta.url), { type: 'module' }); w.onmessage = e => ok(e.data); w.onerror = e => { e.preventDefault?.(); console.info('light: worked out on the page'); this.w = null; this.none = true; here(); }; if (this.none) return here(); w.postMessage(job); } catch { this.none = true; here(); }
    });
  }
  // How bright the lamps of each room are, 0 to 1. base is for the corridors.
  levels(lamps, base) {
    const f = this.floor, a = this.rooms, d = map.image.data; let ch = false; if (this.roomKey !== f + '|' + ROOMS.length) { this.roomKey = f + '|' + ROOMS.length; const l = ROOMS.filter(o => (o.f || 0) === f); this.of = Array.from({ length: RX * RZ }, (_, k) => { const x = OX + (k % RX + .5) / RX * SX, z = OZ + (Math.floor(k / RX) + .5) / RZ * SZ; return l.find(o => [o.r, o.also].some(r => r && x >= r[0] - .1 && x <= r[2] + .1 && z >= r[1] - .1 && z <= r[3] + .1))?.id; }); }
    for (let k = 0; k < a.length; k++) { const id = this.of[k], v = Math.round((id ? lamps[id]?.level ?? base : base) * 255); if (d[k] !== v) { d[k] = v; ch = true; } } if (ch) map.needsUpdate = true;
  }
}
