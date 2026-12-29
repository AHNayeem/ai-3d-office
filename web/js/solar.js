// The solar plant behind the office: panels, inverter, battery and the grid. Knows nothing about 3D.
// No real inverter is connected yet. Production is worked out from the position of the sun in Dhaka and the cloud forecast,
// use comes from the energy meters (devices.js). To connect a real plant, replace power() and flow().
import { sunAt } from './sky.js';

export const PLANT = { kwp: 30, battery: 40, buy: .17, sell: .09 }; // kW of panels, kWh of battery, $ per unit
export const STRINGS = [1, .99, .985, .92], CO2 = .6; // how well each row works; kg of CO2 for a unit from the grid
const HALF = 30, LOSS = .87, LOW = .1, R = Math.PI / 180, TILT = 22, round = v => Math.round(v * 100) / 100;

export class Solar {
  constructor(sim) { this.sim = sim; this.set = { ...PLANT }; this.memo = new Map(); this.v = 0; }
  restore(d) { if (d) for (const k of Object.keys(PLANT)) if (Number.isFinite(d[k]) && d[k] >= 0) this.set[k] = d[k]; this.v++; }
  change(p) { this.set = { ...this.set, ...p }; this.v++; this.sim.put('app/solar', { ...this.set, cad: true }); this.sim.emit('tick', true); }
  get inverter() { return this.set.kwp; } // kW at most
  cloud(date, min) { const w = this.sim.dev.wx.at(Date.parse(date + 'T00:00Z') - 216e5 + min * 6e4); return w ? Math.min(1, w.cloud / 100) : .15 + .35 * (Math.sin(Date.parse(date) / 864e5 * 2.4) + 1) / 2; }
  // What the panels give at a moment, in kW.
  power(date, min) {
    const { alt, az } = sunAt(date, min); if (alt <= 0) return 0; const s = Math.sin(alt * R), beam = 1.353 * .7 ** ((1 / Math.max(.05, s)) ** .678), hit = Math.max(0, s * Math.cos(TILT * R) + Math.cos(alt * R) * Math.sin(TILT * R) * Math.cos((az - 180) * R)), c = this.cloud(date, min), sky = beam * hit * (1 - .75 * c) + .11 * s * (1 + .6 * c);
    const hot = 1 - .004 * Math.max(0, this.sim.dev.outside(date, min) + 25 * sky - 25); return Math.min(this.inverter, this.set.kwp * sky * LOSS * hot * STRINGS.reduce((a, b) => a + b, 0) / STRINGS.length);
  }
  // Where the power goes: first to the office, then into the battery, the rest to the grid. What is missing comes from the battery, then from the grid.
  flow(pv, load, store, h) {
    const { battery } = this.set, max = battery / 2, direct = Math.min(pv, load), extra = pv - direct, need = load - direct, charge = Math.min(extra, max, (battery - store) / .95 / h), give = Math.min(need, max, Math.max(0, store - battery * LOW) / h);
    return { pv, load, direct, charge, give, sold: extra - charge, grid: need - give, store: Math.max(0, store + charge * .95 * h - give * h) };
  }
  // One day in half hours, up to a minute. store = what the battery held at midnight.
  run(day, upto, store) {
    const use = this.sim.dev.run(day, upto).series, slots = [], o = { date: day.date, made: 0, load: 0, direct: 0, give: 0, charge: 0, sold: 0, grid: 0 };
    for (let i = 0; i * HALF < upto || !i; i++) { const a = i * HALF, z = Math.min(a + HALF, Math.max(upto, a + 1)), h = (z - a) / 60; let pv = 0; for (const k of [1, 3, 5]) pv += this.power(day.date, a + (z - a) * k / 6) / 3; const u = use[Math.min(i, use.length - 1)], q = this.flow(pv, u.ac + u.light + u.pc + u.other, store, h); store = q.store; slots.push(q); o.made += q.pv * h; for (const k of ['load', 'direct', 'give', 'charge', 'sold', 'grid']) o[k] += q[k] * h; }
    return { ...o, slots, store };
  }
  // The last n office days, today last. The battery goes from one day to the next.
  days(n = 7) {
    const s = this.sim, k = [s.date, n, this.v, s.dev.v, s.dev.rv, s.staff.length, s.dev.wx.data.issued].join(); if (this.key !== k) { this.key = k; let store = this.set.battery * .5; this.old = s.past(n - 1).map(d => { const r = this.run(d, 1439, store); store = r.store; const { slots, ...q } = r; return { ...q, ...this.money(q), sample: true }; }); this.store0 = store; }
    return [...this.old, this.today()];
  }
  today() { const s = this.sim; if (this.key === undefined || this.old?.at(-1)?.date >= s.date) this.days(); const m = Math.floor(s.min), k = [s.date, m, this.v, s.dev.v, s.staff.length].join(); if (this.tk !== k) { this.tk = k; const r = this.run(s.day, Math.max(1, m), this.store0 ?? this.set.battery * .5); this.tv = { ...r, ...this.money(r), today: true }; } return this.tv; }
  money(q) { return { saved: (q.direct + q.give) * this.set.buy + q.sold * this.set.sell, co2: q.made * CO2 }; }
  // This moment.
  now() { const s = this.sim, d = this.today(), pv = this.power(s.date, s.min), q = this.flow(pv, s.dev.now().power, d.store, 1 / 12); return { ...q, soc: this.set.battery ? d.store / this.set.battery : 0, sun: sunAt(s.date, s.min).alt, rows: STRINGS.map(k => pv * k / STRINGS.reduce((a, b) => a + b, 0)), day: d }; }
  // What a saved day keeps.
  record() { const d = this.today(); return { made: round(d.made), direct: round(d.direct), battery: round(d.give), sold: round(d.sold), grid: round(d.grid), saved: Math.round(d.saved) }; }
}
