// What everybody does minute by minute: work on a task, a meeting, a break, walking around, a chat with colleagues, nothing.
// The plan of walks and chats is worked out from the date, so the 3D view, the reports and the local server agree.
// Sample behaviour. For real people it needs a source: a small app on each PC, door cards or presence sensors.
export const KINDS = ['work', 'meet', 'idle', 'walk', 'gossip', 'break', 'pray'];
const WIN = 20, LOSE = ['idle', 'walk', 'gossip'];
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const cut = ([a, z], l) => l.map(([b, y]) => [Math.max(a, b), Math.min(z, y)]).filter(q => q[1] > q[0]);

export class Activity {
  constructor(sim) { this.sim = sim; this.plans = new Map(); this.memo = new Map(); this.reset(); }
  reset() { this.log = {}; this.now = []; }
  // Desk workers only: the reception, the gate and the tea people keep their posts.
  desk(id) { const s = this.sim.person(id); return s ? s.kind === 'human' && !s.svc : id !== 'ceo' && id[0] !== 'r'; }
  floor(id) { const o = this.sim.org, s = this.sim.person(id); return s ? o.level(o.dept(s.dept)?.floor) : 0; }
  // The walks, chats and idle moments of a day: {k, a, z, who}. In every 20 minutes a person is in one of them at most.
  plan(date, ids) {
    const o = this.sim.org, key = [date, o.open, o.close, ...ids.map(id => id + this.floor(id))].join(); if (this.plans.has(key)) return this.plans.get(key); if (this.plans.size > 90) this.plans.clear();
    const out = [], len = (k, id, lo, hi) => Math.round(lo + hash(`l${date}${k}${id}`) * (hi - lo));
    for (let k = 0, m = o.open + 25; m < o.close + 120; k++, m += WIN) {
      const at = id => m + Math.floor(hash(`s${date}${k}${id}`) * 7), talk = {}; for (const id of ids) {
        const f = .55 + hash('trait' + id) * .95, r = hash(`${date}|${k}|${id}`); if (r < .13 * f) (talk[this.floor(id)] ||= []).push(id); else if (r < .22 * f) out.push({ k: 'walk', a: at(id), z: at(id) + len(k, id, 2, 6), who: [id] }); else if (r < .29 * f) out.push({ k: 'idle', a: at(id), z: at(id) + len(k, id, 4, 12), who: [id] });
      }
      for (const l of Object.values(talk)) { l.sort((a, b) => hash(k + a) - hash(k + b)); while (l.length) { const g = l.splice(0, l.length === 3 ? 3 : 2), a = at(g[0]); out.push(g.length > 1 ? { k: 'gossip', a, z: a + len(k, g[0], 3, 9), who: g } : { k: 'walk', a, z: a + len(k, g[0], 2, 6), who: g }); } }
    }
    this.plans.set(key, out); return out;
  }
  ids() { return this.sim.staff.filter(s => this.desk(s.id)).map(s => s.id).sort(); }

  // Called for every minute of today, also while the day is replayed.
  minute(m) {
    const S = this.sim, ev = new Map(); this.now = [];
    for (const e of this.plan(S.date, this.ids())) if (m >= e.a && m < e.z) { const w = e.who.filter(id => S.act[id] === 'work'); if (w.length < (e.k === 'gossip' ? 2 : 1)) continue; const q = { ...e, who: w }; this.now.push(q); for (const id of w) ev.set(id, q); }
    for (const s of S.staff) {
      const act = S.act[s.id] || 'off', l = this.log[s.id] ||= [], z = l.at(-1); if (act === 'off') { if (z && !z.end) { z.z = m; z.end = 1; } continue; }
      const e = ev.get(s.id), t = act === 'work' && !e ? S.active(s.id) : null, k = act !== 'work' ? act : e ? e.k : t || s.svc || s.kind === 'robot' ? 'work' : 'idle', w = e?.k === 'gossip' ? e.who.filter(i => i !== s.id) : null;
      if (z && !z.end && z.k === k && z.t?.id === t?.id && String(z.w || '') === String(w || '')) { z.z = m; continue; } if (z && !z.end) { z.z = m; z.end = 1; }
      l.push({ k, a: m, z: m, ...(t ? { t: { id: t.id, t: t.title, b: t.titleBn || t.title } } : {}), ...(w ? { w } : {}) });
    }
  }
  // What a person does at this moment; null while they are away.
  doing(id) { const z = this.log[id]?.at(-1); return z && !z.end ? z : null; }

  // The kept form of today: short texts, with the tasks written once.
  pack() { const tasks = {}, no = new Map(), who = {}; for (const [id, l] of Object.entries(this.log)) if (l.length) who[id] = l.map(q => { let n = ''; if (q.t) { if (!no.has(q.t.id)) { no.set(q.t.id, no.size); tasks['k' + no.get(q.t.id)] = { t: q.t.t, b: q.t.b }; } n = 'k' + no.get(q.t.id); } return `${q.k}/${q.a}/${q.z}/${n}/${(q.w || []).join('+')}`; }).join(' '); return { tasks, who }; }
  unpack(d) { return Object.fromEntries(Object.entries(d.who).map(([id, s]) => [id, s.split(' ').map(q => { const [k, a, z, t, w] = q.split('/'); return { k, a: +a, z: +z, ...(d.tasks[t] ? { t: { id: t, ...d.tasks[t] } } : {}), ...(w ? { w: w.split('+') } : {}) }; })])); }
  // Everybody's day. A sample day, or the part of a day nobody recorded, is worked out from its attendance and finished tasks.
  day(d) {
    if (d === this.sim.day || d.date === this.sim.date) return this.log; const known = d.log?.who && !(d.until !== undefined && d.until < (d.end ?? this.sim.org.close)); if (known) return this.unpack(d.log);
    const key = d.date + (d.until ?? ''); if (this.memo.get(key)?.d === d.att) return this.memo.get(key).v; if (this.memo.size > 70) this.memo.clear();
    const ids = Object.keys(d.att).filter(id => this.desk(id)).sort(), at = {}, out = {}; for (const id of Object.keys(d.att)) at[id] = d.att[id].seg.filter(q => q[0] === 'work').map(q => [q[1], q[2]]); const ev = {};
    for (const e of this.plan(d.date, ids)) { let l = [[e.a, e.z]]; for (const id of e.who) l = l.flatMap(q => cut(q, at[id])); for (const q of l) for (const id of e.who) (ev[id] ||= []).push({ k: e.k, a: q[0], z: q[1], ...(e.k === 'gossip' ? { w: e.who.filter(i => i !== id) } : {}) }); }
    for (const [id, a] of Object.entries(d.att)) {
      const l = []; for (const [k, b, z] of a.seg) { if (k !== 'work') { if (z > b) l.push({ k, a: b, z }); continue; } let p = b; for (const e of (ev[id] || []).filter(e => e.a >= b && e.z <= z).sort((x, y) => x.a - y.a)) { if (e.a > p) l.push({ k: 'work', a: p, z: e.a }); l.push(e); p = e.z; } if (z > p) l.push({ k: 'work', a: p, z }); }
      const T = d.did?.[id] || [], all = l.reduce((n, q) => n + (q.k === 'work' ? q.z - q.a : 0), 0); if (T.length && all) { const each = all / T.length, o = []; let used = 0; for (const q of l) { if (q.k !== 'work') { o.push(q); continue; } let p = q.a; while (p < q.z) { const i = Math.min(T.length - 1, Math.floor(used / each + 1e-6)), left = i === T.length - 1 ? 1e9 : Math.max(1, Math.round((i + 1) * each - used)), e = Math.min(q.z, p + left); o.push({ k: 'work', a: p, z: e, t: { id: 'd' + i, ...T[i] } }); used += e - p; p = e; } } out[id] = o; } else out[id] = l;
    }
    this.memo.set(key, { d: d.att, v: out }); return out;
  }
  // Minutes of each kind, minutes on each task and with whom somebody chatted. l = one person's list, or several days of it together.
  sum(l) {
    const m = Object.fromEntries(KINDS.map(k => [k, 0])), n = { walk: 0, gossip: 0, idle: 0 }, tasks = new Map(), mates = new Map();
    for (const q of l || []) { const v = q.z - q.a; m[q.k] = (m[q.k] || 0) + v; if (q.k in n) n[q.k]++; if (q.t) { const e = tasks.get(q.t.t) || { ...q.t, m: 0 }; e.m += v; tasks.set(q.t.t, e); } for (const w of q.w || []) mates.set(w, (mates.get(w) || 0) + v); }
    const all = KINDS.reduce((a, k) => a + m[k], 0), base = m.work + m.meet + m.idle + m.walk + m.gossip; return { ...m, all, lost: LOSE.reduce((a, k) => a + m[k], 0), base, focus: base ? (m.work + m.meet) / base : null, times: n, tasks: [...tasks.values()].sort((a, b) => b.m - a.m), mates: [...mates].sort((a, b) => b[1] - a[1]) };
  }
  of(id, d) { return this.day(d)[id] || []; }
}
