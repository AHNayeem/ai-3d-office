// What the safety demonstrations look like: flames, smoke, water, the green arrows to the exit, the extinguisher, and the sounds.
import * as THREE from 'three';
import { M, Batch } from './kit.js';
import { BALCONY, ROOMS, DOOR, FH, LIFT, findPath, isFree } from './plan.js';
import { site, put } from './layouts.js';

const fireAt = () => { const [x, z] = put('coffee', 21.6, 1.5); return [x, 1.08, z]; }, blob = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return t = new THREE.CanvasTexture(c); }; })();
class Puffs {
  constructor(g, n, opt) { this.o = opt; this.l = Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob(), transparent: true, opacity: 0, depthWrite: false, blending: opt.add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !opt.add })); s.userData.noAO = true; s.renderOrder = opt.add ? 7 : 6; g.add(s); return { s, k: Math.random(), a: Math.random() * 6.28, r: Math.random() }; }); }
  frame(dt, at, power) { const o = this.o; for (const p of this.l) { p.k += dt / o.life * (.7 + p.r * .6); if (p.k >= 1) { p.k = 0; p.a = Math.random() * 6.28; p.r = Math.random(); p.live = power > .03 && Math.random() < .25 + power; } const k = p.k; p.s.visible = !!p.live; if (!p.live) continue; const w = o.wide * (.3 + p.r) * (.4 + k * o.spread) * (.4 + power * .6); p.s.position.set(at[0] + Math.sin(p.a + k * 1.4) * w, at[1] + k * o.rise * (.5 + power * .7), at[2] + Math.cos(p.a + k) * w * .7); p.s.scale.setScalar((o.s0 + (o.s1 - o.s0) * k) * (.45 + power * .6)); p.s.material.opacity = Math.sin(Math.min(1, k * 1.15) * Math.PI) * o.alpha * Math.min(1, power * 1.4); p.s.material.color.set(o.colors[Math.min(o.colors.length - 1, Math.floor(k * o.colors.length))]); } }
}
export class Sounds {
  constructor() { this.muted = false; }
  get ac() { try { return this.c ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  siren(on) { if (!on || this.muted) { if (this.s) { const { o, g } = this.s; this.s = null; try { g.gain.setTargetAtTime(0, this.c.currentTime, .08); setTimeout(() => o.forEach(q => q.stop()), 400); } catch { } } return; } const c = this.ac; if (this.s || !c) return; c.resume?.(); const o = c.createOscillator(), l = c.createOscillator(), d = c.createGain(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 760; l.type = 'triangle'; l.frequency.value = .55; d.gain.value = 210; l.connect(d).connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 0; g.gain.setTargetAtTime(.055, c.currentTime, .3); o.connect(f).connect(g).connect(c.destination); o.start(); l.start(); this.s = { o: [o, l], g }; }
  chime(...n) { const c = !this.muted && this.ac; if (!c) return; c.resume?.(); n.forEach((h, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .18; o.frequency.value = h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .02); g.gain.exponentialRampToValueAtTime(.0008, t + .9); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1); }); }
  hiss(on) { if (!on || this.muted) { this.h?.stop(); this.h = null; return; } const c = this.ac; if (this.h || !c) return; c.resume?.(); const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 3200; g.gain.value = .05; s.connect(f).connect(g).connect(c.destination); s.start(); this.h = s; }
  mute(v) { this.muted = v; if (v) { this.siren(false); this.hiss(false); } }
}
export class Incident3d {
  constructor(view, inc) {
    this.view = view; this.inc = inc; this.snd = new Sounds(); const g = this.g = new THREE.Group(); g.visible = false; view.scene.add(g);
    inc.addEventListener('step', e => this.on(e.detail));
  }
  // Drawn the first time something happens.
  make() {
    if (this.fire) return; const g = this.g; this.fire = new Puffs(g, 34, { add: true, life: .85, rise: 1.25, wide: .34, spread: .35, s0: .62, s1: .14, alpha: .95, colors: ['#ffe9a8', '#ffb53d', '#ff7a1f', '#d8330e'] }); this.smoke = new Puffs(g, 40, { life: 4.2, rise: 2.5, wide: .55, spread: 2.6, s0: .5, s1: 2.3, alpha: .5, colors: ['#4b4c50', '#5d5f64', '#75777c', '#8b8e93'] }); this.water = new Puffs(g, 46, { life: .7, rise: -1.6, wide: .8, spread: 1, s0: .1, s1: .16, alpha: .75, colors: ['#d8f1ff', '#bfe4ff'] }); this.foam = new Puffs(g, 26, { life: .8, rise: .35, wide: .3, spread: 1.6, s0: .18, s1: .75, alpha: .8, colors: ['#ffffff', '#eef3f6'] });
    this.light = new THREE.PointLight(0xff7a22, 0, 9, 1.6); g.add(this.light); const s = new THREE.Shape(); s.moveTo(0, .3); s.lineTo(.26, -.02); s.lineTo(.26, -.2); s.lineTo(0, .1); s.lineTo(-.26, -.2); s.lineTo(-.26, -.02); s.closePath(); const q = new THREE.ShapeGeometry(s); q.rotateX(-Math.PI / 2); q.rotateY(Math.PI); this.arrow = q; this.arrowMat = new THREE.MeshBasicMaterial({ color: 0x18e06f, transparent: true, opacity: .95, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
    const b = new Batch(), p = b.at(); p.cyl(M.red, .075, .075, .36, 0, -.18, 0, { n: 20 }); p.ball(M.red, .073, 0, .18, 0); p.cyl(M.dark, .025, .03, .08, 0, .22, 0); p.box(M.dark, .03, .03, .16, 0, .3, .03); p.cyl(M.dark, .015, .03, .2, 0, .1, .15, { rx: 1.3 }); this.can = b.build(new THREE.Group());
  }
  // Arrows from every room people sit in, along the way they really walk.
  arrows(on) {
    if (this.way) { this.way.removeFromParent(); this.way.dispose(); this.way = null; } if (!on) return; const pts = [], seen = new Set(), lay = (path, f) => { let left = .4; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z); for (; left < d; left += .95) { const x = a.x + (b.x - a.x) * left / d, z = a.z + (b.z - a.z) * left / d, k = f + ':' + Math.round(x / .8) + ':' + Math.round(z / .8); if (seen.has(k)) continue; seen.add(k); pts.push([x, f * FH + .05, z, ry]); } left -= d; } };
    for (const r of ROOMS) { const f = r.f || 0, [x0, z0, x1, z1] = r.r; let c = null; for (let k = 0; k < 60 && !c; k++) { const x = (x0 + x1) / 2 + Math.sin(k * 2.4) * k * .06, z = (z0 + z1) / 2 + Math.cos(k * 2.4) * k * .06; if (isFree(x, z, f)) c = { x, z }; } if (!c) continue; if (f) lay([c, ...findPath(c.x, c.z, LIFT.x, LIFT.front, f)], f); else lay([c, ...findPath(c.x, c.z, DOOR, 24.6, 0), { x: DOOR, z: 24.6 }], 0); }
    lay([{ x: DOOR, z: 24.6 }, ...findPath(DOOR, 24.6, 29.5, 28.9, 0), { x: 29.5, z: 28.9 }], 0); const m = this.way = new THREE.InstancedMesh(this.arrow, this.arrowMat, pts.length), o = new THREE.Object3D(); pts.forEach(([x, y, z, ry], i) => { o.position.set(x, y, z); o.rotation.y = ry; o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.userData.noAO = true; m.frustumCulled = false; m.renderOrder = 4; m.userData.f = pts.map(p => Math.round(p[1] / FH)); this.g.add(m);
  }
  get place() { const up = this.view.org.floors.length > 1 ? 1 : 0, [x, z] = BALCONY.bin; return { f: up, y: up * FH, x, z }; }
  on({ key, q }) {
    const v = this.view; this.make(); if (key === 'end') { this.snd.siren(false); this.snd.hiss(false); v.cut.delete('coffee'); this.arrows(false); this.fade = 4; if (q.kind === 'smoke') this.snd.chime(660, 880); this.back(); return; }
    if (key === 'spark') { this.g.visible = true; this.fade = 0; this.look('place'); }
    if (q.kind === 'fire') { if (key === 'detect') this.snd.siren(true); if (key === 'power') v.cut.add('coffee'); if (key === 'out') this.arrows(true); if (key === 'all') this.snd.chime(523, 659, 784); if (key === 'dead') this.snd.siren(false); }
    else { if (key === 'detect') this.snd.chime(880, 660, 880); if (key === 'send') this.send(); if (key === 'spray') this.snd.hiss(true); if (key === 'clear') this.snd.hiss(false); }
  }
  // Somebody who is free, on the same floor if possible, takes the extinguisher there.
  send() {
    const v = this.view, P = this.place, l = [...v.actors.values()].filter(a => a.on && !a.ride && !a.coming && !a.lead && !a.who.guest && !['off', 'meet'].includes(a.act) && !['guard', 'desk', 'clean', 'note'].includes(a.who.svc) && a.who.id !== 'ceo' && a.visit !== 5 && !v.talks.some(g => g.l.includes(a))), d = a => Math.hypot(a.pos.x - P.x, a.pos.z - P.z) + (a.floor === P.f ? 0 : 60) + (a.cart ? 40 : 0) + (a.who.kind === 'robot' ? 25 : 0) + (a.job ? 30 : 0), a = l.sort((p, q) => d(p) - d(q))[0]; if (!a) { this.alone = 6; return; }
    v.bye(); Object.assign(a, { hold: false, wait: 0, then: null, slack: false, eating: false, job: null, visit: 7, look: null }); const mine = () => a.visit === 7; this.who = a; a.speed0 = a.speed; a.speed *= 1.5; const [sx, sz] = BALCONY.stand, S = { x: sx, z: sz, f: P.f, exact: 1 }; a.carry(0); a.load = 1; a.group.add(this.can); this.can.position.set(0, 1.0, .38); const spray = () => { if (!mine()) return; a.pose = 'stand'; a.face(P.x, P.z); this.inc.arrived(a.who.name); };
    if (P.f) a.go({ x: BALCONY.door, z: 22.4, f: P.f, exact: 1 }, () => { if (mine()) a.walk = { pts: [{ x: BALCONY.door, z: 24.1 }, { x: sx, z: sz }], i: 0, seat: null, s: {}, done: spray }; }); else a.go(S, spray);
  }
  // The tour shows the same picture without an incident: nothing is counted or saved.
  play(on) { if (this.inc.on) return; if (on) { this.make(); this.fake = { kind: 'fire', heat: .85, smoke: .6, t: 0, spray: 0 }; this.g.visible = true; this.fade = 0; } else if (this.fake) { this.fake = null; this.fade = 0; this.snd.siren(false); this.arrows(false); this.g.visible = false; this.light.intensity = 0; } }
  back() {
    const a = this.who, v = this.view; this.who = null; if (!a) return; this.can.removeFromParent(); a.load = 0; a.speed = a.speed0; if (a.visit !== 7) return; a.visit = null; a.look = null; const home = () => a.act === 'off' ? v.exit(a) : a.go(v.target(a.who, a.act), a.act === 'break' ? () => { a.eating = true; } : null);
    if (this.place.f && a.pos.z > 23 && a.floor) a.walk = { pts: [{ x: BALCONY.door, z: 24.1 }, { x: BALCONY.door, z: 22.4 }], i: 0, seat: null, s: {}, done: home }; else home();
  }
  look(k) {
    const v = this.view, q = this.inc.on, P = this.place, f = q?.kind === 'smoke' ? P.f : 0; if (v.walk.on) { v.stroll(false); v.onWalk?.(); } v.calm(true); if (v.floor !== f) { v.go(f); v.onFloor?.(); } v.follow = null; if (k === 'above') return v.home();
    const A = fireAt(); if (q?.kind === 'smoke') return k === 'way' ? v.to([15, P.y + 5.5, 31], [17.9, P.y + .8, 21.5]) : v.to([24.3, P.y + 2.6, 27.5], [20.1, P.y + .75, 24]); k === 'way' ? v.to([31, 8.5, 41], [27, .5, 26]) : v.to([A[0] + 1.4, 3, A[2] + (site.cut ? 5.4 : 6.3)], [A[0] - .2, 1.35, A[2] - .3]);
  }
  frame(dt, t) {
    const q = this.inc.on || this.fake; if (this.inc.on && !q.end) this.inc.step(dt); if (this.alone > 0 && (this.alone -= dt) <= 0) this.inc.arrived(this.view.lang?.() === 'bn' ? 'স্প্রিংকলার' : 'The sprinkler'); if (!this.g.visible) return; const last = this.inc.last, S = q || last; if (!q && (this.fade -= dt) <= 0) { this.g.visible = false; this.light.intensity = 0; return; } const k = q ? 1 : Math.max(0, this.fade / 4), fire = S.kind === 'fire', P = this.place, at = fire ? fireAt() : [P.x, P.y + .5, P.z], heat = fire ? S.heat * k : 0, F = this.view.floor, seen = F >= (fire ? 0 : P.f);
    this.fire.frame(dt, at, seen ? heat : 0); this.smoke.frame(dt, [at[0], at[1] + (fire ? .7 : .05), at[2]], seen ? S.smoke * k * (fire ? 1 : .75) : 0); this.water.frame(dt, [at[0], 2.75, at[2]], fire && q && S.t > 30 && S.t < 50 && seen ? 1 : 0); this.light.position.set(at[0], at[1] + .6, at[2] + .5); this.light.intensity = heat * (14 + Math.sin(t * 17) * 3 + Math.sin(t * 29) * 2);
    const w = this.who, on = q && S.spray > 0 && w; if (on) { const a = w.pos, n = .45; this.foam.frame(dt, [a.x + (at[0] - a.x) * n, P.y + .95 - .2, a.z + (at[2] - a.z) * n], 1); } else this.foam.frame(dt, at, 0); if (w && w.visit !== 7 && q) { this.back(); if (!S.sprayed && !S.spray) this.send(); }
    if (this.way) { this.arrowMat.opacity = .55 + .4 * Math.sin(t * 5); this.way.position.y = 0; }
  }
}
