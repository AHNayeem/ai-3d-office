// Office clock (real time), task engine, attendance log and saving. Knows nothing about 3D.
import { renamed } from './names.js';
import { jobWords } from './jobs.js';
import { Desk } from './hr.js';
import { Devices } from './devices.js';
import { Activity } from './activity.js';
import { Notes } from './notes.js';
import { Solar } from './solar.js';
import { Tea } from './tea.js';
import { Visitors } from './visitors.js';
import { Facility } from './facility.js';
import { Auto } from './auto.js';
import { Buying } from './buy.js';
import { Business } from './biz.js';
import { Papers } from './docs.js';
import { Track } from './track.js';
import { demoSource as src, doing, praying, prays, isOff, nextWorkday, clockAt } from './data.js';
import { PRAYER } from './sky.js';
import { exact, SHORT } from './exact.js';
const PRI = { high: 3, normal: 2, low: 1 };
const jobKey = s => s.job ? `${s.job} ${s.jobFrom} ${s.jobAt} ${s.job === 'own' ? s.duty : ''}` : '';
const WORDS = { r1: ['রিপোর্ট', 'ডেটা', 'ডাটা', 'বিশ্লেষণ', 'গবেষণা', 'তুলনা', 'hisab', 'bisleshon'], h11: ['টেস্ট'], h12: ['বাজেট', 'ট্যাক্স'], h13: ['টেন্ডার', 'চুক্তি'], r2: ['লেখ', 'লিখ', 'অনুবাদ', 'ইমেইল', 'পোস্ট', 'চিঠি', 'নোটিশ', 'likho', 'lekho', 'onubad'], r3: ['কাস্টমার', 'অতিথি', 'উত্তর', 'অ্যাপয়েন্টমেন্ট', 'uttor'], s1: ['চা ', 'নাস্তা', 'cha ', 'nasta'], r5: ['পরিষ্কার', 'poriskar', 'clean', 'moyla'], r4: ['আনো', 'আনা', 'পৌঁছ', 'পার্সেল', 'niye', 'anbe'], h1: ['প্রজেক্ট', 'মিটিং', 'পরিকল্পনা'], h2: ['ডিজাইন', 'ব্যানার', 'লোগো'], h3: ['কোড', 'সফটওয়্যার', 'ওয়েবসাইট', 'বাগ'], h4: ['ইনভয়েস', 'বেতন', 'বিল', 'হিসাব'], h5: ['বিক্রি', 'সেলস', 'কোটেশন'], h6: ['নিয়োগ', 'ছুটি', 'ইন্টারভিউ'], h7: ['সার্ভার', 'নেটওয়ার্ক', 'ব্যাকআপ'], h8: ['মার্কেটিং', 'ক্যাম্পেইন', 'বিজ্ঞাপন'] };

export class Sim extends EventTarget {
  constructor(org) { super(); this.org = org; this.chats = {}; this.mine = []; this.saved = {}; this.seen = new Set(); this.clock = clockAt; this.db = null; this.ai = null; this.dec = {}; this.hr = new Desk(this); this.dev = new Devices(this); this.solar = new Solar(this); this.tea = new Tea(this); this.notes = new Notes(this); this.life = new Activity(this); this.visitors = new Visitors(this); this.fac = new Facility(this); this.buy = new Buying(this); this.biz = new Business(this); this.docs = new Papers(this); this.track = new Track(this); this.auto = new Auto(this); this.start(); }
  start() { const c = this.clock(); this.load(c.date, c.min); }
  get closed() { return isOff(this.date, this.org.hours); }
  // Open means people are expected in the building now.
  get isOpen() { return !this.closed && this.min >= this.org.open && this.min < this.org.close; }
  // The next time the office opens: {date, min}.
  get nextOpen() { return !this.closed && this.min < this.org.open ? { date: this.date, min: this.org.open } : { date: nextWorkday(this.date, this.org.hours), min: this.org.open }; }
  // The day ends an hour after closing, or later when somebody has approved overtime.
  get end() { return Math.min(1435, this.org.close + Math.max(60, ...this.staff.map(s => (this.hr.otOn(s.id, this.date)?.min || 0) + 20))); }
  get staff() { return this.org.staff; }
  person(id) { return this.staff.find(s => s.id === id); }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  // Rebuild a day by replaying it from opening time to the given minute. Card punches already saved for the day are kept.
  load(date, min) {
    const o = this.org, was = this.saved[date]; this.date = date; this.min = min; this.now = Math.floor(min); this.plans = Object.fromEntries(this.staff.map(s => [s.id, this.plan(s, min)])); this.remeet(true); const end = this.end; this.ended = min >= end; if (this.decDay !== date) { this.dec = {}; this.decDay = date; }
    this.notes.log = {}; this.life.reset(); this.visitors.reset(); this.day = { date, att: {}, done: {}, served: 0, cleaned: 0, late: o.late, rt: 1 }; this.act = {}; this.jobs = new Map(this.staff.map(s => [s.id, jobKey(s)])); this.tasks = src.tasks(date, o.hours, this.staff).filter(t => !this.closed && this.person(t.who)).map(t => ({ ...t, prog: 0, status: 'queued', at: t.from || o.start }));
    for (const t of this.mine) if (t.date <= date && this.person(t.who)) { if (t.status === 'done' && t.doneOn === date) this.day.done[t.who] = (this.day.done[t.who] || 0) + 1; else if (t.status !== 'done' && t.status !== 'review' && (t.reOn || t.date) === date) { t.prog = t.re || 0; t.status = 'queued'; } this.tasks.push(t); }
    this.replay = true; for (let m = o.start; m <= Math.min(Math.floor(min), end); m++) this.minute(m); this.replay = false; this.now = Math.floor(min); if (was?.rt) for (const k of ['served', 'cleaned']) this.day[k] = Math.max(this.day[k], was[k] || 0); this.emit('day'); this.notes.keep();
  }
  // Meetings of the day as [start, end, people, meeting], the form that data.js reads.
  remeet(quiet) { this.meets = this.hr.meetings(this.date).map(m => [m.start, m.end, m.people, m]); if (!quiet) this.emit('tick', true); }
  // A leave or overtime decision changed somebody's day.
  replan(id) { const s = this.person(id), a = this.day.att[id], p = this.plans[id]; if (!s || !p || a?.out) return; const q = this.plan(s); if (a) { if (q.leave) return; q.in = a.in; q.punched = true; } this.plans[id] = q; this.ended = this.min >= this.end; this.queueDay(); }
  plan(s, min = this.min) {
    const p = src.plan(s, this.date, this.org.hours), v = this.saved[this.date]?.att?.[s.id]; if (s.kind === 'human' && !p.closed && !p.notYet) { const l = this.hr.leaveOn(s.id, this.date), o = this.hr.otOn(s.id, this.date); if (l && !v) return { absent: true, leave: l.type, in: 0, out: 0, lunch: 0 }; if (o && !p.absent) p.out = this.org.close + o.min + 1; }
    if (p.pray?.length) { const [k, n] = this.mat(s.id), d = k * (PRAYER + 1); p.mat = n; if (k) p.pray = p.pray.map(([a, b]) => [a + d, b + d]); } if (s.kind === 'human' && v && !p.absent && v.in <= min) { p.in = v.in; if (v.out && v.out <= min) p.out = v.out; } return p;
  }
  // Ten people pray at a time; the next ten follow. The two at reception and the two at the gate never go together. Gives the group and the mat.
  mat(id) { const G = []; for (const s of this.staff) if (prays(s)) { const two = s.svc === 'desk' || s.svc === 'guard'; let k = 0; while (G[k] && (G[k].length > 9 || (two && G[k].some(o => o.svc === s.svc)))) k++; (G[k] ||= []).push(s); if (s.id === id) return [k, G[k].length - 1]; } return [0, 0]; }
  // The company setup changed during the day: new people get a plan, removed ones disappear, new hours apply at once.
  sync(what) {
    this.hr.memo = {}; this.remeet(true); const ids = new Set(this.staff.map(s => s.id)); this.day.late = this.org.late;
    for (const s of this.staff) if (this.jobs && this.jobs.get(s.id) !== jobKey(s)) { this.jobs.set(s.id, jobKey(s)); if (this.closed) continue; this.tasks = this.tasks.filter(t => !(t.demo && t.who === s.id && t.status !== 'done' && t.status !== 'review')); const have = new Set(this.tasks.map(t => t.id)); for (const t of src.tasks(this.date, this.org.hours, this.staff)) if (t.who === s.id && !t.until && !have.has(t.id) && this.min < this.org.close) this.tasks.push({ ...t, prog: 0, status: 'queued', at: t.from || Math.floor(this.min) }); }
    for (const s of this.staff) { const p = this.plans[s.id]; if (!p) this.plans[s.id] = this.plan(s); else if (p.mat != null !== prays(s) && !p.absent) { const q = this.plan(s); p.pray = q.pray || []; p.mat = q.mat; } if (p && what === 'hours') { const a = this.day.att[s.id], q = this.plan(s); if (a) { q.in = a.in; if (a.out && !q.absent) { if (q.out > this.min) a.out = null; else q.out = a.out; } } q.punched = !!a; this.plans[s.id] = q; } } this.ended = this.min >= this.end;
    for (const id of Object.keys(this.plans)) if (!ids.has(id)) { delete this.plans[id]; delete this.act[id]; delete this.day.att[id]; delete this.day.done[id]; } this.tasks = this.tasks.filter(t => ids.has(t.who)); this.queueDay();
  }
  get over() { return this.min >= this.end; }
  // Follow the real clock. After a gap (sleeping computer, hidden tab) or at midnight the day is rebuilt.
  step() {
    const c = this.clock(), a = Math.floor(this.min); if (c.date !== this.date) { if (this.day.att && Object.keys(this.day.att).length) this.saveDay(); this.load(c.date, c.min); return; }
    if (c.min - this.min > 3 || c.min < this.min - 1) { this.saved[this.date] = this.record(); this.load(c.date, c.min); return; }
    this.min = Math.max(this.min, c.min); for (let m = a + 1; m <= Math.floor(this.min); m++) this.minute(m);
    if (this.over && !this.ended) { this.ended = true; for (const [id, r] of Object.entries(this.day.att)) r.out ??= Math.min(this.end, this.plans[id]?.out ?? this.end); this.saveDay(); this.emit('end'); }
  }
  // A card touched the reader at the entrance. This is what attendance is counted from.
  punch(id, way) {
    const p = this.plans[id], m = Math.floor(this.min), r = this.day.att; if (!p) return null;
    if (way === 'in') { if (r[id]) return null; p.in = m; p.punched = true; r[id] = { in: m, out: null, seg: [] }; const a = doing(this.person(id), p, m, this.meets); this.act[id] = a === 'off' ? 'work' : a; r[id].seg.push([this.act[id], m, m]); }
    else { if (!r[id] || r[id].out) return null; r[id].out = m; }
    this.queueDay(); this.emit('punch', { s: this.person(id), way, at: m }); this.emit('tick', true); return m;
  }
  // Two people share the reception desk, and two the gate: one waits with a break until the other is back.
  pair(s, a) { const rest = v => v === 'break' || v === 'pray'; if (!rest(a) || (s.svc !== 'desk' && s.svc !== 'guard') || rest(this.act[s.id])) return a; if (!this.staff.some(o => o !== s && o.svc === s.svc && rest(this.act[o.id]))) return a; if (a === 'pray') { const p = this.plans[s.id], q = p.pray[praying(s, p, this.now, this.meets)]; q[0]++; q[1]++; } return 'work'; } // the prayer starts later and keeps its length
  active(id) { let best = null, bs = -1; for (const t of this.tasks) if (t.who === id && t.status !== 'done' && t.status !== 'review' && !t.hold && (t.at || 0) <= this.now) { const s = (t.first ? 1000 : 0) + (t.demo ? 0 : 100) + PRI[t.pri] * 5 + (t.status === 'doing' ? (t.demo ? 50 : 1) : 0); if (s > bs) { bs = s; best = t; } } return best; }
  minute(m) {
    this.now = m; let changed = false; if (this.tasks.some(t => t.until <= m)) this.tasks = this.tasks.filter(t => !(t.until <= m) || t.status === 'done' || t.status === 'review');
    // Decisions already made on today's demo tasks are repeated when the day is replayed.
    if (this.replay) for (const t of this.tasks) if (t.demo && t.status === 'review') { const q = this.dec[t.id]?.[t.k || 0]; if (q && q.at <= m) { t.k = (t.k || 0) + 1; q.s === 'ok' ? this.close(t) : this.again(t, q.note); } }
    for (const s of this.staff) {
      const p = this.plans[s.id], card = s.kind === 'human'; if (!p) continue; let a = this.pair(s, doing(s, p, m, this.meets));
      if (card && a !== 'off' && !p.punched) { if (this.replay || m >= p.in + 15) { p.punched = true; p.in = this.replay ? p.in : m; } else a = 'off'; } const t = a === 'work' ? this.active(s.id) : null; if (a === 'work' && !t && s.kind === 'robot' && !s.svc) a = 'idle';
      const was = this.act[s.id] || 'off', r = this.day.att;
      if (a !== 'off') { const q = r[s.id] ||= { in: m, out: null, seg: [] }, l = q.seg[q.seg.length - 1]; if (l && l[0] === a) l[2] = m; else { if (l) l[2] = m; q.seg.push([a, m, m]); } }
      if (a !== was) { this.act[s.id] = a; if (a === 'off' && r[s.id] && (!card || this.replay)) r[s.id].out = m; changed = true; if (!this.replay) this.emit('act', { s, act: a, was }); }
      if (card && !this.replay && a === 'off' && r[s.id] && !r[s.id].out && m >= p.out + 40) r[s.id].out = m;
      if (t) { if (t.status !== 'doing') { for (const o of this.tasks) if (o.who === s.id && o.status === 'doing') o.status = 'queued'; t.status = 'doing'; t.start ??= m; changed = true; }
        const cap = t.wait && !this.replay ? 96 : 100; t.prog = Math.min(cap, t.prog + 100 / t.est); if (t.prog >= 100) { this.finish(t); changed = true; } }
    }
    if (this.replay) { for (const s of this.staff) if (s.kind === 'human' && !s.svc && this.act[s.id] !== 'off' && (this.day.att[s.id]?.in === m - 14 || m === this.org.open + 462)) this.day.served++; if (m > this.org.open + 30 && m % 11 === 0) this.day.cleaned++; }
    this.life.minute(m); this.notes.minute(m); this.visitors.minute(m); if (!this.replay) { this.notes.keep(); this.auto.minute(m); }
    if (!this.replay && (changed || (m % 15 === 0 && m > this.org.start && !this.over))) { this.touch = true; this.queueDay(); }
    if (!this.replay) this.emit('tick', changed);
  }
  count(k) { this.day[k]++; this.queueDay(); this.emit('tick', true); }
  // Finished work waits for the CEO. Everything the CEO assigned does, and a few of the demo tasks.
  finish(t) { if (t.status === 'done' || t.status === 'review') return; t.prog = 100; t.endAt = this.now; t.endOn = this.date; if (t.free || (t.demo && !t.needs)) return this.close(t); t.status = 'review'; if (!this.replay) this.emit('review', t); this.saveTask(t); }
  approve(id) { const t = this.tasks.find(x => x.id === id); if (t?.status !== 'review') return; this.now = Math.floor(this.min); this.close(t); this.decided(t, 'ok'); this.queueDay(); this.emit('tick', true); }
  sendBack(id, note) { const t = this.tasks.find(x => x.id === id); if (t?.status !== 'review') return; this.again(t, note); this.decided(t, 'back', note); if (t.demo) return this.emit('tick', true); t.at = Math.floor(this.min); t.reOn = this.date; this.saveTask(t); const s = this.person(t.who); if (s.ai || t.real) this.think(t, s); this.emit('tick', true); }
  again(t, note) { t.status = 'queued'; t.prog = t.re = 50; t.back = (t.back || 0) + 1; t.note = note || ''; delete t.endAt; delete t.endOn; }
  decided(t, s, note) { if (!t.demo) return; (this.dec[t.id] ||= []).push({ s, at: Math.floor(this.min), note: note || '' }); t.k = this.dec[t.id].length; this.put('app/tasks', { date: this.date, list: Object.entries(this.dec).flatMap(([id, l]) => l.map(d => ({ id, ...d }))) }); }
  // Priority and deadline can change until the work is finished.
  change(id, p) { const t = this.tasks.find(x => x.id === id); if (!t || t.status === 'done') return; Object.assign(t, p); if (!p.dueOn && 'dueOn' in p) { delete t.dueOn; delete t.due; } this.saveTask(t); this.emit('tick', true); }
  close(t) { t.status = 'done'; t.doneAt = this.now; t.doneOn = this.date; this.day.done[t.who] = (this.day.done[t.who] || 0) + 1; if (!this.replay) this.emit('done', t); this.saveTask(t); }

  /* tasks */
  match(text) { const w = text.toLowerCase(); let best = null, bs = -99; for (const s of this.staff) { if (s.svc === 'bar' && !/cook|kitchen|রান্না/.test(w)) continue; if (this.plans[s.id]?.absent) continue; let n = 0; for (const k of (s.skills || '').split(' ')) if (k && (/^[a-z0-9]+$/.test(k) ? new RegExp('\\b' + k).test(w) : w.includes(k))) n += 2; for (const k of s.job ? jobWords(s) : WORDS[s.id] || []) if (w.includes(k)) n += 2; if (this.act[s.id] === 'off') n -= 1; n -= this.tasks.filter(t => t.who === s.id && t.status !== 'done' && t.status !== 'review' && !t.demo).length * .6; if (s.ai) n += .3; if (n > bs) { bs = n; best = s; } } return best; }
  // now: a command. The person drops the other work and begins at once; with an AI connected desk workers write a real result.
  add({ title, titleBn, detail, who, pri, dueOn, due, now, id, free, repeat }) {
    const s = who ? this.person(who) : this.match(title + ' ' + detail), t = { id: id || 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title, ...(titleBn ? { titleBn } : {}), ...(free ? { free: true } : {}), ...(repeat ? { repeat } : {}), detail, who: s.id, auto: !who, pri, est: s.ai || (now && this.ai && !s.svc) ? 3 : now ? 4 : s.kind === 'robot' ? 25 : 60, rt: 1, at: Math.floor(this.min), date: this.date, prog: 0, status: 'queued', made: Date.now(), ...(dueOn ? { dueOn, due } : {}) };
    if (now) { t.cmd = true; t.first = 1; if (!s.ai && this.ai && !s.svc) t.real = true; for (const o of this.tasks) if (o.who === s.id && o.first) delete o.first; if (['work', 'idle'].includes(this.act[s.id])) { for (const o of this.tasks) if (o.who === s.id && o.status === 'doing') o.status = 'queued'; t.status = 'doing'; t.start = t.at; } }
    this.mine.push(t); this.tasks.push(t); this.saveTask(t); if (s.ai || t.real) this.think(t, s); this.emit('tick', true); return t;
  }
  remove(id) { this.mine = this.mine.filter(t => t.id !== id); this.tasks = this.tasks.filter(t => t.id !== id); this.put(`tasks/${id}`, null); this.emit('tick', true); }
  // Which Claude model answers: the one chosen in the person's settings, or by how hard the work is.
  tier(s, hard) { return s.tier === 'default' || s.tier === 'complex' ? s.tier : hard ? 'complex' : 'default'; }
  about(s) { return `${s.duty ? `What you are there for: ${s.duty}.\n` : ''}${s.skillList?.length ? `Your skills: ${s.skillList.join(', ')}.\n` : ''}`; }
  // AI robots really do the task: Claude writes the result.
  async think(t, s) {
    if (!this.ai) { t.noAI = 'off'; return; }
    t.wait = true; t.noAI = null; if (t.back && t.output) { t.old = t.output; t.output = ''; } this.emit('tick', true);
    try {
      const r = await this.ai(`You are ${s.name}, the ${s.role}${s.kind === 'robot' ? ' robot' : ''} at ${this.org.company}, an office that works on Dhaka time. The CEO gave you this task.\n${this.about(s)}Task: ${t.title}\nDetails: ${t.detail || 'none'}${t.back && t.old ? `\nYour earlier version:\n${t.old}\nThe CEO sent it back and wants this changed: ${t.note || 'please improve it'}` : ''}\n\nDo the task now and return only the finished work, ready to use. Always write in English, unless the task asks for a text in another language. Plain text, no Markdown symbols, at most 250 words. You have no access to files, the internet or company records: if the task needs facts you were not given, never invent them; give the best usable template or method and say briefly what to send you.`, { modelTier: this.tier(s, t.pri === 'high' || !!t.back || (t.detail || '').length > 300), cache: false, onText: ({ text }) => { t.output = text; this.emit('out', t); } });
      t.output = r.text; this.finish(t);
    } catch (e) { if (!t.output && t.old) t.output = t.old; if (!t.output) t.noAI = e?.code === 'rate_limited' ? 'busy' : 'off'; }
    t.wait = false; this.saveTask(t); this.emit('tick', true);
  }

  /* chat with an employee or robot */
  facts(s) {
    const a = this.day.att[s.id], l = this.tasks.filter(t => t.who === s.id), hm = m => m == null ? '-' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    return `Time now ${hm(Math.floor(this.min))}. Office hours ${hm(this.org.open)} to ${hm(this.org.close)}, lunch ${hm(this.org.hours.lunch)}.\nCard in: ${hm(a?.in)}. Card out: ${hm(a?.out)}. Status now: ${this.act[s.id] || 'off'}.\nTasks:\n${l.map(t => `- ${t.title}: ${t.status}${t.status === 'doing' ? ` ${Math.round(t.prog)}%` : ''}, priority ${t.pri}`).join('\n') || '- none given yet'}`;
  }
  say(id, text, me, extra) { const c = this.chats[id] ||= [], m = { me: !!me, text, at: Math.floor(this.min), date: this.date, ...extra }; c.push(m); if (c.length > 60) c.splice(0, c.length - 60); this.emit('chat', { id, m }); return m; }
  saveChat(id) { this.put(`chats/${id}`, { msgs: this.chats[id].map(({ me, text, at, date }) => ({ me, text, at, date })) }); }
  async chat(id, text, plain) {
    const s = this.person(id), log = (this.chats[id] ||= []).slice(-8); this.say(id, text, true); const short = exact(this, s, text); if (short) { const m = this.say(id, short); this.saveChat(id); this.emit('chat', { id, m, end: true }); return m; } const m = this.say(id, '', false, { wait: true });
    try {
      if (!this.ai) throw 0; const r = await this.ai(`You play ${s.name}, ${s.role}${s.kind === 'robot' ? ' (a robot)' : ''} in the ${this.org.dept(s.dept)?.en} department of ${this.org.company}, an office that works on Dhaka time. Do not call the office, its people or figures demo, sample or simulated on your own; if you are asked whether data is real or devices are connected, be truthful and say you only know the office data below. The CEO is talking to you at your desk. Answer as ${s.name}, friendly and natural, plain text with no Markdown or emoji. Always reply in English.\n${SHORT}\n Use only the facts below about your work and never invent results, numbers or names; if you do not know, say only that.\n\nFACTS\n${this.about(s)}${this.facts(s)}\n\nCONVERSATION\n${log.map(q => `${q.me ? 'CEO' : s.name}: ${q.text}`).join('\n')}\nCEO: ${text}\n\nWrite only ${s.name}'s next line: the answer to that last message, nothing more.`, { modelTier: this.tier(s), cache: false, onText: ({ text }) => { m.text = text; this.emit('chat', { id, m }); } }); m.text = r.text.trim();
    } catch { m.text ||= plain; }
    m.wait = false; this.saveChat(id); this.emit('chat', { id, m, end: true }); return m;
  }

  /* saving */
  async connect(db) {
    this.db = db; const nu = d => d && { id: d.id, exists: d.exists, data: () => renamed(d.data()) }, get = p => p.then(v => v && (v.docs ? { docs: v.docs.map(nu) } : nu(v)), () => null), raw = p => p.then(v => v, () => null);
    const [tk, dy, og, sf, ch, al, lv, ot, mt, py, dc, wx, dv, te, so, co, vs, fa, au, by, bz, pp, wg, tk2] = await Promise.all([...['tasks', 'days'].map(c => get(db.collection(c).get())), get(db.doc('org/setup').get()), raw(db.collection('staff').get()), get(db.collection('chats').get()), get(db.doc('app/alerts').get()), ...['leaves', 'overtime', 'meetings'].map(c => get(db.collection(c).get())), ...['org/pay', 'app/tasks', 'app/weather', 'app/devices', 'app/orders', 'app/solar', 'app/commands'].map(d => get(db.doc(d).get())), get(db.collection('visitors').get()), get(db.doc('app/facility').get()), get(db.doc('app/auto').get()), get(db.doc('app/buy').get()), get(db.doc('app/biz').get()), get(db.doc('app/papers').get()), get(db.doc('app/wages').get()), get(db.doc('app/track').get())]); if (wg?.exists) this.biz.restore(wg.data()); if (tk2?.exists) this.track.restore(tk2.data()); if (bz?.exists) this.biz.restore(bz.data()); if (pp?.exists) this.docs.restore(pp.data()); if (by?.exists) this.buy.restore(by.data()); if (au?.exists) this.auto.restore(au.data()); if (fa?.exists) this.fac.restore(fa.data()); if (vs) this.visitors.restore(vs.docs);
    if (al) { for (const i of (al.exists && al.data().seen) || []) this.seen.add(i); this.seenReady = true; }
    if (!tk || !dy || !og || !sf || !ch || !lv || !ot || !mt || !py) { this.db = null; this.emit('save', 'error'); return; }
    this.org.restore(og.exists ? structuredClone(og.data()) : null, sf.docs.map(d => ({ ...structuredClone(d.data()), id: d.id }))); this.hr.restore({ leaves: lv.docs, ots: ot.docs, meets: mt.docs, pay: py.exists ? structuredClone(py.data()) : null }); if (dc?.exists && dc.data().date === this.clock().date) { this.dec = {}; this.decDay = dc.data().date; for (const { id, ...d } of dc.data().list || []) (this.dec[id] ||= []).push(d); } if (wx?.exists) { this.dev.wx.use(structuredClone(wx.data())); this.emit('weather', structuredClone(wx.data())); } if (dv?.exists) this.dev.restore(structuredClone(dv.data())); if (te?.exists) this.tea.restore(structuredClone(te.data())); if (so?.exists) this.solar.restore(so.data()); if (co?.exists) this.emit('commands', structuredClone(co.data())); this.org.saveTo = (p, d) => this.put(p, d); for (const d of ch.docs) this.chats[d.id] = [...structuredClone(d.data().msgs || []), ...(this.chats[d.id] || [])]; this.emit('org');
    const early = this.mine; for (const d of dy.docs) this.saved[d.id] = unpack(d.data()); this.mine = tk.docs.map(d => ({ ...structuredClone(d.data()), id: d.id, wait: false })); for (const t of early) if (!this.mine.some(x => x.id === t.id)) { this.mine.push(t); this.saveTask(t); }
    // Records made before the clock was real are no real days: leave those out and put such tasks on the date they were really made.
    const c = this.clock(); for (const [d, v] of Object.entries(this.saved)) if (!v.rt && (d >= c.date || !v.sample)) delete this.saved[d];
    for (const t of this.mine) if (!t.rt && t.made) { const q = clockAt(t.made); t.date = q.date; t.at = Math.floor(q.min); if (t.status === 'done') { t.doneOn = q.date; t.doneAt = Math.min(1439, t.at + 1); } }
    this.start();
    this.emit('save', 'ok'); this.queueDay();
  }
  put(path, data) { if (!this.db) return; this.q = (this.q || Promise.resolve()).then(async () => { const d = this.db.doc(path); data ? await d.set(data) : await d.delete(); this.emit('save', 'ok'); }).catch(() => this.emit('save', 'error')); }
  saveTask(t) { if (t.demo) return; const { wait, demo, ...o } = t; for (const k in o) if (o[k] === undefined) delete o[k]; this.put(`tasks/${t.id}`, structuredClone(o)); }
  queueDay() { if (this.timer || !this.db) return; this.timer = setTimeout(() => { this.timer = 0; this.saveDay(); }, 5000); }
  saveDay() { const d = this.record(); if (!Object.keys(d.att).length && !d.brief) return; this.saved[this.date] = d; this.put(`days/${this.date}`, pack(d)); }
  record() { const d = structuredClone(this.day); d.names = Object.fromEntries(this.staff.map(s => [s.id, s.name])); d.people = Object.fromEntries(this.staff.filter(s => !(s.from && this.date < s.from)).map(s => [s.id, { name: s.name, role: s.role || '', dept: s.dept, department: this.org.dept(s.dept)?.en || '', kind: s.kind }])); d.late = this.org.late; d.rt = 1; d.end = this.end; d.until = Math.floor(this.min); d.energy = this.dev.record(); d.solar = this.solar.record(); d.log = this.life.pack(); d.visitors = this.visitors.record(); Object.assign(d, this.results()); const v = this.saved[this.date]; if (v?.brief) { d.brief = v.brief; if (v.briefAt != null) d.briefAt = v.briefAt; } return d; }
  // Today plus the six working days before it. Days never run here come from the data source.
  days() { return [...this.past(6), this.day]; }
  // Earlier office days, oldest first. lite leaves out the minute-by-minute part.
  past(n, lite) {
    const k = JSON.stringify([this.date, n, lite, this.org.hours, this.staff.map(s => [s.id, s.from])]); this.hist ||= new Map(); if (!this.hist.has(k)) { if (this.hist.size > 10) this.hist.clear(); this.hist.set(k, src.history(this.date, this.staff, this.org.hours, this.org.meetings(), n, lite)); }
    return this.hist.get(k).map(d => { d = this.amend(d); const v = this.saved[d.date]; return !v || !Object.keys(v.att || {}).length ? v?.brief ? { ...d, brief: v.brief } : d : v.rt && v.until !== undefined && v.until < (v.end ?? this.org.close) ? fill(v, d) : v; });
  }

  // Sample days follow the approved leave and overtime too.
  amend(d) {
    const l = this.staff.filter(s => s.kind === 'human' && d.att[s.id]), off = l.filter(s => this.hr.leaveOn(s.id, d.date)), ot = l.filter(s => !off.includes(s) && this.hr.otOn(s.id, d.date)); if (!off.length && !ot.length) return d; const o = { ...d, stuck: d.stuck.filter(q => !off.some(s => s.id === q.who)) }; for (const k of ['att', 'done', 'due', 'hit', 'did']) { o[k] = { ...d[k] }; for (const s of off) delete o[k][s.id]; }
    for (const s of ot) { const a = o.att[s.id], out = this.org.close + this.hr.otOn(s.id, d.date).min + 1, seg = structuredClone(a.seg), z = seg[seg.length - 1]; if (z?.[0] === 'work') z[2] = out; o.att[s.id] = { ...a, out, seg }; } return o;
  }

  /* deadlines, alerts and scores */
  overdue(t) { return t.status !== 'done' && t.status !== 'review' && !!t.dueOn && (t.dueOn < this.date || (t.dueOn === this.date && t.due <= this.min)); }
  // The time that counts is when the work was finished, not when the CEO looked at it.
  inTime(t) { const on = t.endOn ?? t.doneOn, at = t.endAt ?? t.doneAt; return !t.dueOn || on < t.dueOn || (on === t.dueOn && at <= t.due); }
  // What was finished, what was due and what is stuck today, per person.
  results() {
    const due = {}, hit = {}, did = {}, stuck = []; for (const t of this.tasks) { if (!this.day.att[t.who]) continue; const done = t.status === 'done' && t.doneOn === this.date, late = this.overdue(t), name = { t: t.title, b: t.titleBn || t.title }; if (done) { (did[t.who] ||= []).push(name); } if (late) stuck.push({ who: t.who, ...name, due: t.due, on: t.dueOn }); const fin = t.endOn ? t.endOn === this.date : done; if (t.dueOn && (fin || late)) { due[t.who] = (due[t.who] || 0) + 1; if (fin && this.inTime(t)) hit[t.who] = (hit[t.who] || 0) + 1; } }
    return { due, hit, did, stuck };
  }
  // Everything the CEO should know right now, newest first.
  alerts() {
    const o = this.org, out = [], gone = new Set(); if (!this.closed) for (const s of this.staff) { if (s.kind !== 'human') continue; const p = this.plans[s.id], a = this.day.att[s.id]; if (!p || p.notYet || p.leave) continue; if (a) { if (a.in > this.org.late) out.push({ id: `late:${this.date}:${s.id}`, type: 'late', who: s.id, at: a.in, by: a.in - o.open }); } else if (this.min >= o.open + 60) { gone.add(s.id); out.push({ id: `absent:${this.date}:${s.id}`, type: 'absent', who: s.id, at: o.open + 60, n: this.tasks.filter(t => t.who === s.id && t.status !== 'done' && t.status !== 'review').length }); } }
    for (const t of this.tasks) if (this.overdue(t) && !(t.demo && gone.has(t.who))) out.push({ id: `over:${t.id}`, type: 'over', who: t.who, task: t, at: t.dueOn === this.date ? t.due : 0 });
    for (const t of this.tasks) if (t.status === 'review') out.push({ id: `rev:${t.id}:${t.back || 0}`, type: 'review', who: t.who, task: t, at: t.endOn === this.date ? t.endAt : 0 }); for (const [k, type] of [['leaves', 'leave'], ['ots', 'ot']]) for (const l of this.hr.list(k)) if (l.status === 'wait' && (l.to || l.date) >= this.date) out.push({ id: `${type}:${l.id}`, type, who: l.who, req: l, at: l.made === this.date ? 1 : 0 }); for (const q of this.buy.waiting()) out.push({ id: `buy:${q.id}`, type: 'buy', who: q.by, buy: q, at: q.date === this.date ? q.at : 0 }); for (const q of this.biz.waiting()) out.push({ id: `biz:${q.id}`, type: 'biz', who: 'ceo', biz: q, at: 0 }); return out.sort((a, b) => b.at - a.at);
  }
  markSeen(ids) { const n = ids.filter(i => !this.seen.has(i)); if (!n.length) return; for (const i of n) this.seen.add(i); if (this.seenReady) this.put('app/alerts', { seen: [...this.seen].slice(-300) }); }
  // Score out of 100: attendance 30, on time 30, deadlines met 40. A part with nothing to count is left out.
  score(days, staff) {
    let n = 0, here = 0, ok = 0, due = 0, hit = 0; for (const d of days) for (const s of staff) { if (s.from && d.date < s.from) continue; const a = d.att[s.id]; if (!a && this.hr.leaveOn(s.id, d.date)) continue; n++; if (!a) continue; here++; if (a.in <= (d.late ?? this.org.late)) ok++; if (d.due) { due += d.due[s.id] || 0; hit += d.hit?.[s.id] || 0; } }
    const part = [n ? here / n : null, here ? ok / here : null, due ? hit / due : null], w = [30, 30, 40]; let sum = 0, all = 0; part.forEach((v, i) => { if (v !== null) { sum += v * w[i]; all += w[i]; } }); return { score: n ? Math.round(sum / all * 100) : null, part: part.map(v => v === null ? null : Math.round(v * 100)), days: n };
  }
  // Scores for the last 7 or 30 days next to the same length of time before. Today counts once the office has closed.
  perf(len) {
    const back = k => { const d = new Date(this.date + 'T12:00Z'); d.setUTCDate(d.getUTCDate() - k); return d.toISOString().slice(0, 10); }, l = this.past(len * 2, true), today = this.over && Object.keys(this.day.att).length ? [{ ...this.day, ...this.results(), late: this.org.late }] : [], e = today.length ? 1 : 0, now = [...l.filter(d => d.date >= back(len - e)), ...today], was = l.filter(d => d.date >= back(len * 2 - e) && d.date < back(len - e)), H = this.staff.filter(s => s.kind === 'human');
    const row = (key, staff) => { const a = this.score(now, staff), b = this.score(was, staff); return { key, ...a, diff: a.score === null || b.score === null ? null : a.score - b.score }; }, sort = r => r.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
    return { from: now[0]?.date, to: now[now.length - 1]?.date, days: now.length, all: row('all', H), depts: sort(this.org.depts.map(d => [d, H.filter(s => s.dept === d.id)]).filter(q => q[1].length).map(([d, p]) => row(d.id, p))), people: sort(H.map(s => row(s.id, [s]))) };
  }
}
// The page was closed before that day ended: keep what was recorded and complete the rest from the data source.
const fill = (v, d) => { const o = { ...d, late: v.late ?? d.late, served: Math.max(v.served || 0, d.served || 0), cleaned: v.cleaned || 0, brief: v.brief, briefAt: v.briefAt, att: { ...d.att }, done: { ...d.done } }; for (const [k, a] of Object.entries(v.att)) { const b = d.att[k], seg = b?.seg?.length ? structuredClone(b.seg) : a.seg; if (seg[0] && b) seg[0][1] = Math.min(a.in, seg[0][2]); o.att[k] = { in: a.in, out: a.out ?? b?.out ?? null, seg }; } for (const k of ['brief', 'briefAt']) if (o[k] == null) delete o[k]; return o; };
// Saved form of a day: time blocks as {act, from, to} records.
export const pack = d => ({ ...d, att: Object.fromEntries(Object.entries(d.att).map(([k, a]) => [k, { in: a.in, out: a.out, seg: a.seg.map(([act, from, to]) => ({ act, from, to })) }])) });
const unpack = d => ({ ...structuredClone(d), att: Object.fromEntries(Object.entries(d.att || {}).map(([k, a]) => [k, { in: a.in, out: a.out ?? null, seg: (a.seg || []).map(s => [s.act, s.from, s.to]) }])), done: { ...d.done } });
export const total = (a, kind) => (a?.seg || []).reduce((n, s) => n + (s[0] === kind ? s[2] - s[1] : 0), 0);
