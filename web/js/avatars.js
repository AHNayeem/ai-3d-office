// Realistic people: Microsoft Rocketbox avatars (MIT licence) packed for the web, with shared motion clips.
import { lite } from './phone.js';
import * as THREE from 'three';
import { hooks } from './kit.js';
import { features } from './face.js';
const TYPES = { Float32Array, Int16Array, Int8Array, Uint8Array, Uint16Array };
// All model files live in people/pack1.js … pack10.js; file(name) gives the bytes of one of them.
const packs = Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => import(`../people/pack${i}.js`))).then(l => Object.assign({}, ...l.map(m => m.default)));
async function file(name) { const s = (await packs)[name]; if (!s) return null; const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }
async function pack(name) { const b = (await file(name)).buffer, n = new DataView(b).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), a = {}; for (const [k, [t, o, l]] of Object.entries(meta.arr)) a[k] = new TYPES[t](b, 4 + n + o, l); return { meta, a }; }
async function pic(name, srgb) {
  const b = await file(name); if (!b) return null; let m = await createImageBitmap(new Blob([b], { type: name.endsWith('webp') ? 'image/webp' : 'image/jpeg' }), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (lite && m.width > 512) { const n = await createImageBitmap(m, { resizeWidth: 512, resizeHeight: Math.round(512 * m.height / m.width), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => null); if (n) { m.close(); m = n; } }
  const t = new THREE.Texture(m);
  t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

export async function loadClips(sex) {
  const { meta, a } = await pack(`clips-${sex}.bin`), out = {}; let p = 0;
  for (const c of meta.clips) {
    const times = Float32Array.from({ length: c.n }, (_, i) => i / (c.n - 1) * c.D), tr = [new THREE.VectorKeyframeTrack('Bip01.position', times, a.p.slice(p, p + c.n * 3))]; p += c.n * 3;
    c.bones.forEach((b, i) => { const s = c.q + i * c.n * 4, q = new Float32Array(c.n * 4); for (let k = 0; k < q.length; k++) q[k] = a.q[s + k] / 32767; tr.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, q)); });
    out[c.name] = new THREE.AnimationClip(c.name, c.D, tr); out[c.name].speed = c.speed;
  } return out;
}
// Skin lets a little light through and is softened a bit in colour; hair and cloth hardly shine.
// Nobody disappears in the shade: where hardly any light comes, a little is added.
const FILL = 'reflectedLight.indirectDiffuse += diffuseColor.rgb * RECIPROCAL_PI * .55 * (1. - smoothstep(.15, 1.3, dot(irradiance, vec3(.333))));';
const DIM = FILL + 'reflectedLight.directSpecular *= SHINE; reflectedLight.indirectSpecular *= SHINE;';
function human(m, k) {
  m.onBeforeCompile = s => { hooks.lit?.(s); let f = s.fragmentShader; if (k === 'head') { s.vertexShader = 'attribute float eye; varying float vEye;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = eye;'); f = 'varying float vEye;\n' + f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .09, vEye);'); } if (k === 'head') f = f.replace('#include <map_fragment>', `#include <map_fragment>
float sg = dot(diffuseColor.rgb, vec3(.3, .55, .15)), sk = smoothstep(.1, .45, (diffuseColor.r - diffuseColor.b) / max(diffuseColor.r, .02)) * smoothstep(.02, .1, sg); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(sg), diffuseColor.rgb, .93) * vec3(1., .985, .98), sk);`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.1, .055, .04) * sk * irradiance * RECIPROCAL_PI; ${DIM.replaceAll('SHINE', 'mix(mix(.25, .8, smoothstep(.02, .08, sg)), 1.15, vEye)')} { vec3 hv = normalize(normalize(vViewPosition) + (viewMatrix * vec4(.25, 1.1, .1, 0.)).xyz * .75); reflectedLight.directSpecular += vEye * pow(max(dot(normal, hv), 0.), 420.) * .8 * clamp(irradiance.g * .6, .08, 1.); }`);
    else f = (k === 'opacity' ? f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);') : f).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + DIM.replaceAll('SHINE', k === 'opacity' ? '.3' : '.55')); s.fragmentShader = f; };
  m.customProgramCacheKey = () => 'human-' + k; return m;
}
// Hair is made of flat cards: it is lit like the round head under it, otherwise every card would show as an edge.
function hair(meta, a) { const h = meta.mats.indexOf('opacity'), gr = meta.groups.find(q => q[2] === h); if (!gr) return; const done = new Set(); let n = 0, cy = 0, cz = 0; for (let i = gr[0]; i < gr[0] + gr[1]; i++) { const k = a.ix[i]; if (done.has(k) || a.pos[k * 3 + 1] < 1.42) continue; done.add(k); n++; cy += a.pos[k * 3 + 1]; cz += a.pos[k * 3 + 2]; } if (!n) return; let top = 0; for (const k of done) top = Math.max(top, a.pos[k * 3 + 1]); cy = top - .12; cz /= n;
  for (const k of done) { const x = a.pos[k * 3], y = Math.max(-.03, a.pos[k * 3 + 1] - cy), z = a.pos[k * 3 + 2] - cz, l = Math.hypot(x, y, z) || 1, o = [x / l, y / l, z / l], m = [0, 1, 2].map(c => a.nor[k * 4 + c] / 127), s = m[0] * o[0] + m[1] * o[1] + m[2] * o[2] < 0 ? -1 : 1, r = m.map((v, c) => v * s * .3 + o[c]), L = Math.hypot(...r); r.forEach((v, c) => { a.nor[k * 4 + c] = v / L * 127; }); } }
const kinds = new Map();
export function loadLook(id) { if (!kinds.has(id)) kinds.set(id, make(id)); return kinds.get(id); }
async function make(id) {
  const { meta, a } = await pack(`${id}.bin`), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(a.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(a.sw, 4, true)); g.setIndex(new THREE.BufferAttribute(a.ix, 1));
  for (const [s, n, m] of meta.groups) g.addGroup(s, n, m); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.4); await features(id, g); hair(meta, a);
  const mats = await Promise.all(meta.mats.map(async m => { if (m === 'opacity') { const map = await pic(`${id}_opacity.webp`, true); return human(new THREE.MeshStandardMaterial({ map, roughness: .62, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide }), m); } const k = m === 'head' || m === 'equipment' ? m : 'body', [map, n] = await Promise.all([pic(`${id}_${k}.jpg`, true), pic(`${id}_${k}_n.jpg`)]); const q = human(new THREE.MeshStandardMaterial({ map, normalMap: n, roughness: k === 'head' ? .54 : .84 }), k); if (k === 'head') q.normalScale.setScalar(.7); return q; }));
  return { id, meta, g, mats };
}
export function person(look) {
  const bones = look.meta.bones.map(([n, p, x, y, z, a, b, c, d]) => { const o = new THREE.Bone(); o.name = n; o.position.set(x, y, z); o.quaternion.set(a, b, c, d); return o; }), by = {};
  look.meta.bones.forEach(([n, p], i) => { by[n] = bones[i]; if (p >= 0) bones[p].add(bones[i]); });
  const root = new THREE.Group(), m = new THREE.SkinnedMesh(look.g, look.mats); root.add(bones[0], m); root.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return { root, bones: by, mesh: m, mixer: new THREE.AnimationMixer(root) };
}
/* ---------- somebody's own photo on the face ---------- */
// The photo is projected from the front onto the head's texture. fit says where the face is in the picture: x, y = middle, s = height from chin to hairline (all 0..1, y from the top). In that oval the eyes sit at y - .11 s and the mouth at y + .29 s.
export const FIT = { x: .5, y: .47, s: .54 };
let lab = null;
export function faceMap(r, look, img, fit) {
  const { meta, g, mats } = look, h = meta.mats.indexOf('head'), gr = g.groups.find(q => q.materialIndex === h), F = { ...FIT, ...fit };
  if (!look.nose) { const P = g.attributes.position; let z = -9; for (let i = gr.start; i < gr.start + gr.count; i++) { const k = g.index.getX(i); if (Math.abs(P.getX(k)) < .03 && P.getY(k) > 1.4 && P.getZ(k) > z) { z = P.getZ(k); look.nose = P.getY(k); } } }
  if (!lab) {
    const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { base: { value: null }, photo: { value: null }, fit: { value: new THREE.Vector3() }, asp: { value: 1 }, eye: { value: 0 }, mark: { value: new THREE.Vector2() }, flat_: { value: 0 } },
      vertexShader: 'varying vec2 vU; varying vec3 vP, vN; uniform float flat_; void main() { vU = uv; vP = position; vN = normal; gl_Position = flat_ > .5 ? vec4(position.xy, 0., 1.) : vec4(uv * 2. - 1., 0., 1.); }',
      fragmentShader: `varying vec2 vU; varying vec3 vP, vN; uniform sampler2D base, photo; uniform vec3 fit; uniform vec2 mark; uniform float asp, eye, flat_;
        void main() { vec4 b = texture2D(base, vU); if (flat_ > .5) { gl_FragColor = vec4(b.rgb, 1.); return; }
          vec2 q = vec2(vP.x, vP.y - eye) / .18; vec2 u = vec2(fit.x + q.x * .9 * fit.z / asp, 1. - (fit.y + fit.z * (-.11 + .4 * (mark.x - q.y) / (mark.x - mark.y)))); float d = length(q / vec2(.40, .53)), m = (1. - smoothstep(.74, 1., d)) * smoothstep(.12, .42, normalize(vN).z);
          vec3 p = texture2D(photo, u).rgb, soft = textureLod(photo, u, 4.5).rgb, skin = textureLod(base, vU, 4.5).rgb; vec3 k = clamp(skin / max(soft, vec3(.02)), .35, 2.6); p *= mix(vec3(1.), k, smoothstep(.25, .95, d) * .85);
          gl_FragColor = vec4(mix(b.rgb, p, m), 1.); }` });
    lab = { mat, scene: new THREE.Scene(), cam: new THREE.Camera(), quad: new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), head: new THREE.Mesh(new THREE.BufferGeometry(), mat) }; lab.quad.frustumCulled = lab.head.frustumCulled = false; lab.scene.add(lab.quad, lab.head);
  }
  const hg = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) hg.setAttribute(k, g.attributes[k]); hg.setIndex(g.index); hg.setDrawRange(gr.start, gr.count); lab.head.geometry = hg;
  const ph = new THREE.Texture(img); ph.colorSpace = THREE.SRGBColorSpace; ph.generateMipmaps = true; ph.minFilter = THREE.LinearMipmapLinearFilter; ph.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }), U = lab.mat.uniforms;
  U.base.value = mats[h].map; U.photo.value = ph; U.fit.value.set(F.x, F.y, F.s); U.asp.value = (img.naturalWidth || img.width) / (img.naturalHeight || img.height); U.eye.value = look.nose + .007; look.id.includes('Female') ? U.mark.value.set(.12, -.22) : U.mark.value.set(.18, -.25); const old = r.getRenderTarget(), auto = r.autoClear; r.setRenderTarget(rt); r.autoClear = false;
  for (const f of [1, 0]) { U.flat_.value = f; lab.quad.visible = !!f; lab.head.visible = !f; r.render(lab.scene, lab.cam); } r.setRenderTarget(old); r.autoClear = auto; ph.dispose(); lab.head.geometry = new THREE.BufferGeometry(); return rt;
}
// Give a figure its own head texture, or the standard one again when rt is null.
export function dress(av, look, rt) { const m = av.mesh, h = look.meta.mats.indexOf('head'); if (av.own) { av.own.mat.dispose(); av.own.rt.dispose(); av.own = null; } if (!rt) { m.material = look.mats; return; } const mat = human(look.mats[h].clone(), 'head'); mat.map = rt.texture; mat.normalScale.setScalar(.45); m.material = look.mats.map((q, i) => i === h ? mat : q); av.own = { mat, rt }; }
