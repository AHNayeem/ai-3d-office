// The business side of the office: sales, invoices, spending, payroll, tenders and what comes out of them for finance.
// Clients, amounts and tenders are samples worked out from the date, so the page and the local server agree. Nothing is really billed, paid or sent.
// Knows nothing about 3D or pages.
import { isOff, seeded } from './data.js';
import { addDays } from './hr.js';
import { dateOf, minOf, taka } from './buy.js';

export const FROM = '2026-07-01', LIVE = '2026-12-28'; // the books start here; from LIVE on decisions wait for the CEO
const DAY = 1440, abs = (d, m = 0) => Date.parse(d) / 6e4 + Math.floor(m), clip = (v, n) => String(v ?? '').trim().slice(0, n), fail = c => { throw Object.assign(Error(c), { code: c }); }, uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), r100 = n => Math.round(n / 500) * 500;
export const STAGES = { lead: 'New lead', talk: 'Contacted', offer: 'Proposal sent', deal: 'Negotiation', won: 'Won', lost: 'Lost' }, CHANCE = { lead: .1, talk: .25, offer: .5, deal: .75, won: 1, lost: 0 };
export const TSTEP = { found: 'Being read', ask: 'CEO has to decide', prep: 'Bid in preparation', sent: 'Submitted, waiting for the result', won: 'Won', lost: 'Not won', no: 'Not taking part', missed: 'Closed without a decision' };
export const CATS = { pay: 'Salaries', rent: 'Rent', ads: 'Advertising', soft: 'Software', buy: 'Purchases (CPD)', power: 'Electricity and water', net: 'Internet and phone', travel: 'Travel', tax: 'Tax and fees', other: 'Other' };
export const PSTEP = { open: 'Month is running', prep: 'Being prepared', check: 'Approved, being paid', ask: 'CEO has to approve', paid: 'Paid' };
export const DOCS = ['Trade licence and tax papers', 'Bank solvency letter', 'Company profile', 'Similar work, references', 'Technical proposal', 'Price sheet', 'Signature of the CEO'];
const CLIENTS = ['Maple Ridge Foods', 'Lakeshore Dental', 'Northwind Outfitters', 'Cedar Hill Homes', 'Harbourfront Hotels', 'Blue Spruce Bank', 'Granite Peak Gym', 'Riverbend Travel', 'Aspen Kids Wear', 'Silver Birch Coffee', 'Trillium Pharmacy', 'Kingfisher Logistics', 'Red Canoe Brewing', 'Summit Solar', 'Old Mill Bakery', 'Prairie Sky Air'];
const WORKS = [['Brand identity', 180000], ['Website redesign', 240000], ['Social media, three months', 135000], ['Product video', 95000], ['Packaging design', 120000], ['Launch campaign', 280000], ['Mobile app', 420000], ['Search and ads setup', 85000]];
const RETAIN = [['Maple Ridge Foods', 'Monthly marketing', 220000], ['Blue Spruce Bank', 'Brand care and design', 310000], ['Harbourfront Hotels', 'Social media', 165000], ['Trillium Pharmacy', 'Website care', 90000], ['Kingfisher Logistics', 'App maintenance', 185000], ['Summit Solar', 'Search and ads', 140000]];
const BODIES = ['Lakeview City Council', 'Harbour Transit Authority', 'Northern Health Network', 'Pinewood School Board', 'Riverside Tourism Office', 'Granite County Library'], JOBS = [['Citizen information website', 1450000], ['Public safety campaign', 980000], ['Wayfinding and signs', 760000], ['Visitor app', 1850000], ['Annual report design', 420000], ['Social media for one year', 690000]];
const FIX = [['rent', 'Office rent', 180000, 1], ['soft', 'Design and developer software', 62000, 3], ['net', 'Internet and phone', 14500, 5], ['power', 'Electricity and water', 38000, 10], ['tax', 'Tax and licence fees', 45000, 15], ['travel', 'Client visits, travel', 24000, 20]];

export class Business {
  constructor(sim) { this.sim = sim; this.rev = 0; this.memo = new Map(); this.last = null; this.d = { deals: {}, inv: {}, exp: {}, ten: {}, pay: {}, open: 2650000, budget: { pay: 1400000, rent: 180000, ads: 100000, soft: 65000, buy: 500000, power: 42000, net: 15000, travel: 30000, tax: 45000, other: 40000 } }; }
  // Approved salaries are kept apart, because not every login may see them.
  restore(d) { if (d) { d = structuredClone(d); this.d = { ...this.d, ...d, budget: { ...this.d.budget, ...d.budget } }; } this.rev++; this.memo.clear(); }
  save() { this.rev++; this.memo.clear(); { const { pay, ...d } = this.d; this.sim.put('app/biz', structuredClone(d)); } this.sim.emit('tick', true); }
  get now() { return abs(this.sim.date, this.sim.min); }
  keep(k, f) { const key = `${k}|${this.sim.date}|${Math.floor(this.sim.min / 5)}|${this.rev}|${this.sim.buy.d.limit}`; if (!this.memo.has(key)) { if (this.memo.size > 40) this.memo.clear(); this.memo.set(key, f()); } return this.memo.get(key); }
  name(id) { return id === 'ceo' ? this.sim.org.boss.name : this.sim.person(id)?.name || 'Finance'; }
  // Who does what. When nobody has that job, somebody of the department, then the CEO.
  who(job) {
    const l = this.sim.staff.filter(p => p.kind === 'human' && !p.svc), is = (re, d) => l.find(p => (!d || p.dept === d) && re.test(p.role || '')), any = d => l.find(p => p.dept === d);
    return ({ wages: () => is(/payroll/i) || any('payroll') || is(/account/i) || any('fin'), books: () => is(/account/i) || any('acc') || any('fin'), fin: () => is(/finance manager|cfo|finance/i) || any('fin'), sales: () => is(/sales/i, 'sales') || any('sales'), tender: () => is(/tender/i) || any('tender') || is(/business dev/i), cost: () => is(/cost|estimat/i) || any('tender'), write: () => is(/bid|writer/i, 'tender') || any('tender'), tech: () => is(/\bcto\b|chief tech/i) }[job]?.())?.id || 'ceo';
  }
  sellers() { const l = this.sim.staff.filter(p => p.dept === 'sales' && p.kind === 'human').map(p => p.id); return l.length ? l : ['ceo']; }
  // The nth day after a date, moved on to an office day, at a time of its own.
  at(date, n, key) { const o = this.sim.org; let d = addDays(date, n); for (let i = 0; i < 14 && isOff(d, o.hours); i++) d = addDays(d, 1); return abs(d, o.open + 20 + seeded('m' + key + n)() * Math.max(30, o.close - o.open - 50)); }

  /* sales: every deal goes from lead to won or lost */
  deals() {
    return this.keep('deals', () => {
      const out = [], own = this.sellers(); for (let d = FROM, w = 0; d <= this.sim.date && w < 400; d = addDays(d, 7), w++) for (let i = 0; i < 3; i++) {
        const id = `d${d.replace(/-/g, '')}${i}`, r = seeded(id), c = CLIENTS[Math.floor(r() * CLIENTS.length)], [work, p] = WORKS[Math.floor(r() * WORKS.length)], t0 = this.at(d, i * 2, id); if (t0 > this.now) continue; const day = dateOf(t0), end = 12 + Math.floor(r() * 16), win = r() < .46, die = win ? 9 : Math.floor(r() * 4);
        const T = [['lead', t0], ['talk', this.at(day, 1, id)], ['offer', this.at(day, 4 + Math.floor(r() * 3), id)], ['deal', this.at(day, 9, id)], [win ? 'won' : 'lost', this.at(day, end, id)]].filter((q, k) => win || k <= die || k === 4);
        out.push({ id, client: c, work, value: r100(p * (.75 + r() * .6)), who: own[Math.floor(r() * own.length)], T, demo: true, ...this.d.deals[id] });
      }
      for (const [id, q] of Object.entries(this.d.deals)) if (q.client) out.push({ id, T: [], ...q });
      return out.map(q => { const l = [...q.T.filter(t => q.set === undefined || t[1] < q.set), ...(q.hist || [])].filter(t => t[1] <= this.now).sort((a, b) => a[1] - b[1]), z = l.at(-1) || q.T[0]; return { ...q, log: l, stage: z[0], at: z[1], made: q.T[0]?.[1] ?? q.hist[0][1], open: !['won', 'lost'].includes(z[0]), ago: Math.max(0, Math.floor((this.now - z[1]) / DAY)) }; }).sort((a, b) => b.at - a.at);
    });
  }
  deal(id) { return this.deals().find(q => q.id === id) || null; }
  addDeal({ client, work, value, who, id }) { client = clip(client, 60); work = clip(work, 80) || 'Project'; if (!client) fail('zName'); const v = Math.round(+value); if (!(v > 0 && v < 1e9)) fail('zSum'); id = id || uid('n'); this.d.deals[id] = { client, work, value: v, who: this.sim.person(who) ? who : this.sellers()[0], hist: [['lead', this.now]] }; this.save(); return this.deal(id); }
  move(id, stage) { const q = this.deal(id); if (!q || !STAGES[stage] || q.stage === stage) return null; const o = this.d.deals[id] || {}; this.d.deals[id] = { ...o, set: o.set ?? this.now, hist: [...(o.hist || []), [stage, this.now]].slice(-20) }; this.save(); this.tell('deal', this.deal(id)); return this.deal(id); }

  /* accounting: what clients owe and what was spent */
  invoices() {
    return this.keep('inv', () => {
      const out = [], put = (id, client, text, sum, t, demo = true) => { if (t > this.now) return; const r = seeded('p' + id), o = this.d.inv[id] || {}, date = dateOf(t), due = addDays(date, 15); let paid = demo ? this.at(date, r() < .66 ? 4 + Math.floor(r() * 11) : 20 + Math.floor(r() * 28), id) : null; if (o.nudge) paid = Math.min(paid ?? 1e12, this.at(dateOf(o.nudge), 2, id)); if (o.paid) paid = o.paid; const ok = paid != null && paid <= this.now; out.push({ id, no: `INV-${date.slice(2, 4)}${date.slice(5, 7)}-${String(Math.floor(seeded('n' + id)() * 900) + 100)}`, client, text, sum, date, at: t, due, paid: ok ? paid : null, nudge: o.nudge, state: ok ? 'paid' : this.sim.date > due ? 'over' : 'open', late: !ok && this.sim.date > due ? Math.round((abs(this.sim.date) - abs(due)) / DAY) : 0, demo }); };
      for (let m = FROM; m <= this.sim.date; m = addDays(m.slice(0, 8) + '28', 5).slice(0, 8) + '01') RETAIN.forEach(([c, w, s], i) => put(`r${m.slice(0, 7).replace('-', '')}${i}`, c, w, s, this.at(m, 0, 'r' + i)));
      for (const q of this.deals()) if (q.stage === 'won') put('i' + q.id, q.client, q.work, q.value, q.at + 25, true); for (const q of this.tenders()) if (q.step === 'won') put('i' + q.id, q.body, `${q.title}, first part`, r100(q.value * .25), q.end + 30, true);
      for (const [id, q] of Object.entries(this.d.inv)) if (q.client) put(id, q.client, q.text, q.sum, q.at, false); return out.sort((a, b) => b.at - a.at);
    });
  }
  invoice(id) { return this.invoices().find(q => q.id === id) || null; }
  addInvoice({ client, text, sum, id }) { client = clip(client, 60); if (!client) fail('zName'); const v = Math.round(+sum); if (!(v > 0 && v < 1e9)) fail('zSum'); id = id || uid('v'); this.d.inv[id] = { client, text: clip(text, 100) || 'Services', sum: v, at: this.now }; this.save(); return this.invoice(id); }
  setPaid(id) { const q = this.invoice(id); if (!q || q.state === 'paid') return null; this.d.inv[id] = { ...this.d.inv[id], paid: this.now }; this.save(); this.tell('inv', this.invoice(id)); return this.invoice(id); }
  // A reminder is only noted here; in this demo the client pays two days later.
  remind(id) { const q = this.invoice(id); if (!q || q.state === 'paid' || q.nudge) return null; this.d.inv[id] = { ...this.d.inv[id], nudge: this.now }; this.save(); return this.invoice(id); }
  spending() {
    return this.keep('exp', () => {
      const out = [], put = (id, cat, text, sum, t, demo = true) => { if (t <= this.now && sum > 0) out.push({ id, cat, text, sum, at: t, date: dateOf(t), demo }); };
      for (let m = FROM; m <= this.sim.date; m = addDays(m.slice(0, 8) + '28', 5).slice(0, 8) + '01') { const k = m.slice(0, 7), r = seeded('x' + k); for (const [cat, text, sum, d] of FIX) put(`x${k}${cat}`, cat, text, r100(sum * (cat === 'power' || cat === 'travel' ? .8 + r() * .4 : 1)), this.at(`${k}-${String(d).padStart(2, '0')}`, 0, cat)); for (let w = 0; w < 4; w++) put(`x${k}ads${w}`, 'ads', 'Online advertising', r100(17000 + r() * 9000), this.at(`${k}-0${4 + 0}`, w * 7, 'ads' + w)); const p = this.payroll(k); if (p.step === 'paid') put(`x${k}pay`, 'pay', `Salaries of ${this.month(k)}`, p.total, p.paid); }
      for (const q of this.sim.buy.list(FROM)) if (q.t.order != null && q.t.order <= this.now && !['no', 'off', 'late'].includes(q.step)) put('b' + q.id, 'buy', `${q.qty > 1 ? q.qty + ' × ' : ''}${q.en}`, q.total, q.t.order, !!q.demo); for (const [id, q] of Object.entries(this.d.exp)) put(id, q.cat, q.text, q.sum, q.at, false); return out.sort((a, b) => b.at - a.at);
    });
  }
  addCost({ cat, text, sum, id }) { text = clip(text, 100); if (!text) fail('zName'); const v = Math.round(+sum); if (!(v > 0 && v < 1e9)) fail('zSum'); id = id || uid('c'); this.d.exp[id] = { cat: CATS[cat] && cat !== 'pay' ? cat : 'other', text, sum: v, at: this.now }; this.save(); return this.d.exp[id]; }
  // One book of everything that came in and went out.
  ledger() { return this.keep('led', () => { const l = [...this.invoices().filter(q => q.paid).map(q => ({ id: q.id, at: q.paid, date: dateOf(q.paid), text: `${q.client}, ${q.text}`, ref: q.no, in: q.sum, out: 0, cat: 'in' })), ...this.spending().map(q => ({ id: q.id, at: q.at, date: q.date, text: q.text, ref: CATS[q.cat], in: 0, out: q.sum, cat: q.cat }))].sort((a, b) => a.at - b.at); let c = this.d.open; for (const q of l) q.left = c += q.in - q.out; return l.reverse(); }); }

  /* payroll: prepared on the 25th, checked on the 26th, then the CEO approves. Salaries come from the salary sheet of HR. */
  month(k) { return new Date(k + '-15T12:00').toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }); }
  sheet(k) { return this.keep('sheet' + k, () => { const s = this.sim; if (s.hr.months().includes(k)) return s.hr.sheet(k).rows.map(r => ({ id: r.s.id, name: r.s.name, role: r.s.role, basic: r.basic || 0, ot: r.otPay, cut: r.cut, net: r.net ?? 0 })); return s.staff.filter(p => p.kind === 'human').map(p => { const b = s.hr.basic(p) || 0, r = seeded(k + p.id), ot = r100(b * r() * .04), cut = r100(b * r() * .03); return { id: p.id, name: p.name, role: p.role, basic: b, ot, cut, net: b + ot - cut }; }); }); }
  payroll(k = this.sim.date.slice(0, 7)) {
    const o = this.d.pay[k] || {}, a = this.at(k + '-25', 0, 'pay'), b = this.at(k + '-26', 1, 'pay2'), now = this.now, past = k < LIVE.slice(0, 7), ok = past ? b + 90 : o.ok, paid = past ? this.at(k + '-28', 0, 'pay3') : ok ? ok + 15 : null;
    // What was paid stays as it was paid, also when the sheet changes afterwards.
    const rows = this.sheet(k), step = now < a ? 'open' : now < Math.min(b, a + 1e6) ? 'prep' : ok == null ? 'ask' : now < paid ? 'check' : 'paid'; return { k, step, prep: a, check: b, ok, paid, rows, total: o.total ?? rows.reduce((n, r) => n + r.net, 0), n: rows.length };
  }
  approvePay(k = this.sim.date.slice(0, 7)) { const p = this.payroll(k); if (p.step !== 'ask') return null; this.d.pay[k] = { ok: this.now, total: p.total }; this.sim.put('app/wages', { pay: structuredClone(this.d.pay) }); this.save(); this.tell('pay', this.payroll(k)); return this.payroll(k); }

  /* tenders */
  tenders() {
    return this.keep('ten', () => {
      const out = []; for (let d = '2026-07-08', i = 0; d <= this.sim.date && i < 300; d = addDays(d, 9), i++) {
        const id = 't' + d.replace(/-/g, ''), r = seeded(id), [title, p] = JOBS[i * 5 % JOBS.length], t0 = this.at(d, 0, id); if (t0 > this.now) continue; const day = dateOf(t0), close = this.at(day, 22 + Math.floor(r() * 12), id), o = this.d.ten[id] || {}, askAt = this.at(day, 2, id), old = dateOf(askAt) < LIVE;
        out.push(this.tender({ id, body: BODIES[(i * 5 + Math.floor(i / 6)) % BODIES.length], title, value: r100(p * (.8 + r() * .5)), t0, askAt, close, go: old ? r() < .8 ? 'yes' : 'no' : null, win: r() < .4, demo: true, ...o, ...(old && !o.go ? { goAt: askAt + 60 } : {}) }));
      }
      for (const [id, o] of Object.entries(this.d.ten)) if (o.title) out.push(this.tender({ id, win: seeded(id)() < .5, ...o })); return out.sort((a, b) => b.t0 - a.t0);
    });
  }
  tender(q) {
    const now = this.now, sent = this.at(dateOf(q.close), -2, q.id + 's'), end = this.at(dateOf(q.close), 12, q.id), n = q.goAt ? Math.max(0, Math.min(1, (now - q.goAt) / Math.max(1, sent - q.goAt))) : 0, docs = DOCS.map((t, i) => ({ t, ok: q.go === 'yes' && (n >= (i + 1) / DOCS.length || !!q.done?.includes(i)) }));
    const step = now < q.askAt ? 'found' : q.go === 'no' ? 'no' : !q.go ? now > q.close ? 'missed' : 'ask' : now < sent ? 'prep' : now < end ? 'sent' : q.win ? 'won' : 'lost'; return { ...q, step, sent, end, docs, ready: docs.filter(d => d.ok).length, price: r100(q.value * .94), cost: r100(q.value * .68), bond: r100(q.value * .02), left: Math.ceil((q.close - now) / DAY), open: ['found', 'ask', 'prep', 'sent'].includes(step) };
  }
  bid(id) { return this.tenders().find(q => q.id === id) || null; }
  decide(id, yes) { const q = this.bid(id); if (!q || !['ask', 'found'].includes(q.step)) return null; this.d.ten[id] = { ...this.d.ten[id], go: yes ? 'yes' : 'no', goAt: this.now, ...(q.step === 'found' ? { askAt: this.now } : {}) }; this.save(); this.tell('ten', this.bid(id)); return this.bid(id); }
  addTender({ body, title, value, days, id }) { body = clip(body, 80); title = clip(title, 100); if (!body || !title) fail('zName'); const v = Math.round(+value); if (!(v > 0 && v < 1e10)) fail('zSum'); id = id || uid('w'); this.d.ten[id] = { body, title, value: v, t0: this.now, askAt: this.now, close: abs(addDays(this.sim.date, Math.max(3, Math.min(180, Math.round(+days) || 21))), this.sim.org.close), go: null }; this.save(); return this.bid(id); }
  tick(id, i) { const q = this.bid(id); if (q?.step !== 'prep') return null; const l = this.d.ten[id]?.done || []; this.d.ten[id] = { ...this.d.ten[id], done: l.includes(i) ? l.filter(k => k !== i) : [...l, i] }; this.save(); return this.bid(id); }

  /* finance: the sums over everything */
  months(n = 6) { const out = [], [y, m] = this.sim.date.split('-').map(Number); for (let i = n - 1; i >= 0; i--) { const d = new Date(y, m - 1 - i, 15), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; if (k >= FROM.slice(0, 7)) out.push(k); } return out; }
  finance(k = this.sim.date.slice(0, 7)) {
    return this.keep('fin' + k, () => {
      const L = this.ledger(), I = this.invoices(), D = this.deals(), sum = (l, f) => l.reduce((n, q) => n + f(q), 0), inn = m => sum(L.filter(q => q.date.startsWith(m)), q => q.in), outs = m => sum(L.filter(q => q.date.startsWith(m)), q => q.out), owe = I.filter(q => q.state !== 'paid'), over = owe.filter(q => q.state === 'over'), P = this.payroll(k);
      const spent = Object.keys(CATS).map(c => ({ c, name: CATS[c], v: sum(L.filter(q => q.cat === c && q.date.startsWith(k)), q => q.out), b: this.d.budget[c] || 0 })), pipe = sum(D.filter(q => q.open), q => q.value * CHANCE[q.stage]);
      return { k, cash: L[0]?.left ?? this.d.open, in: inn(k), out: outs(k), net: inn(k) - outs(k), billed: sum(I.filter(q => q.date.startsWith(k)), q => q.sum), owe: sum(owe, q => q.sum), oweN: owe.length, over: sum(over, q => q.sum), overN: over.length, topay: (P.step === 'paid' ? 0 : P.total), spent, budget: sum(spent, q => q.b), pipe, months: this.months().map(m => ({ m, name: new Date(m + '-15T12:00').toLocaleDateString('en-CA', { month: 'short' }), in: inn(m), out: outs(m) })), age: [['Not due yet', q => !q.late], ['1 to 15 days late', q => q.late > 0 && q.late < 16], ['16 to 30 days late', q => q.late > 15 && q.late < 31], ['Over 30 days late', q => q.late > 30]].map(([n, f]) => ({ n, v: sum(owe.filter(f), q => q.sum), c: owe.filter(f).length })) };
    });
  }
  sales(k = this.sim.date.slice(0, 7)) { const D = this.deals(), m = D.filter(q => dateOf(q.at).startsWith(k)), won = m.filter(q => q.stage === 'won'), lost = m.filter(q => q.stage === 'lost'), S = l => l.reduce((n, q) => n + q.value, 0); return { open: D.filter(q => q.open), pipe: S(D.filter(q => q.open)), won: S(won), wonN: won.length, lostN: lost.length, rate: won.length + lost.length ? won.length / (won.length + lost.length) : null, by: this.sellers().map(id => ({ id, n: won.filter(q => q.who === id).length, v: S(won.filter(q => q.who === id)), open: D.filter(q => q.open && q.who === id).length })).sort((a, b) => b.v - a.v) }; }
  setBudget(b) { for (const k in CATS) if (b[k] !== undefined && b[k] !== '' && +b[k] >= 0) this.d.budget[k] = Math.min(1e9, Math.round(+b[k])); this.save(); }
  // What only the CEO can decide here.
  waiting() { const P = this.payroll(), l = this.tenders().filter(q => q.step === 'ask').map(q => ({ id: 'ten:' + q.id, k: 'ten', q, at: q.askAt, a: `${q.title}, ${q.body}`, b: `Tender of ${taka(q.value)}, closes in ${q.left} days` })); if (P.step === 'ask') l.push({ id: 'pay:' + P.k, k: 'pay', q: P, at: P.check, a: `Salaries of ${this.month(P.k)}`, b: `${P.n} employees` }); return l; }

  /* once a minute, with the automation: says what has changed */
  minute() {
    if (this.sim.replay) return; const old = this.last, now = {}, put = (k, q, s) => { now[k + q.id] = s; if (old && old[k + q.id] !== s && (old[k + q.id] || q.at === undefined || this.now - (q.at ?? 0) < 30)) this.tell(k, q); };
    this.rev++; for (const q of this.deals()) put('deal', q, q.stage); for (const q of this.invoices()) put('inv', q, q.state); for (const q of this.tenders()) put('ten', q, q.step); const p = this.payroll(); put('pay', { ...p, id: p.k }, p.step); this.last = now;
  }
  tell(k, q) {
    if (this.last) this.last[k + (q.id || q.k)] = q.stage || q.state || q.step; const S = this.name.bind(this); let en, who;
    if (k === 'deal') { who = q.who; en = { lead: `New lead: ${q.client}, ${q.work}`, offer: `${S(who)} sent a proposal to ${q.client}, ${taka(q.value)}`, won: `Deal won: ${q.client}, ${taka(q.value)}`, lost: `Deal lost: ${q.client}` }[q.stage]; }
    if (k === 'inv') { who = this.who('books'); en = { open: `Invoice ${q.no} to ${q.client}, ${taka(q.sum)}`, paid: `${q.client} paid ${taka(q.sum)}`, over: `Invoice ${q.no} of ${q.client} is past its date` }[q.state]; }
    if (k === 'ten') { who = this.who(q.step === 'sent' ? 'write' : 'tender'); en = { found: `New tender: ${q.title}, ${q.body}`, ask: `Tender "${q.title}" needs your decision`, prep: `The bid for "${q.title}" is being prepared`, sent: `Bid for "${q.title}" submitted`, won: `Tender won: ${q.title}`, lost: `Tender not won: ${q.title}` }[q.step]; }
    if (k === 'pay') { who = this.who('books'); en = { prep: `Preparing the salaries of ${this.month(q.k)}`, ask: `The salaries of ${this.month(q.k)} need your approval`, check: 'Salaries approved, the payment is being made', paid: `Salaries of ${this.month(q.k)} are paid` }[q.step]; }
    if (!en) return; this.sim.auto.note('link', en, en); this.sim.emit('biz', { k, q, en, who });
  }
}
