// Leave, overtime, meetings and the salary sheet. Works on the same data as the clock and task engine (sim.js).
import { demoSource as src, isOff, isoDay } from './data.js';
import { ROOMS, seats } from './plan.js';

const fail = (code, more) => { throw Object.assign(new Error(code), { code, more }); }, uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const LEAVE = ['casual', 'sick', 'earned', 'unpaid'];
export const addDays = (date, n) => { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + n); return isoDay(d); };
const over = (a, b, c, d) => a < d && c < b;

export class Desk {
  constructor(sim) { this.sim = sim; this.leaves = {}; this.ots = {}; this.meets = {}; this.setup = { rules: { ...src.payRules }, pay: {} }; this.memo = {}; }
  get org() { return this.sim.org; }
  restore({ leaves, ots, meets, pay }) { const m = l => Object.fromEntries(l.map(d => [d.id, { ...structuredClone(d.data()), id: d.id }])); this.leaves = { ...m(leaves), ...this.leaves }; this.ots = { ...m(ots), ...this.ots }; this.meets = { ...m(meets), ...this.meets }; if (pay) this.setup = { rules: { ...this.setup.rules, ...pay.rules }, pay: { ...pay.pay, ...this.setup.pay } }; this.memo = {}; }
  save(kind, o) { this[{ leaves: 'leaves', overtime: 'ots', meetings: 'meets' }[kind]][o.id] = o; this.memo = {}; const c = { ...o }; for (const k in c) if (c[k] === undefined) delete c[k]; this.sim.put(`${kind}/${o.id}`, structuredClone(c)); }
  // Saved entries together with the sample ones from the data source; a saved entry replaces the sample with the same id.
  list(kind) { const key = kind + this.sim.date; return this.memo[key] ||= [...src[kind](this.sim.date, this.org.hours).filter(x => !this[kind][x.id]), ...Object.values(this[kind])].filter(x => this.sim.person(x.who)).sort((a, b) => (a.from || a.date) < (b.from || b.date) ? 1 : -1); }

  /* leave */
  days(l) { let n = 0; for (let d = l.from, k = 0; d <= l.to && k < 400; d = addDays(d, 1), k++) if (!isOff(d, this.org.hours)) n++; return n; }
  leaveOn(who, date) { return this.list('leaves').find(l => l.who === who && l.status === 'ok' && l.from <= date && date <= l.to); }
  // Leave days used and allowed this year, by type.
  balance(who, year = this.sim.date.slice(0, 4)) { const o = {}; for (const k of ['casual', 'sick', 'earned']) o[k] = { used: 0, all: this.setup.rules[k] }; for (const l of this.list('leaves')) if (l.who === who && l.status === 'ok' && o[l.type]) for (let d = l.from, k = 0; d <= l.to && k < 400; d = addDays(d, 1), k++) if (d.startsWith(year) && !isOff(d, this.org.hours)) o[l.type].used++; return o; }
  askLeave({ who, type, from, to, reason }) {
    if (!from || !to || to < from) fail('range'); const l = { id: uid('l'), who, type, from, to, reason, status: 'wait', made: this.sim.date }; if (!this.days(l)) fail('noDays'); if (this.days(l) > 90) fail('long');
    if (this.list('leaves').some(x => x.who === who && x.status !== 'no' && x.from <= to && from <= x.to)) fail('leaveTwice'); this.save('leaves', l); this.done(); return l;
  }
  decide(kind, id, ok) {
    const l = this.list(kind).find(x => x.id === id); if (!l) return; if (kind === 'ots' && ok && this.sim.date === l.date && this.sim.day.att[l.who]?.out) fail('leftAlready'); if (kind === 'ots' && ok && this.leaveOn(l.who, l.date)) fail('otLeave');
    this.save(kind === 'ots' ? 'overtime' : 'leaves', { ...l, status: ok ? 'ok' : 'no', decided: this.sim.date }); this.done(l.who);
  }
  done(who) { if (who) this.sim.replan(who); this.sim.emit('tick', true); }

  /* overtime: approved minutes after closing time. What counts is the time until the card is punched out. */
  otOn(who, date) { return this.list('ots').find(o => o.who === who && o.date === date && o.status === 'ok'); }
  askOt({ who, date, min, reason }) {
    const s = this.sim; if (!date || date < s.date || (date === s.date && s.day.att[who]?.out)) fail('pastDay'); if (isOff(date, this.org.hours)) fail('offDay'); if (this.leaveOn(who, date)) fail('otLeave'); if (this.list('ots').some(o => o.who === who && o.date === date && o.status !== 'no')) fail('otTwice'); if (this.org.close + min > 1410) fail('otLong');
    const o = { id: uid('o'), who, date, min, reason, status: 'wait', made: s.date }; this.save('overtime', o); this.done(); return o;
  }
  worked(who, d) { const o = this.otOn(who, d.date), a = d.att[who]; return o && a?.out ? Math.max(0, Math.min(o.min, a.out - this.org.close)) : 0; }

  /* salary */
  basic(s) { return this.setup.pay[s.id] ?? s.pay ?? null; }
  setPay(id, n) { this.setup.pay[id] = n; this.savePay(); } setRules(r) { Object.assign(this.setup.rules, r); this.savePay(); }
  savePay() { this.memo = {}; this.sim.put('org/pay', { ...structuredClone(this.setup), cad: true }); this.sim.emit('tick', true); }
  months() { const d = this.sim.date; return [0, 1, 2].map(n => { const m = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1 - n, 1, 12); return isoDay(m).slice(0, 7); }); }
  // The sheet for a month ('2026-12'). A running month is counted up to now.
  sheet(month) {
    const s = this.sim, o = this.org, R = this.setup.rules, work = []; for (let d = month + '-01'; d.startsWith(month); d = addDays(d, 1)) if (!isOff(d, o.hours)) work.push(d);
    let n = 0; for (let d = addDays(s.date, -1); d >= month + '-01'; d = addDays(d, -1)) if (!isOff(d, o.hours)) n++; const past = n ? s.past(n, true).filter(d => d.date.startsWith(month)) : [], now = !s.closed && s.date.startsWith(month), days = now ? [...past, s.day] : past, hours = Math.max(1, (o.close - o.open) / 60 - 1);
    const rows = s.staff.filter(p => p.kind === 'human').map(p => {
      const r = { s: p, basic: this.basic(p), present: 0, absent: 0, leave: 0, unpaid: 0, before: 0, late: 0, ot: 0 }; for (const d of days) { if (p.from && d.date < p.from) continue; const a = d.att[p.id], l = this.leaveOn(p.id, d.date); if (a) { r.present++; if (a.in > (d.late ?? o.late)) r.late++; r.ot += this.worked(p.id, d); } else if (l) l.type === 'unpaid' ? r.unpaid++ : r.leave++; else if (d !== s.day || s.min >= o.open + 60) r.absent++; }
      if (p.from) r.before = work.filter(d => d < p.from).length; r.rate = r.basic === null || !work.length ? 0 : r.basic / work.length; r.lateDays = R.late ? Math.floor(r.late / R.late) : 0;
      r.cut = Math.round((r.absent + r.unpaid + r.before + r.lateDays) * r.rate); r.otPay = Math.round(r.ot / 60 * r.rate / hours * R.ot); r.net = r.basic === null ? null : Math.max(0, r.basic - r.cut) + r.otPay; return r;
    });
    return { month, work: work.length, counted: days.length, hours, rows, open: s.date.startsWith(month), upto: days[days.length - 1]?.date, sample: past.some(d => d.sample) };
  }

  /* meetings */
  // Rooms with a table: the meeting room, and free discussion rooms upstairs.
  rooms() { return ROOMS.filter(r => r.id === 'meet' || seats[r.id + '-m0']).map(r => ({ room: r, places: r.id === 'meet' ? 9 : 8 })); }
  seat(m, who) { const i = m.people.indexOf(who); if (i < 0) return null; return m.room === 'meet' ? i ? 'meet' + (i - 1) : 'present' : `${m.room}-m${i}`; }
  // All meetings of a day, in order. The two daily team meetings can be cancelled like any other.
  meetings(date, all) {
    if (isOff(date, this.org.hours)) return []; const std = this.org.meetings().map(([start, end, people], i) => ({ id: `team${i}-${date}`, team: i, date, start, end, people, room: 'meet', agenda: '', ...this.meets[`team${i}-${date}`] }));
    return [...std, ...Object.values(this.meets).filter(m => m.date === date && m.team === undefined)].filter(m => all || !m.off).map(m => ({ ...m, people: m.people.filter(w => w === 'ceo' || this.sim.person(w)) })).sort((a, b) => a.start - b.start);
  }
  meeting(id) { const m = this.meets[id], date = m?.date || id.slice(6); return this.meetings(date, true).find(x => x.id === id); }
  // Why a booking cannot be made, or null.
  clash({ room, date, start, end, people }) {
    const s = this.sim, o = this.org; if (!date || !Number.isFinite(start)) return ['mTime']; if (isOff(date, o.hours)) return ['offDay']; if (date < s.date || (date === s.date && start <= s.min)) return ['mPast']; if (start < o.open || end > o.close) return ['mHours']; if (!people.length || people.length < 2) return ['mPeople']; const R = this.rooms().find(q => q.room.id === room); if (!R) return ['mRoom']; if (people.length > R.places) return ['mFull', R.places];
    for (const m of this.meetings(date)) if (over(start, end, m.start, m.end)) { if (m.room === room) return ['mTaken', m]; const w = people.filter(p => m.people.includes(p)); if (w.length) return ['mBusy', w]; }
    const away = people.filter(p => p !== 'ceo' && this.leaveOn(p, date)); return away.length ? ['mLeave', away] : null;
  }
  book(m) { const c = this.clash(m); if (c) fail(c[0], c[1]); const o = { id: uid('m'), made: Date.now(), ...m }; this.save('meetings', o); this.sim.remeet(); return o; }
  cancel(id) { const m = this.meeting(id); if (!m) return; this.edit(id, { off: true }); this.sim.remeet(); }
  edit(id, p) { const m = this.meets[id] || (({ start, end, people, room, date, team, agenda }) => ({ id, date, team, start, end, people, room, agenda }))(this.meeting(id)); this.save('meetings', { ...m, ...p }); this.sim.emit('tick', true); }
}
