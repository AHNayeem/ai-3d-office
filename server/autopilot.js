// Runs the automation (rules, recurring tasks, links between systems) while no page is open. The page does it otherwise.
// What has run is saved with the rest, so the page and this program never do the same thing twice.
const tidy = v => JSON.parse(JSON.stringify(v));

export class Autopilot {
  constructor({ store, engine }) { Object.assign(this, { store, engine }); this.since = {}; this.buys = null; this.biz = null; }
  async tick(pageOpen) {
    if (pageOpen) return; const s = await this.engine.now();
    if (s.date !== this.date) { this.date = s.date; this.since = {}; this.buys = null; this.biz = null; }
    s.db = { doc: p => { const [c, id] = p.split('/'); return { set: d => this.store.put(c, id, tidy(d)), delete: () => this.store.delete(c, id) }; } };
    s.auto.since = this.since; s.buy.last = this.buys; s.biz.last = this.biz; s.auto.ready = true; s.auto.minute(Math.floor(s.min)); this.since = s.auto.since; this.buys = s.buy.last; this.biz = s.biz.last; await s.q; s.auto.ready = false;
  }
}
