// Several pages, one office. Saves only what changed here, and brings in what the others change, every few seconds.
export const PAGE = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), copy = v => v == null ? v : structuredClone(v);

export class Sync {
  constructor({ call, get, me }) { Object.assign(this, { call, get, me, known: new Map(), late: new Map(), mark: null, q: Promise.resolve(), x: null }); }
  // One after another, so that a late answer never puts an older version back.
  turn(f) { const p = this.q.then(f); this.q = p.catch(() => {}); return p; }
  // Everybody has a command chat of their own.
  path(p) { const id = this.me()?.id; return p === 'app/commands' && id ? `app/commands-${id}` : p; }
  learn(p, data, rev) { data == null ? this.known.delete(p) : this.known.set(p, { data: JSON.stringify(data), rev }); }

  db() {
    const one = (id, d) => ({ id, data: () => d });
    return {
      collection: c => ({ get: async () => { const { docs } = await this.get(`/db/${c}`); for (const d of docs) this.learn(`${c}/${d.id}`, d.data, d.rev); return { docs: docs.map(d => one(d.id, d.data)) }; } }),
      doc: q => { const p = this.path(q); return {
        get: async () => { const { data, rev } = await this.get(`/db/${p}`); this.learn(p, data, rev); return { exists: data !== null, data: () => data }; },
        set: d => { const now = JSON.parse(JSON.stringify(d)); return this.turn(async () => { const k = this.late.get(p)?.k || this.known.get(p); try { if (this.late.has(p)) this.base(p, k); await this.save(p, now); this.late.delete(p); } catch (e) { if (e instanceof TypeError) this.late.set(p, { now, k }); throw e; } }); },
        delete: () => this.turn(async () => { await this.call(`/db/${p}`, { method: 'DELETE' }); this.known.delete(p); }),
      }; },
    };
  }

  // While the server does not answer (it restarts after an update), changes wait here and are sent afterwards, compared with what was known then.
  base(p, k) { k ? this.known.set(p, { data: k.data, rev: 'old' }) : this.known.delete(p); }
  async resend() { for (const [p, { now, k }] of [...this.late]) { this.base(p, k); await this.save(p, now); this.late.delete(p); } }

  async save(p, now) {
    const k = this.known.get(p), send = o => this.call(`/db/${p}`, { method: 'POST', body: JSON.stringify(o) }).then(r => r.json()); let part = false;
    // The day itself is written by one page only. From the others just a new briefing is kept.
    if (p.startsWith('days/') && this.x && this.x.sim.lead === false) { const was = k ? JSON.parse(k.data) : {}; if (now.brief == null || now.brief === was.brief) return; now = { brief: now.brief, ...(now.briefAt != null ? { briefAt: now.briefAt } : {}) }; part = true; }
    if (k && !part && k.data === JSON.stringify(now)) return;
    let r = await send({ now, part, rev: k?.rev || 'new' }); if (r.need) r = await send({ now, was: k ? JSON.parse(k.data) : null, rev: 'old' });
    if (r.gone) { this.known.delete(p); if (!part) this.take([{ path: p, data: null }]); return; }
    if (part) { this.learn(p, { ...(k ? JSON.parse(k.data) : {}), ...now }, r.rev); return; }
    const v = r.data || now; this.learn(p, v, r.rev); if (r.data) this.take([{ path: p, data: v, rev: r.rev }]);
  }

  // Asks what is new. Also tells the server that this page is open.
  poll() {
    return this.turn(async () => {
      const r = await this.get(`/changes?since=${encodeURIComponent(this.mark || '')}${document.hidden ? '&away=1' : ''}`), { sim } = this.x;
      if (r.again && this.mark) { await this.fresh(r); return this.resend(); } this.mark = r.mark; this.lead(r.lead); await this.resend();
      const l = r.docs.map(d => ({ ...d, path: d.path === this.path('app/commands') ? 'app/commands' : d.path })).filter(d => !d.path.startsWith('app/commands-') && !(d.path === 'app/commands' && this.me())); if (!l.length) return;
      for (const d of l) if (!d.path.startsWith('days/')) this.learn(d.path, d.data, d.rev); if (sim.db) this.take(l);
    });
  }
  // The server was restarted, so its numbers start anew: read everything once more.
  async fresh(r) { const l = []; for (const c of ['org', 'staff', 'tasks', 'chats', 'app', 'leaves', 'overtime', 'meetings', 'visitors']) { const { docs } = await this.get(`/db/${c}`), ids = new Set(docs.map(d => `${c}/${d.id}`)); for (const d of docs) { const p = `${c}/${d.id}`, k = this.known.get(p); if (p.startsWith('app/commands')) continue; if (k?.data !== JSON.stringify(d.data)) l.push({ path: p, data: d.data }); this.learn(p, d.data, d.rev); } for (const p of [...this.known.keys()]) if (p.startsWith(c + '/') && !p.startsWith('app/commands') && !ids.has(p)) { this.known.delete(p); l.push({ path: p, data: null }); } } this.mark = r.mark; this.lead(r.lead); if (l.length && this.x.sim.db) this.take(l); }
  lead(on) { const { sim } = this.x; sim.lead = on; if (sim.db) sim.auto.ready = on; }

  // Puts records that others have changed into the running office.
  take(list) {
    const { sim, x = this.x } = this.x, { hr, org } = sim, KIND = { leaves: 'leaves', overtime: 'ots', meetings: 'meets' }; let staff = false, view = false; const day = sim.date;
    for (const { path, data: d0 } of list) {
      const [c, id] = path.split('/'), d = copy(d0);
      if (c === 'tasks') this.task(sim, id, d);
      else if (KIND[c]) { if (d) hr[KIND[c]][id] = { ...d, id }; else delete hr[KIND[c]][id]; hr.memo = {}; if (c === 'meetings') { sim.remeet(); if (d?.points !== undefined) sim.emit('points', { id }); } else view = true; }
      else if (c === 'staff' || path === 'org/setup') staff = true;
      else if (path === 'org/pay') { if (d) { hr.setup = { rules: { ...hr.setup.rules, ...d.rules }, pay: { ...d.pay } }; hr.memo = {}; } }
      else if (c === 'chats') { if (!(sim.chats[id] || []).some(m => m.wait)) { sim.chats[id] = d?.msgs || []; sim.emit('chat', { id }); } }
      else if (c === 'visitors') { if (d) sim.visitors.saved[id] = { ...d, id }; else delete sim.visitors.saved[id]; }
      else if (c === 'days') { const s = sim.saved[id] ||= id === day ? sim.record() : null; if (!s) delete sim.saved[id]; else if (d?.brief != null) { s.brief = d.brief; if (d.briefAt != null) s.briefAt = d.briefAt; } }
      else if (path === 'app/tasks') this.decided(sim, d);
      else if (path === 'app/alerts') for (const i of d?.seen || []) sim.seen.add(i);
      else if (path === 'app/orders') { if (d?.date === day) { sim.tea.date = d.date; sim.tea.all = d.list || []; sim.emit('tea'); } }
      else if (path === 'app/devices') sim.dev.restore(d); else if (path === 'app/solar') sim.solar.restore(d); else if (path === 'app/facility') sim.fac.restore(d); else if (path === 'app/buy') sim.buy.restore(d); else if (path === 'app/biz') sim.biz.restore(d); else if (path === 'app/wages') { if (d) sim.biz.restore(d); } else if (path === 'app/track') sim.track.restore(d); else if (path === 'app/papers') sim.docs.restore(d); else if (path === 'app/auto') sim.auto.restore(d);
      else if (path === 'app/weather') { if (d) { sim.dev.wx.use(d); sim.emit('weather', copy(d)); } }
    }
    if (staff) { const docs = [...this.known].filter(([p]) => p.startsWith('staff/')).map(([p, k]) => ({ ...JSON.parse(k.data), id: p.slice(6) })), s = this.known.get('org/setup'), was = JSON.stringify([org.hours, org.floors, org.depts]); org.restore(s ? JSON.parse(s.data) : null, docs); org.changed(JSON.stringify([org.hours]) !== JSON.stringify([JSON.parse(was)[0]]) ? 'hours' : 'layout'); }
    if (view) for (const s of org.staff) sim.replan(s.id);
    sim.emit('tick', true); this.x.refresh();
  }
  task(sim, id, d) {
    const t = sim.mine.find(t => t.id === id); if (t?.wait) return; // the AI is writing it in this page
    if (!d) { sim.mine = sim.mine.filter(t => t.id !== id); sim.tasks = sim.tasks.filter(t => t.id !== id); return; }
    if (!t) { const n = { ...d, id, wait: false }; sim.mine.push(n); if (n.date <= sim.date && sim.person(n.who)) sim.tasks.push(n); if (n.status === 'done' && n.doneOn === sim.date) sim.day.done[n.who] = (sim.day.done[n.who] || 0) + 1; return; }
    const was = t.status, prog = t.prog; for (const k in t) if (!(k in d) && k !== 'wait' && k !== 'id') delete t[k]; Object.assign(t, d);
    if (t.status === was && was === 'doing') t.prog = Math.max(prog, d.prog || 0); // the work went on here meanwhile
    if (t.status === 'done' && was !== 'done' && t.doneOn === sim.date) { sim.day.done[t.who] = (sim.day.done[t.who] || 0) + 1; sim.emit('done', t); } else if (t.status === 'review' && was !== 'review') sim.emit('review', t);
  }
  // Approvals of the sample tasks of today.
  decided(sim, d) {
    if (!d || d.date !== sim.date) return; sim.dec = {}; sim.decDay = d.date; for (const { id, ...q } of d.list || []) (sim.dec[id] ||= []).push(q);
    for (const t of sim.tasks) if (t.demo && t.status === 'review') { const q = sim.dec[t.id]?.[t.k || 0]; if (q) { t.k = (t.k || 0) + 1; q.s === 'ok' ? sim.close(t) : sim.again(t, q.note); } }
  }
  start(x) { this.x = x; const go = async () => { try { await this.poll(); this.off = 0; } catch { this.off = (this.off || 0) + 1; } setTimeout(go, this.off ? 6000 : 3000); }; go(); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.poll().catch(() => {}); }); }
}
