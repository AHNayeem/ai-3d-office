// The displays on the walls and the touch table. They show what the dashboard shows, at this minute, in the chosen language.
import { panels } from './kit.js';
import { brand, fit } from './brand.js';
import { drawLeaf } from './canada.js';

const C = { bg: '#062a33', top: '#041f27', tile: '#0d404b', line: 'rgba(170,230,230,.16)', ink: '#ffffff', dim: '#a9cdd0', a: '#54dcd0', b: '#ffcb57', c: '#8fe3a1', d: '#ff9d7a' };
const F = '"Anek Latin",Arial,sans-serif', bnd = s => String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);

export class Displays {
  constructor(sim, view, lang) { Object.assign(this, { sim, view, lang }); this.i = 0; this.wait = 0; this.was = ''; brand.add(() => { this.fresh = true; }); }
  // One display at a time, so that painting never makes the picture stop.
  frame(dt) {
    const key = this.lang() + this.sim.date + (this.view.staged ? 's' : ''); if (key !== this.was || this.fresh) { this.was = key; this.fresh = false; this.all(); return; }
    if ((this.wait -= dt) > 0) return; this.wait = .7; const l = [...panels.keys()]; if (l.length) this.paint(l[this.i++ % l.length]);
  }
  all() { for (const k of panels.keys()) this.paint(k); }
  paint(kind) { const p = panels.get(kind); if (!p) return; const g = p.c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); try { this[kind](new Sheet(g, p.c.width, p.c.height, this.lang() === 'bn')); } catch (e) { console.error('display', kind, e); } p.t.needsUpdate = true; }

  people24() { // how many people were in the office, every half hour since opening
    const s = this.sim, o = s.org, out = []; for (let m = Math.floor(o.open / 30) * 30; m <= Math.min(o.close + 60, s.min); m += 30) out.push(s.staff.filter(p => { const a = p.kind === 'human' && s.day.att[p.id]; return a && a.in <= m + 15 && (a.out == null || a.out > m + 15); }).length); return out;
  }
  get inside() { return this.sim.staff.filter(p => p.kind === 'human' && this.sim.day.att[p.id] && this.sim.day.att[p.id].out == null).length; }
  power() { return this.sim.dev.now().series.map(q => q.ac + q.light + q.pc + q.other); }
  temp() { const R = this.sim.dev.now().rooms; return R.reduce((a, q) => a + q.temp, 0) / R.length; }

  ops(s) {
    const N = this.sim.dev.now(), S = this.sim.solar.now();
    s.head('IT operations · Energy · Network', 'আইটি · বিদ্যুৎ · নেটওয়ার্ক');
    s.tiles([[N.power.toFixed(1) + ' kW', ['Power now', 'এখন বিদ্যুৎ'], C.b], [Math.round(S.soc * 100) + '%', ['Solar battery', 'সোলার ব্যাটারি'], C.c], [this.temp().toFixed(1) + '°', ['Average room', 'রুমের গড়'], C.a]]);
    s.bars(0, .62, this.power(), C.b, ['Power through the day, kW', 'সারা দিনের বিদ্যুৎ, kW']); s.curve(.62, 1, S.day.slots.map(q => q.pv), C.c, ['Solar, kW', 'সোলার, kW']);
  }
  touch(s) {
    const S = this.sim, T = S.tasks, done = T.filter(t => t.status === 'done').length, h = S.staff.filter(p => p.kind === 'human').length;
    s.head(brand.name + ' · Live', brand.name + ' · লাইভ');
    s.tiles([[`${this.inside}/${h}`, ['People in', 'অফিসে আছেন'], C.a], [`${done}/${T.length}`, ['Tasks done', 'কাজ শেষ'], C.c], [this.sim.dev.now().power.toFixed(1) + ' kW', ['Power now', 'এখন বিদ্যুৎ'], C.b]]);
    s.bars(0, .62, this.power(), C.a, ['Power through the day, kW', 'সারা দিনের বিদ্যুৎ, kW']); s.curve(.62, 1, this.people24(), C.b, ['People in the office', 'অফিসে মানুষ']);
  }
  people(s) {
    const S = this.sim, l = S.staff.filter(p => p.kind === 'human'), at = l.map(p => S.day.att[p.id]).filter(Boolean), late = at.filter(a => a.in > S.org.late).length, off = l.filter(p => S.hr.leaveOn(p.id, S.date)).length;
    s.head('Attendance today', 'আজকের হাজিরা'); s.tiles([[`${this.inside}/${l.length}`, ['In the office', 'অফিসে আছেন'], C.a], [String(late), ['Late today', 'আজ দেরি'], C.d], [String(off), ['On leave', 'ছুটিতে'], C.b]]);
    const D = S.org.depts.map(d => { const q = l.filter(p => p.dept === d.id); return [d, q.filter(p => S.day.att[p.id] && S.day.att[p.id].out == null).length, q.length]; }).filter(q => q[2]).slice(0, 7);
    s.rows(D.map(([d, a, b]) => [s.bn ? d.bn || d.en : d.en, a / b, `${a}/${b}`]), C.a);
  }
  money(s) {
    const B = this.sim.buy, sp = B.spent(), k = v => v >= 1e6 ? (v / 1e6).toFixed(1) + (s.bn ? ' লাখ' : 'M') : v >= 1e4 ? Math.round(v / 1000) + 'k' : Math.round(v).toLocaleString('en-US'), sun = this.sim.solar.days(7), use = this.sim.dev.days(7);
    s.head('Finance', 'ফাইন্যান্স'); s.tiles([['$' + k(sp), ['Purchases this month', 'এ মাসের কেনাকাটা'], C.b], [Math.round(100 * sp / Math.max(1, B.d.budget)) + '%', ['Of the budget', 'বাজেটের অংশ'], C.a], [String(B.waiting().length), ['Waiting for a yes', 'অনুমোদন বাকি'], C.d]]);
    s.bars(0, .55, use.map(q => q.total), C.a, ['Power of 7 days, kWh', '৭ দিনের বিদ্যুৎ, kWh']); s.curve(.55, 1, sun.map(q => q.saved), C.c, ['Saved by solar, $', 'সোলারে সাশ্রয়, টাকা']);
  }
  tk(v) { return '$' + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? Math.round(v / 1000) + 'k' : Math.round(v).toLocaleString('en-US')); }
  books(s) {
    const B = this.sim.biz, F = B.finance(), I = B.invoices(), open = I.filter(q => q.state !== 'paid'); s.head('Accounts', 'Accounts');
    s.tiles([[this.tk(F.owe), ['Clients owe', 'Clients owe'], C.b], [String(open.length), ['Invoices open', 'Invoices open'], C.a], [String(I.filter(q => q.state === 'over').length), ['Past the due date', 'Past the due date'], C.d]]);
    s.rows(open.slice(0, 5).map(q => [q.client, Math.min(1, q.sum / 4e4), this.tk(q.sum)]), C.a);
  }
  // Names and amounts of salaries never go on a wall.
  wages(s) {
    const P = this.sim.biz.payroll(), S = this.sim, at = { open: 0, prep: 1, ask: 2, check: 3, paid: 4 }[P.step] ?? 0, ask = ['leaves', 'ots'].reduce((n, k) => n + S.hr.list(k).filter(q => q.status === 'wait').length, 0); s.head('Payroll', 'Payroll');
    s.tiles([[String(P.n), ['People on the sheet', 'People on the sheet'], C.a], [String(ask), ['Requests to answer', 'Requests to answer'], C.d], [`${at}/4`, ['Steps done', 'Steps done'], C.c]]);
    s.rows([['Salary sheet prepared', at > 0], ['Checked by finance', at > 1], ['Approved by the CEO', at > 2], ['Paid', at > 3]].map(([t, on]) => [t, on ? 1 : 0, on ? 'Done' : 'Open']), C.c);
  }
  erp(s) {
    const B = this.sim.biz, S = this.sim, T = S.tasks, done = T.filter(t => t.status === 'done').length; s.head('ERP · All departments', 'ERP');
    s.tiles([[String(B.sales().open.length), ['Open deals', 'Open deals'], C.a], [String(S.buy.waiting().length), ['Purchases to approve', 'Purchases to approve'], C.d], [`${done}/${T.length}`, ['Tasks done', 'Tasks done'], C.c]]);
    s.rows(S.org.depts.filter(d => !d.fixed).map(d => { const l = T.filter(t => S.person(t.who)?.dept === d.id), k = l.filter(t => t.status === 'done').length; return [d.en, l.length ? k / l.length : 0, `${k}/${l.length}`]; }).filter(q => q[2] !== '0/0').slice(0, 7), C.a);
  }
  market(s) {
    const Z = this.sim.biz.sales(); s.head('Marketing and sales', 'Marketing'); s.tiles([[this.tk(Z.pipe), ['In the pipeline', 'In the pipeline'], C.b], [String(Z.wonN), ['Won this month', 'Won this month'], C.c], [String(Z.open.length), ['Open deals', 'Open deals'], C.a]]);
    s.rows(Z.open.slice().sort((a, b) => b.value - a.value).slice(0, 5).map(q => [q.client, Math.min(1, q.value / 1e5), this.tk(q.value)]), C.b);
  }
  tech(s) {
    const T = this.sim.tasks.filter(t => ['dev', 'cto', 'erp'].includes(this.sim.person(t.who)?.dept)), D = this.sim.dev.list(), bad = D.filter(d => ['bad', 'offline'].includes(this.sim.dev.reading(d).state)).length, k = T.filter(t => t.status === 'done').length;
    s.head('Technology', 'Technology'); s.tiles([[`${D.length - bad}/${D.length}`, ['Devices working', 'Devices working'], C.c], [`${k}/${T.length}`, ['Tasks done', 'Tasks done'], C.a], [this.sim.dev.now().power.toFixed(1) + ' kW', ['Power now', 'Power now'], C.b]]);
    s.rows(T.filter(t => t.status !== 'done').slice(0, 5).map(t => [t.title, (t.prog || 0) / 100, Math.round(t.prog || 0) + '%']), C.a);
  }
  solar(s) {
    const S = this.sim.solar.now(), d = S.day; s.head('Solar power', 'সোলার বিদ্যুৎ'); s.tiles([[S.pv.toFixed(1) + ' kW', ['Making now', 'এখন হচ্ছে'], C.b], [Math.round(S.soc * 100) + '%', ['Battery', 'ব্যাটারি'], C.c], [d.made.toFixed(0) + ' kWh', ['Made today', 'আজ হয়েছে'], C.a]]);
    s.bars(0, 1, d.slots.map(q => q.pv), C.b, ['Through the day, kW', 'সারা দিন, kW']);
  }
  board(s) {
    const T = this.sim.tasks, col = [[['To do', 'বাকি'], T.filter(t => t.status === 'queued'), C.b], [['Doing', 'চলছে'], T.filter(t => t.status === 'doing' || t.status === 'running' || t.status === 'active'), C.a], [['Review', 'রিভিউ'], T.filter(t => t.status === 'review'), C.d], [['Done', 'শেষ'], T.filter(t => t.status === 'done').reverse(), C.c]];
    s.head('Project board', 'প্রজেক্ট বোর্ড'); s.columns(col.map(([n, l, c]) => [n[s.bn ? 1 : 0], l.length, l.slice(0, 4).map(t => [s.bn ? t.titleBn || t.title : t.title, this.sim.person(t.who)?.name || '', t.prog || 0]), c]));
  }
  brand(s) {
    const { g, W, H } = s, line = this.sim.org.co.line || ''; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); if (brand.word) { const [w1, h1] = fit(brand.logo, W * .72, H * .5), y1 = (H - h1 - (line ? 84 : 0)) / 2; g.drawImage(brand.logo, (W - w1) / 2, y1, w1, h1); if (line) { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `600 46px ${F}`; g.fillStyle = '#2f434d'; g.fillText(line, (W - w1) / 2 + 6, y1 + h1 + 78); } return; } const name = brand.name, w = name.split(' '); let rows = [name];
    if (w.length > 1) { let best = 1e9; for (let i = 1; i < w.length; i++) { const r = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(r[0].length, r[1].length); if (m < best) { best = m; rows = r; } } }
    let z = 128; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const room = W * .56; do { z -= 4; g.font = `800 ${z}px ${F}`; } while (Math.max(...rows.map(r => g.measureText(r).width)) > room && z > 40);
    const tw = Math.max(...rows.map(r => g.measureText(r).width)), logo = brand.logo, [lw, lh] = logo ? fit(logo, W * .28, H * .5) : [250, 262], x = (W - lw - 60 - tw) / 2, tall = rows.length * z * 1.04 + (line ? 60 : 0), y = (H - tall) / 2;
    if (logo) g.drawImage(logo, x, (H - lh) / 2, lw, lh); else drawLeaf(g, x + lw / 2, H / 2, lh); g.fillStyle = '#2f434d'; rows.forEach((r, i) => g.fillText(r, x + lw + 60, y + z * .86 + i * z * 1.04)); if (line) { let q = 44; do g.font = `600 ${--q}px ${F}`; while (g.measureText(line).width > tw * 1.05 && q > 20); g.fillStyle = '#2b8d86'; g.fillText(line, x + lw + 62, y + tall - 6); }
  }
}

// Large figures on a dark ground, readable from the other end of the room.
class Sheet {
  constructor(g, W, H, bn) { Object.assign(this, { g, W, H, bn }); g.fillStyle = C.bg; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; }
  text(t, x, y, size, col = C.ink, wt = 700, max = 1e4) { const g = this.g; g.fillStyle = col; let z = size; g.font = `${wt} ${z}px ${F}`; while (z > size * .62 && g.measureText(t).width > max) g.font = `${wt} ${--z}px ${F}`; if (g.measureText(t).width > max) { while (t.length > 2 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; } g.fillText(t, x, y); }
  head(en, bn) { const { g, W, H } = this; this.t = H * .15; g.fillStyle = C.top; g.fillRect(0, 0, W, this.t); this.text(this.bn ? bn : en.toUpperCase(), 40, this.t * .68, this.t * .5, C.ink, 700, W - 130); g.fillStyle = C.c; g.beginPath(); g.arc(W - 48, this.t / 2, 13, 0, 7); g.fill(); }
  tiles(l) { const { g, W, H } = this, w = (W - 80 - 2 * 22) / 3, y = this.t + 26, h = H * .25; l.forEach(([v, n, c], i) => { const x = 40 + i * (w + 22); g.fillStyle = C.tile; g.fillRect(x, y, w, h); g.fillStyle = c; g.fillRect(x, y, 12, h); this.text(this.bn ? bnd(v) : v, x + 34, y + h * .54, h * .5, C.ink, 700, w - 50); this.text(n[this.bn ? 1 : 0], x + 34, y + h * .84, h * .2, C.dim, 500, w - 50); }); this.y = y + h + 22; }
  frame(a, b, n) { const { g, W, H } = this, L = 40, R = W - 40, w = R - L, x = L + a * w + (a ? 11 : 0), x1 = L + b * w - (b < 1 ? 11 : 0), y = this.y, y1 = H - 34; g.fillStyle = C.tile; g.fillRect(x, y, x1 - x, y1 - y); this.text(n[this.bn ? 1 : 0], x + 24, y + 42, 27, C.dim, 500, x1 - x - 44); return [x + 26, y + 66, x1 - 26, y1 - 24]; }
  bars(a, b, v, col, n) { const g = this.g, [x, y, x1, y1] = this.frame(a, b, n), max = Math.max(.01, ...v), k = Math.max(7, v.length), w = (x1 - x) / k; g.fillStyle = C.line; for (let i = 0; i < 3; i++) g.fillRect(x, y + (y1 - y) * i / 3, x1 - x, 2); g.fillStyle = col; v.forEach((q, i) => { const h = Math.max(4, (y1 - y) * q / max); g.fillRect(x + i * w + w * .14, y1 - h, w * .72, h); }); }
  curve(a, b, v, col, n) { const g = this.g, [x, y, x1, y1] = this.frame(a, b, n), max = Math.max(.01, ...v), k = Math.max(2, v.length) - 1, P = v.map((q, i) => [x + (x1 - x - 12) * i / k, y1 - 6 - (y1 - y - 20) * q / max]); if (!P.length) return; g.strokeStyle = col; g.lineWidth = 8; g.lineJoin = g.lineCap = 'round'; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); g.globalAlpha = .16; g.lineTo(P.at(-1)[0], y1); g.lineTo(P[0][0], y1); g.fillStyle = col; g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(...P.at(-1), 11, 0, 7); g.fill(); }
  rows(l, col) { const { g, W, H } = this, y = this.y, h = (H - 30 - y) / Math.max(1, l.length); l.forEach(([n, k, v], i) => { const q = y + i * h; this.text(n, 40, q + h * .66, h * .5, C.ink, 500, W * .4); const x = W * .46, w = W * .4; g.fillStyle = C.tile; g.fillRect(x, q + h * .26, w, h * .44); g.fillStyle = col; g.fillRect(x, q + h * .26, w * k, h * .44); this.text(this.bn ? bnd(v) : v, x + w + 26, q + h * .67, h * .52, C.ink, 700, 130); }); }
  columns(l) { const { g, W, H } = this, w = (W - 80 - 3 * 20) / 4, y = this.t + 22; l.forEach(([n, c, items, col], i) => { const x = 40 + i * (w + 20); g.fillStyle = col; g.fillRect(x, y, w, 7); this.text(n, x, y + 46, 32, C.ink, 700, w - 70); g.textAlign = 'right'; this.text(this.bn ? bnd(c) : String(c), x + w, y + 46, 32, col); g.textAlign = 'left'; const h = (H - y - 86) / 4; items.forEach(([t, who, p], k) => { const q = y + 64 + k * h; g.fillStyle = C.tile; g.fillRect(x, q, w, h - 12); this.text(t, x + 14, q + h * .36, 23, C.ink, 600, w - 28); this.text(who, x + 14, q + h * .66, 19, C.dim, 500, w - 28); if (p > 0 && p < 100) { g.fillStyle = C.line; g.fillRect(x + 14, q + h - 28, w - 28, 6); g.fillStyle = col; g.fillRect(x + 14, q + h - 28, (w - 28) * p / 100, 6); } }); }); }
}
