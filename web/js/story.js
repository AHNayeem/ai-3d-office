// The guided tour: about six minutes with a recorded voice, in English. The camera follows the voice: one calm shot for every sentence. Between two shots the camera glides over when the way is free, otherwise one picture melts into the next. It never goes black.
// It can be paused, every chapter can be chosen, and the voice can be switched off.
import { AGENTS } from './agents.js';
import { NARRATION } from './narration.js';
import { TIMES } from './voicetimes.js';
import { Part, load, locked, loud, unlock, wake } from './voice.js';
import { Film } from './film.js';
import { shots, pose } from './shots.js';
export const TWWORDS = { stT: ['Office tour', 'অফিস ট্যুর'], stPrev: ['Back', 'আগের'], stNext: ['Next', 'পরের'], stPause: ['Pause', 'থামান'], stGo: ['Continue', 'চালান'], stSample: ['The office is closed now, so the tour shows a working morning.', 'অফিস এখন বন্ধ, তাই ট্যুরে একটা নমুনা সকাল দেখানো হচ্ছে।'], stVoice: ['Voice', 'ভয়েস'], stStop: ['Leave the tour', 'ট্যুর শেষ'], stIn: ['in the office', 'জন অফিসে'], stLit: ['rooms lit', 'রুমে আলো'], stKw: ['kW in use', 'কিলোওয়াট চলছে'] };
const GAP = .15, MELT = 1.1, soft = k => k * k * k * (k * (6 * k - 15) + 10), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Which agents fly to their work with a sentence.
const ACTS = { 'door.1': ['pahara'], 'visitor.0': ['apon'], 'ceo.1': ['dak'], 'meeting.0': ['panji'], 'meeting.1': ['kolom'], 'agents.0': Object.keys(AGENTS), 'agents.1': ['jonaki', 'shitol'], 'agents.2': ['urja'], 'ask.2': ['dak'] };
export class Story {
  constructor(x) { this.x = x; this.on = false; this.voice = x.keep.get('tourvoice') !== '0'; this.film = new Film(x); }
  get L() { return 0; }
  get lang() { return 'en'; }
  chapters() {
    const { sim, org } = this.x, R = sim.dev.rooms, M = shots(this.x.view, sim), up = org.floors.length > 1, cpd = up && org.cpd && R.find(r => r.dept === org.cpd.id), tn = up && R.find(r => /tender|টেন্ডার/i.test(r.en + r.bn)), xp = up && R.find(r => r.kind === 'xp'), bus = up && (R.find(r => r.f && r.dept && /^account/i.test(r.en)) || R.find(r => r.f && r.dept && /payroll|\bcto\b/i.test(r.en)));
    const see = r => r && (() => M.wide(r.id)), dep = re => up && R.find(r => r.f && r.dept && re.test(r.en)), erp = dep(/\berp\b/i); M.S.upstairs = [cpd, tn, xp].map(see); M.S.business = [dep(/^account/i), dep(/payroll/i), dep(/\bcto\b/i), erp, erp].map(see); if (!M.S.business.some(Boolean)) M.S.business = [0, 0, 0, M.S.ceo[0], M.S.ceo[0]]; return NARRATION.map(([id, name, lines]) => ({ id, name, lines: lines.map((w, i) => ({ w, i, shot: M.S[id][i] })).filter(l => l.shot) })).filter(c => c.lines.length);
  }
  start() { const { view } = this.x; wake(); loud(this.voice ? 1 : 0); this.list = this.chapters(); this.on = true; this.paused = false; this.c = this.l = 0; this.move = this.v = null; view.calm(true); view.follow = view.fly = null; view.ctl.enabled = false; this.from = view.floor; const { sim } = this.x; if (!sim.isOpen || [...view.actors.values()].filter(a => a.on && a.who.kind !== 'robot').length < 8) view.stage(true); this.list = this.chapters(); this.x.layout(); this.x.chrome(); this.begin(); }
  // The opening stands for a moment, and the first picture is there behind it. Browsers keep a page silent until the first click or key.
  async begin() {
    const run = this.run = {}; this.mute = locked(); this.intro = true; this.film.open(this.mute && this.voice); this.place(this.list[0].lines[0].shot()); this.move.lead = 1e9; this.paint(); this.sound(this.list[0].id); await new Promise(r => { this.pass = r; setTimeout(r, this.mute && this.voice ? 7000 : 3400); }); if (this.run !== run) return; this.intro = false; this.film.clear(); this.go();
  }
  // The first click or key anywhere turns the sound on; the sentence starts again so that nothing is missed.
  async heard() { if (!this.mute) return; await unlock(); if (locked()) return; this.mute = false; this.pass?.(); if (this.on && !this.intro && this.part) { this.done = 0; this.say(0); } if (this.on) this.paint(); }
  stop() {
    if (!this.on) return; const { view } = this.x; this.on = this.intro = false; this.run = null; this.film.shut(); this.part?.stop(); this.part = null; this.move = null; view.comp.hold(); view.tour = null; view.snap = true; if (view.staged && !view.sample) view.stage(false); view.inside = false; view.showAgents = false; view.ctl.enabled = true; view.lens(32); view.cam.near = .5; if (view.floor !== this.from) { view.go(this.from); view.onFloor?.(); } view.shell(); this.x.layout(); this.x.chrome(); this.paint(); view.home(true); this.after?.(); this.after = null;
  }
  jump(d) { if (this.on) this.at(d < 0 && this.l > 0 ? this.c : this.c + d); }
  at(c) { if (!this.on) return; if (c >= this.list.length) return this.finish(); this.c = Math.max(0, c); this.film.list(false); this.l = 0; this.paused = false; this.go(); }
  finish() { this.stop(); this.film.end(); }
  pause() { if (!this.on) return; if (this.paused) { this.paused = false; this.say(this.done || 0); } else { this.paused = true; this.done = this.part ? Math.min(this.part.at, this.len) : 0; this.part?.stop(); this.part = null; } this.paint(); }
  time() { const q = this.list[this.c]; return TIMES[this.lang][q.id][q.lines[this.l].i]; }
  // One sentence: go over to its shot and speak while the picture arrives.
  async go() {
    const run = this.run = {}, x = this.x; this.k1 = 0; const ch = this.list[this.c], q = ch.lines[this.l], wait = s => new Promise(r => setTimeout(r, s * 1000)); this.part?.stop(); this.part = null; this.done = 0; this.paint(); const sound = this.sound(ch.id); if (this.voice) await Promise.race([sound, wait(8)]); if (this.run !== run) return;
    this.place(q.shot()); try { this.film.line(ch, q, this.l === 0, this.len); } catch (e) { console.warn('tour', e); } const n = this.list[this.c + 1]; if (n) this.sound(n.id); for (const k of ACTS[`${ch.id}.${q.i}`] || []) { const a = x.ag.show(k); if (a) x.a3?.send(a, this.L ? a.bn : a.en); } this.paint();
  }
  sound(id) { const k = `${this.lang}/${id}`; this.bufs ||= new Map(); return load(this.lang, id).then(b => { if (b) this.bufs.set(k, b); return b; }); }
  say(at) { const [from, len] = this.time(); this.len = len; this.base = at; this.part?.stop(); this.part = new Part(this.bufs?.get(`${this.lang}/${this.list[this.c].id}`), from + at, Math.max(.05, len - at + .12)); }
  place(s) {
    const { view } = this.x, C = view.cam, T = view.ctl.target, was = view.tour, fov = this.x.small() ? Math.min(74, s.fov * 1.25) : s.fov, far = s.p.distanceTo(C.position.clone().setY(C.position.y - s.f * 3.3)), dir = (p, t) => { const d = t.clone().sub(p); return [Math.atan2(d.x, d.z), Math.atan2(d.y, Math.hypot(d.x, d.z)), d.length()]; }, P = C.position.clone(), a = dir(P, T), b = dir(s.p, s.t), turn = Math.abs(wrap(b[0] - a[0]));
    // Near enough, nothing in between and no sharp turn: the camera itself goes there.
    const free = (was ? was.f === s.f && !was.out === !s.out : !!s.out && !view.indoor && view.floor === s.f && P.y > 8) && !matchMedia('(prefers-reduced-motion: reduce)').matches && (s.out ? far < 60 && turn < 1.8 : far < 12 && turn < 2.3 && P.z > 23 === s.p.z > 23 && view.clear(P.x, P.z, s.p.x, s.p.z, s.f) > .98 && ![...view.actors.values()].some(q => { if (!q.on || q.ride || q.floor !== s.f) return false; const dx = s.p.x - P.x, dz = s.p.z - P.z, k = Math.max(0, Math.min(1, ((q.pos.x - P.x) * dx + (q.pos.z - P.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(P.x + dx * k - q.pos.x, P.z + dz * k - q.pos.z) < .55; }));
    if (!free) view.comp.hold(); view.inside = !s.out; view.showAgents = !!s.agents; if (view.floor !== s.f) { view.go(s.f); view.onFloor?.(); } view.ctl.enabled = false; C.near = s.out ? .5 : .1;
    const v = was && this.v ? this.v : null, T2 = free ? Math.min(s.out ? 4.6 : 3.8, Math.max(1.5, 1 + far / (s.out ? 14 : 3.4) + turn * .5)) : MELT; this.move = { t: 0, T: T2, glide: free, P, v, a, fov0: C.fov, fov, back: free ? 0 : s.out ? 2.6 : .5 * Math.max(0, view.clear(s.p.x, s.p.z, s.p.x + (s.p.x - s.t.x) / b[2] * .8, s.p.z + (s.p.z - s.t.z) / b[2] * .8, s.f) - .35) / .65, lead: free ? T2 * .55 : .55 }; if (!free) view.lens(fov); this.kind = free ? 'glide' : 'melt'; view.tour = s; view.shell(); if (!free) { view.snap = true; view.outs = null; } this.len = this.time()[1]; this.k(0);
  }
  // The camera at k of its shot; while it is still on its way, between the old place and the new one.
  k(v) {
    const { view } = this.x, C = view.cam, T = view.ctl.target, m = this.move; pose(view.tour, Math.min(1, v), C.position, T);
    if (m?.glide && m.t < m.T) { const e = soft(m.t / m.T), d = T.clone().sub(C.position), y = Math.atan2(d.x, d.z), p = Math.atan2(d.y, Math.hypot(d.x, d.z)), l = d.length(), from = m.P.clone(); if (m.v) from.addScaledVector(m.v, m.t); const Y = m.a[0] + wrap(y - m.a[0]) * e, Q = m.a[1] + (p - m.a[1]) * e, L = m.a[2] + (l - m.a[2]) * e; C.position.copy(from.lerp(C.position, e)); T.set(Math.sin(Y) * Math.cos(Q), Math.sin(Q), Math.cos(Y) * Math.cos(Q)).multiplyScalar(L).add(C.position); view.lens(m.fov0 + (m.fov - m.fov0) * e); } else if (m?.glide) view.lens(m.fov); else if (m?.back && m.t < 2.2) { const q = 1 - m.t / 2.2; C.position.addScaledVector(T.clone().sub(C.position).normalize(), -m.back * q * q); } // it arrives with the push of the picture before
    C.lookAt(T);
  }
  // Every frame, from the 3D view.
  tick(dt = .016) {
    const { view } = this.x, C = view.cam; dt = Math.min(dt, .05); if (view.comp.mix > 0) { this.melt = view.comp.mix === 1 ? dt : (this.melt || 0) + dt; view.comp.push = this.melt * .05; view.comp.mix = Math.max(0, 1 - soft(Math.min(1, this.melt / MELT))) || 0; }
    const m = this.move; if (!this.on || !view.tour || !m || !this.len) return; const old = C.position.clone(); if (!this.paused || m.t < m.lead) m.t += dt; if (!this.part && !this.paused && m.t >= m.lead && !this.done) this.say(0);
    const t = this.part ? this.base + this.part.at : this.done || 0; if (!this.intro) this.film.at(this.k1 = Math.min(1, t / this.len)); this.k((Math.min(m.t, m.lead) + t) / (m.lead + this.len + GAP)); if (dt > 0 && !this.part) this.v = null; else if (dt > 0) this.v = C.position.clone().sub(old).divideScalar(dt).clampLength(0, .4); if (!this.part || t < this.len + GAP) return; this.part.stop(); this.part = null;
    if (++this.l >= this.list[this.c].lines.length) { this.l = 0; this.c++; } if (this.c >= this.list.length) { this.c--; return this.finish(); } this.go();
  }
  toggleVoice() { this.voice = !this.voice; this.x.keep.set('tourvoice', this.voice ? '1' : '0'); wake(); loud(this.voice ? 1 : 0); this.paint(); }
  // Seconds until the end, with the short ways between two sentences.
  rest() { let n = 0; for (let c = this.c; c < this.list.length; c++) this.list[c].lines.forEach((q, l) => { if (c > this.c || l >= this.l) n += TIMES.en[this.list[c].id][q.i][1] + .85; }); return n - (this.k1 || 0) * (this.len || 0); }
  paint() {
    const { $ } = this.x, s = $('subs'); $('tour').hidden = !this.on || !!this.intro; s.hidden = !this.on || !!this.intro; document.body.classList.toggle('touring', this.on); if (!this.on) return; const w = this.list[this.c].lines[this.l].w[0]; if (s.textContent !== w) s.textContent = w; this.film.bar();
  }
}
