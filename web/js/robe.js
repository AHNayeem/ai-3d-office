// Prayer clothes for women: a wide robe to the floor and a long veil, worn over their own clothes and moving with the same skeleton.
import * as THREE from 'three';
import { hooks } from './kit.js';
const COLORS = [0x23262d, 0x2f3a4d, 0x4b3b46, 0x3d4a44, 0x5a4a3f, 0x39424c];
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const made = new Map(), cloth = COLORS.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, side: THREE.DoubleSide }));

// Everything is measured on the figure itself, standing as it was modelled.
function sew(look, bones, inverses) {
  const g = look.g, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, names = look.meta.bones.map(q => q[0]), at = Object.fromEntries(names.map((n, i) => [n.replace('Bip01_', ''), i])), where = names.map((_, i) => new THREE.Vector3().setFromMatrixPosition(inverses[i].clone().invert()));
  const w = n => where[at[n]], J = { neck: w('Neck'), head: w('Head') }, arm = i => /Arm|arm|Hand|Finger/.test(names[i]), top = i => { let b = 0, v = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > v) { v = sw.getComponent(i, k); b = si.getComponent(i, k); } return b; }, tops = Array.from({ length: P.count }, (_, i) => top(i));
  const headG = g.groups.filter(q => look.meta.mats[q.materialIndex] === 'head'), H = { x: 0, y0: 9, y1: 0, zf: -9, zb: 9 }, seen = new Set(); for (const q of headG) for (let i = q.start; i < q.start + q.count; i++) seen.add(g.index.getX(i));
  for (const i of seen) if (P.getY(i) > J.head.y + .02) { H.y1 = Math.max(H.y1, P.getY(i)); if (Math.abs(P.getX(i)) < .02) { H.zf = Math.max(H.zf, P.getZ(i)); } H.zb = Math.min(H.zb, P.getZ(i)); H.x = Math.max(H.x, Math.abs(P.getX(i))); }
  // the tip of the nose is the furthest point of the face; the eyes lie just above it
  let nose = J.head.y + .06, z = -9; for (const i of seen) if (Math.abs(P.getX(i)) < .02 && P.getY(i) > J.head.y && P.getZ(i) > z) { z = P.getZ(i); nose = P.getY(i); }
  const F = { y: nose - .002, rx: .064, ry: .08 }, inFace = (x, y, z, k = 1) => z > H.zf - .13 && (x / (F.rx * k)) ** 2 + ((y - F.y) / (F.ry * k)) ** 2 < 1;
  // What stays visible of the person: the face, the hands and the feet.
  const keep = [], bare = new THREE.BufferGeometry(); for (const k in g.attributes) bare.setAttribute(k, g.attributes[k]);
  for (const q of g.groups) { const m = look.meta.mats[q.materialIndex], s = keep.length; if (m !== 'opacity') for (let i = q.start; i < q.start + q.count; i += 3) { const t = [0, 1, 2].map(k => g.index.getX(i + k)), ok = m === 'body' ? t.every(k => /Hand|Finger|Foot|Toe/.test(names[tops[k]])) : t.every(k => inFace(P.getX(k), P.getY(k), P.getZ(k), 1.6)); if (ok) keep.push(...t); } if (keep.length > s) bare.addGroup(s, keep.length - s, q.materialIndex); }
  bare.setIndex(keep); bare.boundingSphere = g.boundingSphere;

  const p = [], ix = [], bi = [], bw = [];
  const put = (x, y, z, l) => { p.push(x, y, z); l = l.filter(q => q[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4); const n = l.reduce((s, q) => s + q[1], 0); for (let k = 0; k < 4; k++) { bi.push(l[k] ? at[l[k][0]] : 0); bw.push(l[k] ? l[k][1] / n : 0); } };
  const tube = (rows, seg, make) => { const o = p.length / 3; for (let j = 0; j < rows; j++) for (let i = 0; i <= seg; i++) make(j / (rows - 1), i / seg * Math.PI * 2); for (let j = 0; j < rows - 1; j++) for (let i = 0; i < seg; i++) { const a = o + j * (seg + 1) + i, b = a + seg + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } };
  // the width of the body at a height, without the arms
  const R = [], hipY = w('Pelvis').y, knee = w('L_Calf').y, sp = w('Spine').y, sp1 = w('Spine1').y, sp2 = w('Spine2').y; for (let y = 0; y < 1.6; y += .04) { let x = .05, f = -.2, b = .2, n = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - y) < .035 && !arm(tops[i])) { x = Math.max(x, Math.abs(P.getX(i))); f = Math.max(f, P.getZ(i)); b = Math.min(b, P.getZ(i)); n++; } R.push(n ? [x, f, b] : R[R.length - 1] || [.1, .1, -.1]); }
  const wide = y => { const q = Math.min(R.length - 1.001, Math.max(0, y / .04)), i = Math.floor(q), t = q - i; return R[i].map((v, k) => v + (R[i + 1][k] - v) * t); }, neckY = J.neck.y, shX = Math.abs(w('L_UpperArm').x);
  const trunk = (x, y) => { const legs = ss(hipY + .06, hipY - .3, y), l = ss(-.2, .2, x), calf = ss(knee + .16, knee - .16, y), up = 1 - legs, a = ss(hipY + .02, sp + .06, y), b = ss(sp + .04, sp1 + .05, y), c = ss(sp1 + .04, sp2 + .05, y); return [['Pelvis', up * (1 - a)], ['Spine', up * a * (1 - b)], ['Spine1', up * a * b * (1 - c)], ['Spine2', up * a * b * c], ['L_Thigh', legs * l * (1 - calf)], ['R_Thigh', legs * (1 - l) * (1 - calf)], ['L_Calf', legs * l * calf], ['R_Calf', legs * (1 - l) * calf]]; };
  // Loose cloth hangs from the widest places, so only chest and hips are measured, and it falls straight and a little wider to the floor.
  const most = (a, b) => { const m = [0, -1, 1]; for (let y = a; y <= b; y += .04) { const q = wide(y); m[0] = Math.max(m[0], q[0]); m[1] = Math.max(m[1], q[1]); m[2] = Math.min(m[2], q[2]); } return m; }, hip = most(hipY - .06, hipY + .1), bust = most(sp1 + .04, sp2 + .12), feet = most(.04, .1), mix = (a, b, t) => a + (b - a) * t;
  const body = y => { const k = ss(hipY, sp2, y), low = 1 - Math.min(1, y / hipY), m = [0, 1, 2].map(i => mix(hip[i], Math[i === 2 ? 'max' : 'min'](bust[i], i ? bust[i] : shX + .02), k)), up = ss(neckY - .1, neckY + .03, y), fz = (feet[1] + feet[2]) / 2; let rx = mix(m[0] + .03, Math.max(.27, feet[0] + .07), low), rz = mix((m[1] - m[2]) / 2 + .035, .23, low), cz = mix((m[1] + m[2]) / 2, fz, low); rx = mix(rx, .07, up); rz = mix(rz, .07, up); cz = mix(cz, J.neck.z, up); return [rx, rz, cz, low]; };
  tube(48, 48, (t, a) => { const y = .02 + (neckY + .01) * t, [rx, rz, cz, low] = body(y), s = Math.sin(a), c = Math.cos(a), fold = 1 + low * .05 * Math.sin(a * 9 + Math.sin(a * 2)); put(rx * s * fold, y, cz + rz * c * fold, trunk(rx * s, y)); });
  // sleeves, wider towards the hand
  for (const n of ['L', 'R']) { const A = w(n + '_UpperArm'), B = w(n + '_Forearm'), C = w(n + '_Hand'), d1 = A.distanceTo(B), d2 = B.distanceTo(C), all = d1 + d2, dir = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Vector3(); tube(18, 18, (t, a) => { const s = .03 + (all - .02) * t, k = ss(d1 - .07, d1 + .07, s); if (s < d1) c.copy(A).lerp(B, s / d1); else c.copy(B).lerp(C, (s - d1) / d2); dir.copy(B).sub(A).normalize().lerp(v.copy(C).sub(B).normalize(), k).normalize(); u.set(0, 0, 1).addScaledVector(dir, -dir.z).normalize(); v.crossVectors(dir, u); const r = .045 + .018 * ss(.03, .12, s) + .02 * ss(d1, all, s), sh = 1 - ss(0, .12, s); c.addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r); put(c.x, c.y, c.z, [['Spine2', sh * .6], [n + '_UpperArm', (1 - k) * (1 - sh * .6)], [n + '_Forearm', k]]); }); }
  const robeEnd = ix.length;
  // the veil: close around the head, then over shoulders and chest
  const end = sp + .06, crown = H.y1 + .022, hc = (H.zf + H.zb) / 2, hz = (H.zf - H.zb) / 2, chin = F.y - F.ry, vx = H.x + .016;
  tube(46, 48, (t, a) => {
    const s = Math.sin(a), c = Math.cos(a); let y, rx, rz, cz; if (t < .3) { const q = t / .3 * Math.PI / 2; y = crown - (crown - F.y - .02) * (1 - Math.cos(q)); rx = vx * Math.sin(q); rz = (hz + .016) * Math.sin(q); cz = hc; }
    else { const q = (t - .3) / .7; y = F.y + .02 + (end - F.y - .02) * q; const [, bz, bc] = body(Math.min(y, neckY - .1)), k = ss(F.y - .03, neckY - .05, y), sh = shX + .1, d = ss(neckY + .07, neckY - .1, y) ** .7; rx = vx + (sh + .07 * ss(neckY - .1, end, y) - vx) * d - .035 * Math.sin(Math.PI * ss(F.y, neckY - .03, y)) * (1 - d); cz = mix(hc, bc, k); rz = mix(hz + .016, bz + .035 + .05 * ss(neckY - .1, end, y), k); }
    const low = ss(neckY, end, y), fold = 1 + low * .03 * Math.sin(a * 7 + 1), hd = ss(neckY - .02, chin + .01, y), nk = (1 - hd) * ss(neckY - .1, neckY, y), out = Math.abs(rx * s) > .1 ? ss(.1, shX + .06, Math.abs(rx * s)) * .3 * (1 - hd - nk) * ss(neckY + .02, neckY - .1, y) : 0;
    let yy = y - low * .05 * Math.max(0, c) ; put(rx * s * fold, yy, cz + rz * c * fold, [['Head', hd], ['Neck', nk], [s > 0 === w('L_UpperArm').x > 0 ? 'L_UpperArm' : 'R_UpperArm', out], ['Spine2', (1 - hd - nk - out) * (1 - low * .75)], ['Spine1', (1 - hd - nk - out) * low * .75]]);
  });
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bi, 4)); o.setAttribute('skinWeight', new THREE.Float32BufferAttribute(bw, 4)); o.setIndex(ix); o.computeVertexNormals(); o.addGroup(0, robeEnd, 0); o.addGroup(robeEnd, ix.length - robeEnd, 1); o.boundingSphere = g.boundingSphere;
  return { bare, robe: o, face: new THREE.Vector4(F.y, F.rx, F.ry, H.zf - .1) };
}
// The veil has an opening for the face, cut smoothly in the shader.
const veils = new Map();
function veil(look, n, f) { const k = look.id + n; if (!veils.has(k)) { const m = cloth[n].clone(); m.color.lerp(new THREE.Color(0xffffff), .07); m.onBeforeCompile = s => { hooks.lit(s); s.uniforms.face = { value: f }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec4 face;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vRest.z > face.w && length(vec2(vRest.x / face.y, (vRest.y - face.x) / face.z)) < 1.) discard;'); }; m.customProgramCacheKey = () => 'veil'; veils.set(k, m); } return veils.get(k); }

// Put the prayer clothes on a figure or take them off again.
export function wrap(av, look, on, n = 0) {
  if (!!av.robe === !!on) return; if (!on) { av.robe.removeFromParent(); av.robe = null; av.mesh.geometry = look.g; return; }
  n %= COLORS.length; if (!made.has(look.id)) made.set(look.id, sew(look, av.mesh.skeleton.bones, av.mesh.skeleton.boneInverses)); const s = made.get(look.id), m = new THREE.SkinnedMesh(s.robe, [cloth[n], veil(look, n, s.face)]);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.bind(av.mesh.skeleton, av.mesh.bindMatrix); av.mesh.parent.add(m); av.mesh.geometry = s.bare; av.robe = m;
}
