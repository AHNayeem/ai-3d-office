// The office acts by itself: own rules ("when this happens, do that"), tasks that come back every day or week, and links
// between the systems. Runs once a minute on the live clock, in the page or on the local server, never while a day is replayed.
// What has run is saved, so nothing happens twice after a reload. The faults are samples until real devices are connected.
import { isOff, seeded } from './data.js';
import { DRINKS } from './tea.js';
import { STOCK } from './facility.js';
import { WHY } from './visitors.js';
import { taka } from './buy.js';
const two = n => String(n).padStart(2, '0'), hm = m => `${Math.floor(m / 60) % 12 || 12}:${two(m % 60)} ${m < 720 ? 'am' : 'pm'}`, bnd = s => String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const hb = m => `${m < 300 ? 'রাত' : m < 720 ? 'সকাল' : m < 900 ? 'দুপুর' : m < 1080 ? 'বিকাল' : m < 1170 ? 'সন্ধ্যা' : 'রাত'} ${bnd(`${Math.floor(m / 60) % 12 || 12}:${two(m % 60)}`)}`;
export const DAYS = [['Sunday', 'রবিবার'], ['Monday', 'সোমবার'], ['Tuesday', 'মঙ্গলবার'], ['Wednesday', 'বুধবার'], ['Thursday', 'বৃহস্পতিবার'], ['Friday', 'শুক্রবার'], ['Saturday', 'শনিবার']];
// What can set a rule off, with what has to be said about it.
export const WHEN = { time: ['At a time', 'নির্দিষ্ট সময়ে', 'at', 'days'], left: ['Everybody has left', 'সবাই চলে গেলে'], empty: ['A room is empty', 'রুম খালি থাকলে', 'room', 'min'], hot: ['A room gets too warm', 'রুম বেশি গরম হলে', 'room', 'deg'], air: ['The air gets bad', 'বাতাস খারাপ হলে'], visitor: ['A visitor arrives', 'ভিজিটর এলে'], late: ['Somebody comes late', 'কেউ দেরিতে এলে'], absent: ['Somebody is absent', 'কেউ অনুপস্থিত থাকলে'], over: ['A task passes its deadline', 'কাজের ডেডলাইন পার হলে'], low: ['A supply runs low', 'স্টক কমে গেলে'], fault: ['A device is faulty', 'ডিভাইস নষ্ট হলে'], battery: ['The solar battery is low', 'সোলার ব্যাটারি কমে গেলে', 'pct'], alarm: ['The emergency alarm is on', 'জরুরি অ্যালার্ম চালু হলে'], buyask: ['A purchase needs approval', 'কেনার অনুমোদন দরকার হলে'], bought: ['A purchase is handed over', 'কেনা জিনিস বুঝিয়ে দেওয়া হলে'] };
export const THEN = { light: ['Lights', 'লাইট', 'room', 'value'], ac: ['AC', 'এসি', 'room', 'value'], clean: ['Clean a room', 'রুম পরিষ্কার', 'room'], fresh: ['More fresh air', 'বেশি তাজা বাতাস'], notice: ['Announce to everybody', 'সবাইকে জানানো', 'text'], tell: ['Tell me', 'আমাকে জানানো', 'text'], task: ['Give a task', 'কাজ দেওয়া', 'text', 'who'], tea: ['Order tea', 'চা অর্ডার', 'drink', 'who'], order: ['Order a supply', 'স্টক অর্ডার', 'item'], repair: ['Report a repair', 'মেরামতে জানানো', 'text'], buy: ['Ask CPD to buy', 'সিপিডি-কে কিনতে বলা', 'text', 'qty'] };
export const LINKS = { fault: ['A faulty device opens a repair', 'ডিভাইস নষ্ট হলে নিজে থেকে মেরামত খোলে', 'The IT engineer goes to the device and the fault clears when it is repaired.', 'আইটি ইঞ্জিনিয়ার ডিভাইসের কাছে যায়, ঠিক হলে ত্রুটি চলে যায়।'], air: ['Bad air turns up the fresh air', 'বাতাস খারাপ হলে তাজা বাতাস বাড়ে', 'It goes back by itself when the air is good again.', 'বাতাস ভালো হলে নিজে থেকে আগের মতো হয়।'], stock: ['Low supplies are ordered', 'স্টক কমে গেলে অর্ডার হয়', 'CPD orders them at the agreed price, here in about 90 minutes.', 'সিপিডি ঠিক করা দামে অর্ডার দেয়, প্রায় ৯০ মিনিটে আসে।'], part: ['Repairs get their parts from CPD', 'মেরামতের যন্ত্রাংশ সিপিডি কেনে', 'For a broken screen or camera CPD buys the part once it is approved, then the repair goes on.', 'স্ক্রিন বা ক্যামেরা নষ্ট হলে অনুমোদনের পর সিপিডি যন্ত্রাংশ কেনে, তারপর মেরামত হয়।'] };
// These hold as long as their reason: they can happen again, and lights and AC go back to automatic afterwards.
const LASTS = ['left', 'empty', 'hot', 'air', 'fault', 'battery', 'alarm'], GRACE = 180, MAX = 40;
const RULES = [
  { id: 'demo1', when: { k: 'time', at: 1200, days: 'all' }, then: { k: 'light', room: 'all', value: 'off' }, on: true },
  { id: 'demo2', when: { k: 'left' }, then: { k: 'ac', room: 'all', value: 'off' }, on: true },
  { id: 'demo3', when: { k: 'visitor' }, then: { k: 'tell' }, on: true },
  { id: 'demo4', when: { k: 'empty', room: 'meet', min: 15 }, then: { k: 'light', room: 'meet', value: 'off' }, on: true },
  { id: 'demo5', when: { k: 'time', at: 990, days: 'work' }, then: { k: 'clean', room: 'coffee' }, on: true },
  { id: 'demo6', when: { k: 'hot', room: 'fin', deg: 27 }, then: { k: 'ac', room: 'fin', value: 'cool', target: 23 }, on: false },
];
const REPEATS = [
  { id: 'demo1', title: 'Check the backup of all systems', titleBn: 'সব সিস্টেমের ব্যাকআপ চেক', who: 'h7', days: 'work', at: 585, due: 720, on: true, ok: false },
  { id: 'demo2', title: 'Write down the sales calls of the day', titleBn: 'আজকের সেলস কলের তালিকা', who: 'h5', days: 'work', at: 960, due: 1080, on: true, ok: false },
  { id: 'demo3', title: 'Weekly plan of the software team', titleBn: 'সফটওয়্যার টিমের সাপ্তাহিক প্ল্যান', who: 'h3', days: [0], at: 600, due: 780, on: true, ok: true },
  { id: 'demo4', title: 'Weekly expense report', titleBn: 'সাপ্তাহিক খরচের রিপোর্ট', who: 'h4', days: [4], at: 840, due: 1050, on: true, ok: true },
  { id: 'demo5', title: 'Compare the suppliers of the week', titleBn: 'সপ্তাহের সাপ্লায়ারদের তুলনা', who: 'h15', days: [1], at: 660, due: 840, on: true, ok: false },
  { id: 'demo6', title: 'Weekly purchase report', titleBn: 'সাপ্তাহিক কেনাকাটার রিপোর্ট', who: 'h14', days: [4], at: 900, due: 1060, on: true, ok: true },
];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5), fail = code => { throw Object.assign(Error(code), { code }); }, clip = (v, n) => String(v || '').trim().slice(0, n), whole = (v, a, b, d) => Number.isFinite(+v) && v !== '' && v != null ? Math.max(a, Math.min(b, Math.round(+v))) : d;

export class Auto {
  constructor(sim) { this.sim = sim; this.ready = false; this.since = {}; this.d = { date: null, rules: {}, repeats: {}, links: { fault: true, air: true, part: true }, on: [], undo: [], log: [], faults: [], fresh: false }; }
  restore(d) { if (d) this.d = { ...this.d, ...structuredClone(d), links: { ...this.d.links, ...d.links } }; }
  save() { this.sim.put('app/auto', structuredClone(this.d)); this.sim.emit('tick', true); }

  /* the lists: samples, changed or removed ones, own ones */
  list(k, demo) { const own = this.d[k]; return [...demo.map(r => ({ ...r, ...own[r.id], demo: !own[r.id]?.own })), ...Object.values(own).filter(r => !demo.some(q => q.id === r.id))].filter(r => !r.gone); }
  rules() { return this.list('rules', RULES); } repeats() { return this.list('repeats', REPEATS).filter(r => this.sim.person(r.who)); }
  links() { return Object.entries(LINKS).map(([id, [en, bn, pEn, pBn]]) => ({ id, en, bn, pEn, pBn, on: id === 'stock' ? !!this.sim.fac.d.auto : !!this.d.links[id] })); }
  log() { return this.d.log; }
  // A time that has passed today counts from tomorrow on.
  passed(k, at) { if (this.d.date !== this.sim.date) this.morning(); if (at != null && at <= this.sim.min) this.done(k); }
  addRule({ id, when, then, on = true }) {
    const D = this.sim.dev, w = WHEN[when?.k] ? { k: when.k } : fail('aWhen'), t = THEN[then?.k] ? { k: then.k } : fail('aThen'), has = (l, f) => l.indexOf(f) > 1, room = v => v === 'all' || D.room(v) ? v : null; if (!id && this.rules().length >= MAX) fail('aFull');
    if (has(WHEN[w.k], 'at')) { w.at = whole(when.at, 0, 1439, null); if (w.at === null) fail('aTime'); w.days = this.daysOf(when.days, 'all'); } if (has(WHEN[w.k], 'room')) w.room = room(when.room) || 'all'; if (has(WHEN[w.k], 'min')) w.min = whole(when.min, 2, 240, 15); if (has(WHEN[w.k], 'deg')) w.deg = whole(when.deg, 18, 35, 27); if (has(WHEN[w.k], 'pct')) w.pct = whole(when.pct, 5, 95, 20);
    if (has(THEN[t.k], 'room')) { t.room = then.room === 'same' && w.room ? 'same' : room(then.room) || (t.k === 'clean' ? w.room && w.room !== 'all' ? 'same' : fail('aRoom') : 'all'); if (t.k === 'clean' && t.room === 'all') fail('aRoom'); } if (t.k === 'light') t.value = ['on', 'off', 'auto'].includes(then.value) ? then.value : 'off'; if (t.k === 'ac') { t.value = then.value === 'on' ? 'cool' : ['cool', 'off', 'auto'].includes(then.value) ? then.value : 'off'; if (+then.target) t.target = whole(then.target, 18, 28, 24); }
    if (has(THEN[t.k], 'text')) { t.text = clip(then.text, 240); if (!t.text) { if (t.k === 'tell') delete t.text; else fail('aText'); } } if (t.k === 'task' && then.who && this.sim.person(then.who)) t.who = then.who; if (t.k === 'tea') { t.drink = DRINKS[then.drink] ? then.drink : 'black'; t.who = this.sim.person(then.who) ? then.who : 'ceo'; } if (t.k === 'buy') t.qty = whole(then.qty, 1, 500, 1); if (t.k === 'order') t.item = STOCK[then.item] ? then.item : fail('aItem');
    const r = { id: id || 'r' + uid(), when: w, then: t, on: !!on, own: true }; this.d.rules[r.id] = r; this.d.on = this.d.on.filter(q => !q.k.startsWith(`r:${r.id}:`)); if (w.k === 'time') this.passed(`r:${r.id}:t`, w.at); this.save(); return r;
  }
  addRepeat({ id, title, titleBn, who, days, at, due, ok = false, on = true }) {
    title = clip(title, 140); if (!title) fail('aText'); if (!id && this.repeats().length >= MAX) fail('aFull'); const s = this.sim.person(who) || this.sim.match(title), t = whole(at, 0, 1439, null); if (t === null) fail('aTime'); const end = whole(due, 0, 1439, null);
    const r = { id: id || 't' + uid(), title, ...(titleBn ? { titleBn: clip(titleBn, 140) } : {}), who: s.id, days: this.daysOf(days, 'work'), at: t, ...(end !== null && end > t ? { due: end } : {}), ok: !!ok, on: !!on, own: true }; this.d.repeats[r.id] = r; this.passed(`t:${r.id}`, r.at); this.save(); return r;
  }
  daysOf(v, d) { if (v === 'all' || v === 'work') return v; const l = Array.isArray(v) ? [...new Set(v.map(x => typeof x === 'number' ? x : /^\d$/.test(x) ? +x : DAYS.findIndex(q => q[0].toLowerCase().startsWith(String(x).toLowerCase().slice(0, 3)))).filter(n => n >= 0 && n < 7))].sort() : []; return l.length ? l.length === 7 ? 'all' : l : d; }
  toggle(kind, id, on) {
    if (kind === 'links') { if (!LINKS[id]) return null; const v = on ?? !this.links().find(l => l.id === id).on; if (id === 'stock') { this.sim.fac.d.auto = v; this.sim.fac.save(); } else { this.d.links[id] = v; if (id === 'air' && !v) this.freshen(false); } this.save(); return { ...LINKS[id], id, on: v }; }
    const r = this[kind]().find(r => r.id === id); if (!r) return null; const { demo, ...o } = r, v = on ?? !r.on; this.d[kind][id] = { ...this.d[kind][id], ...(demo ? {} : o), id, on: v }; if (v) this.passed(kind === 'rules' ? `r:${id}:t` : `t:${id}`, kind === 'rules' ? r.when.at : r.at); else if (kind === 'rules') for (const q of [...this.d.on]) if (q.k.startsWith(`r:${id}:`)) this.over(q.k); this.save(); return { ...r, on: v };
  }
  remove(kind, id) { const demo = (kind === 'rules' ? RULES : REPEATS).some(r => r.id === id); this.toggle(kind, id, false); if (demo) this.d[kind][id] = { id, gone: true, on: false }; else delete this.d[kind][id]; this.save(); }

  /* the same in words */
  room(id, B) { return id === 'all' ? B ? 'সব রুম' : 'all rooms' : id === 'same' ? B ? 'ওই রুম' : 'that room' : this.sim.dev.room(id)?.[B ? 'bn' : 'en'] || '?'; }
  name(id) { return id === 'ceo' ? this.sim.org.boss.name : this.sim.person(id)?.name || ''; }
  dayWords(v, B) { return v === 'all' ? B ? 'প্রতিদিন' : 'every day' : v === 'work' ? B ? 'প্রতি অফিস দিন' : 'every office day' : B ? `প্রতি ${v.map(n => DAYS[n][1]).join(', ')}` : `every ${v.map(n => DAYS[n][0]).join(', ')}`; }
  whenWords(w, B) { const R = w.room && this.room(w.room, B); return { time: () => B ? `${this.dayWords(w.days, 1)} ${hb(w.at)}-এ` : `${this.dayWords(w.days)} at ${hm(w.at)}`, empty: () => B ? `${w.room === 'all' ? 'কোনো রুম' : R} ${bnd(w.min)} মিনিট খালি থাকলে` : `${w.room === 'all' ? 'a room' : R} is empty for ${w.min} minutes`, hot: () => B ? `${w.room === 'all' ? 'কোনো রুম' : R} ${bnd(w.deg)}°সে পার হলে` : `${w.room === 'all' ? 'a room' : R} is warmer than ${w.deg}°C`, battery: () => B ? `সোলার ব্যাটারি ${bnd(w.pct)}%-এর নিচে নামলে` : `the solar battery is under ${w.pct}%` }[w.k]?.() || (B ? WHEN[w.k][1] : WHEN[w.k][0][0].toLowerCase() + WHEN[w.k][0].slice(1)); }
  thenWords(t, B) { const R = t.room && this.room(t.room, B), v = { on: B ? 'চালু' : 'on', off: B ? 'বন্ধ' : 'off', auto: B ? 'অটো' : 'automatic', cool: B ? 'চালু' : 'on' }[t.value]; return { light: () => B ? `${R}: লাইট ${v}` : `lights ${v}, ${R}`, ac: () => B ? `${R}: এসি ${v}${t.target ? ` ${bnd(t.target)}°` : ''}` : `AC ${v}${t.target ? ` at ${t.target}°` : ''}, ${R}`, clean: () => B ? `${R} পরিষ্কার` : `clean ${R}`, fresh: () => B ? 'বেশি তাজা বাতাস' : 'more fresh air', notice: () => B ? `সবাইকে জানানো: “${t.text}”` : `announce "${t.text}"`, tell: () => t.text ? B ? `আমাকে বলা: “${t.text}”` : `tell me "${t.text}"` : B ? 'আমাকে জানানো' : 'tell me', task: () => B ? `${t.who ? `${this.name(t.who)}-কে` : 'উপযুক্ত কাউকে'} কাজ দেওয়া: “${t.text}”` : `give ${this.name(t.who) || 'the best match'} the task "${t.text}"`, tea: () => B ? `${this.name(t.who)}-এর জন্য ${DRINKS[t.drink][1]}` : `${DRINKS[t.drink][0].toLowerCase()} for ${this.name(t.who)}`, order: () => B ? `${STOCK[t.item][0][1]} অর্ডার` : `order ${STOCK[t.item][0][0].toLowerCase()}`, repair: () => B ? `মেরামতে জানানো: “${t.text}”` : `report "${t.text}"`, buy: () => B ? `সিপিডি কিনবে: ${bnd(t.qty || 1)}টি ${t.text}` : `CPD buys ${t.qty || 1} × ${t.text}` }[t.k](); }
  words(r, B) { const a = this.whenWords(r.when, B), b = this.thenWords(r.then, B), up = s => s[0].toUpperCase() + s.slice(1); return B ? `${a}: ${b}` : up(`${r.when.k === 'time' ? '' : 'when '}${a}: ${b}`); }

  /* faults: one sample on every office day, and those tried out by hand */
  faults() {
    const s = this.sim, m = Math.floor(s.min), k = `${s.date} ${m} ${this.d.faults.length} ${Object.keys(s.fac.d.fixes).length} ${Object.values(s.buy.d.list).filter(q => q.fix && q.dec).length}`; if (this.fk === k) return this.fl; this.fk = k; const l = []; if (!isOff(s.date, s.org.hours)) { const r = seeded('fault' + s.date), D = s.dev.list().filter(d => !d.f && (d.type === 'network' || (d.type === 'display' && d.room !== 'meet') || d.type === 'camera')); if (D.length) l.push({ dev: D[Math.floor(r() * D.length)].id, date: s.date, at: s.org.open + 90 + Math.floor(r() * 240), demo: true }); }
    return this.fl = [...l, ...this.d.faults.filter(q => q.date === s.date)].filter(q => m >= q.at).map(q => { const fix = s.fac.d.fixes[this.fixId(q)]; return { ...q, fix: fix || null, end: fix ? Math.min(1441, s.fac.fixEnd(fix) - Date.parse(s.date) / 6e4) : q.at + 240, part: !!fix?.part }; }).filter(q => m < q.end);
  }
  fixId(q) { return `f${q.date}-${q.at}-${q.dev.replace(/[^a-z0-9]/gi, '')}`; }
  fault(id) { return this.faults().find(q => q.dev === id); }
  tryFault(id) { const s = this.sim; if (!s.dev.list().some(d => d.id === id) || this.fault(id)) return null; const q = { dev: id, date: s.date, at: Math.floor(s.min) }; this.d.faults = [...this.d.faults.filter(f => f.date === s.date), q].slice(-10); this.save(); if (this.d.links.fault) this.linkFault(Math.floor(s.min)); return q; }

  /* once a minute */
  done(k) { this.d.on.some(q => q.k === k) || this.d.on.push({ k, at: Math.floor(this.sim.min) }); }
  note(t, en, bn, ok = true) { this.d.log = [{ date: this.sim.date, at: Math.floor(this.sim.min), t, en, bn, ok }, ...this.d.log].slice(0, 60); this.dirty = true; }
  hits(w, m) {
    const s = this.sim, D = s.dev, V = s.visitors, near = (at, n = 15) => at != null && m >= at && m - at <= n, rooms = () => D.rooms.filter(r => w.room === 'all' || r.id === w.room);
    switch (w.k) {
      case 'time': { const wd = new Date(s.date + 'T12:00').getDay(); return (w.days === 'all' || (w.days === 'work' ? !s.closed : w.days.includes(wd))) && near(w.at, GRACE) ? [{ key: 't' }] : []; }
      case 'left': return !s.closed && m > s.org.open + 60 && Object.keys(s.day.att).length && !s.staff.some(p => p.kind === 'human' && (s.act[p.id] || 'off') !== 'off') ? [{ key: 'left' }] : [];
      case 'empty': return !s.closed && m >= s.org.open && m < s.org.close + 60 ? rooms().filter(r => { if (D.people(r.id)) { delete this.since[r.id]; return false; } this.since[r.id] ??= m; return m - this.since[r.id] >= w.min; }).map(r => ({ key: r.id, room: r.id, en: `${r.en} is empty`, bn: `${r.bn} খালি` })) : [];
      case 'hot': return rooms().filter(r => { const t = D.of(r.id)?.temp, on = this.d.on.some(q => q.k.endsWith(`:hot-${r.id}`)); return t > w.deg - (on ? 1.5 : 0); }).map(r => ({ key: 'hot-' + r.id, room: r.id, en: `${r.en} is ${Math.round(D.of(r.id).temp * 10) / 10}°C`, bn: `${r.bn} ${bnd(Math.round(D.of(r.id).temp * 10) / 10)}°সে` }));
      case 'air': return s.fac.air().filter(q => q.raw > (this.d.on.some(o => o.k.endsWith(`:air-${q.id}`)) ? 850 : 1000)).map(q => ({ key: 'air-' + q.id, room: q.id, en: `${q.en}, CO₂ ${q.co2} ppm`, bn: `${q.bn}, CO₂ ${bnd(q.co2)} ppm` }));
      case 'visitor': return V.list().filter(v => near(V.of(v).in)).map(v => ({ key: v.id, room: 'recep', en: `${v.name}${v.company ? ` (${v.company})` : ''} is at reception, ${WHY[v.why][0].toLowerCase()}, for ${V.hostName(v.host)}`, bn: `${v.name}${v.company ? ` (${v.company})` : ''} রিসেপশনে, ${WHY[v.why][1]}, ${V.hostName(v.host)}-এর কাছে` }));
      case 'late': case 'absent': return s.alerts().filter(a => a.type === w.k && near(a.at, 30)).map(a => ({ key: a.who, en: `${this.name(a.who)} ${w.k === 'late' ? `came late, at ${hm(a.at)}` : 'is absent'}`, bn: `${this.name(a.who)} ${w.k === 'late' ? `দেরিতে এসেছে, ${hb(a.at)}` : 'অনুপস্থিত'}` }));
      case 'over': return s.tasks.filter(t => s.overdue(t) && t.dueOn === s.date && near(t.due)).map(t => ({ key: t.id, en: `${t.title} (${this.name(t.who)}) is past the deadline`, bn: `${t.titleBn || t.title} (${this.name(t.who)}): ডেডলাইন পার` }));
      case 'low': return s.fac.stock().filter(q => q.low).map(q => ({ key: q.id, en: `${q.name[0]}: ${q.n} ${q.unit[0]} left`, bn: `${q.name[1]}: ${bnd(q.n)} ${q.unit[1]} বাকি` }));
      case 'fault': return this.faults().map(q => { const d = s.dev.list().find(d => d.id === q.dev); return { key: 'x' + this.fixId(q), room: d.room, en: `${d.name[0]} does not work`, bn: `${d.name[1]} কাজ করছে না` }; });
      case 'battery': { const p = Math.round(s.solar.now().soc * 100), on = this.d.on.some(o => o.k.endsWith(':battery')); return p < w.pct + (on ? 10 : 0) ? [{ key: 'battery', en: `The solar battery is at ${p}%`, bn: `সোলার ব্যাটারি ${bnd(p)}%` }] : []; }
      case 'buyask': return s.buy.waiting().map(q => ({ key: q.id, en: `${q.qty} × ${q.en}, ${taka(q.total)}, for ${s.buy.name(q.by)}: needs approval`, bn: `${bnd(q.qty)}টি ${q.bn}, ${bnd(taka(q.total))}, ${s.buy.name(q.by)}: অনুমোদন দরকার` }));
      case 'bought': return s.buy.list().filter(q => q.step === 'done' && s.buy.now - q.t.hand < 30).map(q => ({ key: q.id, en: `${q.qty} × ${q.en} handed over to ${s.buy.name(q.by)}`, bn: `${bnd(q.qty)}টি ${q.bn} বুঝিয়ে দেওয়া হলো: ${s.buy.name(q.by)}` }));
      case 'alarm': return D.alarm ? [{ key: 'alarm', en: 'The emergency alarm is on', bn: 'জরুরি অ্যালার্ম চালু' }] : [];
    } return [];
  }
  // Carries out one action; k is the reason, so that it can be taken back. Gives true when something was done.
  act(t, h, k) {
    const s = this.sim, D = s.dev, F = s.fac, fill = v => String(v || '').replace(/\{name\}/gi, () => h.en || ''), rooms = t.room === 'all' ? D.rooms.map(r => r.id) : [t.room === 'same' ? h.room : t.room].filter(id => D.room(id)), set = (key, v) => { if (D.get(key, 'auto') === v) return; D.set(key, v); this.d.undo = [...this.d.undo.filter(u => u.k !== key), { k: key, v, o: k }]; };
    switch (t.k) {
      case 'light': rooms.forEach(r => set('light:' + r, t.value)); return true; case 'ac': rooms.forEach(r => { set('ac:' + r, t.value); if (t.target) D.set('target:' + r, t.target); }); return true;
      case 'clean': s.emit('autoclean', rooms[0]); return !!rooms.length; case 'fresh': F.d.fresh = true; F.save(); return true; case 'notice': return !!F.post(fill(t.text)); case 'tell': s.emit('autotell', { en: fill(t.text) || h.en || 'Reminder', bn: fill(t.text) || h.bn || 'মনে করিয়ে দিচ্ছি' }); return true;
      case 'task': { const id = 'a' + s.date.replace(/-/g, '') + k.replace(/[^a-z0-9]/gi, ''); if (!s.tasks.some(q => q.id === id)) s.add({ id, title: fill(t.text), detail: h.en || '', who: t.who, pri: 'normal' }); return true; } case 'tea': try { s.tea.order(t.drink, t.who === 'ceo' ? 'ceo' : D.place(s.person(t.who), s.act[t.who], s.min) || 'ceo', [t.who]); return true; } catch { return false; }
      case 'order': return !!F.order(t.item); case 'buy': { const i = s.buy.find(t.text); return !!s.buy.add({ item: i, text: t.text, qty: t.qty, by: 'ceo', why: h.en || 'Ordered by a rule', whyBn: h.bn || 'নিয়ম থেকে', src: 'rule' }); } case 'repair': return !!F.report(fill(t.text) + (h.en ? `: ${h.en}` : ''), h.room);
    } return false;
  }
  // The reason is over: what was switched because of it is automatic again.
  over(k) { const D = this.sim.dev; this.d.on = this.d.on.filter(q => q.k !== k); for (const u of this.d.undo.filter(u => u.o === k)) if (D.get(u.k, 'auto') === u.v) D.set(u.k, 'auto'); this.d.undo = this.d.undo.filter(u => u.o !== k); this.dirty = true; }
  freshen(on) { const F = this.sim.fac; if (on === !!this.d.fresh) return; if (on && F.d.fresh) return; if (on || F.d.fresh) { F.d.fresh = on; F.save(); } this.d.fresh = on; this.note('link', on ? 'Bad air: fresh air turned up' : 'The air is good again: fresh air back to normal', on ? 'বাতাস খারাপ: তাজা বাতাস বাড়ানো হলো' : 'বাতাস আবার ভালো: তাজা বাতাস আগের মতো'); }
  linkFault(m) { const s = this.sim; for (const q of this.faults()) if (!q.fix) { const d = s.dev.list().find(d => d.id === q.dev), by = s.fac.fixer, id = this.fixId(q), part = this.d.links.part && ['display', 'camera'].includes(d.type) && s.buy.add({ id: 'p' + id, en: `Spare part, ${d.name[0]}`, bn: `যন্ত্রাংশ, ${d.name[1]}`, kind: 'part', price: d.type === 'camera' ? 60 : 140, by, why: 'For a repair', whyBn: 'মেরামতের জন্য', src: 'fix', rush: true, fix: id }).id; s.fac.report(`${d.name[0]} does not work`, d.room, { id, bn: `${d.name[1]} কাজ করছে না`, ...(part ? { part } : {}) }); this.note('link', `${d.name[0]} is faulty: repair opened for ${this.name(by)}`, `${d.name[1]} নষ্ট: ${this.name(by)}-এর জন্য মেরামত খোলা হলো`); s.emit('autofix', { who: by, room: d.room, f: d.f }); this.fk = null; } }
  morning() {
    const s = this.sim, D = s.dev; if (this.d.date === s.date) return; for (const u of this.d.undo) D.ease(u.k, u.v); this.d = { ...this.d, date: s.date, on: [], undo: [], faults: [] }; if (this.d.fresh) { this.d.fresh = false; s.fac.d.fresh = false; s.fac.save(); } this.since = {}; this.dirty = true;
    // Finished recurring tasks stay for a month; the day reports keep what was done.
    const old = new Date(Date.parse(s.date) - 31 * 864e5).toISOString().slice(0, 10); for (const t of s.mine.filter(t => t.repeat && t.status === 'done' && t.date < old)) s.remove(t.id);
  }
  minute(m) {
    if (!this.ready) return; const s = this.sim; this.dirty = false; this.morning();
    for (const r of this.rules()) {
      if (!r.on) continue; let H; try { H = this.hits(r.when, m); } catch (e) { console.warn('rule', r.id, e); continue; } const pre = `r:${r.id}:`, keys = new Set(H.map(h => pre + h.key));
      for (const h of H) { const k = pre + h.key; if (this.d.on.some(q => q.k === k)) continue; this.done(k); let ok = false; try { ok = this.act(r.then, h, k); } catch (e) { console.warn('rule', r.id, e); } const w = b => this.thenWords(r.then, b), why = b => h[b ? 'bn' : 'en'] || this.whenWords(r.when, b), up = v => v[0].toUpperCase() + v.slice(1); const say = b => r.then.k === 'tell' && h.en ? why(b) : `${why(b)}: ${w(b)}`; this.note('rule', up(say(0)), say(1), ok); }
      if (LASTS.includes(r.when.k)) for (const q of [...this.d.on]) if (q.k.startsWith(pre) && !keys.has(q.k) && m - q.at >= (['left', 'empty', 'alarm'].includes(r.when.k) ? 0 : 10)) this.over(q.k);
    }
    const wd = new Date(s.date + 'T12:00').getDay(); for (const r of this.repeats()) {
      const k = `t:${r.id}`; if (!r.on || m < r.at || (r.days === 'work' ? s.closed : r.days !== 'all' && !r.days.includes(wd)) || m >= Math.max(s.org.close, r.at + 60) || this.d.on.some(q => q.k === k)) continue; this.done(k);
      // Away today: somebody of the same team who is here takes it.
      const gone = i => { const p = s.plans[i]; return p?.absent || p?.leave; }, me = s.person(r.who), who = gone(r.who) ? s.staff.find(p => p.dept === me.dept && p.kind === 'human' && !p.svc && !gone(p.id))?.id || r.who : r.who, id = `a${s.date.replace(/-/g, '')}t${r.id}`;
      if (!s.tasks.some(t => t.id === id)) s.add({ id, title: r.title, titleBn: r.titleBn, detail: '', who, pri: 'normal', free: !r.ok, repeat: r.id, ...(r.due && r.due > m ? { dueOn: s.date, due: r.due } : {}) }); const sub = who !== r.who; this.note('task', `${r.title}: given to ${this.name(who)}${sub ? `, ${this.name(r.who)} is away` : ''}`, `${r.titleBn || r.title}: ${this.name(who)}-কে দেওয়া হলো${sub ? `, ${this.name(r.who)} নেই` : ''}`);
    }
    s.buy.minute(); s.biz.minute(); if (this.d.links.fault) this.linkFault(m); if (this.d.links.air && !s.closed) { const A = s.fac.air().map(q => q.raw); if (A.some(v => v > 1000)) this.freshen(true); else if (A.every(v => v < 850)) this.freshen(false); }
    if (this.dirty) { this.save(); s.emit('auto', this.d.log[0]); }
  }
}
