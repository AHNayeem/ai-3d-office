// Tea orders from the rooms. This keeps the list; view.js lets the tea people carry the cups.
export const DRINKS = { black: ['Black tea', 'রং চা'], milk: ['Milk tea', 'দুধ চা'], coffee: ['Coffee', 'কফি'], water: ['Water', 'পানি'] };
const fail = code => { throw Object.assign(new Error(code), { code }); };

export class Tea {
  constructor(sim) { this.sim = sim; this.all = []; this.date = null; }
  restore(d) { if (d?.date === this.sim.clock().date && Array.isArray(d.list)) { this.date = d.date; this.all = [...d.list, ...this.all.filter(o => !d.list.some(q => q.id === o.id))]; } }
  // Today's orders, newest last. An order belongs to its day.
  get list() { if (this.date !== this.sim.date) { this.date = this.sim.date; this.all = []; } return this.all; }
  // Somebody who carries tea is working now.
  get open() { return this.sim.isOpen && this.sim.staff.some(s => s.svc === 'serve' && this.sim.act[s.id] === 'work'); }
  order(drink, room, people) {
    if (!DRINKS[drink] || !people.length) fail('teaWho'); if (!this.open) fail('teaShut'); const busy = new Set(this.list.flatMap(o => o.to.filter(q => q.s === 'wait' || q.s === 'way').map(q => q.id))), to = people.filter(id => !busy.has(id)); if (!to.length) fail('teaTwice');
    const o = { id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Math.floor(this.sim.min), drink, room, to: to.map(id => ({ id, s: 'wait' })) }; this.list.push(o); if (this.all.length > 80) this.all.shift(); this.save(); this.sim.emit('tea', o); return o;
  }
  // s: wait, way (on the tray), ok (served), no (the person had left)
  mark(id, who, s, by) { const o = this.list.find(q => q.id === id), q = o?.to.find(p => p.id === who); if (!q || q.s === s) return; q.s = s; if (by) o.by = by; if (s === 'ok') q.at = Math.floor(this.sim.min); this.save(); if (o.to.every(p => p.s === 'ok' || p.s === 'no')) this.sim.emit('served', o); this.sim.emit('tick', true); }
  save() { this.sim.put('app/orders', { date: this.date, list: structuredClone(this.all) }); }
  get waiting() { return this.list.flatMap(o => o.to.filter(q => q.s === 'wait' || q.s === 'way').map(q => ({ oid: o.id, who: q.id, room: o.room, s: q.s }))); }
}
