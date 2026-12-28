// The services of the building: parking, parcels, supplies, repairs, notices, air, evacuation drill, lunch and the calendar.
// Everything here is sample data until real sources are connected. Knows nothing about 3D: facility3d.js shows it, facilityui.js draws the pages.
import { isOff, seeded } from './data.js';
import { addDays } from './hr.js';
import { STOCKP } from './buy.js';

export const PARTS = { park: ['Parking', 'পার্কিং'], parcel: ['Parcels', 'পার্সেল'], stock: ['Supplies', 'স্টক'], fix: ['Repairs', 'মেরামত'], notice: ['Notice board', 'নোটিশ বোর্ড'], air: ['Air and space', 'বাতাস ও জায়গা'], drill: ['Evacuation drill', 'ইভাকুয়েশন ড্রিল'], lunch: ['Lunch', 'লাঞ্চ'], cal: ['Birthdays and holidays', 'জন্মদিন ও ছুটি'] };
// name, unit, a full store, order below, used per office day, minutes for a delivery
export const STOCK = { tea: [['Tea bags', 'টি ব্যাগ'], ['pcs', 'টি'], 400, 80, 45], coffee: [['Coffee', 'কফি'], ['cups', 'কাপ'], 200, 40, 14], milk: [['Milk', 'দুধ'], ['litres', 'লিটার'], 24, 6, 4], sugar: [['Sugar', 'চিনি'], ['kg', 'কেজি'], 10, 2, .6], water: [['Water jars', 'পানির জার'], ['jars', 'টি'], 16, 4, 3], paper: [['Printer paper', 'প্রিন্টার কাগজ'], ['packs', 'প্যাকেট'], 20, 5, 1.2], tissue: [['Tissue', 'টিস্যু'], ['boxes', 'বক্স'], 30, 8, 2.5], soap: [['Hand wash', 'হ্যান্ডওয়াশ'], ['bottles', 'বোতল'], 12, 3, .5] };
const FROM = [['Maple Books', 'বই'], ['Prairie Office Supply', 'অফিসের জিনিস'], ['North Bay Electronics', 'ইলেকট্রনিক্স'], ['City Courier', 'কাগজপত্র'], ['Pacific Coast Bank', 'ব্যাংকের চিঠি']];
const FIX = [['Air conditioner makes a noise', 'এসি শব্দ করছে', 'dev'], ['Printer has a paper jam', 'প্রিন্টারে কাগজ আটকে গেছে', 'hr'], ['Coffee machine needs cleaning', 'কফি মেশিন পরিষ্কার করতে হবে', 'coffee'], ['A light flickers', 'একটা লাইট কাঁপছে', 'lib'], ['Meeting room screen is slow', 'মিটিং রুমের স্ক্রিন ধীর', 'meet'], ['Door closes slowly', 'দরজা আস্তে বন্ধ হচ্ছে', 'fin']];
const NOTE = [['Please keep your desk tidy before you leave today.', 'আজ যাওয়ার আগে ডেস্ক গুছিয়ে রাখুন।'], ['Drink enough water and take short walks.', 'পর্যাপ্ত পানি খান, মাঝে মাঝে একটু হাঁটুন।'], ['Back up your work before the weekend.', 'ছুটির আগে কাজের ব্যাকআপ রাখুন।'], ['Welcome our visitors with a smile.', 'ভিজিটরদের হাসিমুখে স্বাগত জানান।'], ['The library has new books this week.', 'এই সপ্তাহে লাইব্রেরিতে নতুন বই এসেছে।']];
const MENU = [[['Chicken biryani', 'চিকেন বিরিয়ানি'], ['Vegetable khichuri', 'সবজি খিচুড়ি']], [['Rice, beef curry, dal', 'ভাত, গরুর মাংস, ডাল'], ['Rice, egg curry, dal', 'ভাত, ডিমের তরকারি, ডাল']], [['Rice, fish curry, dal', 'ভাত, মাছের তরকারি, ডাল'], ['Fried rice with vegetables', 'সবজি ফ্রাইড রাইস']], [['Grilled chicken and salad', 'গ্রিলড চিকেন ও সালাদ'], ['Pasta with vegetables', 'সবজি পাস্তা']], [['Chicken tehari', 'চিকেন তেহারি'], ['Rice, mixed vegetables, dal', 'ভাত, মিক্সড সবজি, ডাল']]];
// Only holidays on a fixed date. Those that follow the moon or the week are entered by hand.
const HOLI = [['01-01', "New Year's Day", 'নববর্ষ'], ['02-21', 'International Mother Language Day', 'আন্তর্জাতিক মাতৃভাষা দিবস'], ['03-26', 'Independence Day (Bangladesh)', 'স্বাধীনতা দিবস'], ['04-14', 'Pohela Boishakh', 'পহেলা বৈশাখ'], ['05-01', 'May Day', 'মে দিবস'], ['07-01', 'Canada Day', 'কানাডা ডে'], ['09-30', 'Truth and Reconciliation Day (Canada)', 'ট্রুথ অ্যান্ড রিকনসিলিয়েশন ডে (কানাডা)'], ['11-11', 'Remembrance Day (Canada)', 'রিমেমব্রেন্স ডে (কানাডা)'], ['12-16', 'Victory Day (Bangladesh)', 'বিজয় দিবস'], ['12-25', 'Christmas Day', 'বড়দিন'], ['12-26', 'Boxing Day (Canada)', 'বক্সিং ডে (কানাডা)']];
const gone = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5, id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const SLOTS = 10;

export class Facility {
  constructor(sim) { this.sim = sim; this.d = { stock: {}, parcels: {}, fixes: {}, notices: {}, lunch: {}, days: {}, bd: {}, drills: [], auto: true, fresh: false }; this.drill = null; }
  restore(d) { if (d) this.d = { ...this.d, ...structuredClone(d) }; }
  save() { this.sim.put('app/facility', structuredClone(this.d)); this.sim.emit('tick', true); }
  get people() { return this.sim.staff.filter(s => s.kind === 'human'); }
  here(p) { return p === 'ceo' ? !this.sim.closed && this.sim.min >= this.sim.org.open + 2 && this.sim.min < this.sim.org.close + 28 : (this.sim.act[p] || 'off') !== 'off'; }
  name(i) { return this.sim.visitors.hostName(i); }

  /* parking: the CEO, those who come by car, and two places for visitors */
  parking() {
    const own = ['ceo', ...this.people.filter(s => !s.svc && seeded('car' + s.id)() < .55).map(s => s.id)].slice(0, SLOTS - 2), V = this.sim.visitors, l = own.map((w, i) => ({ slot: i, who: w, name: this.name(w), car: this.here(w), ev: i === 1 || i === 4 }));
    while (l.length < SLOTS - 2) l.push({ slot: l.length, who: null, name: '', car: false }); const g = V.inside.filter(v => v.company).slice(0, 2); for (let i = 0; i < 2; i++) l.push({ slot: SLOTS - 2 + i, guest: true, who: g[i]?.id || null, name: g[i]?.name || '', car: !!g[i], ev: i === 0 }); return l;
  }

  /* parcels: reception takes them and hands them over */
  parcels(date = this.sim.date) {
    const s = this.sim, o = s.org, r = seeded('parcel' + date), P = this.people.filter(p => !p.svc), l = isOff(date, o.hours) ? [] : [0, 1, 2].map(i => { const f = FROM[Math.floor(r() * FROM.length)]; return { id: `p${date}-${i}`, date, at: Math.floor(o.open + 60 + r() * (o.close - o.open - 150)), who: P[Math.floor(r() * P.length)]?.id, from: f[0], what: f[1], wait: 20 + Math.floor(r() * 90), demo: true }; }).filter(p => p.who);
    return [...l, ...Object.values(this.d.parcels).filter(p => p.date === date)].map(p => { const g = this.d.days[p.id]; return { ...p, out: g ?? (p.wait && (date < s.date || s.min >= p.at + p.wait) ? p.at + p.wait : null) }; }).filter(p => date < s.date || p.at <= s.min).sort((a, b) => b.at - a.at);
  }
  addParcel({ who, from }) { const p = { id: 'p' + id(), date: this.sim.date, at: Math.floor(this.sim.min), who, from: String(from || 'Courier').slice(0, 60) }; this.d.parcels[p.id] = p; this.save(); return p; }
  handOver(i) { const p = this.parcels().find(p => p.id === i); if (!p || p.out != null) return null; this.d.days[i] = Math.floor(this.sim.min); this.save(); return p; }

  /* supplies: they go down with every office day; below the limit they are ordered by themselves */
  part() { const s = this.sim, o = s.org; return s.closed ? 0 : Math.max(0, Math.min(1, (s.min - o.open) / (o.close - o.open))); }
  stock() {
    const s = this.sim, now = Date.parse(s.date) / 6e4 + Math.floor(s.min); return Object.entries(STOCK).map(([k, [name, unit, full, min, rate]]) => {
      const b = this.d.stock[k] || { n: full * (.3 + seeded('st' + k)() * .6), date: '2026-12-21' }; let n = b.n, way = null; const N = Math.min(400, gone(b.date, s.date)); for (let i = b.first ? 0 : 1; i <= N; i++) { const d = addDays(b.date, i); if (isOff(d, s.org.hours)) continue; if (n <= min && this.d.auto) n = full; n -= rate * (d === s.date ? this.part() : 1); }
      if (b.due) { if (now < b.due) way = b.due - now; else n = Math.min(full, n + full - b.n); } n = Math.max(0, n); return { id: k, name, unit, full, min, n: rate < 2 ? Math.round(n * 10) / 10 : Math.round(n), low: n <= min && way == null, way };
    });
  }
  order(k) { const q = this.stock().find(q => q.id === k); if (!q || q.way != null) return null; const s = this.sim, now = Date.parse(s.date) / 6e4 + Math.floor(s.min), [en, bn] = STOCK[k][0], u = STOCK[k][1]; this.d.stock[k] = { n: q.n, date: s.date, due: now + 90 }; this.save();
    s.buy.add({ id: `s${k}${now}`, en: `${en}, ${u[0]}`, bn: `${bn}, ${u[1]}`, kind: 'supply', price: STOCKP[k], qty: Math.max(1, Math.ceil(q.full - q.n)), by: s.buy.who('store'), why: 'Low in the store', whyBn: 'স্টকে কমে গেছে', src: 'stock', std: true }); return q; }

  /* repairs: reported, taken over by IT, finished */
  fixes() {
    const s = this.sim, w = isOff(s.date, s.org.hours) ? [] : (r => { const a = Math.floor(r() * FIX.length); return [a, (a + 1 + Math.floor(r() * 4)) % FIX.length].map((n, i) => ({ id: `f${s.date}-${i}`, en: FIX[n][0], bn: FIX[n][1], room: FIX[n][2], date: s.date, at: s.org.open + 70 + i * 190 + Math.floor(r() * 60), demo: true })); })(seeded('fix' + s.date));
    return [...w.filter(q => q.at <= s.min), ...Object.values(this.d.fixes).filter(q => gone(q.date, s.date) < 15)].map(q => { const now = Date.parse(s.date) / 6e4 + s.min, end = this.fixEnd(q), start = end - 40; return { ...q, by: this.fixer, step: now >= end ? 'done' : q.part && now >= Date.parse(q.date) / 6e4 + q.at + 5 && now < start ? 'part' : now < start ? 'new' : 'work', done: now >= end ? end % 1440 : null }; }).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  }
  // When a repair is finished, in minutes since 1970. One that needs a part waits until CPD has handed the part over.
  fixEnd(q) { const at = Date.parse(q.date) / 6e4 + q.at, p = q.part && this.sim.buy.raw(q.part); if (!p) return at + 45; if (p.dec && p.dec.s !== 'ok') return p.dec.at + 45; const t = this.sim.buy.times(p).hand; return t == null ? Infinity : t + 45; }
  get fixer() { const h = this.sim.person('h7'); return this.sim.staff.find(s => s.job === 'it' && !this.sim.plans[s.id]?.absent)?.id || (h && (!h.job || h.job === 'it') ? h.id : null) || this.people.find(s => !s.svc)?.id; }
  report(text, room, more) { const t = String(text).trim().slice(0, 140); if (!t) return null; const q = { id: 'f' + id(), en: t, bn: t, room: room || 'recep', date: this.sim.date, at: Math.floor(this.sim.min), ...more }; this.d.fixes[q.id] = q; this.save(); return q; }

  /* notices */
  notices() { const s = this.sim, n = NOTE[Math.floor(seeded('note' + s.date)() * NOTE.length)]; return [...Object.values(this.d.notices).filter(q => gone(q.date, s.date) < 14).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at), { id: 'demo', en: n[0], bn: n[1], date: s.date, at: s.org.open, demo: true }]; }
  post(text) { const t = String(text).trim().slice(0, 300); if (!t) return null; const q = { id: 'n' + id(), en: t, bn: t, date: this.sim.date, at: Math.floor(this.sim.min) }; this.d.notices[q.id] = q; this.save(); this.sim.emit('notice', q); return q; }
  unpost(i) { if (this.d.notices[i]) { delete this.d.notices[i]; this.save(); } }

  /* air and space: carbon dioxide, fine dust, noise and how full a room is */
  air() {
    const D = this.sim.dev, m = Math.floor(this.sim.min / 5); return D.now().rooms.map((q, i) => { const R = D.rooms[i], n = D.people(R.id), j = seeded(R.id + m)(), k = Math.min(1, n / q.m2 * 9), raw = Math.round(430 + n / q.m2 * 3000), co2 = Math.round(430 + n / q.m2 * 3000 * (this.d.fresh ? .55 : 1) + j * 25), noise = Math.round(33 + (n ? 9 * Math.log10(1 + n * 4) : 0) + j * 3), pm = Math.round(9 + j * 5 + k * 5); return { id: R.id, en: R.en, bn: R.bn, f: R.f, r: R.r, n, fill: k, co2, raw, noise, pm, state: co2 > 1000 ? 'bad' : co2 > 800 ? 'mid' : 'good' }; });
  }

  /* evacuation drill: everybody goes to the meeting point outside and is counted there. The 3D view reports who has arrived. */
  startDrill() { const s = this.sim; if (this.drill && !this.drill.end) return null; const l = this.people.filter(p => this.here(p.id)).map(p => p.id); if (this.here('ceo')) l.unshift('ceo'); if (!l.length) return null; this.drill = { date: s.date, at: Math.floor(s.min), t: 0, list: l, in: {}, end: false }; s.emit('drill', this.drill); return this.drill; }
  arrived(i) { const d = this.drill; if (!d || d.end || d.in[i] != null || !d.list.includes(i)) return; d.in[i] = Math.round(d.t); if (Object.keys(d.in).length === d.list.length) { d.all = Math.round(d.t); this.d.drills = [{ date: d.date, at: d.at, sec: d.all, n: d.list.length }, ...this.d.drills].slice(0, 20); this.save(); this.sim.emit('drill', d); } }
  endDrill() { const d = this.drill; if (!d || d.end) return null; d.end = true; if (d.all == null) { this.d.drills = [{ date: d.date, at: d.at, sec: Math.round(d.t), n: Object.keys(d.in).length, of: d.list.length }, ...this.d.drills].slice(0, 20); this.save(); } this.sim.emit('drill', d); return d; }

  /* lunch */
  lunch() { const s = this.sim, date = s.closed || s.min >= s.org.close ? s.nextOpen.date : s.date, menu = MENU[new Date(date + 'T12:00Z').getUTCDay() % MENU.length], own = this.d.lunch[date] || {}, l = ['ceo', ...this.people.map(p => p.id)].filter(p => p === 'ceo' || !this.sim.hr.leaveOn(p, date)).map(p => ({ id: p, dish: own[p] ?? (seeded('eat' + p + date)() < .7 ? 0 : 1) })); return { date, menu, list: l, n: [0, 1].map(k => l.filter(q => q.dish === k).length), at: s.org.hours.lunch }; }
  eat(p, dish) { const { date } = this.lunch(); this.d.lunch = { [date]: { ...this.d.lunch[date], [p]: dish } }; this.save(); }

  /* birthdays (sample until entered) and fixed holidays, the next ones first */
  birthday(p) { const r = seeded('birth' + p); return this.d.bd[p] || `${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-${String(1 + Math.floor(r() * 28)).padStart(2, '0')}`; }
  setBirthday(p, md) { if (!/^\d\d-\d\d$/.test(md)) return; this.d.bd[p] = md; this.save(); }
  calendar(n = 12) { const s = this.sim, y = +s.date.slice(0, 4), next = md => `${y}-${md}` >= s.date ? `${y}-${md}` : `${y + 1}-${md}`; return [...HOLI.map(([md, en, bn]) => ({ date: next(md), en, bn, kind: 'holiday' })), ...this.people.map(p => ({ date: next(this.birthday(p.id)), who: p.id, en: `${p.name}'s birthday`, bn: `${p.name}-এর জন্মদিন`, kind: 'birthday', demo: !this.d.bd[p.id] }))].sort((a, b) => a.date.localeCompare(b.date)).slice(0, n); }

  // One line about each service.
  line(k, B) {
    const L = (en, bn) => B ? bn : en; if (k === 'park') { const p = this.parking(), c = p.filter(q => q.car).length; return L(`${c} of ${SLOTS} places taken`, `${SLOTS}টির মধ্যে ${c}টিতে গাড়ি`); }
    if (k === 'parcel') { const n = this.parcels().filter(p => p.out == null).length; return L(`${n} waiting at reception`, `রিসেপশনে ${n}টি আছে`); } if (k === 'stock') { const l = this.stock(), n = l.filter(q => q.low).length, w = l.filter(q => q.way != null).length; return n ? L(`${n} running low`, `${n}টি কমে গেছে`) : w ? L(`${w} on the way`, `${w}টি আসছে`) : L('Everything is there', 'সব আছে'); }
    if (k === 'fix') { const n = this.fixes().filter(q => q.step !== 'done').length; return L(`${n} open`, `${n}টি বাকি`); } if (k === 'notice') { const q = this.notices()[0]; return B ? q.bn : q.en; } if (k === 'air') { const l = this.air(), w = l.reduce((a, b) => b.co2 > a.co2 ? b : a); return `${B ? w.bn : w.en}: CO₂ ${w.co2} ppm`; }
    if (k === 'drill') { const d = this.d.drills[0]; return this.drill && !this.drill.end ? L('Running now', 'এখন চলছে') : d ? L(`Last: ${d.n} people in ${mmss(d.sec)}`, `শেষবার: ${d.n} জন, ${mmss(d.sec)}`) : L('No drill yet', 'এখনো হয়নি'); } if (k === 'lunch') { const q = this.lunch(); return q.menu.map((m, i) => `${m[B ? 1 : 0]} ${q.n[i]}`).join(', '); } const c = this.calendar(1)[0]; return `${B ? c.bn : c.en}, ${c.date}`;
  }
}
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
