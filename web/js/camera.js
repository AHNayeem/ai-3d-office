// Ways to look at the office, added to View: the cinematic camera, the floor plan from above, walking somebody around by hand, layers and picture quality.
import * as THREE from 'three';
import { buildCeiling } from './ceiling.js';
import { isSitting } from './people.js';
import { ROOMS, W, D, FH, LIFT, seats, open, heads, tall } from './plan.js';
import { site, put } from './layouts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), CX = W / 2, CZ = D / 2, smooth = k => k * k * (3 - 2 * k);
// Slow moves for the film: [floor, seconds, lens, from, to, look from, look to]. Heights count from the floor.
const SHOTS = [
  [0, 9, 30, [52, 16, 50], [34, 10, 46], [18, 2, 12], [18, 1.5, 13]], [0, 8, 34, [23.2, 1.7, 31], [23.2, 1.9, 21.5], [23.2, 1.7, 14], [23.4, 1.5, 13.6]], [0, 8, 32, [27.4, 3.4, 21.4], [20.6, 2.5, 20.4], [23.4, 1.1, 15], [23.6, 1.1, 15]],
  [0, 9, 36, [9.2, 3, 22], [9, 2.4, 9.4], [3.6, .9, 15], [3.2, .9, 9]], [0, 8, 34, [19, 3.2, 20], [18.6, 2.2, 15.4], [15.2, 1, 14.6], [14.8, 1.1, 14.2]], [0, 8, 34, [17, 3, 12], [21.8, 2, 6.2], [20.6, 1, 3], [20.4, 1.1, 1.4]], [0, 8, 34, [30.8, 2.8, 6.6], [26, 2.6, 4.4], [28.1, .9, 2.4], [28.2, .9, 2.3]], [0, 8, 34, [28.4, 3, 13.2], [34.8, 2.3, 13.4], [32, .9, 9.8], [31.6, .9, 9.6]], [0, 8, 34, [7.6, 2.8, 5.4], [3.6, 1.9, 4.2], [1, 1.1, 1.8], [.9, 1.2, 1.6]], [0, 9, 34, [29, 2.6, 22.2], [34.6, 2.3, 21.6], [32.2, .8, 17.6], [32, .8, 17.4]],
];
// The same moves in another plan: each belongs to a room and goes where the room went. The coffee shop is filmed from its tables.
const OF = ['', '', '', 'dev', 'ceo', 'cafe', 'meet', 'fin', 'it', 'lounge'], moved = (s, i) => OF[i] === 'cafe' ? [0, 8, 40, [28.9, 2.2, 21.9], [31.6, 1.9, 20], [35.8, 1.1, 18.4], [36.6, 1.1, 18.6]] : [...s.slice(0, 3), ...s.slice(3).map(([x, y, z]) => { const [a, b] = put(OF[i], x, z); return [a, y, b]; })];
const UP = [[8, 34, [30, 9, 34], [8, 7, 32], [18, .5, 12], [16, .5, 12]], [8, 34, [22.6, 2.8, 21.8], [13.4, 2.4, 21.2], [17.9, 1, 16], [17.9, 1.1, 14.6]]];
export const QUALITY = ['auto', 'low', 'medium', 'high', 'ultra'];
const LEVEL = { low: [1, 0, 1024, 0, 2], medium: [1.25, 1, 2048, 1, 4], high: [1.5, 1, 2048, 1, 4], ultra: [2.25, 1, 4096, 1, 4] }; // sharpness, soft contact shade, shadow map, glow, smooth edges

export const CAMERA = {
  // Back to the usual camera. keep: the caller moves the camera itself.
  calm(keep) { if (this.star) this.starEnd(); const was = this.cine || this.plan || this.lead; if (this.cine) this.film(false, true); if (this.plan) this.above(false, true); if (this.lead) this.leadEnd(); if (was && !keep) this.home(true); },
  lens(f) { if (this.cam.fov !== f) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } },

  /* film */
  film(on, quiet) {
    if (on === !!this.cine) return; if (on) { this.calm(true); this.follow = this.fly = null; this.watching = null; this.cine = { i: -1, t: 0, back: this.floor, list: [...SHOTS.map((s, i) => site.cut ? moved(s, i) : s), ...this.org.floors.slice(1).flatMap((_, i) => (i ? UP.slice(0, 1) : UP).map(s => [i + 1, ...s]))] }; this.ctl.enabled = false; }
    else { const b = this.cine.back; this.cine = null; this.ctl.enabled = true; this.lens(32); if (this.floor !== b) { this.go(b); this.onFloor?.(); } if (!quiet) this.home(true); } this.onMode?.();
  },
  cineStep(dt) {
    const c = this.cine; let s = c.list[c.i]; if (!s || (c.t += dt) >= s[1]) { c.i = (c.i + 1) % c.list.length; c.t = 0; s = c.list[c.i]; if (s[0] !== this.floor) { this.go(s[0]); this.onFloor?.(); } this.lens(s[2]); }
    const k = smooth(c.t / s[1]), y = s[0] * FH, l = (a, b) => V(...a).lerp(V(...b), k).add(V(0, y, 0)); this.cam.position.copy(l(s[3], s[4])); this.ctl.target.copy(l(s[5], s[6])); this.cam.lookAt(this.ctl.target);
  },

  /* floor plan: straight from above with a long lens, so that nothing leans */
  above(on, quiet) {
    if (on === this.plan) return; if (on) { this.calm(true); if (this.walk.on) this.stroll(false); } this.plan = on; this.follow = this.fly = null; this.ctl.enableRotate = !on; this.ctl.minPolarAngle = on ? 0 : .12; this.ctl.maxDistance = on ? 320 : 100; this.lens(on ? 11 : 32);
    if (on) { const p = this.goalPad || this.pad, w = Math.max(200, this.w - p.l - p.r), h = Math.max(200, this.h - p.t - p.b), k = Math.min(w / (site.x1 - site.x0 + 2.4), h / (D + 2.4)), d = this.h / k / (2 * Math.tan(this.cam.fov * Math.PI / 360)), y = this.floor * FH; this.cam.position.set(CX, y + Math.min(310, d), CZ + .01); this.ctl.target.set(CX, y, CZ); this.ctl.update(); } else if (!quiet) this.home(true); this.onMode?.();
  },

  /* walking somebody by hand */
  // look: only looking at somebody, who goes on with their work. The first step taken with the joystick makes it walking.
  leadable(id, look) { const a = this.actors.get(id); if (look && a?.on && !a.ride && !a.coming) return true; return !!a?.on && !a.coming && !a.ride && !a.who.guest && a.act !== 'off' && a.visit !== 5; },
  leadStart(id, cam = 'orbit', look = false) {
    const a = this.actors.get(id); if (this.lead?.a === a) { if (look) this.leadCamera(cam); else if (this.lead.look && this.leadable(id)) this.leadTake(); return true; } if (!this.leadable(id, look)) return false; if (this.walk.on) this.stroll(false); this.calm(true); this.bye(); if (a.floor !== this.floor) { this.go(a.floor); this.onFloor?.(); }
    this.lead = { a, cam: '', run: false, look: true }; this.walk.keys.clear(); this.walk.stick = [0, 0]; if (!look) this.leadTake(true); this.leadCamera(cam); this.onLead?.(); this.onMode?.(); return true;
  },
  // Take over from looking: the person stands up and goes where the joystick says.
  leadTake(quiet) {
    const L = this.lead, a = L.a; if (!this.leadable(a.who.id)) return false; L.look = false; for (const g of this.talks) if (g.l.includes(a)) g.t = g.i = 1e9; const S = a.seat && seats[a.seat]; if (S && !a.walk) { a.pos.x = S.ax ?? a.pos.x; a.pos.z = S.az ?? a.pos.z; } Object.assign(a, { lead: true, walk: null, seat: null, pose: 'stand', look: null, hold: false, eating: false, wait: 0, then: null, visit: null, slack: false, job: null, goal: null, busy: 0, usual: a.speed, drive: [0, 0], hail: 0 }); a.carry(0);
    if (!open(a.pos.x, a.pos.z, a.floor)) { let best = null; for (let r = .2; r < 3 && !best; r += .2) for (let k = 0; k < 16 && !best; k++) { const x = a.pos.x + Math.sin(k * .3927) * r, z = a.pos.z + Math.cos(k * .3927) * r; if (open(x, z, a.floor)) best = [x, z]; } if (best) [a.pos.x, a.pos.z] = best; }
    if (!quiet) { this.leadCamera('orbit'); this.onLead?.(); } return true;
  },
  leadEnd(quiet) {
    const L = this.lead; if (!L) return; const a = L.a; this.lead = null; if (!L.look) { a.lead = false; a.drive = null; a.speed = a.usual; } this.ctl.enabled = true; this.lens(32); this.cam.near = .5; this.shell(); this.walk.keys.clear(); this.walk.stick = [0, 0]; this.walk.turn = 0;
    if (!quiet && a.on && !L.look) a.act === 'off' ? this.exit(a) : a.go(this.target(a.who, a.act), a.act === 'break' ? () => { a.eating = true; } : null); this.onLead?.(); this.onMode?.();
  },
  // Eye level, close to the person: behind them with a free look all around, their face, or from the side.
  leadCamera(cam) {
    const L = this.lead, a = L.a, f = a.group.rotation.y, low = a.cart ? a.who.body === 'clean' ? .35 : .9 : 0; L.cam = cam; this.follow = null; this.fly = null; this.ctl.enabled = false; this.cam.near = .1;
    const [turn, el, dist, h, fov] = { ...(L.look && !a.walk && isSitting(a.pose) ? { orbit: [.95, .36, 2.5, 1.05, 50], portrait: [.62, .24, 1.35, 1.2, 38], profile: [Math.PI / 2, .16, 1.75, 1.05, 44] } : { orbit: [L.look ? .7 : Math.PI - .5, .1, 2.3, 1.42, 54], portrait: [.28, .03, 1.2, 1.53, 38], profile: [Math.PI / 2, .03, 1.75, 1.3, 44] }) }[cam] || [Math.PI, .1, 2.3, 1.42, 54]; L.sat = !a.walk && isSitting(a.pose); Object.assign(L, { turn, az: f + turn, el: low ? .4 : el, dist: low ? 1.9 : dist, h: low || h, free: 0, near: 1, wide: false }); this.lens(fov);
    if (cam === 'profile' && this.sight(L) < .8 && this.sight(L, L.az + Math.PI) > this.sight(L)) { L.az += Math.PI; L.turn += Math.PI; } this.shell(); this.leadCam(0); this.onLead?.();
  },
  // How much of the way from the person to the camera is clear: walls, glass, shelves. 1 is all of it.
  sight(L, az = L.az) { const p = L.a.pos; return this.clear(p.x, p.z, p.x + Math.sin(az) * Math.cos(L.el) * L.dist, p.z + Math.cos(az) * Math.cos(L.el) * L.dist, L.a.floor); },
  clear(x0, z0, x1, z1, f) {
    let best = 1; const dx = x1 - x0, dz = z1 - z0, inn = x0 > site.x0 && x0 < site.x1 && z0 > 0 && z0 < D, hit = (a, b, c, d) => { let t0 = 0, t1 = 1; for (const [p, v, lo, hi] of [[x0, dx, a, c], [z0, dz, b, d]]) { if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) return; continue; } let u = (lo - p) / v, w = (hi - p) / v; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return; } if (t0 > 0 && t0 < best) best = t0; }, m = .16;
    for (const l of [heads[f], tall[f]]) for (const q of l || []) if (!(q[4] > 2.3)) hit(q[0] - m, q[1] - m, q[2] + m, q[3] + m); if (inn) { if (x1 < site.x0 + .2) best = Math.min(best, (site.x0 + .2 - x0) / dx); if (x1 > site.x1 - .2) best = Math.min(best, (site.x1 - .2 - x0) / dx); if (z1 < .2) best = Math.min(best, (.2 - z0) / dz); } return Math.max(.05, best);
  },
  leadDrag(dx, dy) { const L = this.lead; L.az -= dx * .0055; L.el = Math.max(-.32, Math.min(1.25, L.el + dy * .0042)); L.free = 4; },
  leadZoom(k) { const L = this.lead; if (L.cam === 'orbit') L.dist = Math.max(.75, Math.min(14, L.dist * k)); else this.lens(Math.max(18, Math.min(70, this.cam.fov * k))); },
  leadStep(dt) {
    const L = this.lead, a = L.a, w = this.walk; if (!a.on || L.look && a.ride) return this.leadEnd(true); if (L.look && (a.floor !== this.floor)) { this.go(a.floor); this.onFloor?.(); } const K = w.keys, on = (...l) => l.some(k => K.has(k)) ? 1 : 0, fw = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - w.stick[1], sd = on('KeyD') - on('KeyA') + w.stick[0], tn = on('ArrowLeft', 'KeyQ') - on('ArrowRight', 'KeyE') + w.turn, n = Math.hypot(fw, sd); let vx = 0, vz = 0; if (tn) { L.az += tn * 1.7 * dt; L.free = 2; } if (n > .05 && L.cam !== 'orbit') this.leadCamera('orbit');
    if (L.look) { if (n > .05) this.leadTake(); else if (L.cam === 'orbit' && L.free <= 0 && !a.walk) L.az += dt * .12; if (L.look) { if (L.sat !== (!a.walk && isSitting(a.pose))) this.leadCamera(L.cam); return; } }
    if (n > .05) { const v = (L.run || on('ShiftLeft', 'ShiftRight') ? 2.7 : 1.35) * Math.min(1, n), dx = this.ctl.target.x - this.cam.position.x, dz = this.ctl.target.z - this.cam.position.z, d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d; vx = (fx * fw - fz * sd) / n * v; vz = (fz * fw + fx * sd) / n * v; }
    const e = Math.min(1, dt * 9); a.drive[0] += (vx - a.drive[0]) * e; a.drive[1] += (vz - a.drive[1]) * e; const ok = (x, z) => { if (!open(x, z, a.floor)) return false; for (const b of this.actors.values()) if (b !== a && b.on && !b.ride && b.floor === a.floor) { const d = Math.hypot(b.pos.x - x, b.pos.z - z); if (d < .42 && d < Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z)) return false; } return true; };
    const mx = a.drive[0] * dt, mz = a.drive[1] * dt, x0 = a.pos.x, z0 = a.pos.z, k = Math.max(1, Math.ceil(Math.hypot(mx, mz) / .08)); for (let i = 0; i < k; i++) { if (ok(a.pos.x + mx / k, a.pos.z)) a.pos.x += mx / k; if (ok(a.pos.x, a.pos.z + mz / k)) a.pos.z += mz / k; }
    const went = Math.hypot(a.pos.x - x0, a.pos.z - z0) / Math.max(dt, 1e-4); if (n > .05 && went < .1) { a.drive[0] *= .6; a.drive[1] *= .6; } a.speed = Math.max(.7, Math.hypot(...a.drive)); L.went = (L.went || 0) + went * dt; L.lift = this.org.floors.length > 1 && Math.hypot(a.pos.x - LIFT.x, a.pos.z - LIFT.front) < 1.4;
  },
  leadCam(dt) {
    const L = this.lead, a = L.a, t = this.ctl.target; L.free -= dt; if (L.cam === 'orbit' && L.free <= 0 && (L.look ? a.walk : Math.hypot(...a.drive) > .3)) { const d = a.group.rotation.y + Math.PI - L.az, e = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(e) < 2.2) L.az += e * Math.min(1, dt * 1.3); }
    const wide = L.dist > 4.6; if (wide !== L.wide) { L.wide = wide; this.shell(); } const want = wide ? 1 : Math.max(.2, this.sight(L) - .05); L.near += (want - L.near) * (dt ? Math.min(1, dt * (want < L.near ? 14 : 3)) : 1); const el = wide ? Math.max(.5, L.el) : L.el, r = L.dist * L.near, y = a.pos.y;
    t.set(a.pos.x, y + L.h, a.pos.z); this.cam.position.set(t.x + Math.sin(L.az) * Math.cos(el) * r, t.y + Math.sin(el) * r, t.z + Math.cos(L.az) * Math.cos(el) * r); if (!wide) this.cam.position.y = Math.max(y + .25, Math.min(y + 2.6, this.cam.position.y));
  },
  leadRide(f) { const L = this.lead; if (!L || f === L.a.floor) return; const a = L.a; a.setFloor(f); a.pos.x = LIFT.x; a.pos.z = LIFT.front + .2; a.group.rotation.y = 0; this.go(f); this.leadCamera(L.cam); this.onFloor?.(); },

  /* layers */
  setLayer(k, on) { this.layers[k] = on ?? !this.layers[k]; this.shell(); this.furnish(); this.facT = 0; this.paintFloors(); this.onMode?.(); },
  shell() { const w = this.walk.on, on = this.indoor = !this.plan && (w || this.layers.ceiling || !!this.inside || (!!this.lead && !this.lead.wide) || !!this.star?.in), f = this.floor; if (on && !this.ceils[f]) this.scene.add(this.ceils[f] = buildCeiling(f)); for (const k in this.ceils) this.ceils[k].visible = on && +k === f; this.roof.visible = w || (this.layers.ceiling && !this.plan); this.showDevices?.(); },
  furnish() { const show = !this.layers.empty; this.scene.traverse(o => { if (o.userData.fur) o.visible = show; }); },
  paintFloors() { if (!this.sim) return; const m = this.heatOn || (this.layers.zones ? 'zone' : null); this.heat.show(m === 'zone' ? this.sim.dev.rooms.map((r, i) => ({ ...r, hue: i * .381966 % 1 })) : m ? this.sim.fac.air() : [], m, this.floor); },

  /* picture quality: automatic starts high and steps down when the device is slow */
  setQuality(q) {
    if (!QUALITY.includes(q)) return; this.quality = q; const [px, ao, sh, glow, ms] = LEVEL[q === 'auto' ? 'high' : q]; this.px = q === 'ultra' ? Math.min(px, Math.max(1.5, devicePixelRatio)) : Math.min(devicePixelRatio, px); this.ao.enabled = !!ao; this.ao.n = q === 'ultra' ? 20 : 12; this.comp.glow.enabled = !!glow; if (this.comp.samples !== ms) this.comp.make(ms); const s = this.sun.shadow; if (s.mapSize.x !== sh) { s.mapSize.set(sh, sh); s.map?.dispose(); s.map = null; } this.resize(); this.onMode?.();
  },
};
