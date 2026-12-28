// Runs the same office clock as the page, without the page. It answers questions about the office
// at any moment, and it records the day while the page is closed.
import { Org } from '../web/js/org.js';
import { Sim, pack } from '../web/js/sim.js';

const PAGE_QUIET = 5 * 60e3; // after this long without a save from the page, the server records the day itself

// What the office code needs from a database: reading only.
const reader = store => ({
  collection: c => ({ get: async () => ({ docs: store.list(c).map(d => ({ id: d.id, data: () => d.data })) }) }),
  doc: p => { const [c, id] = p.split('/'); return { get: async () => { const v = store.get(c, id); return { exists: !!v, data: () => v }; }, set: async () => {}, delete: async () => {} }; },
});

export class Engine {
  constructor(store, { clock, fresh = false } = {}) { this.store = store; this.clock = clock; this.fresh = fresh; }

  // The office as it is right now, rebuilt from the saved data when something changed or a minute has passed.
  async now() {
    if (this.fresh) await this.store.load(); // another program writes the files
    const c = new Sim(new Org()), clock = this.clock || c.clock, t = clock(), key = `${this.fresh ? '' : this.store.version} ${t.date} ${Math.floor(t.min)}`;
    if (!this.fresh && this.memo?.key === key) return this.memo.sim;
    c.timer = 1; // never saves by itself
    c.clock = clock; await c.connect(reader(this.store));
    if (!c.db) throw new Error('The saved data could not be read');
    this.memo = { key, sim: c }; return c;
  }

  // True while the page saves the day itself.
  pageOpen(date) { return Date.now() - (this.store.changed.get(`days/${date}`) || 0) < PAGE_QUIET && this.store.changed.get(`days/${date}`) !== this.own; }

  // Saves today's record unless the page has just done so. Returns true when it wrote.
  async record() {
    const s = await this.now(), id = s.date, old = this.store.get('days', id), at = this.store.changed.get(`days/${id}`) || 0;
    if (!Object.keys(s.day.att).length || Date.now() - at < PAGE_QUIET || (s.over && old?.rt && old.until >= (old.end ?? s.end))) return false;
    if (s.over) for (const [k, r] of Object.entries(s.day.att)) r.out ??= Math.min(s.end, s.plans[k]?.out ?? s.end);
    await this.store.put('days', id, JSON.parse(JSON.stringify(pack(s.record())))); this.own = this.store.changed.get(`days/${id}`); return true;
  }
}
