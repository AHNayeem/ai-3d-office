// What Omnipay holds: quotes, approvals, invoices, payments, reminders, customers, items, and the companies that use it.
// Nothing is read from that application here: all names, amounts and records are made up from the date, in the same shape. See README, "What is not connected yet".
// Every figure is counted from the records below, so tiles, charts and tables agree. Knows nothing about pages.
import { isOff, seeded } from './data.js';
import { addDays } from './hr.js';
import { dateOf } from './buy.js';

const DAY = 1440, FROM = '2026-07-01', abs = (d, m = 0) => Date.parse(d) / 6e4 + Math.floor(m), sum = (l, f) => l.reduce((n, q) => n + f(q), 0), of = (l, r) => l[Math.floor(r() * l.length)], int = (r, a, b) => a + Math.floor(r() * (b - a + 1)), r100 = n => Math.round(n / 100) * 100;
export const LIMIT = 250000; // quotes from this sum on need the Director or CEO
// name, contact, city, days it usually pays before (-) or after the due date, how often it says yes
export const CLIENTS = [
  ['Maplecrest Foods', 'Olive Turner', 'Toronto, ON', -4, .8], ['Harbour & Pine', 'Reid Sullivan', 'Halifax, NS', 2, .7], ['Lakeshore Dental', 'Paige Morrow', 'Oakville, ON', -8, .75], ['Birchwood Homes', 'Colin Frasier', 'Ottawa, ON', 16, .6], ['Polar Coffee Roasters', 'Tessa Lind', 'Winnipeg, MB', -2, .7], ['Granite Fitness', 'Dean Holloway', 'Calgary, AB', 34, .55], ['Sparrow Travel', 'Lila Beaumont', 'Montréal, QC', 6, .65],
  ['Northwind Logistics', 'Marcus Vale', 'Mississauga, ON', -5, .8], ['Willow Kids Wear', 'Jenna Parks', 'London, ON', 82, .5], ['Cobalt Software', 'Ian Prescott', 'Waterloo, ON', -10, .75], ['Riverbend Clinic', 'Sofie Lachance', 'Québec City, QC', 1, .7], ['Summit Outdoor', 'Kyle Benning', 'Vancouver, BC', 11, .6], ['Elm Street Books', 'Nora Whitlock', 'Hamilton, ON', 24, .55], ['Aurora Lighting', 'Hugh Carver', 'Edmonton, AB', -1, .65],
].map(([name, contact, city, slow, yes], i) => ({ id: 'c' + (i + 1), name, contact, city, slow, yes }));
export const GOODS = [['Logo design', 'Branding', 45000, 'set'], ['Brand guideline', 'Branding', 68000, 'book'], ['Company profile', 'Branding', 32000, 'copy'], ['Website design', 'Web', 185000, 'site'], ['Online shop', 'Web', 320000, 'site'], ['Website care', 'Web', 18000, 'month'], ['Landing page', 'Web', 38000, 'page'], ['Social media care', 'Marketing', 42000, 'month'], ['Search advertising', 'Marketing', 55000, 'month'], ['Email campaign', 'Marketing', 24000, 'campaign'], ['Product photos', 'Photo and video', 28000, 'day'], ['Company film', 'Photo and video', 210000, 'film'], ['Packaging design', 'Print', 76000, 'product'], ['Brochure', 'Print', 22000, 'design'], ['Trade fair stand', 'Print', 145000, 'stand']].map(([name, cat, price, unit], i) => ({ id: 'g' + (i + 1), name, cat, price, unit }));
export const QST = { draft: 'Draft', ask: 'Pending approval', sent: 'Sent', ok: 'Accepted', conv: 'Converted', no: 'Rejected', off: 'Expired' };
export const IST = { plan: 'Scheduled', due: 'Pending', part: 'Partly paid', late: 'Overdue', paid: 'Paid' };
export const PLANS = ['Trial', 'Starter', 'Growth', 'Enterprise'], CST = { active: 'Active', hold: 'Suspended', off: 'Cancelled' };
const WAYS = ['Bank transfer', 'Bank transfer', 'Card', 'Card', 'Mobile payment'];
const A1 = ['Amber', 'Beacon', 'Cedar', 'Delta', 'Evergreen', 'Fairview', 'Glacier', 'Horizon', 'Ironwood', 'Juniper', 'Kestrel', 'Lantern', 'Meadow', 'Nimbus', 'Orchard', 'Pioneer', 'Quarry', 'Redwood', 'Sterling', 'Tidewater', 'Upland', 'Vista', 'Westgate', 'Yarrow'], A2 = ['Industrial', 'Foods', 'Studio', 'Logistics', 'Health', 'Textiles', 'Energy', 'Interiors', 'Learning', 'Motors', 'Farms', 'Media'];

export class Omni {
  // The same moment, or the next one in office hours: nobody signs a quote at night.
  wt(a) { const m = ((a % DAY) + DAY) % DAY; let d = dateOf(a), k = m; if (m < 540) k = 540 + m / 9; else if (m > 1070) { d = addDays(d, 1); k = 540 + (m - 1070) / 8; } while (isOff(d, this.sim.org.hours)) d = addDays(d, 1); return abs(d, k); }
  constructor(sim) { this.sim = sim; this.memo = new Map(); }
  get now() { return abs(this.sim.date, this.sim.min); }
  keep(k, f) { const key = `${k}|${this.sim.date}|${Math.floor(this.sim.min / 5)}|${this.sim.org.staff?.length}`; if (!this.memo.has(key)) { if (this.memo.size > 30) this.memo.clear(); this.memo.set(key, f()); } return this.memo.get(key); }
  client(id) { return CLIENTS.find(q => q.id === id); }
  // Who writes quotes: the sales people, else anybody in the office.
  get sellers() { const l = this.sim.staff.filter(p => p.kind === 'human' && !p.svc), s = l.filter(p => /sales|client|business dev/i.test(String(p.role || ''))); return s.length ? s : l.slice(0, 3); }

  /* a quote and its invoice go through their steps by themselves; a step whose time has not come is not known yet */
  quotes() {
    return this.keep('q', () => {
      const now = this.now, out = [], S = this.sellers; let no = 1000, inv = 1000;
      for (let d = FROM; d <= this.sim.date; d = addDays(d, 1)) {
        if (isOff(d, this.sim.org.hours)) continue; const r = seeded('oq' + d), n = int(r, 0, 3);
        for (let i = 0; i < n; i++) {
          const q = seeded(`oq${d}/${i}`), at = abs(d, 560 + Math.floor((i + q()) / n * 440)), c = of(CLIENTS, q), k = int(q, 1, 3), used = new Set(), lines = []; no++;
          for (let j = 0; j < k; j++) { const g = of(GOODS, q); if (used.has(g.id)) continue; used.add(g.id); const m = g.unit === 'month' ? int(q, 1, 6) : g.unit === 'day' ? int(q, 1, 3) : 1; lines.push({ g, n: m, sum: g.price * m }); }
          const list = sum(lines, l => l.sum), off = q() < .3 ? int(q, 1, 4) * 5 : 0, total = r100(list * (1 - off / 100)), ask = total >= LIMIT || off >= 15, yes = q() < c.yes, t = { made: at }; t.ready = this.wt(at + int(q, 30, 900)); t.sent = ask ? Math.max(t.ready + 9, this.wt(t.ready + int(q, 60, 2600))) : t.ready; const back = q() < .12 && !yes; t.answer = Math.max(t.sent + 9, this.wt(t.sent + int(q, 400, 12 * DAY))); const end = abs(addDays(d, 40), 1439);
          const o = { id: `Q-${no}`, at, date: d, client: c, lines, list, off, total, margin: Math.max(8, Math.round((.52 - off / 100 - q() * .16) * 100)), who: S.length ? of(S, q) : null, ask, why: [total >= LIMIT && 'large sum', off >= 15 && `${off}% discount`].filter(Boolean).join(', '), until: dateOf(end), t }; if (yes) t.conv = Math.max(t.answer + 9, this.wt(t.answer + int(q, 60, 5 * DAY)));
          o.st = now < t.ready ? 'draft' : now < t.sent ? 'ask' : back ? now < end ? 'sent' : 'off' : now < t.answer ? 'sent' : !yes ? 'no' : now < t.conv ? 'ok' : 'conv'; o.open = ['draft', 'ask', 'sent'].includes(o.st);
          if (yes) o.bill = { days: of([14, 30, 30], q), wait: Math.round(c.slow + (q() - .5) * 14), part: q() < .15, way: of(WAYS, q), wd: int(q, 540, 1020), later: q() < .12 ? int(q, 5, 12) : 0 }; if (at <= now) out.push(o);
        }
      }
      const B = out.filter(o => o.st === 'conv').sort((a, b) => a.t.conv - b.t.conv); for (const o of B) { const b = o.bill, sent = o.t.conv + b.later * DAY, date = dateOf(sent), due = addDays(date, b.days), D = abs(due, 1439), paidAt = abs(addDays(due, Math.max(b.wait, 1 - b.days)), b.wd), half = b.part && b.wait > 0 ? abs(due, b.wd) : 0; inv++;
        const got = now >= paidAt ? o.total : half && now >= half ? r100(o.total * .4) : 0, late = Math.floor((now - D) / DAY) + 1, st = now < sent ? 'plan' : got >= o.total ? 'paid' : now > D ? 'late' : got ? 'part' : 'due';
        const pays = []; if (half) { if (now >= half) pays.push({ at: half, sum: r100(o.total * .4) }); if (now >= paidAt) pays.push({ at: paidAt, sum: o.total - r100(o.total * .4) }); } else if (now >= paidAt) pays.push({ at: paidAt, sum: o.total });
        const rem = [3, 10, 21, 35, 50].map(n => abs(addDays(due, n), 600)).filter(z => z <= now && z < paidAt), silent = late > 0 ? late - (seeded('sl' + o.id)() < .4 ? Math.min(late, int(seeded('sa' + o.id), 1, 9)) : 0) : 0;
        o.inv = { no: `INV-${inv}`, q: o, client: o.client, total: o.total, sent, date, due, days: b.days, way: b.way, st, late: st === 'late' ? late : 0, got, owe: st === 'paid' ? 0 : o.total - got, pays, rem, silent, coll: st === 'late' && late >= 60 }; }
      return out.sort((a, b) => b.at - a.at);
    });
  }
  quote(id) { return this.quotes().find(q => q.id === id); }
  invoices() { return this.keep('i', () => this.quotes().filter(q => q.inv).map(q => q.inv).sort((a, b) => b.sent - a.sent)); }
  invoice(no) { return this.invoices().find(q => q.no === no); }
  approvals() { return this.quotes().filter(q => q.st === 'ask').map(q => ({ q, lvl: q.total >= LIMIT * 2 || q.off >= 20 ? 'high' : this.now - q.t.ready < DAY ? 'new' : 'std' })).sort((a, b) => b.q.total - a.q.total); }
  late() { return this.invoices().filter(q => q.st === 'late').sort((a, b) => b.late - a.late); }
  payments() { return this.keep('p', () => this.invoices().flatMap(i => i.pays.map(p => ({ ...p, i }))).sort((a, b) => b.at - a.at)); }
  // One customer in figures, and in which group it stands.
  customers() {
    return this.keep('c', () => { const now = this.now, Q = this.quotes(), I = this.invoices().filter(i => i.st !== 'plan'), l = CLIENTS.map(c => { const q = Q.filter(z => z.client.id === c.id), i = I.filter(z => z.client.id === c.id), late = i.filter(z => z.st === 'late'), last = Math.max(0, ...q.map(z => z.at), ...i.flatMap(z => z.pays.map(p => p.at))), done = i.filter(z => z.st === 'paid'), ask = q.filter(z => z.st === 'ask').length; return { ...c, q, i, open: q.filter(z => z.open).length, billed: sum(i, z => z.total), owe: sum(i, z => z.owe), late, lateSum: sum(late, z => z.owe), quiet: last ? Math.floor((now - last) / DAY) : null, ask, pays: done.length ? sum(done, z => (z.pays.at(-1).at - abs(z.date)) / DAY) / done.length : null }; });
      const rank = [...l].sort((a, b) => b.billed - a.billed).slice(0, 4).map(c => c.id); for (const c of l) { c.top = rank.includes(c.id); c.group = c.late.length || c.quiet > 30 ? 'need' : c.top ? 'top' : 'ok'; c.note = c.late.length ? `${c.late.length} overdue, oldest ${c.late.reduce((n, z) => Math.max(n, z.late), 0)} days` : c.quiet == null ? 'No quote yet' : c.quiet > 30 ? `Quiet for ${c.quiet} days` : c.ask ? `${c.ask} waiting for approval` : c.open ? `${c.open} open ${c.open === 1 ? 'quote' : 'quotes'}` : 'Nothing open'; } return l.sort((a, b) => b.lateSum - a.lateSum || b.billed - a.billed); });
  }
  items() { return this.keep('g', () => { const Q = this.quotes(); return GOODS.map(g => { const l = Q.filter(q => q.lines.some(z => z.g.id === g.id)), L = l.map(q => q.lines.find(z => z.g.id === g.id)), b = l.filter(q => q.inv && q.inv.st !== 'plan'); return { ...g, n: sum(L, z => z.n), quotes: l.length, inv: b.length, sum: sum(b, q => { const z = q.lines.find(z => z.g.id === g.id); return z.sum * (1 - q.off / 100); }) }; }).sort((a, b) => b.quotes - a.quotes); }); }
  numbers() {
    return this.keep('n', () => { const now = this.now, today = this.sim.date, M = today.slice(0, 7), Q = this.quotes(), I = this.invoices().filter(i => i.st !== 'plan'), P = this.payments(), late = this.late(), un = I.filter(i => i.owe), ap = Q.filter(q => q.ask && q.t.sent <= now), dec = Q.filter(q => ['ok', 'conv', 'no'].includes(q.st) && q.t.answer > now - 90 * DAY), old = I.filter(i => i.due < today), soon = un.filter(i => i.due >= today && i.due <= addDays(today, 7)), paid = I.filter(i => i.st === 'paid');
      const months = []; for (let m = FROM.slice(0, 7); m <= M; m = addDays(m + '-28', 5).slice(0, 7)) months.push({ m, billed: sum(I.filter(i => i.date.startsWith(m)), i => i.total), got: sum(P.filter(p => dateOf(p.at).startsWith(m)), p => p.sum) });
      const weeks = Array.from({ length: 7 }, (_, i) => { const d = addDays(today, -7 * (6 - i)), z = Math.min(abs(d, 1439), now); return { d, owe: sum(I.filter(q => q.sent <= z), q => q.total - sum(q.pays.filter(p => p.at <= z), p => p.sum)), new: sum(Q.filter(q => q.date <= d && q.date > addDays(d, -7)), q => q.total) }; }), way = {}; for (const p of P) way[p.i.way] = (way[p.i.way] || 0) + p.sum;
      return { Q, I, P, late, un, soon, months, weeks, way, pipe: Q.filter(q => q.open), ready: Q.filter(q => q.st === 'ok'), owe: sum(un, i => i.owe), over: sum(late, i => i.owe), month: sum(P.filter(p => dateOf(p.at).startsWith(M)), p => p.sum), before: months.at(-2)?.got || 0, made: Q.filter(q => q.date.startsWith(M)), approve: ap.length ? sum(ap, q => q.t.sent - q.t.ready) / ap.length / DAY : null, win: dec.length ? dec.filter(q => q.st !== 'no').length / dec.length : null, rate: old.length ? sum(old, i => i.got) / sum(old, i => i.total) : null, toPay: paid.length ? sum(paid, i => (i.pays.at(-1).at - abs(i.date)) / DAY) / paid.length : null, age: [['Not due', 0, -1e9, 0], ['1 to 15 days', 0, 0, 15], ['16 to 30 days', 0, 15, 30], ['31 to 60 days', 0, 30, 60], ['Over 60 days', 0, 60, 1e9]].map(([n, , a, b]) => [n, sum(un.filter(i => i.late > a && i.late <= b), i => i.owe)]) }; });
  }
  // Everything that happened, newest first.
  feed() {
    return this.keep('f', () => { const now = this.now, l = [], add = (at, k, a, b, go) => { if (at <= now) l.push({ at, k, a, b, go }); }; for (const q of this.quotes()) { const b = `${q.client.name}`; add(q.at, 'quote', `${q.id} created`, b, 'omq:' + q.id); if (q.ask) add(q.t.sent, 'quote', `${q.id} approved`, b, 'omq:' + q.id); if (now >= q.t.sent) add(q.t.sent + 1, 'quote', `${q.id} sent to the customer`, b, 'omq:' + q.id); if (['ok', 'conv'].includes(q.st)) add(q.t.answer, 'quote', `${q.id} accepted`, b, 'omq:' + q.id); if (q.st === 'no') add(q.t.answer, 'quote', `${q.id} rejected`, b, 'omq:' + q.id); const i = q.inv; if (i) { const g = 'omi:' + i.no; add(i.sent, 'inv', `${i.no} sent`, b, g); for (const p of i.pays) add(p.at, 'pay', `Payment received for ${i.no}`, `${b}, ${i.way.toLowerCase()}`, g); for (const [n, r] of i.rem.entries()) add(r, 'rem', `Reminder ${n + 1} sent for ${i.no}`, b, g); if (i.coll) add(abs(addDays(i.due, 60), 540), 'rem', `${i.no} moved to collections`, `${b}, 60 days past due`, g); } } return l.sort((a, b) => b.at - a.at); });
  }
  // The companies that use Omnipay, for its administrators.
  companies() {
    return this.keep('co', () => { const out = [], today = Date.parse(this.sim.date) / 864e5, start = Date.parse('2026-02-02') / 864e5; let i = 0; for (let d = start; d <= today; d++) { const r = seeded('co' + d); if (r() > .2) continue; const name = `${A1[i * 7 % 24]} ${A2[(i * 5 + Math.floor(i / 24)) % 12]}`, age = today - d, x = r(), z = r(), plan = age < 14 ? 'Trial' : PLANS[x < .25 ? 0 : x < .6 ? 1 : x < .88 ? 2 : 3], st = z < .05 && age > 30 ? 'hold' : z < .1 && age > 45 ? 'off' : 'active', users = plan === 'Trial' ? int(r, 1, 3) : plan === 'Starter' ? int(r, 2, 6) : plan === 'Growth' ? int(r, 5, 18) : int(r, 15, 60); out.push({ id: 'k' + i++, name, plan, st, users, from: new Date(d * 864e5).toISOString().slice(0, 10), admin: `${of(['Alex', 'Robin', 'Casey', 'Jamie', 'Morgan', 'Riley', 'Taylor', 'Quinn'], r)} ${of(['Avery', 'Brooks', 'Dalton', 'Ellis', 'Foster', 'Hayes', 'Keller', 'Lowe'], r)}`, seen: st === 'active' ? int(r, 0, 9) : int(r, 20, 60), vol: st === 'active' ? r100(users * int(r, 9000, 42000)) : 0 }); } return out.reverse(); });
  }
  // The short text for the AI and for Command.
  brief(k = n => `Tk ${Math.round(n)}`) { const N = this.numbers(), C = this.companies(); return `OMNIPAY quotes and payments: ${N.pipe.length} open quotes worth ${k(sum(N.pipe, q => q.total))}; waiting for the Director or CEO: ${this.approvals().map(a => `${a.q.id} ${a.q.client.name} ${k(a.q.total)} (${a.q.why})`).join('; ') || 'none'}; unpaid ${k(N.owe)}, overdue ${k(N.over)} in ${N.late.length} invoices: ${N.late.slice(0, 8).map(i => `${i.no} ${i.client.name} ${k(i.owe)}, ${i.late} days`).join('; ')}; collected this month ${k(N.month)}; accepted quotes not invoiced yet ${N.ready.length}; companies on Omnipay ${C.length}, active ${C.filter(c => c.st === 'active').length}, users ${sum(C, c => c.users)}`; }
}
