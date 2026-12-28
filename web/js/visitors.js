// Visitors: who comes, whom they want to see, and where they are. Every visit goes reception, lounge, the thing they came for, goodbye.
// Knows nothing about 3D: view.js walks the figures, visitorsui.js draws the pages.
import { isOff, seeded } from './data.js';

export const WHY = { meet: ['Meeting', 'মিটিং'], client: ['Client visit', 'ক্লায়েন্ট ভিজিট'], interview: ['Job interview', 'চাকরির ইন্টারভিউ'], service: ['Repair or service', 'মেরামত বা সার্ভিস'], delivery: ['Delivery', 'ডেলিভারি'], info: ['Information', 'তথ্য জানতে'] };
export const STEP = { soon: ['Expected', 'আসবেন'], desk: ['At reception', 'রিসেপশনে'], lounge: ['Waiting in the lounge', 'লাউঞ্জে বসে আছেন'], meet: ['With the host', 'কাজ চলছে'], bye: ['Saying goodbye', 'বিদায় নিচ্ছেন'], gone: ['Left', 'চলে গেছেন'], off: ['Cancelled', 'বাতিল'], none: ['Did not come', 'আসেননি'] };
const M = ['Business_Male_02', 'Business_Male_05', 'Male_Adult_06', 'Male_Adult_07', 'Male_Adult_14'], F = ['Business_Female_02', 'Business_Female_04', 'Female_Adult_05', 'Female_Adult_09'];
// Sample visitors for the demo: name, figure, company, reason, host's department or person, minutes needed.
const DEMO = [['Emily Carter', 'f', 'Maple Trade Ltd.', 'client', 'ceo', 20], ['Liam Tremblay', 'm', 'North Bay Software', 'meet', 'dev', 18], ['Kamrul Hasan', 'm', '', 'interview', 'admin', 22], ['Olivia Martin', 'f', 'Pacific Coast Bank', 'meet', 'fin', 16], ['Noah Singh', 'm', 'Prairie Office Supply', 'delivery', 'admin', 5], ['Farhana Akter', 'f', '', 'info', 'work', 10], ['Ethan Roy', 'm', 'CoolAir Service', 'service', 'admin', 15], ['Sophie Gagnon', 'f', 'Rideau Consulting', 'client', 'ceo', 18], ['Mizanur Rahman', 'm', 'Delta Traders', 'client', 'work', 15], ['Chloe Wilson', 'f', '', 'interview', 'dev', 20]];

export class Visitors {
  constructor(sim) { this.sim = sim; this.saved = {}; this.run = {}; }
  restore(docs) { for (const d of docs) this.saved[d.id] = { ...structuredClone(d.data()), id: d.id }; }
  reset() { this.run = {}; this.memo = null; }
  demo(date) {
    const s = this.sim, o = s.org; if (isOff(date, o.hours)) return []; const r = seeded('visit' + date), l = DEMO.map((d, i) => [r(), d, i]).sort((a, b) => a[0] - b[0]).slice(0, 5), day = o.close - o.open;
    return l.map(([, [name, g, company, why, host, len], i], k) => { const h = host === 'ceo' ? 'ceo' : this.pickHost(host, date, r()); return h && { id: `v${date}-${i}`, date, name, look: (g === 'f' ? F : M)[i % (g === 'f' ? 4 : 5)], company, why, host: h, at: Math.floor(o.open + 40 + (day - 130) * (k + .2 + r() * .6) / 5), len, demo: true }; }).filter(Boolean);
  }
  pickHost(dept, date, v) { const s = this.sim, l = s.staff.filter(p => p.kind === 'human' && !p.svc && p.dept === dept && !(p.from && date < p.from)), all = l.length ? l : s.staff.filter(p => p.kind === 'human' && !p.svc); return all[Math.floor(v * all.length)]?.id; }
  // Everybody of a day in order of arrival.
  list(date = this.sim.date) { const l = new Map(this.demo(date).map(v => [v.id, v])); for (const v of Object.values(this.saved)) if (v.date === date) l.set(v.id, { ...l.get(v.id), ...v }); return [...l.values()].sort((a, b) => a.at - b.at); }
  get(id) { return this.list().find(v => v.id === id) || (this.saved[id] ? this.saved[id] : null); }
  person(id) { const v = this.get(id); return v && { ...v, kind: 'human', guest: true, role: v.company || WHY[v.why][0] }; }
  // The times of today's visit: in, lounge, meet, done, out; host is who really received them.
  of(v) { return this.run[v.id] || {}; }
  step(v) { const q = this.of(v); return v.off ? 'off' : q.out != null ? 'gone' : q.done != null ? 'bye' : q.meet != null ? 'meet' : q.lounge != null ? 'lounge' : q.in != null ? 'desk' : v.date < this.sim.date || v.date === this.sim.date && this.sim.min >= this.sim.org.close ? 'none' : 'soon'; }
  hostOf(v) { return this.of(v).host || v.host; }
  /* the pass from the kiosk: a code, a yes or no to the photo, and only the rooms the visit needs */
  get ask() { return !!this.sim.fac.d.askHost; } // on: somebody has to say yes for every visitor; off: the host does it at once
  code(id) { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; let s = ''; for (let i = 0; i < 6; i++) { s += '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[h & 31]; h = Math.imul(h ^ h >>> 7, 2654435761) >>> 0; } return 'NG-' + s; }
  passOf(v) { const s = this.sim, q = this.of(v), st = this.step(v), id = this.hostOf(v), own = id === 'ceo' ? 'ceo' : s.dev.rooms.find(r => r.seats.includes(s.person(id)?.seat))?.id; return { code: this.code(v.id), photo: v.photo ?? seeded('photo' + v.id)() < .7, rooms: [...new Set(['recep', 'lounge', own].filter(Boolean))], state: v.ok === false ? 'no' : ['gone', 'bye', 'off', 'none'].includes(st) ? 'over' : q.in == null ? 'soon' : this.ask && v.ok !== true ? 'wait' : 'ok' }; }
  approve(id, ok = true) { const v = this.get(id); if (!v || ['gone', 'bye', 'off', 'none'].includes(this.step(v))) return null; const n = { ...v, ok }; if (!ok && ['desk', 'lounge', 'meet'].includes(this.step(v))) { n.end = Math.floor(this.sim.min); this.run[id].done = n.end; } this.save(n); if (this.run[id]) this.run[id].pass = Math.floor(this.sim.min); this.sim.emit('pass', { v: n, ok }); if (n.end != null) this.sim.emit('visit', { v: n, step: 'bye' }); return n; }
  get waiting() { return this.ask ? this.list().filter(v => ['desk', 'lounge'].includes(this.step(v)) && v.ok == null) : []; }
  hostName(id) { return id === 'ceo' ? this.sim.org.boss.name : this.sim.person(id)?.name || '?'; }
  get inside() { return this.list().filter(v => ['desk', 'lounge', 'meet', 'bye'].includes(this.step(v))); }
  free(id, m, me) { const s = this.sim; if (this.list().some(v => v.id !== me && this.step(v) === 'meet' && this.hostOf(v) === id)) return false; return id === 'ceo' ? m >= s.org.open + 4 && !s.meets.some(q => m >= q[0] - 3 && m < q[1] && q[2].includes('ceo')) : ['work', 'idle'].includes(s.act[id]) && !s.meets.some(q => m >= q[0] - 3 && m < q[1] && q[2].includes(id)); }
  minute(m) {
    const s = this.sim, o = s.org; if (s.closed) return; const live = !s.replay, set = (v, k) => { (this.run[v.id] ||= {})[k] = m; if (live) s.emit('visit', { v, step: this.step(v) }); };
    for (const v of this.list()) {
      if (v.off) continue; const q = this.of(v); if (q.out != null) continue;
      if (q.in == null) { if (m >= v.at && m >= o.open && m < o.close) set(v, 'in'); continue; }
      if (q.done != null) { if (m >= q.done + 2) set(v, 'out'); continue; }
      if ((v.end != null && m >= v.end) || m >= o.close) { set(v, 'done'); continue; }
      if (q.pass == null && m >= q.in + 1 && !(this.ask && v.ok == null)) { q.pass = m; if (live) s.emit('pass', { v, ok: true }); }
      if (q.lounge == null) { if (m >= q.in + 3) set(v, 'lounge'); continue; }
      if (q.meet == null) {
        if (m < q.lounge + 4) continue; if (this.ask && v.ok == null) { if (m >= q.lounge + 20) { q.miss = true; set(v, 'done'); } continue; } if (this.free(v.host, m, v.id)) { q.host = v.host; set(v, 'meet'); continue; }
        // The host is not in the office today, or busy for long: somebody of the same team helps.
        const h = s.person(v.host), away = v.host !== 'ceo' && (!h || (s.act[v.host] || 'off') === 'off'); if (!away && m < q.lounge + 25) continue;
        const p = s.staff.find(p => p.kind === 'human' && !p.svc && p.dept === (h?.dept || 'admin') && this.free(p.id, m, v.id)); if (p) { q.host = p.id; set(v, 'meet'); } else if (m >= q.lounge + 35) { q.miss = true; set(v, 'done'); } continue;
      }
      // A meeting of the host ends the visit in time.
      if (m >= q.meet + v.len || s.meets.some(o => m >= o[0] - 1 && m < o[1] && o[2].includes(q.host))) set(v, 'done');
    }
  }
  save(v) { const { demo, ...o } = v; this.saved[v.id] = v; this.sim.put('visitors/' + v.id, structuredClone(demo ? { ...o, demo } : o)); this.sim.emit('tick', true); }
  add({ name, company, why, host, date, at, len, note, sex, photo, ok }) {
    const s = this.sim, now = Math.floor(s.min), id = 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), n = [...id].reduce((a, c) => a + c.charCodeAt(0), 0), l = sex === 'f' ? F : M; date ||= s.date; if (!name?.trim()) throw Object.assign(Error('name'), { code: 'vName' });
    if (isOff(date, s.org.hours) || date < s.date || (date === s.date && (now >= s.org.close - 10 || (at != null && at < now)))) throw Object.assign(Error('time'), { code: 'vTime' });
    const v = { id, date, name: name.trim().slice(0, 60), company: (company || '').trim().slice(0, 60), why: WHY[why] ? why : 'meet', host: host || 'ceo', at: Math.max(at ?? now, s.org.open), len: Math.max(3, Math.min(180, Math.round(len) || 20)), look: l[n % l.length], made: Date.now(), ...(note ? { note: note.slice(0, 300) } : {}), ...(photo == null ? {} : { photo: !!photo }), ...(ok == null ? {} : { ok: !!ok }) };
    this.save(v); return v;
  }
  // Ends a running visit: the visitor says goodbye and leaves.
  end(id) { const v = this.get(id), st = v && this.step(v); if (!['desk', 'lounge', 'meet'].includes(st)) return null; const m = Math.floor(this.sim.min); this.save({ ...v, end: m }); this.run[id].done = m; this.sim.emit('visit', { v, step: 'bye' }); return v; }
  cancel(id) { const v = this.get(id); if (!v || this.step(v) !== 'soon') return null; this.save({ ...v, off: true }); return v; }
  // Short form for the saved day, the reports and other apps.
  record() { return this.list().filter(v => this.of(v).in != null).map(v => { const q = this.of(v); return { id: v.id, name: v.name, company: v.company || '', why: v.why, host: this.hostOf(v), hostName: this.hostName(this.hostOf(v)), in: q.in, meet: q.meet ?? null, out: q.out ?? null, miss: !!q.miss }; }); }
  // An earlier day: what was saved, or the sample visitors with the usual times.
  past(date) { const d = this.sim.saved[date]; if (d?.rt) return (d.visitors || []).map(v => ({ ...v })); return this.demo(date).map(v => ({ id: v.id, name: v.name, company: v.company, why: v.why, host: v.host, hostName: this.hostName(v.host), in: v.at, meet: v.at + 7, out: v.at + 9 + v.len, miss: false, sample: true })); }
}
