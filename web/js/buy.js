// CPD, the department that buys everything for the office: furniture, devices, supplies, spare parts.
// A purchase goes through fixed steps by itself: request, quotations, approval, order, delivery, check, handing over.
// Suppliers, prices and the requests of each day are samples; nothing is really ordered. Knows nothing about 3D or pages.
import { isOff, seeded } from './data.js';
import { addDays } from './hr.js';
export const KINDS = { furniture: ['Furniture', 'আসবাব'], device: ['Devices', 'ডিভাইস'], part: ['Spare parts', 'যন্ত্রাংশ'], supply: ['Supplies', 'স্টক'], other: ['Other', 'অন্যান্য'] };
// name, kind, usual price in dollars, words it is known by (sounds, in Latin letters)
export const ITEMS = {
  chair: [['Office chair', 'অফিস চেয়ার'], 'furniture', 320, 'chairs?|cheyar|cheyarr?|ceyar|cear|chyar'], desk: [['Office desk', 'অফিস ডেস্ক'], 'furniture', 540, 'desks?|deshk|table|tebil|tebl'], sofa: [['Sofa', 'সোফা'], 'furniture', 1450, 'sofas?|sopha'], cabinet: [['File cabinet', 'ফাইল ক্যাবিনেট'], 'furniture', 290, 'cabinets?|kebinet|kyabinet|almari|almira'], shelf: [['Bookshelf', 'বুকশেলফ'], 'furniture', 220, 'shelf|shelves|bookshelf|shelph'], board: [['Whiteboard', 'হোয়াইটবোর্ড'], 'furniture', 160, 'white ?boards?'],
  laptop: [['Laptop', 'ল্যাপটপ'], 'device', 1650, 'laptops?|lyaptop|laptap'], monitor: [['Monitor', 'মনিটর'], 'device', 340, 'monitors?|monitar|mnitr'], keyboard: [['Keyboard and mouse', 'কিবোর্ড ও মাউস'], 'device', 85, 'keyboards?|kibord|mouse|maus'], printer: [['Printer', 'প্রিন্টার'], 'device', 480, 'printers?|printar'], projector: [['Projector', 'প্রজেক্টর'], 'device', 980, 'projectors?|projektar'], headset: [['Headset', 'হেডসেট'], 'device', 95, 'headsets?|headphones?|hedset|hedphon'], router: [['Wi-Fi router', 'ওয়াই-ফাই রাউটার'], 'device', 210, 'routers?|rautar'], camera: [['Security camera', 'সিকিউরিটি ক্যামেরা'], 'device', 180, 'cameras?|kyamera|kamera'], phone: [['Desk phone', 'ডেস্ক ফোন'], 'device', 130, 'phones?|telephones?|phon'], ac: [['Air conditioner', 'এসি'], 'device', 1350, 'air conditioners?|ac|esi'], tablet: [['Tablet', 'ট্যাবলেট'], 'device', 620, 'tablets?|tyablet'], ups: [['UPS', 'ইউপিএস'], 'device', 260, 'ups|ips'],
  cartridge: [['Printer cartridge', 'প্রিন্টার কার্ট্রিজ'], 'part', 110, 'cartridges?|toners?|kartrij'], cable: [['Network cable', 'নেটওয়ার্ক কেবল'], 'part', 18, 'cables?|kebal|kebl'], bulb: [['LED light', 'এলইডি লাইট'], 'part', 12, 'bulbs?|balb|led lights?'], battery: [['Batteries, pack', 'ব্যাটারি, প্যাক'], 'part', 22, 'battery pack|batteries'],
  pens: [['Pens, box', 'কলম, বক্স'], 'supply', 14, 'pens?|kolom'], notebook: [['Notebooks, pack', 'খাতা, প্যাক'], 'supply', 24, 'notebooks?|khata'], files: [['File folders, pack', 'ফাইল ফোল্ডার, প্যাক'], 'supply', 19, 'folders?|file folders?'], firstaid: [['First aid box', 'ফার্স্ট এইড বক্স'], 'supply', 45, 'first aid( box)?'], cups: [['Tea cups, set', 'চায়ের কাপ, সেট'], 'supply', 38, 'cups?|kap'],
  plant: [['Office plant', 'অফিসের গাছ'], 'other', 45, 'plants?|gach|gachh'], fan: [['Fan', 'ফ্যান'], 'other', 65, 'fans?|phyan'], fridge: [['Refrigerator', 'ফ্রিজ'], 'other', 1150, 'fridge|refrigerator|frij'], oven: [['Microwave oven', 'মাইক্রোওয়েভ ওভেন'], 'other', 190, 'ovens?|microwave|oven'],
};
const FIRMS = { furniture: ['Lakeside Furniture', 'Oak and Maple Interiors', 'Blue Heron Furnishing'], device: ['North Bay Electronics', 'Birch Computers', 'Red River Tech'], part: ['Birch Computers', 'North Bay Electronics', 'Red River Tech'], supply: ['Prairie Office Supply', 'Harbour Stationers', 'Maple Books'], other: ['Granite General Traders', 'Prairie Office Supply', 'Harbour Stationers'] };
export const STOCKP = { tea: .1, coffee: .4, milk: 3, sugar: 4, water: 8, paper: 8, tissue: 2, soap: 5 };
const WHYS = { furniture: [['A new colleague needs a place', 'নতুন সহকর্মীর বসার জায়গা লাগবে'], ['The old one is worn out', 'পুরোনোটা নষ্ট হয়ে গেছে']], device: [['The old one is slow', 'পুরোনোটা ধীর হয়ে গেছে'], ['Needed for a client project', 'ক্লায়েন্টের প্রজেক্টে লাগবে']], part: [['For a repair', 'মেরামতের জন্য'], ['To keep in reserve', 'হাতে রাখার জন্য']], supply: [['The last ones are used up', 'শেষ হয়ে গেছে']], other: [['Asked for by the team', 'টিম চেয়েছে']] };
const DAILY = [['chair', 2], ['monitor', 1], ['laptop', 1], ['keyboard', 3], ['headset', 2], ['cartridge', 2], ['notebook', 3], ['pens', 2], ['files', 2], ['board', 1], ['desk', 2], ['cable', 5], ['phone', 1], ['cabinet', 1], ['bulb', 6], ['firstaid', 1], ['plant', 2], ['tablet', 1]];
export const STEPS = { quote: ['Collecting quotations', 'কোটেশন নেওয়া হচ্ছে'], ok: ['Being approved', 'অনুমোদন হচ্ছে'], ceo: ['Director or CEO has to approve', 'ডিরেক্টর বা সিইও-র অনুমোদন দরকার'], order: ['Placing the order', 'অর্ডার দেওয়া হচ্ছে'], way: ['On the way', 'আসছে'], check: ['Received, being checked', 'এসেছে, যাচাই হচ্ছে'], done: ['Handed over', 'বুঝিয়ে দেওয়া হয়েছে'], no: ['Rejected', 'বাতিল করা হয়েছে'], off: ['Cancelled', 'বাদ দেওয়া হয়েছে'], late: ['No answer in time', 'সময়মতো উত্তর আসেনি'] };
export const PATH = [['ask', 'Request', 'রিকোয়েস্ট'], ['quote', 'Quotations compared', 'কোটেশন তুলনা'], ['ok', 'Approval', 'অনুমোদন'], ['order', 'Order', 'অর্ডার'], ['come', 'Delivery', 'ডেলিভারি'], ['check', 'Check', 'যাচাই'], ['hand', 'Handed over', 'বুঝিয়ে দেওয়া']];
export const OPEN = ['quote', 'ok', 'ceo', 'order', 'way', 'check'];
// Requests of the sample days before this one were answered; since then they wait for the CEO.
const START = '2026-12-28', DAY = 1440, abs = (date, m) => Date.parse(date) / 6e4 + Math.floor(m), clip = (v, n) => String(v ?? '').trim().slice(0, n), fail = code => { throw Object.assign(Error(code), { code }); };
export const dateOf = a => new Date(a * 6e4).toISOString().slice(0, 10), minOf = a => ((a % DAY) + DAY) % DAY, taka = n => { const a = Math.abs(n), c = a < 10 && Math.round(a * 100) % 100 ? a.toFixed(2) : Math.round(a).toLocaleString('en-US'); return (n < 0 && c !== '0' ? '-$' : '$') + c; };

export class Buying {
  constructor(sim) { this.sim = sim; this.d = { list: {}, limit: 0, budget: 8000, cad: true }; this.memo = new Map(); this.last = null; }
  restore(d) { if (d) this.d = { ...this.d, ...structuredClone(d) }; this.memo.clear(); }
  save() { this.memo.clear(); this.sim.put('app/buy', structuredClone(this.d)); this.sim.emit('tick', true); }
  get now() { return abs(this.sim.date, this.sim.min); }
  name(id) { return id === 'cpd' ? 'CPD' : id === 'ceo' ? this.sim.org.boss.name : this.sim.person(id)?.name || ''; }

  /* who does what in the department; when nobody is there HR and Admin takes over */
  who(job, date = this.sim.date) {
    const s = this.sim, o = s.org, all = [...(o.cpd ? o.team(o.cpd.id) : []), ...o.team('admin')].filter(p => p.kind === 'human' && !(p.from && p.from > date)), l = all.filter(p => !s.hr.leaveOn(p.id, date) && !(date === s.date && s.plans?.[p.id]?.absent)), a = (l.length ? l : all).filter((p, _, q) => p.dept === q[0].dept), is = re => a.find(p => re.test(p.role || ''));
    return ((job === 'head' ? is(/manager|head|lead|chief/i) || is(/senior/i) : job === 'quote' ? is(/quot|supplier|vendor/i) || a.find(p => !/manager|head/i.test(p.role || '')) : is(/store|receiv|logist/i) || a[a.length - 1]) || a[0])?.id || null;
  }

  /* office time: work goes on only while the office is open */
  plus(a, n) { const o = this.sim.org; for (let i = 0; i < 90; i++) { const d = dateOf(a), base = abs(d, 0); let m = minOf(a); if (isOff(d, o.hours) || m >= o.close) { a = base + DAY; continue; } m = Math.max(m, o.open); if (n <= o.close - m) return base + m + n; n -= o.close - m; a = base + DAY; } return a; }

  /* quotations: three suppliers, and the best of price, speed and rating */
  quotes(q) {
    if (q.std) return [{ firm: q.kind === 'supply' ? 'Prairie Office Supply' : FIRMS[q.kind][0], price: q.price, total: q.price * q.qty, lead: 70, rate: 4.6, best: true }];
    const l = (FIRMS[q.kind] || FIRMS.other).map(firm => { const r = seeded(q.id + firm), unit = q.price * (.91 + r() * .22), price = Math.max(5, unit > 300 ? Math.round(unit / 10) * 10 : Math.round(unit)); return { firm, price, total: price * q.qty, lead: q.rush ? 30 + Math.floor(r() * 4) * 10 : [90, 150, 240, 420, 900][Math.floor(r() * 5)], rate: Math.round((3.7 + seeded('rate' + firm)() * 1.2) * 10) / 10 }; });
    const p = Math.min(...l.map(x => x.price)), t = Math.min(...l.map(x => x.lead)); let b = l[0]; for (const x of l) { x.score = Math.round(60 * p / x.price + 25 * t / x.lead + 3 * x.rate); if (x.score > b.score) b = x; } b.best = true; return l;
  }
  pick(q) { const l = this.quotes(q); return l.find(x => x.firm === q.pick) || l.find(x => x.best); }

  /* where a request stands. Times are minutes since 1970 in office time; a missing one is not known yet. */
  times(q) {
    const t = { ask: abs(q.date, q.at) }, c = this.pick(q); if (q.std) { t.quote = t.ok = t.ask; t.order = t.ask + 5; t.come = t.ask + 75; t.check = t.ask + 83; t.hand = t.ask + 90; return t; }
    const [a, b, d, e, f] = q.rush ? [8, 4, 3, 5, 5] : [25, 10, 5, 10, 15]; t.quote = this.plus(t.ask, a); if (q.dec) { if (q.dec.s !== 'ok') return t; t.ok = Math.max(t.quote, q.dec.at); } else if (q.need) return t; else t.ok = this.plus(t.quote, b);
    t.order = this.plus(t.ok, d); t.come = this.plus(t.order, c.lead); t.check = this.plus(t.come, e); t.hand = this.plus(t.check, f); return t;
  }
  step(q, now = this.now) { const t = this.times(q); if (q.dec && q.dec.s !== 'ok') return q.dec.s; if (now < t.quote) return 'quote'; if (t.ok == null) return 'ceo'; return now < t.ok ? 'ok' : now < t.order ? 'order' : now < t.come ? 'way' : now < t.hand ? 'check' : 'done'; }
  // The full view of a request.
  of(q) { const t = this.times(q), c = this.pick(q), step = this.step(q), all = this.quotes(q), max = Math.max(...all.map(x => x.total)); return { ...q, t, step, total: c.total, unit: c.price, saved: Math.max(0, max - c.total), quotes: all, chosen: c.firm, open: OPEN.includes(step) }; }

  /* the requests: own ones, and samples of every office day */
  samples(date) {
    const s = this.sim, o = s.org; if (isOff(date, o.hours)) return []; const r = seeded('buy' + date), P = s.staff.filter(p => p.kind === 'human' && !p.svc && p.dept !== o.cpd?.id && !(p.from && p.from > date)); if (!P.length) return []; const n = r() < .55 ? 2 : 1, first = Math.floor(r() * DAILY.length);
    return Array.from({ length: n }, (_, i) => { const [item, top] = DAILY[(first + i * 5) % DAILY.length], [name, kind, price] = ITEMS[item], y = WHYS[kind][Math.floor(r() * WHYS[kind].length)], q = { id: `b${date.replace(/-/g, '')}-${i}`, date, at: o.open + 35 + i * 130 + Math.floor(r() * 70), item, en: name[0], bn: name[1], kind, price, qty: 1 + Math.floor(r() * top), by: P[Math.floor(r() * P.length)].id, why: y[0], whyBn: y[1], src: 'team', demo: true }; q.need = this.big(q);
      if (q.need && date < START) q.dec = { s: seeded('dec' + q.id)() < .88 ? 'ok' : 'no', at: this.plus(abs(date, q.at), 80), sample: true }; return q; });
  }
  // The Director or the CEO approves, one of them is enough. Up to the limit CPD may decide alone; 0 means never.
  big(q) { return !q.std && this.pick(q).total > this.d.limit; }
  // Requests of the days from one date to another, newest first.
  list(from = addDays(this.sim.date, -45), to = this.sim.date) {
    const s = this.sim, k = `${from} ${to} ${s.date} ${s.staff.length} ${this.d.limit}`; if (!this.memo.has(k)) { if (this.memo.size > 8) this.memo.clear(); const m = new Map(); for (let d = from, i = 0; d <= to && i < 400; d = addDays(d, 1), i++) for (const q of this.samples(d)) m.set(q.id, q); for (const q of Object.values(this.d.list)) if (q.date >= from && q.date <= to) m.set(q.id, q); this.memo.set(k, [...m.values()].sort((a, b) => abs(b.date, b.at) - abs(a.date, a.at))); }
    return this.memo.get(k).filter(q => abs(q.date, q.at) <= this.now).map(q => { const old = q.demo && q.need && !q.dec && addDays(q.date, 7) < s.date; return this.of(old ? { ...q, dec: { s: 'late', at: abs(addDays(q.date, 7), s.org.close) } } : q); });
  }
  get(id) { return this.list().find(q => q.id === id) || null; }
  waiting() { return this.list().filter(q => q.step === 'ceo'); }
  // What has been approved in the month of a day.
  spent(month = this.sim.date.slice(0, 7), l = this.list(month + '-01')) { return l.filter(q => q.t.ok != null && q.t.ok <= this.now && dateOf(q.t.ok).slice(0, 7) === month).reduce((n, q) => n + q.total, 0); }

  /* asking, answering */
  find(text) { const v = ` ${String(text).toLowerCase()} `; if (ITEMS[String(text)]) return String(text); let best = null, n = 0; for (const [k, [name, , , re]] of Object.entries(ITEMS)) { const m = new RegExp(`\\b(${re})\\b`).exec(v), len = v.includes(name[0].toLowerCase()) || String(text).includes(name[1]) ? 30 : m ? m[0].length : 0; if (len > n) { n = len; best = k; } } return best; }
  add({ id, item, text, qty, by, why, whyBn, kind, price, src = 'page', std, rush, en, bn, fix }) {
    const s = this.sim, k = ITEMS[item] ? item : null, name = clip(text, 80); if (!k && !name && !en) fail('bItem'); if (id && this.d.list[id]) return this.of(this.d.list[id]); const I = k && ITEMS[k], n = Math.max(1, Math.min(500, Math.round(+qty) || 1));
    const q = { id: id || 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date: s.date, at: Math.floor(s.min), item: k || '', en: en || I?.[0][0] || name, bn: bn || I?.[0][1] || name, kind: KINDS[kind] ? kind : I?.[1] || 'other', price: +price > 0 ? Math.min(1e7, +price) : I?.[2] || 120, guess: !I && !(+price > 0), qty: n, by: by === 'ceo' || s.person(by) ? by : 'ceo', why: clip(why, 160), whyBn: clip(whyBn || why, 160), src };
    if (std) q.std = true; if (rush) q.rush = true; if (fix) q.fix = fix; q.need = !q.std && (this.big(q) || this.spent() + this.pick(q).total > this.d.budget); this.keep(q); return this.of(q);
  }
  // Old entries go after half a year.
  keep(q) { const old = addDays(this.sim.date, -185); this.d.list = Object.fromEntries(Object.entries({ ...this.d.list, [q.id]: q }).filter(([, x]) => x.date >= old)); this.save(); }
  raw(id) { return this.d.list[id] || this.samples(this.sim.date).find(q => q.id === id) || Array.from({ length: 46 }, (_, i) => addDays(this.sim.date, -i)).flatMap(d => this.samples(d)).find(q => q.id === id); }
  decide(id, s, { note, firm } = {}) { const q = this.get(id), r = q && this.raw(id); if (!r || (s === 'off' ? !['quote', 'ok', 'ceo', 'order'].includes(q.step) || q.std : q.step !== 'ceo')) return null; const o = { ...r, need: r.need, dec: { s, at: this.now, ...(note ? { note: clip(note, 200) } : {}) } }; if (firm && q.quotes.some(x => x.firm === firm)) o.pick = firm; this.keep(o); this.tell(this.of(o)); return this.of(o); }
  rules({ limit, budget }) { const n = (v, d) => Number.isFinite(+v) && v !== '' && v != null && +v >= 0 ? Math.min(1e9, Math.round(+v)) : d; for (const q of this.samples(this.sim.date)) if (!this.d.list[q.id] && abs(q.date, q.at) <= this.now) this.d.list[q.id] = q; this.d.limit = n(limit, this.d.limit); this.d.budget = n(budget, this.d.budget); this.save(); }

  /* once a minute, with the automation */
  minute() {
    const s = this.sim; let dirty = false; for (const q of this.samples(s.date)) if (!this.d.list[q.id] && abs(q.date, q.at) <= this.now) { q.need ||= this.spent() + this.pick(q).total > this.d.budget; this.d.list[q.id] = q; dirty = true; this.memo.clear(); }
    if (dirty) this.save(); if (!s.closed && s.min >= s.org.open && s.min < s.org.close && s.fac.d.auto) for (const q of s.fac.stock()) if (q.low) s.fac.order(q.id);
    const old = this.last; this.last = {}; for (const q of this.list(addDays(s.date, -20))) { this.last[q.id] = q.step; if (old && old[q.id] !== q.step && (old[q.id] || q.step !== 'done')) this.tell(q); }
  }
  tell(q) { if (this.last) this.last[q.id] = q.step; const n = q.qty > 1 ? `${q.qty} × ` : '', W = { ceo: [`${n}${q.en}, ${taka(q.total)}: needs your approval`, `${n}${q.bn}, ${taka(q.total)}: আপনার অনুমোদন দরকার`], way: [`CPD ordered ${n}${q.en} from ${q.chosen}`, `সিপিডি অর্ডার দিল: ${n}${q.bn}, ${q.chosen}`], check: [`${n}${q.en} has arrived, CPD checks it`, `${n}${q.bn} এসেছে, সিপিডি যাচাই করছে`], done: [`${n}${q.en} handed over to ${this.name(q.by)}`, `${n}${q.bn} বুঝিয়ে দেওয়া হলো: ${this.name(q.by)}`] }[q.step]; if (W) this.sim.auto.note('link', ...W); this.sim.emit('buy', { q, step: q.step, en: W?.[0], bn: W?.[1] }); }

  /* what was bought: furniture and devices with their owner */
  assets() { return this.list(addDays(this.sim.date, -180)).filter(q => q.step === 'done' && ['furniture', 'device'].includes(q.kind)); }
  // Sums over a time, by kind, department, supplier and day.
  report(from, to = this.sim.date) {
    const s = this.sim, l = this.list(from, to), paid = l.filter(q => q.t.ok != null && q.t.ok <= this.now), by = f => Object.entries(paid.reduce((a, q) => { const k = f(q); a[k] = (a[k] || 0) + q.total; return a; }, {})).sort((a, b) => b[1] - a[1]);
    return { l, n: l.length, open: l.filter(q => q.open).length, wait: l.filter(q => q.step === 'ceo').length, done: l.filter(q => q.step === 'done').length, spent: paid.reduce((n, q) => n + q.total, 0), saved: paid.reduce((n, q) => n + q.saved, 0), kind: by(q => q.kind), dept: by(q => s.person(q.by)?.dept || (q.by === 'ceo' ? 'ceo' : q.by)), firm: by(q => q.chosen), day: by(q => q.date).sort((a, b) => a[0] < b[0] ? -1 : 1) };
  }
}
