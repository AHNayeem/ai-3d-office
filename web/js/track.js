// Where everybody was, and what came of every order. The way of a day comes from the activity log; walks that were ordered or seen in the smart office are added to it.
// Kept for the day. Knows nothing about 3D or pages.
const AT = { meet: 'meet', break: 'break', pray: 'pray' };
export class Track {
  constructor(sim) { this.sim = sim; this.d = { date: '', moves: [], orders: [] }; this.t = null; }
  get day() { const D = this.sim.date || this.sim.clock().date; if (this.d.date !== D) this.d = { date: D, moves: [], orders: [] }; return this.d; }
  restore(d) { if (d?.date !== this.sim.clock().date) return; const o = this.d.date === d.date ? this.d : { moves: [], orders: [] }; for (const q of d.orders || []) if (q.end != null) { const w = o.orders.find(z => z.id === q.id); if (w && w.end == null) Object.assign(w, q); } const ids = new Set(o.orders.map(q => q.id)), k = m => m.id + m.a, has = new Set(o.moves.map(k)); this.d = { date: d.date, moves: [...(d.moves || []).filter(m => !has.has(k(m))), ...o.moves].slice(-300), orders: [...(d.orders || []).filter(q => !ids.has(q.id)), ...o.orders].slice(-60) }; }
  save() { if (this.t) return; this.t = setTimeout(() => { this.t = null; this.sim.put('app/track', structuredClone(this.day)); }, 1500); this.t.unref?.(); }
  // A stay in another room than the plan says, seen in the smart office: {id, r, a, z}.
  move(m) { const l = this.day.moves; l.push(m); if (l.length > 300) l.shift(); this.save(); }
  // An order of the CEO: {id, who, text}. end() says what came of it.
  order(o) { const l = this.day.orders; l.push({ at: Math.floor(this.sim.min), ...o }); if (l.length > 60) l.shift(); this.save(); return o; }
  end(id, say) { const q = this.day.orders.find(o => o.id === id); if (!q || q.end != null) return null; q.end = Math.floor(this.sim.min); if (say) q.say = String(say).slice(0, 200); this.save(); return q; }
  name(r) { return r ? this.sim.dev.room(r)?.en || r : 'Corridor'; }
  // The stays of one person on a day, in order: {r, a, z, k, t}. r is null on the way through the corridor.
  path(id, date = this.sim.date) {
    const S = this.sim, p = S.person(id); if (!p) return []; const today = date === S.date, d = today ? S.day : S.past(20).find(q => q.date === date); if (!d) return []; const meets = S.hr.meetings(date), out = [];
    for (const q of S.life.of(id, d)) {
      const r = q.k === 'walk' ? null : S.dev.place(p, AT[q.k] || 'work', q.a, meets), e = out.at(-1); if (e && e.r === r) { e.z = Math.max(e.z, q.z); if (q.t) e.t = q.t.t; } else out.push({ r, a: q.a, z: q.z, k: q.k, ...(q.t ? { t: q.t.t } : {}), ...(q.w ? { w: q.w } : {}) });
    }
    if (today) for (const m of this.day.moves) if (m.id === id) this.cut(out, { ...m, k: 'seen' }); return out.filter(q => q.z > q.a || q === out.at(-1)).sort((a, b) => a.a - b.a);
  }
  cut(l, m) { for (let i = l.length - 1; i >= 0; i--) { const q = l[i]; if (q.z <= m.a || q.a >= m.z) continue; const L = []; if (q.a < m.a) L.push({ ...q, z: m.a }); if (q.z > m.z) L.push({ ...q, a: m.z }); l.splice(i, 1, ...L); } l.push(m); l.sort((a, b) => a.a - b.a); }
  // Minutes in every room, longest first.
  rooms(l) { const m = new Map(); for (const q of l) m.set(q.r, (m.get(q.r) || 0) + q.z - q.a); return [...m].sort((a, b) => b[1] - a[1]); }
  where(id, min, date) { return this.path(id, date).find(q => min >= q.a && min < q.z) || null; }
  now(id) { const S = this.sim, p = S.person(id), act = p && S.act[id]; return act && act !== 'off' ? this.path(id).at(-1) || null : null; }
}
