// The story the tour tells: one morning in the office, from the dark to a full house. For every chapter it puts people, light and air where they belong,
// for every sentence it says where the camera stands and what happens in the picture, at the moment the voice speaks of it.
// It is only a picture: nobody is checked in, no task is given and nothing is saved.
import * as THREE from 'three';
import { AGENTS } from './agents.js';
import { ROOMS, FH, DOOR, PUNCH, seats, findPath, isFree } from './plan.js';
import { put } from './layouts.js';
import { TourFx, up } from './tourfx.js';
import { shots } from './shots.js';
const GUEST = 'tourguest', first = s => s.split(' ')[0], CLOCK = { dawn: 402, first: 521, team: 538, ceo: 560, maple: 577, tasks: 594, visitor: 615, meeting: 641, empty: 676, breaks: 765, upstairs: 800, business: 830, sync: 862, omni: 873, track: 884, safety: 900, bye: 1000 };
export class Stage {
  constructor(x) { this.x = x; this.view = x.view; this.fx = new TourFx(x); this.cues = []; this.t = 0; }
  a(id) { const a = this.view.actors.get(id); return a?.on ? a : null; }
  // Somebody with this job, even when people were added, renamed or have left.
  who(id, dept) { const l = this.x.sim.staff; return this.view.actors.get(id) && l.some(s => s.id === id) ? id : l.find(s => s.kind === 'human' && !s.svc && s.dept === dept && !(seats[s.seat]?.f))?.id || l.find(s => s.kind === 'human' && !s.svc && !(seats[s.seat]?.f))?.id; }
  room(id) { return ROOMS.find(r => r.id === id); }
  mid(id, h = 2.6) { const r = this.room(id); return r && [(r.r[0] + r.r[2]) / 2, (r.f || 0) * FH + h, (r.r[1] + r.r[3]) / 2]; }
  begin() {
    const { view, x } = this, s = x.sim.staff; this.cast0 = { dev1: this.who('h1', 'dev'), megan: this.who('h11', 'dev'), sales: this.who('h5', 'sales'), sales2: this.who('h13', 'sales'), fin: this.who('h12', 'fin'), hr: this.who('h6', 'admin'), lead: this.who('h2', 'dev'), serve: s.find(p => p.svc === 'serve' && p.kind === 'human')?.id || s.find(p => p.svc === 'serve')?.id, desk: s.filter(p => p.svc === 'desk').at(-1)?.id, note: s.find(p => p.svc === 'note')?.id, host: s.find(p => p.svc === 'host')?.id, vac: s.filter(p => p.svc === 'clean').map(p => p.id) };
    this.had = [view.sky2, view.cut.has('coffee')]; view.mood = { min: 402, lit: new Set(), low: .24, hall: .4, screens: .05, plain: true }; view.stage(true); this.guest(); this.M = shots(view); this.fx.show(true); this.x.layout();
  }
  guest() { const v = this.view, look = v.looks.Female_Adult_14 ? 'Female_Adult_14' : Object.keys(v.looks)[0]; if (v.actors.get(GUEST)) return; const a = v.join({ id: GUEST, name: 'Grace Wilson', note: 'Visitor', kind: 'human', look, guest: true }); a.act = 'work'; }
  end() { const v = this.view; this.cues = []; this.fx.wipe(true); this.fx.show(false); this.x.i3?.play(false); this.x.a3?.clear(); v.kiosk = null; v.watching = null; v.mood = null; v.cut.delete('coffee'); for (const d of this.spills || []) v.scene.remove(d); this.spills = []; for (const a of v.actors.values()) if (a.sp0) { a.speed = a.sp0; a.sp0 = 0; } v.leave(GUEST); this.keep = null; }

  /* people */
  still(a) { Object.assign(a, { act: 'work', job: null, look: null, eating: false, visit: null, wait: 0, coming: null, after: null, goal: null, then: null, hold: false, hail: 0, tap: 0, say: 0, salute: 0, busy: 0, backTo: null, slack: false, point: null, out2: true, walk: null }); if (a.sp0) { a.speed = a.sp0; a.sp0 = 0; } a.carry(0); }
  home(a) { const s = a.who; return s.svc === 'clean' ? s.dock : s.svc === 'note' ? s.dock || s.seat : s.seat; }
  // who: 'all', 'none' (only the robots) or a test. at: some of them somewhere else.
  cast(who, at = {}) {
    const v = this.view; v.endTalks(); v.bye(); for (const a of v.actors.values()) { this.still(a); if (a.who.guest) { a.hide(); continue; } const s = a.who, n = at[s.id] ?? this.home(a), here = at[s.id] != null || s.kind === 'robot' || who === 'all' || typeof who === 'function' && who(s); if (!here || !n) { a.hide(); continue; } typeof n === 'string' ? seats[n] ? a.place(n) : a.hide() : this.stand(a, n); } if (at[GUEST]) { const g = v.actors.get(GUEST); typeof at[GUEST] === 'string' ? g.place(at[GUEST]) : this.stand(g, at[GUEST]); }
  }
  stand(a, p) { a.walk = null; a.seat = null; a.on = true; a.setFloor(p.f || 0); a.pos.x = p.x; a.pos.z = p.z; a.pose = 'stand'; a.look = null; if (p.to) { a.group.rotation.y = Math.atan2(p.to[0] - p.x, p.to[1] - p.z); a.face(...p.to); } }
  fast(a, k) { a.sp0 ||= a.speed; a.speed = a.sp0 * k; }
  // A point on the way to a seat, d metres before it is reached.
  before(from, seat, d) { const s = seats[seat], l = [from, ...findPath(from.x, from.z, s.ax, s.az, s.f || 0)]; let left = d; for (let i = l.length - 1; i > 0; i--) { const a = l[i], b = l[i - 1], n = Math.hypot(a.x - b.x, a.z - b.z); if (n >= left) { const k = left / n; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, to: [a.x, a.z] }; } left -= n; } return { ...from, to: [l[1]?.x ?? from.x, l[1]?.z ?? from.z] }; }
  // A little ahead of somebody who walks: there the light goes on.
  ahead(a, d = 3) { const w = a.walk; let x = a.pos.x, z = a.pos.z; for (const q of w ? w.pts.slice(w.i) : []) { const n = Math.hypot(q.x - x, q.z - z); if (n >= d) return [x + (q.x - x) * d / n, a.floor * FH + 2.35, z + (q.z - z) * d / n]; d -= n; x = q.x; z = q.z; } return [x, a.floor * FH + 2.35, z]; }
  // Somebody brings a cup: the last steps of the way, and the cup on the table.
  bring(id, to, d = 4.5) { const a = this.view.actors.get(id), t = this.a(to), n = t && this.view.spot(t), s = seats[n]; if (!a || !s) return null; const o = seats[a.who.seat]; this.still(a); this.stand(a, this.before({ x: o.ax ?? o.x, z: o.az ?? o.z }, n, d)); a.carry(1); return { a, go: done => a.go({ x: s.ax, z: s.az, f: s.f }, () => { a.face(...(s.cup || [s.x, s.z])); this.view.later(a, .9, () => { a.carry(0); this.view.serve(n); if (!t.walk) t.hail = 0; done?.(); }); }) }; }

  /* agents and light */
  // An agent is there, says a few words, and the log on the board keeps it.
  agent(k, at, text, o = {}) { if (!at) return; this.x.a3.put(k, new THREE.Vector3(...at), text, Math.floor(at[1] / FH), o.stay || 8); this.fx.pulse(at, AGENTS[k].color, 2); if (o.log !== false) this.fx.log(k, o.log || text, this.now()); }
  now() { return this.view.mood.min; }
  lit(...l) { l.forEach(i => this.view.mood.lit.add(i)); }
  all() { this.lit(...ROOMS.map(r => r.id)); }
  over(a) { return this.beside(a, .66, 1.5)(); }

  /* the chapters: how everything stands when one begins */
  set(id) {
    const v = this.view, C = this.cast0, m = v.mood; this.id = id; this.cues = []; this.fx.wipe(); this.x.a3.clear(); this.x.i3.play(false); v.kiosk = null; v.watching = null; v.cut.delete('coffee'); for (const d of this.spills || []) v.scene.remove(d); this.spills = []; for (const c of Object.values(v.cups)) c.until = 0; if (!v.staged) v.stage(true); this.guest();
    Object.assign(m, { min: CLOCK[id], from: CLOCK[id], low: .3, hall: 1, screens: 1, auto: false, alarm: false, open: false, notes: [], title: '' }); m.lit.clear(); this.base = null; ({
      dawn: () => { Object.assign(m, { low: .24, hall: .42, screens: .05 }); const q = [[23.6, 18.4], [21.4, 19.6]], at = {}; C.vac.forEach((i, n) => { if (q[n]) at[i] = { x: q[n][0], z: q[n][1] }; }); this.cast('none', at); C.vac.forEach(i => { const a = this.a(i); if (a) a.busy = 1; }); },
      first: () => { Object.assign(m, { low: .36, hall: .6, screens: .05, auto: true }); this.cast(s => s.svc === 'guard', { [C.host]: 'none',  [C.dev1]: { x: DOOR + 1.1, z: 30, to: [DOOR, 23] } }); },
      team: () => { Object.assign(m, { low: .3, hall: .8, auto: true }); this.cast(s => !!s.svc, { [C.dev1]: seats[v.actors.get(C.dev1)?.who.seat] ? v.actors.get(C.dev1).who.seat : 'dev3' }); this.enter(); },
      visitor: () => { this.all(); this.cast('all', { [GUEST]: { x: 25.55, z: 21.2, to: [25.4, 20.2] } }); },
      meeting: () => { this.all(); this.cast('all'); },
      empty: () => { this.all(); this.cast('all'); },
      breaks: () => { this.all(); const l = [...v.actors.values()].filter(a => a.who.kind === 'human' && !a.who.svc && !a.who.guest && a.who.id !== 'ceo' && !seats[a.who.seat]?.f), at = {}, to = ['cafe0', 'cafe1', 'cafe4', 'cafe5', 'cafe8', 'cafe9', 'ver0', 'ver1', 'lib0', 'cafe12', 'cafe13', 'rail0'].filter(k => seats[k]); l.forEach((a, i) => { if (to[i]) at[a.who.id] = to[i]; }); this.cast('all', at); for (const i in at) { const a = v.actors.get(i); if (/^cafe/.test(at[i])) a.eating = true; else v.serve(at[i]); } },
    }[id] || (() => { this.all(); this.cast('all'); }))(); v.day = undefined; for (const o of ROOMS) { const L = v.lampOf?.(o.id); if (L) L.level = m.lit.has(o.id) ? 1 : m.low; } v.hall = m.hall; v.screenK = m.screens; this.board();
  }
  // The whole team on the way in, one after the other.
  enter() { const v = this.view, l = [...v.actors.values()].filter(a => a.who.kind === 'human' && !a.who.svc && !a.who.guest && a.who.id !== this.cast0.dev1 && !seats[a.who.seat]?.f); l.forEach((a, i) => { this.still(a); const s = a.who.seat, p = i < l.length * .55 ? this.before({ x: DOOR + (i % 3 - 1) * .5, z: 21.6 }, s, 3 + i * 2.1) : { x: DOOR + (i % 3 - 1) * .55, z: 24.4 + (i - l.length * .55) * 1.05, to: [DOOR, 21] }; this.stand(a, p); a.go(s); }); }

  /* the sentences: [camera, [moment 0 to 1, what happens], ...] */
  line(id, i) {
    const v = this.view, M = this.M, C = this.cast0, F = this.fx, x = this.x, m = v.mood, A = k => v.actors.get(k), ceo = () => this.a('ceo'), wide = (r, f) => M.wide(r, f), near = (a, o) => a?.on ? M.near(a, o) : null, air = M.over([31, 12, 40], [29.4, 11.2, 38.6], [18.6, 0, 13.4], null, 36), dept = re => this.rooms.find(r => r.f && r.dept && re.test(r.en)), all = Object.keys(AGENTS), home = k => { const L = x.a3.l[k]; return [L.home.x, 2.75, L.home.z]; }, call = (k, at) => [at, () => { this.agent(k, home(k), AGENTS[k].job[0], { log: false, stay: 60 }); F.busy(k); }], seat = i => seats[A(i)?.who.seat], crew = r => { const a = [...v.actors.values()].find(q => q.on && !q.cart && q.who.dept === r.dept && q.floor === r.f); return near(a, { dist: 2.2, fov: 56 }) || wide(r.id); }, cut = (s, tall) => s && Object.assign(s, { cut: true, tall });
    const L = {
      'dawn.0': () => [M.over([40, 17, 47], [36, 15, 44.5], [18.2, 0, 12.4], null, 34)()],
      'dawn.1': () => [M.over([35, 14, 39], [32.5, 12.6, 36.5], [18.4, .4, 12], null, 36)(), [.1, () => { all.forEach((k, n) => setTimeout(() => F.pulse(home(k), AGENTS[k].color, 2), n * 260)); F.busy('', true); }]],
      'dawn.2': () => [M.over([32, 12.4, 35.5], [30.6, 11.4, 34], [19, .4, 12.4], null, 35)(), call('pahara', .02), call('apon', .24), call('jonaki', .45), call('shitol', .8)],
      'dawn.3': () => [M.over([8, 12.4, 35], [9.6, 11.4, 33.4], [17.4, .4, 10.4], null, 36)(), call('panji', .02), call('kolom', .24), call('dak', .47), call('urja', .73)],
      'dawn.4': () => { const l = C.vac.map(k => this.a(k)).filter(Boolean), a = l[0]; return [a ? cut(M.watch(a, near(a, { dist: 2.6, fov: 54 }))) : wide('recep'), [.12, () => { x.a3.clear(); l.forEach((q, n) => { q.busy = 0; q.go(this.home(q)); F.name(q); }); }]]; },

      'first.0': () => { const a = A(C.dev1); this.fast(a, 1.15); a.go({ x: PUNCH.x + .1, z: PUNCH.z }); return [M.watch(a, M.move(0, [25.9, 1.6, 28.9], [25.2, 1.58, 28], [23.8, 1.3, 27], null, 50)), [.3, () => F.name(a)]]; },
      'first.1': () => { const a = A(C.dev1); a.walk = null; this.stand(a, { x: PUNCH.x + .1, z: PUNCH.z, to: [PUNCH.rx, PUNCH.z] }); a.tap = 4; this.lit('recep'); return [M.move(0, [23.75, 1.62, 19.55], [23.5, 1.58, 19.85], [22, 1.32, 21.25], null, 47), [.02, () => this.agent('pahara', [PUNCH.rx - .25, 1.72, PUNCH.z - .1], 'Welcome', { log: 'Card read, door opened' })], [.25, () => F.pulse([PUNCH.rx, 1.25, PUNCH.z], '#4be08a')], [.6, () => { a.hail = 1.6; }]]; },
      'first.2': () => { const a = A(C.dev1), p = [PUNCH.rx, 1.3, PUNCH.z]; a.tap = 1.5; return [M.move(0, [23.7, 1.62, 19.7], [23.5, 1.58, 19.85], [22.12, 1.34, 21.25], null, 42), [.1, () => F.fly(p, [21.7, 1.72, 21], 'pahara', `${x.esc(first(a.who.name))} is in, ${F.time(this.now())}`, 1.3, 4)], [.15, () => F.pulse(p, '#4be08a', 2)], [.7, () => a.go(a.who.seat)]]; },
      'first.3': () => { const a = A(C.dev1); if (!a.walk && a.seat !== a.who.seat) a.go(a.who.seat); this.fast(a, 1.25); this.lit('recep'); return [this.keep = M.trail(a, 1.75, 60), [.05, () => this.agent('jonaki', this.ahead(a, 3.4), 'Lights on', { log: 'Lights on, somebody came in' })], [.35, () => { const r = this.roomOf(a.who.seat); this.lit(r); const q = this.mid(r); F.arc(this.ahead(a, 1), q, AGENTS.jonaki.color, 4); }], [.55, () => this.agent('jonaki', this.ahead(a, 4), 'This way', { log: false })]]; },
      'first.4': () => { const a = A(C.dev1), at = this.ahead(a, 2.6); this.keep ||= M.trail(a, 1.75, 60); return [this.keep, [.02, () => { this.x.a3.l.jonaki.back = true; this.agent('shitol', this.ahead(a, 3.6), 'Cooling to 24°', { log: 'Air on, 29° to 24°' }); F.temp(() => { const p = a.pos; return [p.x + .1, 2.02, p.z]; }, 29, 24, 4); }]]; },
      'first.5': () => { const a = A(C.dev1); if (a.walk || a.seat !== a.who.seat) { this.still(a); a.place(a.who.seat); } this.keep = null; x.a3.clear(); F.wipe(); m.screens = .05; m.hall = 1; this.lit(this.roomOf(a.who.seat)); return [cut(near(a, { dist: 2.1, fov: 50 })), [.1, () => F.name(a)], [.45, () => { m.screens = 1; const s = seats[a.who.seat]?.mon; if (s) F.pulse([s.x, (seats[a.who.seat].f || 0) * FH + s.y, s.z], '#7fe0dc', 2); }]]; },

      'team.0': () => [M.over([31.5, 10.2, 32.5], [29.6, 9.2, 30.4], [20, 0, 13.6], null, 42)(), [.3, () => this.agent('jonaki', this.mid('work'), 'Lights on', { log: 'Lights on, room by room' })], [.55, () => this.agent('shitol', this.mid('fin'), 'Air on', { log: 'Air on where people are' })]],
      'team.1': () => { this.all(); this.cast('all'); return [air()]; },
      'team.2': () => { this.all(); const id = C.megan, s = seat(id), mon = s?.mon; if (!mon) return [near(A(id), {}) || wide('dev')]; v.desk(id, x.pcc); v.fly = null; return [cut(M.screen(s, mon)), [.55, () => { v.watching = null; const p = this.a(C.dev1); this.place2(near(p, { dist: 2.1, fov: 54 }) || wide('dev')); if (p) F.name(p); }]]; },
      'team.3': () => { const a = A(C.sales); v.watching = null; return [near(a, { turn: 1.2 }) || wide('work'), [.1, () => F.name(a)]]; },
      'team.4': () => { const a = A(C.fin); return [near(a) || wide('fin'), [.08, () => F.name(a)]]; },
      'team.5': () => { const a = A(C.hr); return [near(a) || wide('hr'), [.08, () => F.name(a)]]; },
      'team.6': () => { const to = C.sales2 || C.sales, b = this.bring(C.serve, to, 5); if (!b) return [M.cafe()]; return [cut(near(this.a(to), { turn: 1.2, dist: 2.7, fov: 56 })), [0, () => { b.go(); F.name(b.a); F.log('dak', 'Tea order sent to the kitchen', this.now()); }]]; },

      'ceo.0': () => [M.eye([17.9, 1.6, 17.9], [17.4, 1.57, 17.3], [14.6, 1.1, 13], null, 58, 0, 'ceo')(), [.2, () => F.name(ceo())]],
      'ceo.1': () => { const a = ceo(); return [near(a, { dist: 1.75 }) || wide('ceo'), [0, () => { if (a) { a.say = 9; F.say(a, 'How are we doing today?'); } }]]; },
      'ceo.2': () => { const a = ceo(); return [near(a, { dist: 2, turn: 1.3, fov: 52 }) || wide('ceo'), [0, () => a && this.agent('dak', this.over(a), 'Your briefing', { log: 'Morning briefing for the CEO', stay: 14 })], [.32, () => a && F.note(this.beside(a, -.62, 1.72), '<b>Good</b><span>The team is in</span>', 9)], [.55, () => a && F.note(this.beside(a, -.66, 1.5), '<b>Late</b><span>A couple of tasks</span>', 9, 'xnt am')], [.75, () => a && F.note(this.beside(a, -.7, 1.28), '<b>Your yes</b><span>A few things wait</span>', 9)]]; },
      'ceo.3': () => [air()],

      'maple.0': () => { const a = ceo(); return [near(a, { dist: 2.2, turn: .5, fov: 52 }) || wide('ceo'), [.5, () => a && F.note(this.beside(a, .7, 1.75), '<i class="xwv"><u></u><u></u><u></u><u></u></i><span><b>Maple</b><small>Voice agent, listening</small></span>', 30, 'xmp')]]; },
      'maple.1': () => { const a = ceo(); return [near(a, { dist: 1.7, turn: .9 }) || wide('ceo'), [0, () => { if (a) { a.say = 9; F.say(a, 'Could somebody bring me a glass of water?'); } }]]; },
      'maple.2': () => { const a = ceo(), k = this.mid('coffee', 2.2); F.wipe(); return [M.over([27, 9.6, 30], [25.8, 8.8, 28.4], [17.6, .2, 9.6], null, 40)(), [.05, () => a && F.arc([a.pos.x, 1.5, a.pos.z], k, '#7fe0dc', 5)], [.1, () => a && F.fly([a.pos.x, 1.7, a.pos.z], k, 'dak', 'A glass of water, please', 1.7, 3)], [.2, () => F.log('dak', 'Takes the order to the kitchen', this.now())]]; },
      'maple.3': () => { const b = this.bring(C.serve, 'ceo', 11.5); if (!b) return [M.cafe()]; this.water = b; b.go(); return [cut(M.trail(b.a, 2.2, 60)), [.05, () => F.name(b.a)]]; },
      'maple.4': () => { const c = ceo(); let a = A(C.serve); if (!c) return [air()]; const s = seats[v.spot(c)]; if (a.walk) { this.still(a); this.stand(a, { x: s.ax, z: s.az, to: s.cup || [s.x, s.z] }); a.tap = .8; v.serve(v.spot(c)); } return [near(c, { dist: 2.3, turn: 1.2, fov: 54 }), [0, () => { a.say = 4; F.say(a, 'Here is your water. Enjoy.'); }], [.5, () => { c.hail = 1.2; }], [.8, () => a.go(a.who.seat)]]; },
      'maple.5': () => [air()],

      'tasks.0': () => { const a = ceo(), b = A(C.megan); return [M.over([22, 9.4, 30.5], [20.6, 8.6, 29], [10.6, .2, 12], null, 42)(), [.42, () => a && F.arc([a.pos.x, 1.5, a.pos.z], [b.pos.x, 1.4, b.pos.z], AGENTS.dak.color, 6)], [.45, () => a && F.fly([a.pos.x, 1.7, a.pos.z], [b.pos.x, 1.6, b.pos.z], 'dak', 'New task', 2.2, 3)], [.6, () => { F.pulse([b.pos.x, 1.4, b.pos.z], AGENTS.dak.color); F.name(b); }]]; },
      'tasks.1': () => { const b = A(C.megan); return [near(b, { dist: 2, fov: 50 }) || wide('dev'), [0, () => this.agent('dak', this.over(b), 'A new task', { log: `New task for ${first(b.who.name)}` })], [.35, () => { this.note1 = F.ask(this.beside(b, -.62, 1.45), 'dak', ['Pictures for the client', 'Due on Thursday'], 'Start'); }], [.85, () => this.note1?.yes('Started')]]; },
      'tasks.2': () => { F.wipe(); return [air()]; },
      'tasks.3': () => { const b = A(C.megan); return [near(b, { dist: 1.8, turn: 1.3 }) || wide('dev'), [0, () => { b.say = 5; F.say(b, 'That one is finished.'); }], [.55, () => { b.hail = 1.3; }]]; },
      'tasks.4': () => { const a = ceo(); F.wipe(); return [near(a, { dist: 2, turn: 1.2, fov: 50 }) || wide('ceo'), [.08, () => { if (a) this.note1 = F.ask(this.beside(a, -.6, 1.62), 'dak', ['Pictures for the client', `Finished by ${x.esc(first(A(C.megan).who.name))}`], 'Approve'); }], [.6, () => { this.note1?.yes('Approved'); F.log('dak', 'The work is approved', this.now()); }]]; },

      'visitor.0': () => { const g = A(GUEST); this.scan(.2, 1.9); return [M.move(0, [23.9, 1.62, 22.5], [24.1, 1.58, 22.1], [25.5, 1.3, 20.4], null, 48), [0, () => { g.tap = 3; this.agent('apon', [25.95, 1.78, 20.1], 'Welcome', { log: 'A visitor at the kiosk', stay: 30 }); }], [.35, () => F.name(g)]]; },
      'visitor.1': () => { this.scan(2.1, 3.9); return [M.move(0, [24.3, 1.62, 21.5], [24.45, 1.56, 21.35], [25.42, 1.3, 20.25], null, 48)]; },
      'visitor.2': () => { const h = A(C.sales); this.scan(5.6, 7.4); F.wipe(); return [cut(near(h, { dist: 1.9, fov: 50 }) || wide('work')), [0, () => this.agent('dak', this.over(h), 'Your guest is here', { log: 'Asks the host about the guest' })], [.2, () => { this.note1 = F.ask(this.beside(h, -.62, 1.5), 'apon', ['Grace Wilson', 'At the reception'], 'Let them in'); }]]; },
      'visitor.3': () => { const h = A(C.sales); return [near(h, { dist: 1.7, turn: 1.1 }) || wide('work'), [0, () => { h.say = 3; h.hail = 1.4; this.note1?.yes('Yes'); }], [.1, () => F.log('apon', 'The host said yes', this.now())]]; },
      'visitor.4': () => { this.scan(7.6, 12); F.wipe(); return [cut(M.move(0, [24.45, 1.56, 21.35], [24.55, 1.52, 21.2], [25.42, 1.28, 20.25], null, 48)), [.05, () => { F.pulse([25.4, 1.25, 20.2], '#4be08a'); this.agent('apon', [25.95, 1.78, 20.1], 'The pass is ready', { log: 'Pass made, three rooms' }); }]]; },
      'visitor.5': () => { const g = A(GUEST), d = A(C.desk), s = pickSeat(['sofa0', 'sofa1'], 'cafe0'); v.kiosk = null; x.a3.clear(); if (d) { this.still(d); this.stand(d, { x: 26.2, z: 18.2, to: [29, 17.8] }); d.go({ x: seats[s].ax, z: seats[s].az - .1 + .9, exact: isFree(seats[s].ax, seats[s].az + .8, 0) }); } this.stand(g, { x: 25.4, z: 19.2, to: [27, 18.2] }); this.fast(g, .92); g.go(s); return [cut(M.trail(g, 2.1, 60)), [.1, () => d && F.name(d)], [.6, () => F.log('dak', 'Tea for the guest', this.now())]]; },
      'visitor.6': () => { const g = A(GUEST), s = pickSeat(['sofa0', 'sofa1'], 'cafe0'); if (g.seat !== s) { this.still(g); g.place(s); } const a = A(C.serve); this.still(a); this.stand(a, { x: seats[s].ax, z: seats[s].az, to: [seats[s].x, seats[s].z] }); a.carry(1); return [cut(near(g, { dist: 2.1, turn: .8, fov: 52 })), [0, () => { g.say = 4; F.say(g, 'Thank you. That was easy.'); v.later(a, .6, () => { a.carry(0); v.serve(s); v.later(a, 1.4, () => a.go(a.who.seat)); }); }]]; },
      'visitor.7': () => { const g = A(GUEST), h = A(C.sales), t = pickSeat(['sofa2', 'sofa3'].filter(k => k !== g.seat), 'cafe1'); this.still(h); h.place(t); h.say = 20; h.heed = null; return [cut(M.C ? wide('lounge') : M.eye([28.9, 1.6, 21.6], [29.4, 1.56, 21.2], [32.4, .95, 18], null, 58, 0, 'lounge')()), [.08, () => { F.name(h); F.name(g); }], [.75, () => F.log('apon', 'The pass has ended', this.now() + 40)]]; },

      'meeting.0': () => { m.title = 'New website'; m.notes = [{ w: 'note', en: 'Starts in two minutes' }]; return [M.eye([30.8, 1.62, 4.15], [30.4, 1.58, 4], [27, 1.35, .8], null, 60, 0, 'meet')(), [.02, () => this.agent('panji', this.spot('meet', 28.1, 1.3, 2.35), 'Room booked', { log: 'Meeting room ready' })], [.45, () => { const [a, b] = [this.mid('meet', 2.5), this.spot('meet', 28.1, .2, 2.5)]; F.arc(a, b, AGENTS.panji.color, 3); }]]; },
      'meeting.1': () => { x.a3.clear(); this.meet(true); return [cut(M.eye([30.9, 1.62, .9], [30.6, 1.6, 1.05], [26.6, 1.05, 3.2], null, 62, 0, 'meet')())]; },
      'meeting.2': () => { this.meet(); const n = A(C.note); return [cut(near(n, { dist: 2, fov: 52 }) || wide('meet')), [0, () => { this.agent('kolom', this.beside(n, .7, 1.75)(), 'May I take notes?', { log: 'Asks before taking notes' }); n.writing = true; }]]; },
      'meeting.3': () => { const a = A(C.lead), N = first(a.who.name); a.say = 9; m.notes = []; return [near(a, { dist: 1.9, fov: 50 }) || wide('meet'), [0, () => F.say(a, 'The new website goes live on Monday.', 9)], [.2, () => { m.notes = [{ w: N, en: 'Yes, please.' }]; }], [.5, () => { m.notes = [...m.notes, { w: N, en: 'The new website goes live on Monday.' }]; }], [.85, () => { m.notes = [...m.notes, { w: N, en: 'We need the last pictures by Friday.' }]; }]]; },
      'meeting.4': () => { const N = first(A(C.lead).who.name), G = first(A(C.megan).who.name); F.wipe(); return [cut(M.eye([29.2, 1.66, 4.2], [28.9, 1.68, 3.7], [28.1, 1.8, .1], null, 44, 0, 'meet')(), 78), [.35, () => { m.notes = [{ w: 'Main point', en: 'The new website goes live on Monday.' }]; }], [.55, () => { m.notes = [...m.notes, { w: 'Decision', en: 'The launch date stays.' }]; }], [.72, () => { m.notes = [...m.notes, { w: 'Task', en: `${G}: send the last pictures, by Friday` }, { w: 'Task', en: `${N}: check the start page, by Monday` }]; }]]; },
      'meeting.5': () => { x.a3.clear(); const o = this.mid('meet', 1.8), l = [C.megan, C.lead, C.sales, 'ceo'].map(k => seat(k)).filter(s => s && !s.f); return [cut(M.over([35, 9.6, 25.5], [33.4, 8.8, 23.8], [21.4, .2, 6.6], null, 44)()), [0, () => this.agent('kolom', o, 'The notes are ready', { log: 'Notes ready and sent' })], [.3, () => l.forEach((s, n) => { const p = [s.x, 1.5, s.z]; F.arc(o, p, AGENTS.kolom.color, 5, n * .2); F.fly(o, p, 'dak', 'Meeting notes', 1.8 + n * .15, 3); })]]; },

      'empty.0': () => { this.meet(); m.notes = []; const l = this.table(); l.slice(1).forEach((k, n) => { const a = A(k); this.view.later(a, .1 + n * .35, () => a.go(a.who.seat)); }); return [M.eye([30.9, 1.62, .9], [30.7, 1.6, 1], [26.6, 1.05, 3.2], null, 62, 0, 'meet')()]; },
      'empty.1': () => { this.table().forEach(k => { const a = A(k); this.still(a); a.place(this.home(a)); }); const n = A(C.note); if (n) { this.still(n); n.place(this.home(n)); } return [cut(wide('meet', 62)), [0, () => this.agent('jonaki', this.spot('meet', 28.1, 1.5, 2.3), 'Nobody here', { log: 'Lights off in the Meeting Room' })], [.6, () => m.lit.delete('meet')]]; },
      'empty.2': () => [wide('meet', 60), [0, () => { x.a3.l.jonaki.back = true; this.agent('shitol', this.spot('meet', 27.6, 1.6, 2.2), 'Air off', { log: 'Air off in the Meeting Room' }); }]],
      'empty.3': () => [M.over([37, 6.4, 1.5], [35.6, 6, .6], [18.5, -.4, -9.4], null, 40)(), [0, () => { this.agent('urja', [17, 3.05, -8.5], 'Sun power', { log: 'Solar panels carry a part of the load', stay: 12 }); for (let i = 0; i < 4; i++) F.arc([13 + i * 3.4, 1.9, -7 - i % 2 * 3], [5, 2, -4.6], AGENTS.urja.color, 7, i * .3); }]],
      'empty.4': () => { const a = this.a(C.vac[0]), p = [23.9, 18.4]; const d = this.spill(...p); if (!a) return [M.cafe()]; this.still(a); this.stand(a, { x: p[0], z: p[1], to: [21.4, 21] }); const S = near(a, { dist: 2.7, fov: 52 }); this.stand(a, { x: 21.4, z: 21, to: p }); this.fast(a, 1.1); return [cut(M.watch(a, S)), [.28, () => { F.name(a); a.go({ x: p[0], z: p[1], exact: 1 }, () => { a.busy = 1; this.wash = { a, d, t: 2.6 }; }); }]]; },
      'empty.5': () => [air()],

      'breaks.0': () => [M.C ? M.cafe() : wide('coffee', 64), [.15, () => { [...v.actors.values()].filter(a => a.on && /^cafe/.test(a.seat || '')).slice(0, 4).forEach((a, i) => { a.say = 3 + i * 2; }); }]],
      'breaks.1': () => { const a = [...v.actors.values()].find(q => q.on && /^(ver|rail)/.test(q.seat || '')); return [cut(near(a, { dist: 2.3, fov: 56 }) || M.cafe()), [.52, () => { const l = [...v.actors.values()].find(q => q.on && /^lib/.test(q.seat || '')); this.place2(near(l, { dist: 2.3, fov: 54 }) || wide('lib')); }]]; },

      'upstairs.0': () => { const r = x.org.cpd && this.rooms.find(q => q.f && q.dept === x.org.cpd.id); return r && [crew(r)]; },
      'upstairs.1': () => { const a = ceo(); if (!this.has('cpd')) return null; return [cut(near(a, { dist: 2, turn: 1.1, fov: 50 }) || wide('ceo')), [0, () => a && this.agent('dak', this.over(a), 'A purchase', { log: 'Brings a purchase for approval' })], [.25, () => { if (a) this.note1 = F.ask(this.beside(a, -.62, 1.55), 'dak', ['Six office chairs', 'Best of three offers'], 'Approve'); }]]; },
      'upstairs.2': () => { const a = ceo(); if (!this.has('cpd')) return null; return [near(a, { dist: 1.75, turn: .8 }) || wide('ceo'), [.35, () => { this.note1?.yes('Approved'); if (a) a.hail = 0; F.log('dak', 'Order sent to the supplier', this.now()); }]]; },
      'upstairs.3': () => { const r = this.rooms.find(q => q.f && /tender/i.test(q.en)); return r && [crew(r)]; },
      'upstairs.4': () => { const r = this.rooms.find(q => q.kind === 'xp'); return r && [wide(r.id)]; },
      'business.0': () => { const r = dept(/^account/i); return r && [crew(r)]; }, 'business.1': () => { const r = dept(/payroll/i); return r && [crew(r)]; }, 'business.2': () => { const r = dept(/\bcto\b/i); return r && [crew(r)]; }, 'business.3': () => { const r = dept(/\berp\b/i); return [r ? wide(r.id) : air()]; }, 'business.4': () => { const r = dept(/\berp\b/i); return [r ? wide(r.id) : air()]; },
      'track.0': () => [M.over([39, 17, 47], [36, 16, 45.5], [18.2, 0, 12.4])()], 'track.1': () => [air()],

      'safety.0': () => { const c = M.C; return [M.eye([c ? 19.6 : 20.4, 1.62, c ? 3.6 : 6.2], [c ? 19.8 : 20.6, 1.58, c ? 3.4 : 5.6], [21, 1.25, 1.2], null, 58, 0, c ? 'coffee' : '')(), [.42, () => x.i3.play(true)]]; },
      'safety.1': () => { x.i3.play(true); m.alarm = m.open = true; this.out(); return [cut(M.eye([23.3, 1.62, 14.6], [23.3, 1.58, 15.6], [23.2, 1.3, 23], null, 56)()), [0, () => { this.agent('pahara', [23.2, 2.5, 20.6], 'Please leave now', { log: 'Alarm, every door opened', stay: 14 }); if (this.x.story.voice) { x.i3.snd.siren(true); } }], [.16, () => x.i3.snd.siren(false)]]; },
      'safety.2': () => { x.i3.arrows(true); m.open = true; v.cut.add('coffee'); m.lit.delete('coffee'); return [M.over([33, 13, 38], [31.4, 11.8, 36.4], [19.6, 0, 13.4], null, 38)(), [.3, () => F.log('urja', 'Power off in the Coffee Shop', this.now())], [.32, () => F.note(this.mid('coffee', 2.4), '<b>Power off</b>', 6, 'xnt am')]]; },
      'safety.3': () => { m.alarm = false; x.a3.clear(); const n = this.safe(), t = F.note([29.6, 2.75, 29.2], '<b>0</b><span>outside</span>', 60, 'xnt big'); return [cut(M.move(0, [35, 1.75, 34.6], [34.2, 1.7, 34], [29.6, 1.2, 29.2], null, 50)), ...[...Array(10)].map((_, i) => [.1 + i * .075, () => { const w = Math.round(n * (i + 1) / 10); t.e.firstChild.textContent = w; t.tw = 0; if (i === 9) { t.e.lastChild.textContent = 'everybody is out'; t.e.classList.add('ok'); F.log('pahara', 'Everybody is counted', this.now() + 3); } }])]; },

      'bye.0': () => [M.over([31, 12, 40], [30, 11.6, 39], [18.6, 0, 13.4], null, 36)(), [.12, () => { F.busy('', true); all.forEach((k, n) => { const b = all[(n + 3) % 8]; F.arc(home(k), home(b), AGENTS[k].color, 16, n * .25); F.pulse(home(k), AGENTS[k].color); }); }]],
      'bye.1': () => { const a = this.a(C.megan); return [cut(near(a, { dist: 1.9, turn: 1.3 }) || wide('dev'))]; },
      'bye.2': () => [cut(M.over([33, 13.6, 43], [40, 18, 49.5], [18.4, 0, 12.6], null, 34)())],
    }, f = L[`${id}.${i}`]; if (f) return f(); if (id === 'sync' || id === 'omni') return [M.over([33 - i, 13.5 - i * .3, 41 - i], [32 - i, 13.2 - i * .3, 40 - i], [18.6, 0, 13.4], null, 36)()]; return null;
  }
  // Which sentences there is a place for in this office.
  can(id, i) { const up = re => this.rooms.some(q => q.f && re.test(q.en)); if (id === 'upstairs') return i < 3 ? this.has('cpd') : i === 3 ? up(/tender/i) : this.rooms.some(q => q.kind === 'xp'); if (id === 'business' && i < 3) return up([/^account/i, /payroll/i, /\bcto\b/i][i]); return true; }
  has() { const o = this.x.org; return !!o.cpd && this.rooms.some(q => q.f && q.dept === o.cpd.id); }
  get rooms() { return this.x.sim.dev.rooms; }
  roomOf(seat) { return seats[seat]?.room || this.x.sim.dev.rooms.find(r => r.seats.includes(seat))?.id; }
  spot(r, x, z, h) { const [a, b] = put(r, x, z); return [a, h, b]; }
  // Beside somebody, as the camera sees it: the place moves along with the camera.
  beside(a, side, h) { return () => { const c = this.view.cam.position, d = Math.atan2(c.x - a.pos.x, c.z - a.pos.z); return [a.pos.x + Math.cos(d) * side, a.floor * FH + h, a.pos.z - Math.sin(d) * side]; }; }
  scan(t, max) { this.view.kiosk = { v: this.vis ||= { id: 'tour', name: 'Grace Wilson', company: '', why: 'meet', host: this.cast0.sales, look: 'Female_Adult_14', photo: false, at: 600, len: 60, ok: true }, t, max }; }
  table() { const C = this.cast0, l = this.x.sim.staff.filter(s => s.dept === 'dev' && s.kind === 'human' && s.id !== C.lead && seats[s.seat]?.room === 'dev' || s.id === C.sales2).slice(0, 5).map(s => s.id); return [C.lead, ...l]; }
  // The people round the table, or on the last steps to it.
  meet(come) { const n = ['meet1', 'meet5', 'meet2', 'meet6', 'meet0', 'meet7'].filter(k => seats[k]), C = this.cast0, N = this.view.actors.get(C.note); this.table().forEach((k, i) => { const a = this.view.actors.get(k), s = n[i]; if (!a || !s) return; this.still(a); if (come) { const [x, z] = [28.1, 6]; this.stand(a, this.before({ x, z }, s, Math.min(9, 1.2 + i * .9))); a.go(s); } else a.place(s); }); if (N && seats.note) { this.still(N); N.place('note'); N.writing = !come; } }
  spill(x, z) { const v = this.view; v.spill(x, z, 0); const d = v.dirt.pop(); (this.spills ||= []).push(d.m); return d.m; }
  // Everybody walks out to the meeting point.
  out() { const v = this.view; let n = 0; for (const a of v.actors.values()) { if (!a.on || a.floor || a.who.kind === 'robot' || a.who.guest) continue; const k = n++; this.still(a); this.fast(a, 1.5); this.stand(a, k < 9 ? { x: 22.4 + k % 3 * .8, z: 16.6 + Math.floor(k / 3) * 1.5, to: [DOOR, 23] } : k < 16 ? { x: DOOR + (k % 2 - .5) * .9, z: 24.4 + (k - 9) * .8, to: [26, 29] } : { x: a.pos.x, z: a.pos.z }); if (k < 16) a.go(this.line3(k)); else a.go(this.line3(k)); } }
  line3(k) { return { x: 26.6 + k % 10 * .82, z: 28.9 + Math.floor(k / 10) * .85, exact: 1, f: 0 }; }
  safe() { const v = this.view; let n = 0; for (const a of v.actors.values()) { if (a.who.kind === 'robot' || a.who.guest) continue; const p = this.line3(n++); this.still(a); if (n > 40) { a.hide(); continue; } this.stand(a, { ...p, to: [p.x + Math.sin(n * 7) * .6, 34] }); } return n; }

  // The name and the colour of whoever speaks a sentence.
  speaker(by) { if (!by) return null; const A = AGENTS[by], C = this.cast0, n = id => this.view.actors.get(id)?.who.name.split(' ')[0]; if (A) return [A.name[0], A.color]; return [{ maple: 'Maple', ceo: this.x.org.boss.name, serve: n(C.serve), dev: n(C.megan), host: n(C.sales), guest: 'Grace', lead: n(C.lead) }[by] || '', '#7fe0dc']; }
  /* running */
  play(id, i, first) { if (first || this.id !== id) this.set(id); this.fx.tidy(); this.view.watching = id === 'team' && i === 2 ? this.view.watching : null; const r = this.line(id, i); this.cues = r ? r.slice(1).map(([at, f]) => ({ at, f })) : []; if (r?.[0]?.cut) this.x.a3.clear(); return r?.[0] || null; }
  place2(s) { if (s) this.x.story.place(s, true); }
  // k: how far the sentence is.
  at(k) { for (const c of this.cues) if (!c.ok && k >= c.at) { c.ok = 1; try { c.f(); } catch (e) { console.warn('tour', e); } } }
  // part: how far the chapter is, 0 to 1. The clock of the story walks on with it.
  tick(dt, still, part = 0) {
    const v = this.view, m = v.mood; if (!m) return; this.fx.tick(dt, still); if (still) return; const l = Object.values(CLOCK), n = l[l.indexOf(m.from) + 1] ?? m.from + 6; m.min = m.from + Math.min(n - m.from - 1, { dawn: 34, visitor: 16, meeting: 28 }[this.id] || 9) * part;
    if (this.wash) { const w = this.wash; w.t -= dt; w.a.group.rotation.y += dt * 2.6; w.d.scale.setScalar(Math.max(.01, w.t / 2.6)); if (w.t <= 0) { w.a.busy = 0; w.d.visible = false; this.wash = null; w.a.go(this.home(w.a)); } }
    if ((this.bt = (this.bt || 0) - dt) > 0) return; this.bt = .3; if (m.auto) for (const a of v.actors.values()) if (a.on && a.who.kind === 'human' && a.who.svc !== 'guard') { const r = v.roomOf(a); if (r) m.lit.add(r); } this.board();
  }
  board() { const v = this.view, m = v.mood, F = this.fx, p = [...v.actors.values()].filter(a => a.on && a.who.kind === 'human' && !a.who.guest).length; F.set('clock', F.time(m.min)); F.set('in', p); F.set('lit', m.lit.size); F.set('kw', (1.6 + m.lit.size * .34 + p * .09 * (m.screens > .5)).toFixed(1)); }
}
const pickSeat = (l, or) => l.find(k => seats[k]) || or;
