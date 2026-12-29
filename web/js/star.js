// The camera on whoever has just been given an order: it flies to them, a ring and a beam of light mark them, and it stays close
// behind them, looking where they go, while they walk and work. When the job is done it goes back to where it was. Dragging and zooming still work in between.
import * as THREE from 'three';
import { D, FH, LIFT, findPath, heads, open, tall } from './plan.js';
import { site } from './layouts.js';
import { isSitting } from './people.js';
const turnTo = a => Math.atan2(Math.sin(a), Math.cos(a));
const glow = (o, k) => { const m = new THREE.MeshBasicMaterial({ color: 0x3df0d6, transparent: true, opacity: k, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...o }); return m; };
function mark() {
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 4; c.height = 64; const q = c.getContext('2d'), G = q.createLinearGradient(0, 0, 0, 64); G.addColorStop(0, '#000'); G.addColorStop(1, '#fff'); q.fillStyle = G; q.fillRect(0, 0, 4, 64);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.47, .55, 56), glow({}, .95)), wave = new THREE.Mesh(new THREE.RingGeometry(.52, .56, 56), glow({}, .5)), disc = new THREE.Mesh(new THREE.CircleGeometry(.47, 48), glow({}, .16)), beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 1.5, 40, 1, true), glow({ alphaMap: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, side: THREE.BackSide }, .2));
  for (const m of [ring, wave, disc]) m.rotation.x = -Math.PI / 2; beam.position.y = .75; g.add(disc, ring, wave, beam); g.traverse(o => { o.userData.noAO = true; o.renderOrder = 3; }); return Object.assign(g, { ring, wave, beam });
}
const starRoom = (x, z, f) => open(x, z, f) && open(x + .15, z, f) && open(x - .15, z, f) && open(x, z + .15, f) && open(x, z - .15, f);
const starLine = (p, q, f) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / .08); for (let i = 0; i <= n; i++) if (!open(p.x + (q.x - p.x) * i / n, p.z + (q.z - p.z) * i / n, f)) return false; return true; };
const nearFree = (x, z, f) => { for (let r = 0; r < 3; r += .1) for (let k = 0; k < 16; k++) { const X = x + Math.sin(k * .3927) * r, Z = z + Math.cos(k * .3927) * r; if (open(X, Z, f)) return { x: X, z: Z }; } return { x: LIFT.x, z: LIFT.front }; };
export const STAR = {
  // o: text (what they do), pick (who it is, when that shows only later), busy (still at it, however still they stand).
  starStart(id, o = {}) {
    const a = this.actors.get(id); if (!a?.on || a.act === 'off' && !a.walk) return false; const was = this.star; if (was?.a === a) { Object.assign(was, o, { still: 0, age: 0 }); this.onStar?.(); return true; }
    const back = was?.back || { p: this.cam.position.clone(), t: this.ctl.target.clone(), f: this.floor, plain: !this.lead && !this.plan && !this.cine && !this.greet }; if (was) this.star = null; this.calm(true); this.bye(); this.follow = this.fly = null; this.watching = null;
    this.star = { a, still: 0, age: 0, free: 0, look: 0, back, far: 3.3, spot: null, trail: [], v: [0, 0], sky: true, ...o }; this.starMark ||= mark(); if (!this.starMark.parent) this.scene.add(this.starMark); this.cam.near = .1; this.ctl.minDistance = .8; this.cam.updateProjectionMatrix(); this.starEar ||= (this.ctl.addEventListener('start', () => { if (this.star) this.star.free = 1e9; }), this.ctl.addEventListener('end', () => { if (this.star) this.star.free = 6; }), true);
    if (a.floor !== this.floor) { this.go(a.floor); this.onFloor?.(); } this.onStar?.(); return true;
  },
  // back: the camera returns to where it was before the order.
  starEnd(back) {
    const s = this.star; if (!s) return; this.star = null; if (this.starMark) this.starMark.visible = false; this.lens(32); this.cam.near = .5; this.ctl.minDistance = 4; this.cam.updateProjectionMatrix(); this.shell(); if (back) { if (!s.back.plain) this.home(); else { if (this.floor !== s.back.f) { this.go(s.back.f); this.onFloor?.(); } this.to(s.back.p, s.back.t); } if (this.fly) this.fly.rise = true; if (this.comp.mix > 0) this.comp.mix = 0; } this.onStar?.();
  },
  // How much of the way from the person to the camera is free: walls and glass (not the doors in it), high shelves and, from inside, the outer walls.
  starSee(a, q, R, el = .2) {
    let best = 1; const x = a.pos.x, z = a.pos.z, dx = Math.sin(q) * R, dz = Math.cos(q) * R, up = R * Math.tan(el), hit = (w, top) => { let t0 = 0, t1 = 1; for (const [p, v, lo, hi] of [[x, dx, w[0] - .12, w[2] + .12], [z, dz, w[1] - .12, w[3] + .12]]) { if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) return; continue; } const u = (lo - p) / v, k = (hi - p) / v; t0 = Math.max(t0, Math.min(u, k)); t1 = Math.min(t1, Math.max(u, k)); if (t0 > t1) return; } if (t0 > 0 && t0 < best && 1 + t0 * up < top + .06) best = t0; };
    for (const w of heads[a.floor] || []) { const X = w[2] - w[0], Z = w[3] - w[1]; if (Math.min(X, Z) > .15 || Math.max(X, Z) > 1.9) hit(w, w[4]); else if (X > Z) { hit([w[0], w[1], w[0] + .16, w[3]], w[4]); hit([w[2] - .16, w[1], w[2], w[3]], w[4]); } else { hit([w[0], w[1], w[2], w[1] + .16], w[4]); hit([w[0], w[3] - .16, w[2], w[3]], w[4]); } } for (const w of tall[a.floor] || []) hit(w, 2);
    if (x > site.x0 && x < site.x1 && z > 0 && z < D) for (const [v, p, lo, hi] of [[dx, x, site.x0 + .25, site.x1 - .25], [dz, z, .25, D - .25]]) { if (p + v < lo) best = Math.min(best, (lo - p) / v); if (p + v > hi) best = Math.min(best, (hi - p) / v); } return Math.max(0, best);
  },
  // A place on the walking floor from which the person can be seen, best behind the back. base: the way from the person to the camera.
  starSpot(a, base, dist, el) {
    const x = a.pos.x, z = a.pos.z, f = a.floor; let best = null, top = -9;
    for (const k of [1, .84, .68, .52, .4]) for (const o of [0, .3, -.3, .6, -.6, .95, -.95, 1.3, -1.3, 1.7, -1.7, 2.2, -2.2, 2.7, -2.7]) { const q = base + o, R = dist * k, X = x + Math.sin(q) * R, Z = z + Math.cos(q) * R, v = k * 1.5 - Math.abs(o) * .5; if (v > top && R > .8 && starRoom(X, Z, f) && this.starSee(a, q, R, el) > .99 && !this.starNear(a, X, Z, .6)) { top = v; best = { x: X, z: Z }; } }
    return best;
  },
  starNear(but, x, z, R) { for (const q of this.actors.values()) if (q !== but && q.on && !q.ride && q.floor === but.floor && Math.hypot(q.pos.x - x, q.pos.z - z) < R) return q; return null; },
  // Behind the person at the height of the eyes, looking the way they go. The camera walks: it takes the way the person took, through the doors and round the furniture, and never leaves the free floor.
  starStep(dt) {
    const s = this.star, C = this.cam.position, T = this.ctl.target; let a = s.a; if ((s.look -= dt) <= 0) { s.look = .25; const id = s.pick?.(); if (id && id !== a.who.id && this.actors.get(id)?.on) { a = s.a = this.actors.get(id); s.still = 0; s.spot = null; s.trail = []; s.way = null; this.onStar?.(); } s.plan = true; }
    if (!a.on) return this.starEnd(true); s.age += dt; const moves = !!a.walk || !!a.ride, f = a.floor, Y = f * FH;
    // Another floor: the picture melts into one on that floor, at the lift.
    if (f !== this.floor) { if (!s.sky) this.comp.hold(); this.go(f); this.onFloor?.(); s.trail = []; s.way = null; s.spot = null; s.v = [0, 0]; if (!s.sky) { const q = this.starSpot(a, a.group.rotation.y + Math.PI, 2.4, .2) || this.starSpot(a, a.group.rotation.y, 2.4, .2); if (q) { s.g = q; s.cut = true; } else { s.sky = true; s.g = null; } } }
    if (this.comp.mix > 0) this.comp.mix = Math.max(0, this.comp.mix - dt / .7);
    const long = s.busy?.(a); s.still = moves || long ? 0 : s.still + dt; if (s.free < 1e8) s.free -= dt; const acts = a.visit === 6 || a.say > 0 || a.hail > 0 || a.busy > 0; if (s.age > 300 || s.still > (acts ? 16 : 6)) return this.starEnd(true);
    const low = a.who.body === 'clean', sit = isSitting(a.pose) && !a.walk, h = a.pos.y + (low ? .42 : a.cart ? .95 : sit ? 1.1 : 1.32), dist = low ? s.far * .72 : sit ? s.far * .8 : s.far, eye = Y + (low ? 1.12 : sit ? 1.95 : 1.8), el = Math.atan2(eye - h, dist), e = v => 1 - Math.exp(-dt * v), px = a.pos.x, pz = a.pos.z;
    // Where they have been: the last metres of their way.
    { const l = s.trail, q = l[0]; if (!a.ride && (!q || Math.hypot(q.x - px, q.z - pz) > .12) && open(px, pz, f)) { l.unshift({ x: px, z: pz }); if (l.length > 90) l.pop(); } }
    if (!s.g && !s.sky) { s.g = { x: C.x, z: C.z }; if (!open(C.x, C.z, f)) s.sky = true; }
    // Where to be: on their way, as far behind as the person can still be seen; at first, and when they stand or sit, a free place behind the back.
    if (s.plan && !a.ride) {
      s.plan = false; const sees = q => { const d = Math.hypot(q.x - px, q.z - pz); return d < .3 || this.starSee(a, Math.atan2(q.x - px, q.z - pz), d, el) > .99; }, back = a.group.rotation.y + Math.PI + (sit ? .62 : .2); let goal = null;
      if (moves) { let n = 0, was = { x: px, z: pz }, lost = false; for (const q of s.trail) { n += Math.hypot(q.x - was.x, q.z - was.z); was = q; if (n > dist) break; if (n > .9) { if (!sees(q)) { lost = true; goal ||= q; break; } if (Math.hypot(q.x - px, q.z - pz) > .8) goal = q; } } if (!lost && n < Math.min(1.5, dist)) goal = null; if (goal) s.spot = null; }
      if (!goal) { const o = s.spot, d = o && Math.hypot(o.x - px, o.z - pz); if (!o || o.sit !== sit || (moves ? d > dist * 1.25 : Math.hypot(o.px - px, o.pz - pz) > .4) || !sees(o)) { const q = this.starSpot(a, back, dist, el); if (q) s.spot = Object.assign(q, { px, pz, sit }); } goal = s.spot; }
      // They come towards the camera: it steps out of their way and lets them pass.
      if (s.g && moves && a.walk) { const l = [{ x: px, z: pz }]; let n = 0; for (let i = a.walk.i; i < a.walk.pts.length && n < 3.2; i++) { const q = a.walk.pts[i], p = l[l.length - 1]; n += Math.hypot(q.x - p.x, q.z - p.z); l.push(q); } const off = (x, z) => { let m = 9; for (let i = 1; i < l.length; i++) { const p = l[i - 1], q = l[i], X = q.x - p.x, Z = q.z - p.z, k = Math.max(0, Math.min(1, ((x - p.x) * X + (z - p.z) * Z) / (X * X + Z * Z || 1))); m = Math.min(m, Math.hypot(x - p.x - X * k, z - p.z - Z * k)); } return m; }, ahead = (s.g.x - px) * (l[1]?.x - px) + (s.g.z - pz) * (l[1]?.z - pz) > 0; if (ahead && off(s.g.x, s.g.z) < .75) { let best = null, top = 9; for (let R = .3; R < 2.8; R += .25) for (let k = 0; k < 16; k++) { const x = s.g.x + Math.sin(k * .3927) * R, z = s.g.z + Math.cos(k * .3927) * R, m = off(x, z), c = R - Math.min(.8, m) * 3; if (c < top && m > .45 && open(x, z, f) && starLine(s.g, { x, z }, f)) { top = c; best = { x, z }; } } if (best) goal = best; } }
      if (goal) s.goal = goal; else if (!s.goal) s.goal = s.trail[0] || nearFree(px, pz, f);
      if (s.g && s.goal) s.way = starLine(s.g, s.goal, f) ? [s.goal] : findPath(s.g.x, s.g.z, s.goal.x, s.goal.z, f);
    }
    if (!s.goal) s.goal = nearFree(px, pz, f); if (!s.g) s.g = { x: s.goal.x, z: s.goal.z };
    // One step along that way, on free floor only, and round people who stand in it.
    const g = s.g; { const w = s.way || []; while (w.length > 1 && Math.hypot(w[0].x - g.x, w[0].z - g.z) < .22) w.shift(); const q = w[0]; let L = 0; w.reduce((p, n) => (L += Math.hypot(n.x - p.x, n.z - p.z), n), g); let vx = 0, vz = 0; if (q && L > .02) { const d = Math.hypot(q.x - g.x, q.z - g.z) || 1, v = Math.min(6, L * 3.2); vx = (q.x - g.x) / d * v; vz = (q.z - g.z) / d * v; }
      for (const o of this.actors.values()) if (o.on && !o.ride && o.floor === f) { const X = g.x - o.pos.x, Z = g.z - o.pos.z, d = Math.hypot(X, Z), R = o === a ? .95 : .6; if (d < R && d > .01) { vx += X / d * (R - d) * 6; vz += Z / d * (R - d) * 6; } }
      const k = e(9); s.v[0] += (vx - s.v[0]) * k; s.v[1] += (vz - s.v[1]) * k; const mx = s.v[0] * dt, mz = s.v[1] * dt, n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / .06)), out = !open(g.x, g.z, f);
      if (out) { const o = nearFree(g.x, g.z, f); g.x += (o.x - g.x) * e(8); g.z += (o.z - g.z) * e(8); } else for (let i = 0; i < n; i++) { const X = g.x + mx / n, Z = g.z + mz / n; if (open(X, Z, f)) { g.x = X; g.z = Z; } else if (open(X, g.z, f)) { g.x = X; s.v[1] = 0; } else if (open(g.x, Z, f)) { g.z = Z; s.v[0] = 0; } else { s.v = [0, 0]; s.plan = true; break; } } }
    const hold = s.free > 0 && !s.sky, t1 = s.cut || s.sky && !s.down ? 1 : e(8), dx = (px - T.x) * t1, dy = (h - T.y) * t1, dz = (pz - T.z) * t1; T.x += dx; T.y += dy; T.z += dz;
    if (s.sky) { // from above: first over the place, then straight down into the room
      s.st = (s.st || 0) + dt; const k = e(1.6 + s.st * 3.2); if (!s.up) { C.y += (Y + 6.5 - C.y) * e(5); if (C.y > Y + 3.6) s.up = true; } else { C.x += (g.x - C.x) * k; C.z += (g.z - C.z) * k; const d = Math.hypot(C.x - g.x, C.z - g.z); if (d < .1) s.down = true; if (s.down) { C.x = g.x; C.z = g.z; } C.y += ((s.down ? eye : Math.max(Y + 3.7, eye + d * .8)) - C.y) * e(s.down ? 4.2 : 3); if (s.down && Math.abs(C.y - eye) < .06) s.sky = s.down = false; }
    } else if (hold) { // turned by hand: round the person, on free floor only
      if (!s.held) { s.held = true; s.ha = Math.atan2(g.x - px, g.z - pz); s.hy = C.y; } else { const o = s.last, q = C; s.ha += turnTo(Math.atan2(q.x - o.t.x, q.z - o.t.z) - Math.atan2(o.p.x - o.t.x, o.p.z - o.t.z)); s.hy += (q.y - o.p.y) * .8; }
      s.hy = Math.max(Y + (low ? .4 : .7), Math.min(Y + 2.28, s.hy)); const lim = Math.min(s.far, 6), S = Math.sin(s.ha), K = Math.cos(s.ha); let R = 0; for (let q = .2; q <= lim; q += .08) { if (open(px + S * q, pz + K * q, f)) R = q; else if (R || q > 1) break; } if (R) R = Math.min(R, lim * this.starSee(a, s.ha, lim, el) - .05); const w = { x: px + S * R, z: pz + K * R };
      s.v = [0, 0]; s.plan = false; if (R > .55 && open(w.x, w.z, f)) { const l = starLine(g, w, f) ? [w] : findPath(g.x, g.z, w.x, w.z, f); let m = dt * 7; for (const q of l) { const d = Math.hypot(q.x - g.x, q.z - g.z); if (d < .001) continue; const n = Math.min(1, m / d), X = g.x + (q.x - g.x) * n, Z = g.z + (q.z - g.z) * n; if (starLine(g, { x: X, z: Z }, f)) { g.x = X; g.z = Z; } m -= d; if (m <= 0) break; } }
      C.x = g.x; C.z = g.z; C.y = s.hy;
    } else { s.held = false; C.x = g.x; C.z = g.z; C.y = s.cut ? eye : C.y + (eye - C.y) * e(5); } s.cut = false;
    s.last = { p: { x: C.x, y: C.y, z: C.z }, t: { x: T.x, z: T.z } };
    // Down among the people the rooms are whole, with their ceilings; further up they are open as always.
    const y = C.y - Y, inn = !(s.sky && !s.down) && (s.in ? y < 2.7 : y < 2.4); if (inn !== s.in) { s.in = inn; this.shell(); } if (inn) C.y = Math.min(C.y, Y + 2.36); const fov = this.cam.fov + ((inn ? 56 : 34) - this.cam.fov) * e(2.4); if (Math.abs(fov - this.cam.fov) > .01) this.lens(fov);
    const m = this.starMark, t = s.t = (s.t || 0) + dt, k = low ? .8 : 1; m.visible = !a.ride; m.position.set(a.pos.x, a.floor * FH + .035, a.pos.z); m.scale.setScalar(k); m.ring.scale.setScalar(1 + Math.sin(t * 4) * .03); const w = t * .7 % 1; m.wave.scale.setScalar(1 + w * .75); m.wave.material.opacity = .55 * (1 - w); m.beam.material.opacity = .17 + Math.sin(t * 2.4) * .04;
  },
};
// The page's side: whom an order is for, and the small bar with the name and what they are doing.
export function star(x) {
  const { view, sim, org, $, esc } = x, V = view.actors, el = document.createElement('section'); el.id = 'starb'; el.className = 'glass'; el.hidden = true; el.setAttribute('aria-live', 'polite'); document.body.append(el);
  let text = '', was = ''; const said = (s, n) => { s = s.replace(/ (Started|Now [^.]*)\.$/, ''); if (s.startsWith(n)) s = s.slice(n.length).replace(/^[:\s]+/, ''); return s ? s[0].toUpperCase() + s.slice(1) : ''; };
  function on(id, o = {}) {
    if (!id || id === 'ceo' || x.story?.on || view.lead && !view.lead.look) return false; if (!V.get(id)?.on) return false; if (view.walk.on) x.DO.walkend(); text = said(o.text || '', V.get(id).who.name);
    if (!view.starStart(id, { pick: null, busy: null, ...o })) return false; view.sel = null; if (!$('dash').hidden) x.DO.dclose(); if (x.small()) { x.mn?.tuck(); x.DO.close(); x.cmd?.hide?.(); } return true;
  }
  // a: the order, l: what came out of it. Tea and cleaning are done by whoever is free, so that one is looked for.
  function order(a, l, C) {
    const ok = l.filter(r => r.ok); if (!ok.length) return; const first = q => C.who(q || []).find(i => i !== 'ceo'), staff = k => sim.staff.filter(s => s.svc === k).map(s => s.id), say = ok[0].en;
    if (a.do === 'tea') { const o = view.staged ? null : sim.tea.list.at(-1), L = staff('serve'), who = () => ok[0].k.startsWith('p:') ? ok[0].k.slice(2) : L.find(i => V.get(i)?.job?.some?.(q => q.oid === o?.id)) || L.find(i => V.get(i)?.on); return on(who(), { text: say, pick: who, busy: b => o ? o.to.some(p => p.s === 'wait' || p.s === 'way') : !!b.job }); }
    if (a.do === 'clean') { const r = C.room(a.room), L = staff('clean'), who = () => L.find(i => V.get(i)?.goal?.ask === r) || L.find(i => V.get(i)?.job) || L.find(i => V.get(i)?.on); return on(who(), { text: say, pick: who, busy: b => !!b.job || view.dirt?.some(d => d.ask === r) }); }
    const id = a.do === 'task' ? ok.find(r => V.get(r.who)?.on)?.who : ['call', 'act', 'say', 'mail', 'job', 'look', 'stop', 'resume'].includes(a.do) ? first(a.who) : a.do === 'repair' ? sim.fac.fixer : ['buy', 'buyok', 'order'].includes(a.do) ? sim.buy.who('quote') : ['approve', 'sendback'].includes(a.do) ? sim.tasks.find(t => t.id === a.id)?.who : null;
    if (id) on(id, { text: say });
  }
  function bar() {
    const s = view.star; document.body.classList.toggle('starring', !!s); el.hidden = !s; if (!s) { was = ''; return; } const p = s.a.who, h = `${x.chip(p)}<div><b>${esc(p.name)}</b><span>${esc(text || x.role(p))}</span></div><button class="ib" data-k="starend" aria-label="Stop following" title="Stop following"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`; if (h !== was) { was = h; el.innerHTML = h; }
  }
  view.onStar = () => { bar(); x.layout(); }; return { on, order, bar, DO: { starend: () => view.starEnd(true) } };
}
