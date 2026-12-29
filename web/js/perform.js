// What a command looks like: the person gets up, answers and goes to do it, where everybody can see it. Only the picture; the work itself is kept by sim.js.
import { ROOMS, isFree, seats, chairMesh } from './plan.js';
import { put } from './layouts.js';
import { isSitting } from './people.js';

const PRINTERS = [[27.9, 13.35, 27.9, 14.4], [6.6, 21.35, 6.6, 22.3]], MINE = 6; // MINE marks somebody who is carrying out a command
export const PERFORM = {
  // Can this person be moved by a command now?
  ready(id) { const a = this.actors.get(id); return a?.on && !a.lead && !a.ride && !a.job && !a.cart && !a.coming && ![5, 7, 4, 3].includes(a.visit) && ['work', 'idle', 'meet', 'break'].includes(a.act) && a.who.svc !== 'note' && !this.drilling ? a : null; },
  // Somewhere free to stand in a room.
  standIn(room, taken = []) {
    const o = ROOMS.find(r => r.id === room); if (!o) return null; const f = o.f || 0, [x0, z0, x1, z1] = o.r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let k = 0; k < 200; k++) { const r = .8 + k * .025, w = Math.random() * 6.283, x = cx + Math.sin(w) * r, z = cz + Math.cos(w) * r; if (x > x0 + .5 && x < x1 - .5 && z > z0 + .5 && z < z1 - .5 && isFree(x, z, f) && !taken.some(q => Math.hypot(q.x - x, q.z - z) < .8)) return { x, z, exact: 1, f }; } return null;
  },
  // kind: task, say, mail, phone, fix, wave, stand, walk, back, verandah. Gives true when the person moves.
  perform(id, kind, o = {}) {
    const a = this.actors.get(id); if (!a?.on || a.cart) return false; if (!this.ready(id)) { if (!a.walk && !a.lead && a.act !== 'pray') { a.hail = 2.2; return true; } return false; }
    if (this.greet?.a === a) this.bye(); for (const g of this.talks) if (g.l.includes(a)) g.t = g.i = 1e9; a.hold = false; a.slack = false; a.eating = false; if (a.act === 'meet') a.backTo ||= a.seat; a.wait = 0; a.then = null; a.visit = MINE; a.look = null; const turn = a.turnNo = (a.turnNo || 0) + 1, mine = () => a.visit === MINE && a.turnNo === turn, S = a.seat && seats[a.seat];
    const go = (p, fn) => a.go(p, () => { if (mine()) fn(); }), after = (s, fn) => this.later(a, s, () => { if (mine()) fn(); }), pose = p => { a.pose = p; }, home = () => { a.pose = 'stand'; a.out2 = false; this.home2(a); };
    const talk = (s, fn) => { pose('talk'); a.say = s; after(s, fn); }, hail = fn => { pose('stand'); a.hail = 1.5; after(1.6, fn); }, phone = (s, fn) => { pose(a.av ? 'phone' : 'stand'); after(s, fn); };
    // gets up from the chair and turns to whoever is watching
    const up = fn => { const c = this.cam.position, look = () => a.face(c.x, c.z); if (S && isSitting(S.pose)) go({ x: S.ax, z: S.az, f: S.f }, () => { look(); fn(); }); else { a.walk = null; look(); fn(); } };
    if (kind === 'back') { a.visit = 1; this.home2(a); return true; }
    if (kind === 'wave') return up(() => hail(() => after(1, home))), true;
    if (kind === 'stand') return up(() => { pose('stand'); after(o.sec || 25, home); }), true;
    if (kind === 'say') return up(() => hail(() => talk(o.sec || 5, home))), true;
    if (kind === 'mail') return up(() => phone(4.5, () => hail(home))), true;
    if (kind === 'phone') return up(() => hail(() => phone(6, () => talk(3, home)))), true;
    if (kind === 'guide') { go({ x: 26.6, z: 17.4, f: 0 }, () => { const p = this.standIn('lounge'); if (!p) return home(); go(p, () => { if (o.guest?.on) a.face(o.guest.pos.x, o.guest.pos.z); talk(4, home); }); }); return true; }
    if (kind === 'walk') { let n = 0; const step = () => { const p = this.standIn(['work', 'recep', 'lounge', 'coffee', 'dev', 'lib'][Math.floor(Math.random() * 6)]) || this.standIn('recep'); if (!p || n++ > 3) return home(); go(p, () => after(1.5, step)); }; up(step); return true; }
    if (kind === 'verandah') { const used = new Set([...this.actors.values()].flatMap(q => [q.seat, q.walk?.seat])), n = ['ver0', 'ver1', 'ver2', 'ver3', 'ver4', 'ver5', 'rail0', 'rail1'].find(k => seats[k] && !used.has(k)); if (!n) return home(), false; go(n, () => after(o.sec || 60, home)); return true; }
    if (kind === 'fix') { const p = o.room && this.standIn(o.room); if (!p) return up(() => hail(() => phone(5, home))), true; up(() => hail(() => go(p, () => { a.tap = 3; after(3.2, () => { a.tap = 0; phone(3, () => { a.tap = 2.5; after(2.6, () => hail(home)); }); }); }))); return true; }
    // a new task: answers, fetches the papers from the printer and starts at the desk
    const P = !a.floor && PRINTERS.map((q, i) => i ? [...put('dev', q[0], q[1]), ...put('dev', q[2], q[3])] : q).map(q => [Math.hypot(q[0] - a.pos.x, q[1] - a.pos.z), q]).sort((x, y) => x[0] - y[0])[0];
    up(() => hail(() => talk(2.2, () => { if (!P || P[0] > 26 || a.who.svc) return home(); go({ x: P[1][0], z: P[1][1], exact: 1, f: 0 }, () => { a.face(P[1][2], P[1][3]); a.tap = 1.8; after(2.2, home); }); }))); return true;
  },
  // An announcement: everybody on this floor looks up and raises a hand, the reception says it aloud.
  hear() { let n = 0; for (const a of this.actors.values()) if (a.on && !a.cart && !a.who.guest && !a.who.quiet && !a.walk && a.act !== 'pray' && a.act !== 'off') setTimeout(() => { if (a.on && !a.walk) a.hail = 2; }, 1500 + n++ % 12 * 140); const r = [...this.actors.values()].find(a => a.on && a.who.svc === 'desk' && this.ready(a.who.id)); if (r) this.perform(r.who.id, 'say', { sec: 6 }); return r?.who.id || null; },
  // The one who welcomes people walks along with a visitor to the lounge.
  escort(g) { const h = [...this.actors.values()].find(a => a.seat === 'recepB' && !a.walk && a.who.svc === 'desk' && this.ready(a.who.id)); if (h) this.perform(h.who.id, 'guide', { guest: g }); },
  // The two at the reception sit and work. The one at the right gets up for whoever comes, the other goes on working and takes over during breaks. The chair rolls back for that. The chair rolls back for that.
  deskLife(dt) {
    const K = this.rchairs ||= ['recepA', 'recepB'].map(n => { const g = chairMesh(), s = seats[n]; g.position.set(s.x, 0, s.z); g.rotation.y = s.ry; this.scene.add(g); return { n, g, s, k: 0, t: 0 }; });
    this.helper = false; for (const c of [K[1], K[0]]) {
      const a = [...this.actors.values()].find(o => o.on && (o.seat === c.n || o.walk?.seat === c.n)), sits = a && a.seat === c.n && !a.walk; c.g.visible = !this.floor;
      if (sits) {
        let need = this.greet?.a === a || this.talks.some(g => g.l.includes(a) && g.l.some(o => o.who.guest)); const helps = c.n === 'recepB' || !this.helper; if (c.n === 'recepB') this.helper = true; if (!need && helps) for (const o of this.actors.values()) if (o !== a && o.on && !o.floor && o.who.guest && Math.abs(o.pos.x - 23.5) < 3.2 && o.pos.z > 16.3 && o.pos.z < 20.2) { need = true; break; }
        c.t = need ? 3 : c.t - dt; const talks = this.talks.some(g => g.l.includes(a)); if (c.t > 0 && isSitting(a.pose)) a.pose = 'greet'; else if (c.t <= 0 && !talks && !isSitting(a.pose) && !(a.say > 0)) a.pose = 'type';
      }
      const to = sits && isSitting(a.pose) ? 0 : 1, d = to - c.k; if (Math.abs(d) > .001) { c.k += d * Math.min(1, dt * 4); const q = c.k * .5; c.g.position.set(c.s.x - Math.sin(c.s.ry) * q, 0, c.s.z - Math.cos(c.s.ry) * q); }
    }
  },
};
