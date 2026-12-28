// People (motion-captured avatars) and robots (posed in code), walking on the office grid.
import * as THREE from 'three';
import { M, Batch } from './kit.js';
import { findPath, seats, STREET, DOOR, FH, LIFT } from './plan.js';
import { person } from './avatars.js';

/* ---------- skeleton ---------- */
const JOINTS = { hips: [null, 0, .92, 0], chest: ['hips', 0, 1.1, 0], head: ['chest', 0, 1.49, 0], shL: ['chest', .2, 1.405, 0], elL: ['shL', .215, 1.13, 0], haL: ['elL', .22, .88, 0], shR: ['chest', -.2, 1.405, 0], elR: ['shR', -.215, 1.13, 0], haR: ['elR', -.22, .88, 0], hpL: ['hips', .095, .9, 0], knL: ['hpL', .1, .49, 0], ftL: ['knL', .1, .08, 0], hpR: ['hips', -.095, .9, 0], knR: ['hpR', -.1, .49, 0], ftR: ['knR', -.1, .08, 0] };
const NAMES = Object.keys(JOINTS), B = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- sculpting ---------- */
class Sculpt {
  constructor() { this.p = []; this.n = []; this.c = []; this.si = []; this.sw = []; this.ix = []; }
  add(g, color, weight) {
    const p = g.attributes.position, n = g.attributes.normal, base = this.p.length / 3, col = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); this.p.push(x, y, z); this.n.push(n.getX(i), n.getY(i), n.getZ(i));
      col.set(typeof color === 'function' ? color(x, y, z) : color); this.c.push(col.r, col.g, col.b);
      const w = typeof weight === 'string' ? [[weight, 1]] : weight(x, y, z).filter(q => q[1] > 0); for (let k = 0; k < 4; k++) { this.si.push(w[k] ? B[w[k][0]] : 0); this.sw.push(w[k] ? w[k][1] : 0); }
    }
    const ix = g.index ? g.index.array : [...Array(p.count).keys()]; for (const i of ix) this.ix.push(base + i); return this;
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.ix); return g; }
}
// Smooth body through cross-sections [y, rx, rz, cx, cz], bottom to top.
function loft(sec, { seg = 22, rows = 4, pow = 2, warp } = {}) {
  const S = sec.map(s => [s[0], s[1], s[2], s[3] || 0, s[4] || 0]), R = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < rows; k++) { const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], d = S[Math.min(S.length - 1, i + 2)]; R.push(b.map((_, j) => { const v = cr(a[j], b[j], c[j], d[j], k / rows); return j === 1 || j === 2 ? Math.max(.002, v) : v; })); }
  R.push(S[S.length - 1]);
  const p = [], ix = [], e = 2 / pow, f = v => Math.sign(v) * Math.abs(v) ** e;
  for (const r of R) for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; const q = [r[3] + r[1] * f(Math.sin(a)), r[0], r[4] + r[2] * f(Math.cos(a))]; if (warp) warp(q); p.push(...q); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; ix.push(a, b, a + seg, b, b + seg, a + seg); }
  for (const [row, flip] of [[0, 1], [R.length - 1, 0]]) { const r = R[row], c = p.length / 3, q = [r[3], r[0], r[4]]; if (warp) warp(q); p.push(...q); for (let i = 0; i < seg; i++) { const a = row * seg + i, b = row * seg + (i + 1) % seg; flip ? ix.push(c, b, a) : ix.push(c, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const orb = (x, y, z, rx, ry, rz, seg = 14) => new THREE.SphereGeometry(1, seg, Math.round(seg * .7)).scale(rx, ry, rz).translate(x, y, z);
const side = s => s > 0 ? 'L' : 'R';
const armW = s => (x, y) => { const k = side(s), e = ss(1.18, 1.08, y), h = ss(.9, .86, y), t = ss(1.36, 1.47, y) * .5; return [['sh' + k, (1 - e) * (1 - t)], ['chest', (1 - e) * t], ['el' + k, e * (1 - h)], ['ha' + k, h]]; };
const legW = s => (x, y) => { const k = side(s), e = ss(.55, .43, y), h = ss(.1, .06, y), t = ss(.84, .97, y); return [['hp' + k, (1 - e) * (1 - t)], ['hips', (1 - e) * t], ['kn' + k, e * (1 - h)], ['ft' + k, h]]; };
const trunkW = (x, y) => { const t = ss(1, 1.17, y); return [['hips', 1 - t], ['chest', t]]; };

/* ---------- robots ---------- */
// style: classic, round, box or crest; shellC is the colour of the body.
function robot(tint, style, shellC) {
  const s = new Sculpt(), W = shellC || '#f2f5f5', G = '#23292e';
  for (const k of [1, -1]) {
    const q = side(k);
    s.add(loft([[.1, .036, .04, k * .1], [.14, .05, .056, k * .1, -.004], [.3, .06, .068, k * .1, -.012], [.43, .054, .06, k * .1]], { pow: 2.6 }), W, 'kn' + q).add(orb(k * .1, .49, 0, .052, .056, .056), G, 'kn' + q);
    s.add(loft([[.54, .057, .062, k * .1], [.6, .068, .075, k * .099], [.76, .078, .088, k * .096], [.85, .062, .07, k * .095]], { pow: 2.6 }), W, 'hp' + q).add(orb(k * .095, .88, 0, .06, .06, .066), G, 'hp' + q);
    s.add(loft([[0, .05, .12, k * .1, .035], [.03, .055, .128, k * .1, .036], [.075, .045, .085, k * .1, .012], [.1, .034, .04, k * .1]], { seg: 18, rows: 3, pow: 3 }), G, 'ft' + q);
    s.add(orb(k * .208, 1.4, 0, .062, .062, .062), G, 'sh' + q).add(loft([[1.17, .036, .038, k * .215], [1.21, .046, .05, k * .213], [1.33, .052, .056, k * .209], [1.385, .042, .046, k * .207]], { rows: 3, seg: 16, pow: 2.6 }), W, 'sh' + q).add(orb(k * .215, 1.13, 0, .04, .042, .042), G, 'el' + q);
    s.add(loft([[.9, .031, .033, k * .22], [.95, .039, .042, k * .22], [1.05, .042, .046, k * .218], [1.095, .033, .036, k * .216]], { rows: 3, seg: 16, pow: 2.6 }), W, 'el' + q).add(loft([[.74, .01, .022, k * .222, .01], [.8, .02, .042, k * .222, .008], [.87, .024, .032, k * .22]], { seg: 12, rows: 3 }), G, 'ha' + q).add(orb(k * .208, .82, .046, .012, .034, .013, 8), G, 'ha' + q);
  }
  s.add(loft([[.84, .1, .08], [.9, .145, .105], [.97, .13, .095]], { seg: 28, pow: 2.8 }), W, 'hips').add(loft([[.95, .1, .08], [1.13, .1, .08]], { seg: 20 }), G, trunkW);
  s.add(loft([[1.1, .115, .09], [1.16, .15, .112], [1.3, .19, .13], [1.4, .176, .118], [1.45, .1, .075], [1.465, .06, .05]], { seg: 36, rows: 5, pow: 2.7 }), (x, y, z) => z > .06 && Math.abs(x) < .055 && y > 1.24 && y < 1.33 ? tint : W, 'chest');
  s.add(loft([[1.44, .043, .043], [1.55, .04, .04]], { rows: 2, seg: 16 }), G, 'head');
  if (style === 'round') {
    s.add(orb(0, 1.652, 0, .128, .124, .12, 30), W, 'head').add(orb(0, 1.648, .046, .1, .076, .086, 26), '#0a1216', 'head').add(loft([[1.765, .006, .006], [1.83, .005, .005]], { rows: 1, seg: 8 }), G, 'head').add(orb(0, 1.842, 0, .018, .018, .018, 12), tint, 'head');
    for (const k of [1, -1]) s.add(orb(k * .127, 1.65, 0, .02, .044, .044, 16), tint, 'head'); return s.geometry();
  }
  if (style === 'box') {
    s.add(loft([[1.53, .09, .08], [1.55, .112, .098], [1.74, .112, .098], [1.76, .092, .08]], { seg: 32, rows: 3, pow: 6 }), W, 'head').add(loft([[1.568, .09, .076, 0, .032], [1.58, .096, .08, 0, .032], [1.71, .096, .08, 0, .032], [1.722, .09, .076, 0, .032]], { seg: 28, rows: 2, pow: 7 }), '#0a1216', 'head');
    for (const k of [1, -1]) s.add(loft([[1.6, .012, .034, k * .118], [1.69, .012, .034, k * .118]], { seg: 12, rows: 2, pow: 5 }), tint, 'head'); return s.geometry();
  }
  if (style === 'crest') { s.add(orb(0, 1.768, -.012, .016, .05, .098, 16), tint, 'head'); for (const k of [1, -1]) s.add(orb(k * .208, 1.432, 0, .058, .036, .058), tint, 'sh' + side(k)); }
  s.add(loft([[1.52, .05, .06], [1.545, .08, .088], [1.63, .102, .108], [1.72, .092, .098], [1.765, .055, .06], [1.778, .012, .014]], { seg: 32, rows: 5, pow: 2.5 }), W, 'head').add(orb(0, 1.638, .034, .087, .062, .085, 24), '#0a1216', 'head');
  for (const k of [1, -1]) s.add(orb(k * .103, 1.635, 0, .016, .036, .036, 14), tint, 'head');
  return s.geometry();
}
const coat = (hex, k) => { const m = M[k + hex] ||= new THREE.MeshStandardMaterial({ color: hex, roughness: .4 }); m.userData.tile = 0; return m; };
function cartBot(tint, shellC) { // delivery robot with trays
  const b = new Batch(), p = b.at(), m = coat(tint, 'tint'), W = shellC ? coat(shellC, 'coat') : M.white;
  p.box(W, .46, .24, .5, 0, .05, 0, { r: .09 }); p.box(m, .47, .03, .51, 0, .13, 0, { r: .012 }); for (const s of [-1, 1]) p.cyl(M.dark, .06, .06, .06, s * .19, .0, 0, { rz: Math.PI / 2 });
  for (const s of [-1, 1]) p.box(W, .035, .86, .06, s * .2, .27, -.14, { r: .012 }); for (const y of [.42, .68, .94]) { p.box(W, .43, .025, .42, 0, y, .02, { r: .01 }); p.box(M.dark, .38, .006, .36, 0, y + .025, .02); }
  p.box(M.coral, .15, .1, .15, .1, .45, .04, { r: .01 }); p.box(W, .38, .26, .1, 0, 1.13, -.1, { r: .045 }); p.box(M.dark, .32, .19, .02, 0, 1.165, -.055, { r: .02 });
  for (const s of [-1, 1]) p.box(M.glow, .05, .075, .01, s * .07, 1.225, -.042, { r: .02 }); return b.build(new THREE.Group());
}
function cleaner(tint, shellC) { // floor-cleaning robot with a spinning brush
  const W = shellC ? coat(shellC, 'coat') : M.white, g = new THREE.Group(), b = new Batch(), p = b.at(); if (tint) p.cyl(coat(tint, 'tint'), .268, .268, .018, 0, .205, 0, { n: 40 }); p.cyl(W, .27, .3, .16, 0, .05, 0, { n: 40 }); p.cyl(M.dark, .305, .305, .05, 0, .04, 0, { n: 40 }); p.cyl(W, .2, .26, .2, 0, .21, 0, { n: 40 }); p.cyl(M.dark, .205, .205, .02, 0, .41, 0, { n: 40 }); p.box(M.dark, .24, .1, .03, 0, .25, .215, { r: .02, rx: -.28 }); for (const s of [-1, 1]) p.box(M.glow, .035, .045, .01, s * .05, .28, .228, { r: .01, rx: -.28 }); b.build(g);
  const br = new Batch(), q = br.at(); for (let i = 0; i < 10; i++) q.box(M.coral, .03, .025, .2, Math.sin(i * .628) * .2, .008, Math.cos(i * .628) * .2, { ry: i * .628 }); g.userData.brush = br.build(new THREE.Group()); g.userData.brush.position.z = .16; g.add(g.userData.brush); return g;
}

/* ---------- things people carry ---------- */
export function cupMesh() { const b = new Batch(), p = b.at(); p.cyl(M.white, .075, .055, .012, 0, 0, 0); p.cyl(M.white, .04, .03, .07, 0, .012, 0); p.cyl(M.walnut, .035, .035, .004, 0, .072, 0); p.box(M.white, .012, .035, .03, .045, .03, 0); p.box(M.pastry, .06, .02, .035, -.02, .012, .062, { r: .008 }); return b.build(new THREE.Group()); }
export function plateMesh() { const b = new Batch(), p = b.at(); p.cyl(M.white, .13, .09, .016, 0, 0, 0, { n: 30 }); p.cyl(M.paper, .06, .075, .03, -.03, .014, 0); p.box(M.pastry, .06, .03, .05, .055, .014, .02, { r: .012 }); p.box(M.leaf, .05, .02, .04, .04, .014, -.045, { r: .008 }); p.cyl(M.glass, .032, .028, .1, .19, 0, -.07); return b.build(new THREE.Group()); }
function trayMesh() { const b = new Batch(), p = b.at(); p.box(M.walnut, .46, .018, .32, 0, 0, 0, { r: .008 }); for (const s of [-1, 1]) p.box(M.walnut, .46, .03, .012, 0, .005, s * .155); const g = b.build(new THREE.Group()); g.userData.cups = [0, 1, 2, 3].map(i => { const c = cupMesh(); c.position.set((i % 2 ? .11 : -.11), .02, i > 1 ? .07 : -.07); g.add(c); return c; }); return g; }

/* ---------- reaching: bend one arm so the hand meets a point ---------- */
const V = () => new THREE.Vector3(), va = V(), vb = V(), vc = V(), vd = V(), ve = V(), vp = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const turn = (bone, from, to) => { q1.setFromUnitVectors(from.normalize(), to.normalize()); bone.getWorldQuaternion(q2); q1.multiply(q2); bone.parent.getWorldQuaternion(q2).invert(); bone.quaternion.copy(q2.multiply(q1)); bone.updateWorldMatrix(false, true); };
function reach(up, fore, hand, target, pole) {
  up.getWorldPosition(va); fore.getWorldPosition(vb); hand.getWorldPosition(vc); const l1 = va.distanceTo(vb), l2 = vb.distanceTo(vc); vd.copy(target).sub(va); const d = Math.min(l1 + l2 - .005, Math.max(.08, vd.length())); vd.normalize();
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)); ve.copy(pole).addScaledVector(vd, -pole.dot(vd)).normalize(); vp.copy(va).addScaledVector(vd, l1 * c).addScaledVector(ve, l1 * s);
  turn(up, vb.clone().sub(va), vp.clone().sub(va)); fore.getWorldPosition(vb); hand.getWorldPosition(vc); turn(fore, vc.clone().sub(vb), va.clone().addScaledVector(vd, d).sub(vb));
}

// Speaking: arms, hands and fingers of the recorded talking movement, laid over whatever the body is doing, so that people explain with their hands while they sit as well.
const ARMS = ['L', 'R'].flatMap(n => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', ...[0, 1, 2, 3, 4].flatMap(k => [`Finger${k}`, `Finger${k}1`, `Finger${k}2`])].map(b => `Bip01_${n}_${b}`)), WORDS = ['gestic_talk_neutral_01', 'gestic_talk_neutral_02'], heads = new WeakMap(), YUP = new THREE.Vector3(0, 1, 0);
const tracks = c => { let l = heads.get(c); if (!l) { l = [...ARMS, 'Bip01_Head'].map(b => [b, c.tracks.find(t => t.name === b + '.quaternion')?.createInterpolant()]).filter(q => q[1]); heads.set(c, l); } return l; };

// One round of prayer: seconds, how far the hips drop and move back, how far the back bends, kneeling, head, and where the hands are.
const PRAY = [[13, 0, 0, .04, 0, .22, [.045, 1.07, .2]], [5, .03, -.1, 1.42, 0, .1, [.12, .53, .14]], [3, 0, 0, .02, 0, .1, [.2, .8, .06]], [5, .5, -.02, 1.92, 1, -.35, [.23, .05, .66]], [4, .67, -.2, .1, 1, .2, [.12, .4, .1]], [5, .5, -.02, 1.92, 1, -.35, [.23, .05, .66]]], ROUND = PRAY.reduce((n, p) => n + p[0], 0), lat = new THREE.Vector3();
const tilt = (bone, axis, a) => { q1.setFromAxisAngle(axis, a); bone.getWorldQuaternion(q2); q1.multiply(q2); bone.parent.getWorldQuaternion(q2).invert(); bone.quaternion.copy(q2.multiply(q1)); bone.updateWorldMatrix(false, true); };

/* ---------- actor ---------- */
const shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .05 }), eyeGeo = new THREE.CapsuleGeometry(.011, .02, 4, 10), hit = new THREE.CapsuleGeometry(.38, 1.1, 3, 8), noDraw = new THREE.MeshBasicMaterial({ visible: false });
const POSES = { stand: { hipY: .92, sh: .06, el: -.16, hd: .03 }, greet: { hipY: .92, sh: -.42, el: -1.15, hd: .06 }, talk: { hipY: .92, sh: -.5, el: -1, hd: 0 }, type: { hipY: .545, hip: -1.46, kn: 1.42, sh: -.62, el: -.98, hd: .14, ch: .07 } }; POSES.note = { hipY: .92, sh: -.5, el: -1.12, hd: .2 }; POSES.table = POSES.chair = { ...POSES.type, sh: -.5, el: -.75 };
const CLIP = { stand: ['idle_neutral_01', 'idle_neutral_03'], greet: ['idle_neutral_01'], talk: ['gestic_talk_neutral_01', 'gestic_talk_neutral_02'], type: ['sit_table_breathe_01'], table: ['sit_table_idle_neutral_01', 'sit_chair_breathe_01'], chair: ['sit_chair_idle_neutral_01', 'sit_chair_breathe_01'], phone: ['cell_phone_textmessage'], pray: ['idle_neutral_01'], wave: ['wave_01'], walk: ['walk_neutral_01'] };
export const isSitting = p => p === 'type' || p === 'table' || p === 'chair';

export class Actor {
  // who.look names an avatar; look and clips are the loaded avatar and its motion set.
  constructor(who, look, clips) {
    this.who = who; this.group = new THREE.Group(); this.walk = null; this.phase = Math.random() * 6; this.k = Object.assign({ hip: 0, kn: 0, ch: 0 }, POSES.stand); this.gait = 0; this.pose = 'stand'; this.seat = null; this.o = Math.random() * 9; this.speed = 1.15; this.reachK = 0;
    if (who.body) { this.cart = who.body === 'clean' ? cleaner(who.tint, who.shell) : cartBot(who.tint, who.shell); this.group.add(this.cart); this.speed = who.body === 'clean' ? .9 : 1.15; if (who.body === 'cart') this.cupsOn = [0, 1, 2, 3].map(i => { const c = cupMesh(); c.position.set(i % 2 ? .1 : -.1, .967, i > 1 ? .12 : -.02); c.visible = false; this.cart.add(c); return c; }); }
    else if (look) {
      this.av = person(look); this.group.add(this.av.root); this.clips = clips; this.var = Math.floor(Math.random() * 2); this.speed = (clips.walk_neutral_01.speed || 1.2) * (1.02 + Math.random() * .12); if (who.svc === 'serve') this.speed *= 1.25; this.group.scale.setScalar(.96 + ((who.name || '').length % 5) * .012);
      if (who.svc === 'serve') { this.tray = trayMesh(); this.tray.position.set(0, 1.03, .4); this.tray.visible = false; this.group.add(this.tray); this.cupsOn = this.tray.userData.cups; }
    } else {
      this.bones = {}; const list = []; for (const n of NAMES) { const [pa, x, y, z] = JOINTS[n], b = new THREE.Bone(), o = pa ? JOINTS[pa] : [0, 0, 0, 0]; b.position.set(x - o[1], y - o[2], z - o[3]); if (pa) this.bones[pa].add(b); this.bones[n] = b; list.push(b); }
      const m = new THREE.SkinnedMesh(robot(who.tint, who.style, who.shell), shell); m.add(this.bones.hips); m.bind(new THREE.Skeleton(list)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); for (const s of [1, -1]) { const e = new THREE.Mesh(eyeGeo, M.glow); e.position.set(s * .032, .15, { round: .13, box: .11 }[who.style] || .116); this.bones.head.add(e); } this.group.scale.setScalar(.95); this.speed = 1.1;
      if (who.svc === 'note') { const p = this.pad = new THREE.Group(), q = new THREE.Mesh(new THREE.BoxGeometry(.27, .012, .2), M.dark), s = new THREE.Mesh(new THREE.BoxGeometry(.25, .004, .18), M.glow); s.position.y = .008; p.add(q, s); p.position.set(0, 1.09, .36); p.rotation.x = .5; p.traverse(o => { o.castShadow = true; }); this.group.add(p); }
    }
    const h = new THREE.Mesh(hit, noDraw); h.position.y = .9; h.userData.actor = this; this.group.add(h); this.hit = h; this.group.visible = false; this.on = false; this.floor = 0; this.ride = null; this.tap = 0; this.hail = 0; this.salute = 0; this.door = null; this.doorSide = 1; this.hold = false; this.say = 0; this.sayK = 0; this.heed = null; this.heedK = [0, 0]; this.point = null; this.shake3 = new THREE.Vector3();
  }
  get pos() { return this.group.position; }
  play(kind, fade = .35, rate = 1) { const l = CLIP[kind], n = l[this.var % l.length]; if (this.now !== n) { const a = this.av.mixer.clipAction(this.clips[n]); a.reset(); a.time = Math.random() * a.getClip().duration; a.play(); if (this.act_) this.act_.crossFadeTo(a, fade, false); this.act_ = a; this.now = n; } this.act_.timeScale = rate; }
  carry(n) { if (this.cupsOn) this.cupsOn.forEach((c, i) => c.visible = i < n); if (this.tray) this.tray.visible = n > 0; this.load = n; }
  place(name) { const s = seats[name]; if (!s) return; this.seat = name; this.walk = null; this.on = true; this.setFloor(s.f || 0); this.pos.x = s.x; this.pos.z = s.z; this.group.rotation.y = s.ry; this.pose = s.pose; this.gait = 0; Object.assign(this.k, { hip: 0, kn: 0, ch: 0 }, POSES[s.pose] || POSES.stand); if (this.av) { this.av.mixer.stopAllAction(); this.act_ = null; this.now = null; this.reachK = s.pose === 'type' ? 1 : 0; this.pr = null; } }
  setFloor(f) { this.floor = f; this.ride = null; this.pos.y = f * FH; }
  hide() { this.walk = null; this.ride = null; this.seat = null; this.on = false; }
  street(side) { this.walk = null; this.seat = null; this.on = true; this.setFloor(0); this.pos.set(side < 0 ? -9 : 45, 0, STREET + (this.o % 1) - .5); this.group.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; }
  // Walk to a seat (by name) or a point; done() runs on arrival.
  go(to, done) {
    const s = typeof to === 'string' ? seats[to] : to; if (!s) return; if (typeof to === 'string' && this.seat === to && !this.walk) { done?.(); return; }
    this.on = true; if (this.ride) { this.setFloor(this.ride.to); this.pos.x = LIFT.x; this.pos.z = LIFT.front; } const from = this.seat && seats[this.seat]; let cx = from ? from.ax : this.pos.x, cz = from ? from.az : this.pos.z, cf = this.floor; const ax = s.ax ?? s.x, az = s.az ?? s.z, tf = s.f || 0, dx = DOOR + (this.o % 1.6) - .8, pts = from ? [{ x: cx, z: cz }] : [];
    const out = z => z > 23.6, walkTo = (x, z) => { if (!cf && out(cz) !== out(z)) { pts.push(...findPath(cx, cz, dx, 24.4, 0)); cx = dx; cz = 24.4; } pts.push(...findPath(cx, cz, x, z, cf)); cx = x; cz = z; };
    if (cf !== tf) { walkTo(LIFT.x, LIFT.front); pts.push({ x: LIFT.x, z: LIFT.z, ride: tf }, { x: LIFT.x, z: LIFT.front }); cz = LIFT.front; cf = tf; } // take the lift
    walkTo(ax, az); if (typeof to === 'string') pts.push({ x: s.x, z: s.z }); else if (s.exact) pts.push({ x: ax, z: az });
    this.walk = { pts, i: 0, seat: typeof to === 'string' ? to : null, s, done }; this.seat = null; this.pose = 'stand';
  }
  face(x, z) { this.look = Math.atan2(x - this.pos.x, z - this.pos.z); }
  update(dt, t) {
    if (!this.on) return; if (this.ride) { if ((this.ride.t -= dt) > 0) return; this.setFloor(this.ride.to); } if (this.tap > 0) this.tap -= dt; if (this.hail > 0) this.hail -= dt; if (this.salute > 0) this.salute -= dt; if (this.say > 0) this.say -= dt; const w = this.hold ? null : this.walk; let moving = 0; const rot = (a, k) => { let e = a - this.group.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); this.group.rotation.y += e * Math.min(1, dt * k); };
    if (w) {
      let left = this.speed * dt; moving = 1; this.look = null;
      while (left > 0 && w.i < w.pts.length) { const q = w.pts[w.i], dx = q.x - this.pos.x, dz = q.z - this.pos.z, d = Math.hypot(dx, dz); if (d > .03) rot(Math.atan2(dx, dz), 8); if (d <= left) { this.pos.x = q.x; this.pos.z = q.z; left -= d; w.i++; if (q.ride != null) { this.ride = { to: q.ride, t: 1.4 + 1.1 * Math.abs(q.ride - this.floor) }; this.group.rotation.y = 0; return; } } else { this.pos.x += dx / d * left; this.pos.z += dz / d * left; left = 0; } }
      this.phase += this.speed * dt * 4.3; if (w.i >= w.pts.length) { this.walk = null; if (w.seat) { this.seat = w.seat; this.pose = w.s.pose; } w.done?.(); }
    } else if (this.drive) { const v = Math.hypot(...this.drive); if (v > .08) { moving = 1; this.look = null; rot(Math.atan2(this.drive[0], this.drive[1]), 10); this.phase += v * dt * 4.3; } } // moved by hand, see camera.js
    else if (this.look != null) rot(this.look, 6); else if (this.seat) rot(seats[this.seat].ry, 7);
    if (this.cart) { this.cart.position.y = moving ? Math.sin(t * 22) * .0015 : 0; const br = this.cart.userData.brush; if (br && (moving || this.busy)) br.rotation.y += dt * (this.busy ? 14 : 4); return; }
    if (this.av) return this.human(dt, t, moving);
    const P = POSES[moving ? 'stand' : this.pose] || POSES.stand, a = Math.min(1, dt * 6), k = this.k, b = this.bones; for (const n of ['hipY', 'hip', 'kn', 'ch', 'sh', 'el', 'hd']) k[n] += ((P[n] || 0) - k[n]) * a; this.gait += (moving - this.gait) * Math.min(1, dt * 7);
    const g = this.gait, p = this.phase, sn = Math.sin(p), cs = Math.cos(p), id = 1 - g, o = this.o;
    b.hips.position.y = k.hipY + g * (Math.abs(cs) * .025 - .025); b.hips.rotation.y = g * sn * .07; b.chest.rotation.set(k.ch + g * .03 + id * Math.sin(t * 1.5 + o) * .008, -g * sn * .12, 0);
    b.hpL.rotation.x = k.hip - g * sn * .5; b.hpR.rotation.x = k.hip + g * sn * .5; b.knL.rotation.x = k.kn + g * (.1 + Math.max(0, cs) * .85); b.knR.rotation.x = k.kn + g * (.1 + Math.max(0, -cs) * .85); b.ftL.rotation.x = g * (sn * .2 - .05); b.ftR.rotation.x = g * (-sn * .2 - .05);
    let aL = k.sh + g * sn * .42, aR = k.sh - g * sn * .42, eL = k.el - g * .22, eR = k.el - g * .22, tyL = 0, tyR = 0; if (!moving && this.pose === 'type') { tyL = Math.sin(t * 9 + o) * .03; tyR = Math.sin(t * 11 + o * 2) * .03; } if (!moving && (this.pose === 'talk' || this.pose === 'greet')) { aR += Math.sin(t * 1.7 + o) * .16; eR += Math.sin(t * 2.3 + o) * .28; aL += Math.sin(t * 1.3) * .06; }
    if (this.pad) { this.pad.visible = !moving && this.pose === 'note' && !(this.hail > 0); if (this.pad.visible && this.writing) { tyR = Math.sin(t * 8 + o) * .05; eR += Math.sin(t * 1.9) * .05; } }
    if (this.hail > 0 && !moving) { aR = -2.5; eR = -.35 + Math.sin(t * 9) * .3; }
    b.shL.rotation.set(aL, 0, .05); b.shR.rotation.set(aR, 0, -.05); const inn = this.pose === 'type' && !moving ? .3 : .06; b.elL.rotation.set(eL + tyL, 0, -inn); b.elR.rotation.set(eR + tyR, 0, inn); b.haL.rotation.x = tyL * 3; b.haR.rotation.x = tyR * 3; b.head.rotation.set(k.hd + id * Math.sin(t * .6 + o) * .03, id * Math.sin(t * .37 + o) * .22, 0);
  }
  human(dt, t, moving) {
    const pose = moving ? 'walk' : this.gesture || this.pose; this.play(pose, .35, moving ? this.speed / (this.clips.walk_neutral_01.speed || 1.2) : 1); if (this.pr?.base) for (const [o, v] of this.pr.base) o.copy(v); if (this.under) { for (const [o, v] of this.under) o.copy(v); this.under = null; } this.av.mixer.update(dt); if (this.pr || pose === 'pray') this.pray(dt, t, pose === 'pray');
    if (pose !== 'pray') this.speak(dt, t, moving); const b = this.av.bones, say = this.sayK > .5, point = !moving && this.point && this.say > 0, type = !moving && !say && this.pose === 'type', eat = !moving && this.eating, carry = this.load > 0, sit = !moving && isSitting(this.pose), tap = !moving && this.tap > 0, door = !moving && this.door, salute = !moving && this.salute > 0, hail = !moving && this.hail > 0; this.reachK += ((type || point || eat || carry || tap || hail || door || salute ? 1 : 0) - this.reachK) * Math.min(1, dt * 5); if (this.reachK < .03) return;
    this.group.updateMatrixWorld(true); const f = (this.group.rotation.y), sx = Math.cos(f), sz = -Math.sin(f), S = this.seat && seats[this.seat], kz = S && S.kz != null ? Math.abs(S.deskZ + S.kz - S.z) - .06 : .5, keep = this.reachK;
    for (const s of door ? salute && this.doorSide > 0 ? [1, -1] : [this.doorSide] : point && !carry ? [this.group.worldToLocal(vd.copy(this.point)).x > 0 ? 1 : -1] : (tap || eat || hail || salute) && !type && !carry ? [-1] : [1, -1]) { const n = s > 0 ? 'L' : 'R', up = b[`Bip01_${n}_UpperArm`], fo = b[`Bip01_${n}_Forearm`], ha = b[`Bip01_${n}_Hand`], u0 = up.quaternion.clone(), f0 = fo.quaternion.clone(); let T;
      if (door && s === this.doorSide) T = this.group.worldToLocal(this.door.clone()).toArray(); else if (salute) T = [-.13, 1.6, .13]; else if (tap && s < 0) T = [-.1, 1.2, .5]; else if (hail && s < 0) T = [-.36 + Math.sin(t * 9) * .08, sit ? 1.36 : 1.8, .24]; else if (point) { const q = this.group.worldToLocal(this.point.clone()).sub(new THREE.Vector3(s * .2, 1.38, 0)).normalize(); T = [s * .2 + q.x * .56, 1.38 + q.y * .5 + Math.sin(t * 1.7) * .03, q.z * .56]; } else if (carry) T = [s * .2, 1.0, .36]; else if (eat) { const m = Math.max(0, Math.sin(t * 1.1 + this.o)) ** 2; T = [-.1 + m * .06, .82 + m * .42, .42 - m * .2]; } else T = [s * .13 + Math.sin(t * 1.9 + s + this.o) * .02, .8 + Math.sin(t * 13 + s * 2 + this.o) * .006, kz];
      const p = this.group.localToWorld(new THREE.Vector3(...T)), pole = new THREE.Vector3(sx * s * .7, -1, sz * s * .7).add(new THREE.Vector3(-Math.sin(f) * .3, 0, -Math.cos(f) * .3)).normalize(); reach(up, fo, ha, p, pole); if (keep < .98) { up.quaternion.copy(u0.slerp(up.quaternion, keep)); fo.quaternion.copy(f0.slerp(fo.quaternion, keep)); } }
  }
  // Hands that explain, and a head that follows who is speaking.
  speak(dt, t, moving) {
    const sit = isSitting(this.pose), on = !moving && this.say > 0 && sit && !this.eating && !(this.load > 0) && !(this.hail > 0); this.sayK += ((on ? 1 : 0) - this.sayK) * Math.min(1, dt * 3.2); const K = this.sayK, b = this.av.bones, under = [], keep = o => under.push([o, o.clone()]);
    let yaw = 0, up = 0; if (this.heed && !moving && !(this.hail > 0)) { const q = this.group.worldToLocal(vd.copy(this.heed)); yaw = Math.max(-1.05, Math.min(1.05, Math.atan2(q.x, q.z))); if (q.z < -.5) yaw *= .5; up = Math.max(-.35, Math.min(.3, Math.atan2((sit ? 1.18 : 1.6) - q.y, Math.hypot(q.x, q.z)))); }
    const h = this.heedK, r = Math.min(1, dt * 3); h[0] += (yaw - h[0]) * r; h[1] += (up - h[1]) * r;
    if (K > .02) { const c = this.clips[WORDS[this.var % 2]], u = (t + this.o * 3) % c.duration; for (const [n, i] of tracks(c)) { const o = b[n]; if (!o) continue; keep(o.quaternion); q1.fromArray(i.evaluate(u)).normalize(); o.quaternion.slerp(q1, n === 'Bip01_Head' ? K * .5 : K); } }
    if (Math.abs(h[0]) + Math.abs(h[1]) > .01) { this.group.updateMatrixWorld(true); lat.set(1, 0, 0).applyQuaternion(this.group.quaternion); for (const [n, w] of [['Bip01_Neck', .4], ['Bip01_Head', .6]]) { keep(b[n].quaternion); tilt(b[n], YUP, h[0] * w); tilt(b[n], lat, h[1] * w); } }
    if (K > .02) { this.group.updateMatrixWorld(true); const f = this.group.rotation.y; for (const s of [1, -1]) { const n = s > 0 ? 'L' : 'R', up = b[`Bip01_${n}_UpperArm`], fo = b[`Bip01_${n}_Forearm`], ha = b[`Bip01_${n}_Hand`], q = this.group.worldToLocal(ha.getWorldPosition(new THREE.Vector3())), low = .87 - q.y; if (low > 0 && q.z > .12) { q.y += low * K; q.z = Math.max(q.z, .26); reach(up, fo, ha, this.group.localToWorld(q), vc.clone().set(Math.cos(f) * s * .7 - Math.sin(f) * .3, -1, -Math.sin(f) * s * .7 - Math.cos(f) * .3).normalize()); } } } // never through the table
    this.under = under.length ? under : null;
  }
  // Standing, bowing, prostrating and sitting, drawn over the calm standing motion.
  pray(dt, t, on) {
    let q = t % ROUND, i = 0; while (q > PRAY[i][0]) q -= PRAY[i++][0]; const P = on ? PRAY[i] : null, g = P ? [...P.slice(1, 6), ...P[6]] : [0, 0, 0, 0, 0, .16, .95, .05]; this.pr ||= { v: [0, 0, 0, 0, 0, .1, 1, .15], w: 0 }; const { v } = this.pr, k = Math.min(1, dt * (on ? 2.4 : 6)); g.forEach((x, n) => v[n] += (x - v[n]) * k); this.pr.w += ((on ? 1 : 0) - this.pr.w) * k;
    if (!on && this.pr.w < .02) { this.pr = null; return; } const b = this.av.bones, w = this.pr.w, G = this.group, loc = (x, y, z) => G.localToWorld(new THREE.Vector3(x, y, z)), dir = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(G.quaternion).normalize(); this.pr.base = [[b.Bip01.position, b.Bip01.position.clone()], ...['Spine', 'Spine1', 'Head', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm'].map(n => [b['Bip01_' + n].quaternion, b['Bip01_' + n].quaternion.clone()])]; G.updateMatrixWorld(true);
    const feet = ['L', 'R'].map(n => G.worldToLocal(b[`Bip01_${n}_Foot`].getWorldPosition(new THREE.Vector3()))); b.Bip01.position.y -= v[0]; b.Bip01.position.z += v[1]; b.Bip01.updateWorldMatrix(false, true); lat.copy(dir(1, 0, 0));
    tilt(b.Bip01_Spine, lat, v[2] * .62); tilt(b.Bip01_Spine1, lat, v[2] * .38); tilt(b.Bip01_Head, lat, v[4]);
    ['L', 'R'].forEach((n, j) => { const s = j ? -1 : 1, f = feet[j], K = v[3]; reach(b[`Bip01_${n}_Thigh`], b[`Bip01_${n}_Calf`], b[`Bip01_${n}_Foot`], loc(f.x + (s * .09 - f.x) * K, f.y + (.07 - f.y) * K, f.z + (-.36 - f.z) * K), dir(s * .06, -K * .5, 1)); });
    ['L', 'R'].forEach((n, j) => { const s = j ? -1 : 1, a = b[`Bip01_${n}_UpperArm`], f = b[`Bip01_${n}_Forearm`], a0 = a.quaternion.clone(), f0 = f.quaternion.clone(); reach(a, f, b[`Bip01_${n}_Hand`], loc(s * v[5], v[6] + (j ? .035 : 0), v[7] + (j ? .03 : 0)), dir(s * .8, -.6 + v[3] * .9, -.3)); a.quaternion.copy(a0.slerp(a.quaternion, w)); f.quaternion.copy(f0.slerp(f.quaternion, w)); });
  }
}
