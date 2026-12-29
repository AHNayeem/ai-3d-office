// The smart office: its device systems, their settings and their readings. Knows nothing about 3D.
// No real device is connected yet. The readings are worked out from who is in which room, the settings, the time and
// the weather, so the page and the local server always give the same numbers. To connect real devices, replace run() and reading().
import { ROOMS } from './plan.js';
import { site, put } from './layouts.js';
import { Weather } from './weather.js';
import { origin } from './reports.js';

export const SYSTEMS = {
  presence: ['Presence sensors', 'উপস্থিতি সেন্সর', '#35b8c9'], climate: ['Climate and AC control', 'তাপমাত্রা ও এসি', '#3f82e0'], light: ['Lighting control', 'আলো', '#e6a92f'], energy: ['Energy metering', 'বিদ্যুতের মিটার', '#e8683f'], door: ['Access and door contacts', 'দরজা ও প্রবেশ', '#9fb0bd'], face: ['Face recognition', 'ফেস রিকগনিশন', '#14a38b'],
  camera: ['Cameras', 'ক্যামেরা', '#d12f7c'], network: ['Network and edge', 'নেটওয়ার্ক ও এজ', '#7d55c7'], safety: ['Safety and override', 'নিরাপত্তা ও জরুরি', '#bf2f26'], display: ['Displays and meeting kit', 'ডিসপ্লে ও মিটিং কিট', '#3fa877'], vacuum: ['Robot vacuums', 'রোবট ভ্যাকুয়াম', '#93a52c'], solar: ['Solar power', 'সোলার বিদ্যুৎ', '#f2b705'],
};
export const GROUPS = ['ac', 'light', 'pc', 'other']; // what the electricity goes to
const STEP = 5, HALF = 30, UNIT = { ac: .047, light: .007 }; // minutes per step; kW per square metre at full power
const FREE = { work: ['Open workspace', 'খোলা ওয়ার্কস্পেস'], lounge: ['Lounge', 'লাউঞ্জ'], empty: ['Free room', 'খালি রুম'], meet: ['Discussion Room', 'আলোচনা রুম'], lib: ['Library', 'লাইব্রেরি'], cafe: ['Break Area', 'বিরতির জায়গা'], xp: ['Experience Centre', 'এক্সপেরিয়েন্স সেন্টার'] }, KINDS = ['lounge', 'meet', 'lib', 'cafe'];

// Every room of every floor with its present name: {id, f, en, bn, r, dept, kind, seats}.
export function roomsOf(org) {
  const by = new Map(org.depts.map(d => [d.slot, d])), first = org.slots(org.floors[0].id), out = ROOMS.filter(o => !o.f).map(o => {
    const q = first.find(s => s.room === o.id), d = q && by.get(q.id), std = d?.id === 'admin' && q.id === 'admin' && d.en.startsWith('HR,'), n = !q ? [o.en, o.bn] : std ? ['HR and Admin', 'এইচআর ও অ্যাডমিন'] : d ? [d.en, d.bn] : FREE[q.id === 'lounge' || q.id === 'work' ? q.id : 'empty']; return { id: o.id, f: 0, en: n[0], bn: n[1], r: o.r, also: o.also, m2: o.m2, dept: d?.id, kind: o.id, seats: q?.seats || [] };
  });
  org.floors.slice(1).forEach((f, i) => { let e = i; const spare = org.slots(f.id).filter(q => !by.get(q.id)), xp = i ? null : (spare[3] || spare.at(-1))?.id; for (const q of org.slots(f.id)) { const d = by.get(q.id), kind = d ? null : q.id === xp ? (e++, 'xp') : KINDS[e++ % 4], n = d ? [d.en, d.bn] : FREE[kind]; out.push({ id: q.id, f: i + 1, en: n[0], bn: n[1], r: q.r, m2: q.m2, dept: d?.id, kind, seats: q.seats }); } }); return out;
}
const area = o => o.m2 ??  [o.r, o.also].reduce((n, r) => r ? n + (r[2] - r[0]) * (r[3] - r[1]) : n, 0);
const DOORS = [['main', 'recep', 23.2, 22.8, 'Main entrance', 'মেইন গেট'], ['dev', 'dev', 9.6, 8.7], ['dev2', 'dev', 9.6, 18.3], ['it', 'it', 9.6, 2.4], ['hr', 'hr', 15.5, 5], ['meet', 'meet', 29.5, 4.7], ['fin', 'fin', 28.2, 11.3], ['ceo', 'ceo', 19.2, 14.7]], ALWAYS = ['it', 'fin', 'ceo'];
// The face readers: one beside the door of every department, and the terminal at the entrance.
const FACES = [['main', 'recep', 21.85, 21.2, 'Face and card terminal, main entrance', 'ফেস ও কার্ড টার্মিনাল, মেইন গেট'], ['dev', 'dev', 9.7, 9.56], ['dev2', 'dev', 9.72, 19.16], ['it', 'it', 9.72, 3.36], ['hr', 'hr', 16.36, 5.1], ['meet', 'meet', 30.36, 4.8], ['fin', 'fin', 28.1, 12.16], ['ceo', 'ceo', 19.3, 15.56], ['work', 'work', 18.05, 9.3]];
const CAMS = [['dev', .6, 6.6], ['it', 9, .6], ['ceo', 12.1, 13.2], ['fin', 35.4, 7.6], ['recep', 20, 14.2], ['work', 27.2, 5.2]];
const NET = [['gateway', 'it', 2.4, 1, 'Internet gateway', 'ইন্টারনেট গেটওয়ে'], ['switch', 'it', 2.4, 2.4, 'Network switch', 'নেটওয়ার্ক সুইচ'], ['edge', 'it', 2.4, 3.8, 'Edge server', 'এজ সার্ভার'], ['wifi-a', 'dev', 7, 15.8, 'Wi-Fi, west side', 'ওয়াইফাই, পশ্চিম পাশ'], ['wifi-b', 'work', 22.9, 8.9, 'Wi-Fi, middle', 'ওয়াইফাই, মাঝখান'], ['wifi-c', 'fin', 30.2, 12.6, 'Wi-Fi, east side', 'ওয়াইফাই, পূর্ব পাশ']];
const NEAR = { dev: 'wifi-a', it: 'wifi-a', ceo: 'wifi-a', hr: 'wifi-b', coffee: 'wifi-b', work: 'wifi-b', recep: 'wifi-b' }; // the others use wifi-c
const SHOW = [['ops', 'it', 3.7, .2, 'IT operations screen', 'আইটি অপারেশন স্ক্রিন'], ['people', 'hr', 14.4, .2, 'Attendance screen', 'হাজিরা স্ক্রিন'], ['touch', 'recep', 26.1, 18.1, 'Touch table', 'টাচ টেবিল'], ['brand', 'lounge', 29.4, 17, 'Company screen', 'কোম্পানির স্ক্রিন'], ['board', 'dev', 4.7, 5.9, 'Project board', 'প্রজেক্ট বোর্ড'], ['charts', 'fin', 32.4, 7.1, 'Finance screen', 'ফাইন্যান্স স্ক্রিন'], ['library', 'lib', 33.8, .2, 'Library screen', 'লাইব্রেরি স্ক্রিন'], ['welcome', 'recep', 25.4, 20.2, 'Welcome screen', 'স্বাগতম স্ক্রিন'], ['meet-screen', 'meet', 28.1, .2, 'Meeting screen', 'মিটিং স্ক্রিন', 1], ['meet-camera', 'meet', 26.4, .6, 'Conference camera', 'কনফারেন্স ক্যামেরা', 1], ['meet-mic', 'meet', 28.1, 2.45, 'Table microphone and speaker', 'টেবিল মাইক্রোফোন ও স্পিকার', 1], ['meet-panel', 'meet', 30.8, 4.6, 'Room booking panel', 'রুম বুকিং প্যানেল', 2]];
const hm = v => `${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(Math.floor(v) % 60).padStart(2, '0')}`, say = (en, bn) => [en, bn], digits = s => String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]), num = (v, en, bn = en) => [v + en, digits(v) + bn];

export class Devices {
  constructor(sim) { this.sim = sim; this.wx = new Weather(); this.base = {}; this.log = []; this.date = null; this.v = 0; }
  /* settings: base holds this morning's, log what was changed today and when */
  restore(d) { if (!d) return; this.base = { ...d.base }; this.log = (d.log || []).map(l => ({ ...l })); this.date = d.date || null; this.v++; }
  roll() { if (this.date === this.sim.date) return; for (const l of this.log) this.base[l.k] = l.v; this.log = []; for (const k of Object.keys(this.base)) if (/^(net|test)\b/.test(k)) delete this.base[k]; this.date = this.sim.date; this.v++; }
  get(k, def) { this.roll(); for (let i = this.log.length; i--;) if (this.log[i].k === k) return this.log[i].v; return this.base[k] ?? def; }
  set(k, v) { this.roll(); this.log.push({ at: Math.floor(this.sim.min), k, v }); while (this.log.length > 300) { const l = this.log.shift(); this.base[l.k] = l.v; } this.v++; this.sim.put('app/devices', { date: this.date, base: { ...this.base }, log: this.log.map(l => ({ ...l })) }); this.sim.emit('devices', k); this.sim.queueDay(); }
  // Yesterday's automation is over: its settings are automatic again from this morning on.
  ease(k, v) { this.roll(); if (this.base[k] !== v || this.log.some(l => l.k === k)) return; this.base[k] = def(k); this.v++; this.sim.put('app/devices', { date: this.date, base: { ...this.base }, log: this.log.map(l => ({ ...l })) }); }
  // Everything back to automatic, the emergency override included.
  reset() { this.roll(); for (const k of new Set([...Object.keys(this.base), ...this.log.map(l => l.k)])) { const d = def(k); if (d !== undefined && this.get(k) !== d) this.set(k, d); } }
  get alarm() { return !!this.get('alarm', false); }

  get rooms() { const o = this.sim.org, k = JSON.stringify([site.id, o.floors.map(f => f.id), o.depts.map(d => [d.id, d.slot, d.floor, d.en, d.bn])]); if (this.rk !== k) { this.rk = k; this.rl = roomsOf(o); this.seat = new Map(this.rl.flatMap(r => r.seats.map(s => [s, r.id]))); this.dl = null; this.rv = (this.rv || 0) + 1; } return this.rl; }
  room(id) { return this.rooms.find(r => r.id === id); }
  // Where somebody is while doing something.
  place(s, act, m, meets = this.sim.hr.meetings(this.sim.date)) {
    void this.rooms; // works out which seat is in which room
    if (act === 'meet') return meets.find(q => m >= q.start && m < q.end && (s.svc === 'note' || q.people.includes(s.id)))?.room || 'meet'; if (act === 'break') return 'coffee'; if (act === 'pray') return 'lib';
    const k = s.seat || ''; return k === 'note' ? 'meet' : /^(it|dock)/.test(k) ? 'it' : /^(recep|gate)/.test(k) ? 'recep' : /^(serve|barista)/.test(k) ? 'coffee' : this.seat.get(k) || null;
  }
  outside(date, m) { const w = this.wx.at(Date.parse(date + 'T00:00Z') - 216e5 + m * 6e4); return w ? w.tmp : 21.5 + 5.5 * Math.sin((m - 570) / 1440 * Math.PI * 2); }

  // Follows one day in steps of five minutes: who is where, lights, AC, temperature and electricity.
  run(day, upto) {
    const sim = this.sim, o = sim.org, R = this.rooms, today = day.date === sim.date, n = Math.floor(upto / STEP), at = new Map(R.map((r, i) => [r.id, i])), zero = () => R.map(() => new Uint8Array(n + 1)), here = zero(), desk = zero(), bots = zero(), cook = new Uint8Array(n + 1), meets = sim.hr.meetings(day.date), off = meets.length === 0 && !Object.keys(day.att).length;
    const put = (s, act, i) => { const r = at.get(this.place(s, act, i * STEP, meets)); if (r === undefined) return; if (s.kind === 'robot') { if (!s.body) bots[r][i]++; return; } here[r][i]++; if (act === 'work' && !s.svc) desk[r][i]++; if (s.svc === 'bar' && act === 'work') cook[i] = 1; };
    for (const s of sim.staff) { const a = day.att[s.id]; if (!a) continue; a.seg.forEach(([act, from, to], j) => { const end = today && j === a.seg.length - 1 && a.out == null ? upto : Math.min(to, upto); if (act !== 'off') for (let i = Math.ceil(from / STEP); i <= n && i * STEP <= end; i++) put(s, act, i); }); }
    if (!off) for (let i = Math.ceil((o.open + 2) / STEP); i <= n && i * STEP < o.close + 28; i++) here[at.get(meets.find(q => i * STEP >= q.start && i * STEP < q.end && q.people.includes('ceo'))?.room || 'ceo')][i]++;
    const cur = { ...this.base }, log = today ? this.log : []; let li = 0; const T0 = this.outside(day.date, 0) + 3.5, S = R.map(r => ({ id: r.id, m2: area(r), temp: T0, ac: false, idle: 99, kwh: { ac: 0, light: 0, pc: 0, other: 0 } })), series = Array.from({ length: Math.floor(upto / HALF) + 1 }, () => ({ ac: 0, light: 0, pc: 0, other: 0, n: 0 }));
    for (let i = 0; i <= n; i++) {
      const m = i * STEP, out = this.outside(day.date, m), H = STEP / 60, open = !off && m >= o.open && m < o.close, all = R.reduce((q, _, j) => q + here[j][i], 0); while (li < log.length && log[li].at <= (i === n ? upto : m)) { cur[log[li].k] = log[li].v; li++; } const E = !!cur.alarm, se = series[Math.floor(m / HALF)]; se.n++;
      S.forEach((q, j) => {
        const r = R[j], people = q.n = here[j][i]; q.idle = people ? 0 : q.idle + 1; const used = q.idle < 3; q.used = used; // the room counts as used for ten more minutes
        const lm = cur['light:' + r.id] || 'auto'; q.light = E || lm === 'on' || (lm === 'auto' && used); const mode = cur['ac:' + r.id] || 'auto', goal = q.target = cur['target:' + r.id] ?? 24; q.mode = mode;
        q.ac = !E && mode !== 'off' && (mode === 'cool' || used) && q.temp > goal + (q.ac ? -.3 : .5); const load = q.ac ? Math.min(1, Math.max(.25, (q.temp - goal + .6) / 1.6)) : 0, shows = r.kind === 'meet' ? meets.some(k => k.room === r.id && m >= k.start && m < k.end) ? .35 : .02 : r.f === 0 && ['dev', 'fin', 'lib', 'recep'].includes(r.id) && all && !E ? .12 : 0;
        const kw = q.kw = { ac: load * UNIT.ac * q.m2, light: q.light ? UNIT.light * q.m2 : 0, pc: desk[j][i] * .13 + bots[j][i] * .06 + shows, other: (r.id === 'it' ? .75 + (!off && m >= o.close + 40 && m < o.close + 160 ? .5 : 0) : 0) + (r.id === 'coffee' ? .15 + (cook[i] ? 1.5 : open ? .2 : 0) : 0) };
        const heat = people * .1 + kw.light + kw.pc + kw.other * .5; q.temp += (out + 1.5 - q.temp) * .022 + (heat - kw.ac * 3.4) * H / (q.m2 * .022); if (i < n || upto % STEP) for (const g of GROUPS) q.kwh[g] += kw[g] * (i < n ? H : (upto - n * STEP) / 60); for (const g of GROUPS) se[g] += kw[g];
      });
    }
    for (const s of series) for (const g of GROUPS) s[g] /= s.n || 1; const add = f => Object.fromEntries(GROUPS.map(g => [g, S.reduce((v, q) => v + q[f][g], 0)])), kw = add('kw'), kwh = add('kwh'), sum = v => GROUPS.reduce((a, g) => a + v[g], 0);
    return { date: day.date, at: upto, rooms: S, kw, kwh, power: sum(kw), total: sum(kwh), series, out: this.outside(day.date, upto) };
  }
  // The office at this minute.
  now() { this.roll(); const s = this.sim, R = this.rooms, m = Math.floor(s.min), k = [s.date, m, this.v, this.rv, this.wx.data.issued, s.staff.length, Object.values(s.act).join('')].join(); if (this.nk !== k) { this.nk = k; this.nv = this.run(s.day, m); this.nv.by = new Map(this.nv.rooms.map((q, i) => [q.id, { ...q, room: R[i] }])); } return this.nv; }
  of(id) { return this.now().by.get(id); }
  people(id) { return this.live?.people(id) ?? this.of(id)?.n ?? 0; }
  lit(id) { const m = this.get('light:' + id, 'auto'); return this.alarm || m === 'on' || (m === 'auto' && (this.live ? this.live.occupied(id) : !!this.of(id)?.used)); }
  // Electricity of the last n office days, today included. Days that were recorded to the end keep their own number.
  days(n = 7) {
    const s = this.sim, k = [s.date, n, this.v, this.rv, s.staff.length, this.wx.data.issued].join(); if (this.pk !== k) { this.pk = k; this.pv = s.past(n - 1).map(d => { const own = origin(s, d.date) === 'recorded' && s.saved[d.date].energy; if (own) return { date: d.date, sample: false, kwh: own, total: GROUPS.reduce((a, g) => a + (own[g] || 0), 0) }; const r = this.run(d, 1439); return { date: d.date, sample: true, kwh: r.kwh, total: r.total }; }); }
    const t = this.now(); return [...this.pv, { date: s.date, today: true, sample: false, kwh: t.kwh, total: t.total }];
  }
  // What a saved day keeps.
  record() { const k = this.now().kwh; return Object.fromEntries(GROUPS.map(g => [g, Math.round(k[g] * 100) / 100])); }

  /* the devices themselves */
  list() {
    const R = this.rooms, clean = this.sim.staff.filter(s => s.svc === 'clean'), k = site.id + clean.map(s => s.id + s.name).join(); if (this.dl && this.dk === k) return this.dl; this.dk = k; const l = [], add = (type, id, room, x, z, en, bn, y = 3, more) => { const o = this.room(room); if (!o?.f && type !== 'solar' && id !== 'button:lift' && !/^(presence|light|ac|smoke):/.test(id)) [x, z] = put(room, x, z); l.push({ type, id, room, f: o?.f || 0, x, y, z, name: en ? [en, bn] : [o.en, o.bn], ...more }); };
    for (const o of R) { const [a, b, c, d] = o.r, x = (a + c) / 2, z = (b + d) / 2, w = c - a, h = d - b; add('presence', 'presence:' + o.id, o.id, x, z); add('light', 'light:' + o.id, o.id, x + 1, z + .7); add('climate', 'ac:' + o.id, o.id, x - w * .22, z - h * .2, 0, 0, 2.86); add('safety', 'smoke:' + o.id, o.id, x + w * .26, z - h * .24, `Smoke sensor, ${o.en}`, `ধোঁয়া সেন্সর, ${o.bn}`); }
    for (const [id, room, x, z, en, bn] of DOORS) add('door', 'door:' + id, room, x, z, en || `Door, ${this.room(room).en}${id === 'dev2' ? ' 2' : ''}`, bn || `দরজা, ${this.room(room).bn}${id === 'dev2' ? ' ২' : ''}`, 2.75); for (const [id, room, x, z, en, bn] of FACES) add('face', 'face:' + id, room, x, z, en || `Face reader, ${this.room(room).en}${id === 'dev2' ? ' 2' : ''}`, bn || `ফেস রিডার, ${this.room(room).bn}${id === 'dev2' ? ' ২' : ''}`, 1.95); for (const [room, x, z] of CAMS) add('camera', 'cam:' + room, room, x, z, 0, 0, 2.8);
    for (const [id, room, x, z, en, bn] of NET) add('network', 'net:' + id, room, x, z, en, bn, id[0] === 'w' ? 2.95 : 2.4); for (const [id, room, x, z, en, bn, kit] of SHOW) add('display', 'show:' + id, room, x, z, en, bn, id === 'meet-mic' ? 1.1 : id === 'touch' ? 1.3 : id === 'welcome' ? 2.1 : 2.6, { kit });
    add('energy', 'meter:main', 'it', 4, 5.3, 'Main meter', 'মেইন মিটার', 2.4); for (const [g, room, x, z, en, bn] of [['ac', 'lounge', 28.7, 15.4, 'AC circuit', 'এসি সার্কিট'], ['light', 'recep', 20, 21.8, 'Lighting circuit', 'আলোর সার্কিট'], ['pc', 'dev', .5, 14.6, 'Computers and screens', 'কম্পিউটার ও স্ক্রিন'], ['other', 'coffee', 18.4, 1, 'IT room and kitchen', 'আইটি রুম ও কিচেন']]) add('energy', 'meter:' + g, room, x, z, en, bn, 2.4, { g });
    for (let i = 0; i < 4; i++) add('solar', 'solar:' + (i + 1), 'it', 18, -5.4 - i * 2.9, `Solar panels, row ${i + 1}`, `সোলার প্যানেল, সারি ${digits(i + 1)}`, 1.9, { row: i }); add('solar', 'solar:inverter', 'it', 4.1, -5, 'Inverter', 'ইনভার্টার', 1.9); add('solar', 'solar:battery', 'it', 5.6, -5, 'Battery', 'ব্যাটারি', 1.9);
    add('safety', 'panel:fire', 'recep', 21.2, 22.3, 'Fire alarm panel', 'ফায়ার অ্যালার্ম প্যানেল', 2.2); add('safety', 'button:main', 'recep', 25, 22.4, 'Emergency button, entrance', 'জরুরি বোতাম, প্রবেশপথ', 1.6); add('safety', 'button:lift', 'it', site.lift - .6, 3.6, 'Emergency button, lift', 'জরুরি বোতাম, লিফট', 1.6);
    this.sim.org.floors.slice(1).forEach((q, i) => { const f = i + 1, S = R.filter(o => o.f === f), at = S[0].id, F = [`floor ${f + 1}`, `${digits(f + 1)} তলা`], up = { f }; for (const o of S) { const [a, , c] = o.r, back = o.r[1] < 5; add('door', 'door:' + o.id, o.id, (a + c) / 2, back ? 10 : 12.6, `Door, ${o.en}`, `দরজা, ${o.bn}`, 2.75); if (o.dept) add('face', 'face:' + o.id, o.id, (a + c) / 2 + .98, back ? 10.1 : 12.5, `Face reader, ${o.en}`, `ফেস রিডার, ${o.bn}`, 1.95); if (o.kind === 'meet') { const y = back ? 0 : 12.6; for (const [k, dx, dz, en, bn, kit] of [['screen', 0, 1.6, 'Meeting screen', 'মিটিং স্ক্রিন', 1], ['camera', -1.6, 1.8, 'Conference camera', 'কনফারেন্স ক্যামেরা', 1], ['mic', 0, 5, 'Table microphone and speaker', 'টেবিল মাইক্রোফোন ও স্পিকার', 1]]) add('display', `show:${o.id}-${k}`, o.id, (a + c) / 2 + dx, y + dz, `${en}, ${F[0]}`, `${bn}, ${F[1]}`, k === 'mic' ? 1.1 : 2.6, { kit }); } }
      add('camera', 'cam:' + q.id, at, 11, 11.3, `Corridor, ${F[0]}`, `করিডোর, ${F[1]}`, 2.8, up); add('network', 'net:wifi-' + q.id, at, 20, 11.3, `Wi-Fi, ${F[0]}`, `ওয়াইফাই, ${F[1]}`, 2.95, { ...up, floor: f }); add('energy', 'meter:' + q.id, at, 13.4, 11.3, `Meter, ${F[0]}`, `মিটার, ${F[1]}`, 2.4, { ...up, floor: f }); add('safety', 'button:' + q.id, at, site.lift + .2, 3.6, `Emergency button, ${F[0]}`, `জরুরি বোতাম, ${F[1]}`, 1.6, up); });
    for (const s of clean) add('vacuum', 'vac:' + s.id, 'it', 5.4, 5.2, s.name, s.name, 1.1, { who: s.id }); return this.dl = l;
  }
  // How a door stands: held open, free to walk through, or only with a card.
  door(id) { if (this.alarm) return 'open'; const v = this.get('door:' + id, 'auto'); if (v !== 'auto') return v; return id !== 'main' && !ALWAYS.includes(id) && this.sim.isOpen ? 'free' : 'card'; }
  meeting(room) { const m = this.sim.min; return this.sim.hr.meetings(this.sim.date).filter(q => q.room === room && q.end > m).sort((a, b) => a.start - b.start); }
  shows(d) { const v = this.get(d.id, 'auto'); if (v !== 'auto') return v === 'on'; if (d.kit === 1) return this.meeting(d.room)[0]?.start <= this.sim.min; return d.kit ? this.sim.isOpen : !this.alarm && Object.values(this.sim.act).some(a => a !== 'off'); }
  clients(d) { const R = this.now().rooms, near = id => NEAR[id] || 'wifi-c', on = R.reduce((n, q, i) => { const r = this.rooms[i]; return n + (d.floor ? r.f === d.floor : !r.f && 'net:' + near(r.id) === d.id) * q.n * 2; }, 0), fixed = this.list().filter(q => ['camera', 'display', 'climate', 'light'].includes(q.type) && (d.floor ? q.f === d.floor : !q.f && 'net:' + near(q.room) === d.id)).length; return on + fixed; }
  battery(d) { const i = this.list().filter(q => q.type === 'vacuum').indexOf(d), p = (this.sim.min + i * 37) % 120; return Math.round(p < 80 ? 100 - p * .55 : 56 + (p - 80) * 1.1); }

  // Who a face reader knew today: the people of its room who have come in, the last one with the time.
  seen(d) {
    const s = this.sim, m = s.min, main = d.id === 'face:main', l = s.staff.filter(p => p.kind === 'human' && (main || this.seat.get(p.seat) === d.room || (d.room === 'meet' && s.act[p.id] === 'meet'))), t = p => s.day.att[p.id], came = l.filter(p => t(p)?.in != null && t(p).in <= m); let last = null;
    for (const p of came) for (const at of [t(p).in, t(p).out]) if (at != null && at <= m && (!last || at > last.at)) last = { id: p.id, name: p.name, at }; const live = this.live?.face?.(d.id); if (live && (!last || live.at >= last.at)) last = live; return { n: came.length, last };
  }
  // What a device says now: state is ok, on, off or alert; text is [English, Bangla].
  reading(d) {
    const q = this.of(d.room), a = this.alarm, r = (state, text, more) => ({ state, text, ...more });
    if (!a && this.sim.auto?.fault(d.id)) return r('alert', ...(this.sim.auto.fault(d.id).fix ? [say('Not working, being repaired', 'কাজ করছে না, ঠিক করা হচ্ছে')] : [say('Not working', 'কাজ করছে না')]));
    switch (d.type) {
      case 'presence': { const n = this.people(d.room); return r(n ? 'on' : 'off', n ? num(n, n === 1 ? ' person' : ' people', ' জন') : say('Empty', 'খালি'), { people: n }); }
      case 'climate': { const t = q.temp.toFixed(1); return r(q.ac ? 'on' : 'off', q.ac ? [`${t}°C, cooling to ${q.target}°`, `${digits(t)}°সে, ${digits(q.target)}° করছে`] : [`${t}°C, AC off`, `${digits(t)}°সে, এসি বন্ধ`], { short: [`${t}°C`, `${digits(t)}°সে`], temperature: +t, target: q.target, cooling: q.ac }); }
      case 'light': { const on = this.lit(d.room); return r(on ? 'on' : 'off', on ? say('On', 'চালু') : say('Off', 'বন্ধ')); }
      case 'energy': { const N = this.now(), v = d.floor ? N.rooms.reduce((s, k, i) => s + (this.rooms[i].f === d.floor ? GROUPS.reduce((x, g) => x + k.kw[g], 0) : 0), 0) : d.g ? N.kw[d.g] : N.power; return r('ok', num(v.toFixed(1), ' kW', ' কিলোওয়াট'), { kilowatts: +v.toFixed(2) }); }
      case 'solar': { const S = this.sim.solar, N = S.now(); if (d.id === 'solar:battery') { const p = Math.round(N.soc * 100); return r(N.charge > .05 || N.give > .05 ? 'on' : 'ok', N.charge > .05 ? [`${p}%, charging`, `${digits(p)}%, চার্জ হচ্ছে`] : N.give > .05 ? [`${p}%, giving power`, `${digits(p)}%, বিদ্যুৎ দিচ্ছে`] : [`${p}%`, `${digits(p)}%`], { battery: p }); } const v = d.row === undefined ? N.pv : N.rows[d.row]; return r(v > .02 ? 'on' : 'off', v > .02 ? num(v.toFixed(1), ' kW', ' কিলোওয়াট') : say('No sun', 'রোদ নেই'), { kilowatts: +v.toFixed(2) }); }
      case 'door': { const k = this.door(d.id.slice(5)), open = k === 'open' || !!this.live?.door(d); return r(a ? 'alert' : open ? 'on' : 'ok', k === 'open' ? say('Held open', 'খোলা রাখা') : open ? say('Opening', 'খুলছে') : k === 'card' ? say('Closed, card needed', 'বন্ধ, কার্ড লাগবে') : say('Closed, free to enter', 'বন্ধ, সবাই ঢুকতে পারে'), { access: { open: 'held_open', free: 'free', card: 'card_needed' }[k] }); }
      case 'face': { if (this.get(d.id, 'on') !== 'on') return r('off', say('Off', 'বন্ধ')); const v = this.seen(d), w = v.last && hm(v.last.at); return r(this.live?.face?.(d.id)?.now ? 'on' : 'ok', v.last ? [`Ready, last ${v.last.name} ${w}`, `প্রস্তুত, শেষে ${v.last.name} ${digits(w)}`] : say('Ready, nobody yet today', 'প্রস্তুত, আজ এখনো কেউ আসেনি'), { recognisedToday: v.n, lastPerson: v.last?.name || null, lastTime: w || null }); }
      case 'camera': return this.get(d.id, 'on') === 'on' ? r('on', say('Recording', 'রেকর্ড হচ্ছে')) : r('off', say('Off', 'বন্ধ'));
      case 'network': { const t = this.get(d.id), m = this.sim.min; if (t !== undefined && m >= t && m < t + 2) return r('alert', say('Restarting', 'রিস্টার্ট হচ্ছে')); if (!d.id.includes('wifi')) return r('ok', say('Online', 'অনলাইন')); const n = this.clients(d); return r('ok', num(n, ' devices', 'টি ডিভাইস'), { clients: n }); }
      case 'safety': return a ? r('alert', d.id.startsWith('smoke') ? say('Watching', 'নজর রাখছে') : say('Emergency on', 'জরুরি অবস্থা চালু')) : r('ok', d.id.startsWith('smoke') ? say('Clear, no smoke', 'ধোঁয়া নেই') : say('Ready', 'প্রস্তুত'));
      case 'display': return this.shows(d) ? r('on', say('On', 'চালু')) : r('off', say('Off', 'বন্ধ'));
      default: { const b = this.battery(d), park = this.get(d.id, 'auto') === 'dock', act = this.sim.act[d.who] || 'off', v = this.live?.vacuum(d.who), busy = act !== 'off' && !park && (v ? v === 'clean' : true); return r(busy ? 'on' : 'off', busy ? v ? [`Cleaning, ${b}%`, `পরিষ্কার করছে, ${digits(b)}%`] : [`On duty, ${b}%`, `কাজে আছে, ${digits(b)}%`] : [`At the dock, ${b}%`, `ডকে আছে, ${digits(b)}%`], { battery: b }); }
    }
  }
}
const def = k => k === 'alarm' ? false : /^(light|ac|door|show|vac):/.test(k) ? 'auto' : /^target:/.test(k) ? 24 : /^(cam|face):/.test(k) ? 'on' : undefined;
