// Hands at work: ten fingers on the keys, or the right hand on the mouse. Every hand is laid out from the skeleton itself, so that it fits all figures.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), Z = V(0, 0, 1), X = V(1, 0, 0), R = Math.PI / 180;
// How far each joint is bent (degrees, on top of the open hand): knuckle, middle, tip; thumb first.
const KEYS = [[2, 8, 6], [18, 30, 16], [16, 34, 16], [16, 34, 16], [8, 28, 14]], MOUSE = [[-14, 2, 4], [2, 14, 10], [0, 14, 10], [4, 20, 14], [2, 22, 16]];
const kits = new Map();
// The fingers of one figure: resting turn of every joint, and where the tips are when the hand is bent like that.
function kit(meta, id) {
  if (kits.has(id)) return kits.get(id); const by = {}; for (const [n, , x, y, z, a, b, c, d] of meta.bones) by[n] = { p: V(x, y, z), q: new THREE.Quaternion(a, b, c, d) }; const out = {};
  for (const s of 'LR') {
    const f = [0, 1, 2, 3, 4].map(k => ['', '1', '2'].map(e => by[`Bip01_${s}_Finger${k}${e}`])), tip = (P, k) => { const p = V(), q = Q(); f[k].forEach((j, i) => { p.add(j.p.clone().applyQuaternion(q)); q.multiply(j.q).multiply(Q().setFromAxisAngle(Z, P[k][i] * R)); }); return p.add(V(.02).applyQuaternion(q)); };
    out[s] = { f, hand: by[`Bip01_${s}_Hand`].q, tips: [KEYS, MOUSE].map(P => [0, 1, 2, 3, 4].map(k => tip(P, k))), knuckle: f[2][0].p };
  } kits.set(id, out); return out;
}
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, soft = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// What a person does at second t: how much the right hand is at the mouse, which finger goes down and how deep.
export function work(t, o) {
  const T = 13 + (o % 3), u = ((t + o * 5) % T) / T * T, on = 7.5 + (o % 1.7), mouse = soft((u - on) / .7) * (1 - soft((u - (T - .75)) / .7)), out = { mouse, at: (u - on) - .7, press: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], lean: [0, 0] };
  const RATE = 6.2, b = t * RATE + o * 3, n = Math.floor(b), pause = hash(Math.floor(n / 11) + o) < .24;
  for (const m of [n - 1, n]) { const h = hash(m + o * 7), side = h < .5 ? 0 : 1, k = 1 + Math.floor(hash(m * 3.3 + o) * 4), x = (b - m) / 1.25, d = x > 0 && x < 1 ? Math.sin(x * Math.PI) ** 1.5 : 0, thumb = hash(m * 5.1) < .16; if (!pause && (side === 0 ? mouse < .02 || hash(m) < .12 : mouse < .02)) { out.press[side][thumb ? 0 : k] = Math.max(out.press[side][thumb ? 0 : k], d); } }
  for (const s of [0, 1]) out.lean[s] = Math.sin(t * 1.35 + o + s * 2.1) * .55 + Math.sin(t * 2.9 + o * 2 + s) * .45;
  if (mouse > .98) { const c = (t * .9 + o) % 1; out.click = c < .16 ? Math.sin(c / .16 * Math.PI) : 0; } else out.click = 0; return out;
}
const m4 = new THREE.Matrix4(), ax = V(), ay = V(), az = V(), qa = Q(), qb = Q(), qc = Q(), qd = Q(), v1 = V(), v2 = V();
// The turn of a hand whose fingers point to (yaw, pitch) and whose palm looks down; roll lifts the thumb side.
function flat(ry, yaw, pitch, roll, q) { ax.set(Math.sin(ry + yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(ry + yaw) * Math.cos(pitch)); az.set(0, 1, 0).cross(ax).normalize(); ay.crossVectors(az, ax); m4.makeBasis(ax, ay, az); return q.setFromRotationMatrix(m4).multiply(qd.setFromAxisAngle(X, roll)); }
/* a: the actor; reach: the arm solver; keep: 0..1; desk: { d, y, kx, half, mx, md } in the person's own directions, measured in metres. */
export function atDesk(a, look, reach, keep, desk, t) {
  const B = a.av.bones, K = kit(look.meta, look.id), W = work(t, a.o), G = a.group, ry = G.rotation.y, sx = Math.cos(ry), sz = -Math.sin(ry), fx = Math.sin(ry), fz = Math.cos(ry), at = (x, y, z, v) => v.set(G.position.x + sx * x + fx * z, G.position.y + y, G.position.z + sz * x + fz * z), S = G.scale.x;
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', i = s > 0 ? 0 : 1, H = K[n], up = B[`Bip01_${n}_UpperArm`], fo = B[`Bip01_${n}_Forearm`], ha = B[`Bip01_${n}_Hand`], u0 = up.quaternion.clone(), f0 = fo.quaternion.clone(), h0 = ha.quaternion.clone(), m = s < 0 && desk.mx != null ? W.mouse : 0, pr = W.press[i], down = Math.max(...pr);
    // on the keys: the middle finger over the home row
    const L = W.lean[i]; flat(ry, s * -.16 + L * .03, .2 - down * .03, s * -.1, qa); v1.copy(H.tips[0][2]).multiplyScalar(S).applyQuaternion(qa); at(desk.kx + s * desk.half + L * .012, desk.y + .025 - down * .003, desk.d + Math.sin(t * .9 + a.o + s) * .006, v2).sub(v1);
    if (m > 0) { const wob = m * Math.sin(t * 2.1 + a.o) * .008; flat(ry, .1 + wob * 2, .16, .06, qb); v1.copy(H.knuckle).multiplyScalar(S).applyQuaternion(qb); const p = at(desk.mx, desk.y + .058, desk.md - .006, V()).sub(v1); v2.lerp(p, m); v2.y += Math.sin(m * Math.PI) * .035; qa.slerp(qb, m); }
    const pole = V(sx * s * .62 - fx * .45, -1, sz * s * .62 - fz * .45).normalize(); reach(up, fo, ha, v2, pole);
    // the forearm turns with the hand, so that the wrist does not wring
    fo.getWorldQuaternion(qc); qb.copy(qc).invert().multiply(qa).multiply(qd.copy(H.hand).invert()); let w = 2 * Math.atan2(qb.x, qb.w); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI; fo.quaternion.multiply(qd.setFromAxisAngle(X, w * .72)); fo.updateWorldMatrix(false, false); fo.getWorldQuaternion(qc); ha.quaternion.copy(qc.invert().multiply(qa));
    if (keep < .98) { up.quaternion.copy(u0.slerp(up.quaternion, keep)); fo.quaternion.copy(f0.slerp(fo.quaternion, keep)); ha.quaternion.copy(h0.slerp(ha.quaternion, keep)); }
    for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) { const b = B[`Bip01_${n}_Finger${k}${j || ''}`], idle = Math.sin(t * 1.7 + k * 1.3 + a.o + s) * 1.5, p = pr[k] * (1 - m), c = KEYS[k][j] + (MOUSE[k][j] - KEYS[k][j]) * m + idle + (j ? p * 5 : p * (k ? 13 : 8) - (p ? 0 : down * 4 * (1 - m))) + (k === 1 && m ? W.click * [7, 5, 3][j] : 0); qa.copy(H.f[k][j].q).multiply(qd.setFromAxisAngle(Z, c * R)); keep < .98 ? b.quaternion.slerp(qa, keep) : b.quaternion.copy(qa); }
  }
}
export const HANDS = ['L', 'R'].flatMap(n => ['UpperArm', 'Forearm', 'Hand', ...[0, 1, 2, 3, 4].flatMap(k => [`Finger${k}`, `Finger${k}1`, `Finger${k}2`])].map(b => `Bip01_${n}_${b}`));
