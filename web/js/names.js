import { ITEMS, STOCKP } from './buy.js';
// The sample people got Canadian names on 29 December 2026. Records saved before that still carry the old ones; they are read with the new names.
// Names that somebody typed in themselves are not in this list and stay as they are.
export const RENAMED = {
  h1: ['Farhan Kabir', 'Joshua Morrison'], h3: ['Tanvir Alam', 'Lucas Bergeron'], h9: ['Rafi Ahmed', 'Ryan Campbell'], h10: ['Arif Mahmud', 'Adam Fraser'], h11: ['Tania Islam', 'Megan Sinclair'], h2: ['Nusrat Jahan', 'Amelie Girard'],
  h12: ['Habib Chowdhury', 'Edward MacKenzie'], h4: ['Sadia Rahman', 'Sarah Bennett'], h5: ['Rakib Hasan', 'Jacob Murray'], h8: ['Ayesha Siddika', 'Madison Bouchard'], h13: ['Shuvo Das', 'Nathan Doyle'], h6: ['Mehnaz Akter', 'Hannah Sutherland'], h7: ['Imran Hossain', 'Julian Fortin'],
  h14: ['Sohel Rana', 'Derek Hughes'], h15: ['Nadia Karim', 'Natalie Pelletier'], h16: ['Anik Dey', 'Tyler Boudreau'], h17: ['Mahbub Alam', 'Gregory Fletcher'], h18: ['Sharmin Sultana', 'Audrey Lavoie'], h19: ['Ratan Saha', 'Simon Leblanc'],
  s1: ['Jamal Uddin', 'Dylan Thompson'], s2: ['Rina Begum', 'Ruth Donnelly'], s3: ['Farzana Haque', 'Daniel Carter'], s4: ['Priya Saha', 'Emily Brooks'], s5: ['Abdul Halim', 'Victor Burke'], s6: ['Selim Mia', 'George Gallagher'], r2: ['Lipi', 'Juniper'],
  v1: ['Emily Carter', 'Abigail Foster'], v2: ['Kamrul Hasan', 'Mason Clarke'], v3: ['Noah Singh', 'Noah Walker'], v4: ['Farhana Akter', 'Grace Mitchell'], v5: ['Mizanur Rahman', 'Peter Lambert'],
};
const map = new Map(Object.values(RENAMED)), full = new RegExp(`\\b(${[...map.keys()].join('|')})\\b`, 'g');
const firsts = new Map(Object.entries(RENAMED).filter(([id]) => id[0] !== 'v').map(([, [a, b]]) => [a.split(' ')[0], b.split(' ')[0]])), first = new RegExp(`\\b(${[...firsts.keys()].join('|')})\\b`, 'g');
const text = s => s.replace(full, q => map.get(q));
export function renamed(v, k = '') {
  if (typeof v === 'string') { const s = text(v); return k === 'brief' ? s.replace(first, q => firsts.get(q)) : s; }
  if (Array.isArray(v)) return v.map(q => renamed(q, k));
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(Object.entries(v).map(([q, w]) => [q, renamed(w, q)]));
  return v;
}
// What the office itself wrote before 29 December 2026 has the amounts with the old sign. The words of the person (me) stay as they were typed.
const sum = s => s.replace(/\bTk (-?)(\d[\d,]*)/g, (q, m, n) => m + '$' + Number(n.replace(/,/g, '')).toLocaleString('en-US')).replace(/\bthousand Tk\b/g, '$ thousand').replace(/(\d) taka\b/g, '$1 dollars');
export function dollars(v) {
  if (typeof v === 'string') return sum(v); if (Array.isArray(v)) return v.map(dollars);
  return v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype && !v.me ? Object.fromEntries(Object.entries(v).map(([q, w]) => [q, dollars(w)])) : v;
}
// The figures that came with the app before 29 December 2026 were sized for another currency. A saved figure that is still exactly one of those is
// replaced by the one the app comes with now; a figure somebody typed is kept. Documents written since then carry the mark cad and are left alone.
const PAY = {h1: 95000, h3: 85000, h9: 60000, h10: 70000, h11: 45000, h2: 50000, h12: 90000, h4: 42000, h5: 35000, h8: 65000, h13: 48000, h6: 45000, h7: 52000, h14: 48000, h15: 38000, h16: 30000, h17: 62000, h18: 42000, h19: 40000, h20: 130000, h21: 40000, h22: 58000, h23: 38000, h24: 75000, h25: 46000, h26: 40000, h27: 88000, h28: 44000, s1: 16000, s2: 22000, s3: 26000, s4: 25000, s5: 18000, s6: 18000}, ITEM = {chair: 8500, desk: 14500, sofa: 38000, cabinet: 12500, shelf: 9500, board: 4200, laptop: 78000, monitor: 17500, keyboard: 1900, printer: 24500, projector: 52000, headset: 2600, router: 6800, camera: 7200, phone: 3400, ac: 68000, tablet: 32000, ups: 9800, cartridge: 3200, cable: 650, bulb: 480, battery: 720, pens: 360, notebook: 950, files: 780, firstaid: 1850, cups: 1400, plant: 1200, fan: 3900, fridge: 46000, oven: 15500};
const STOCK0 = [2.5, 8, 90, 140, 60, 450, 60, 120], KEYS = ['tea', 'coffee', 'milk', 'sugar', 'water', 'paper', 'tissue', 'soap'], BUDGET = { pay: 1400000, rent: 180000, ads: 100000, soft: 65000, buy: 500000, power: 42000, net: 15000, travel: 30000, tax: 45000, other: 40000 };
function resized(id, d) {
  if (PAY[id] && d.pay === PAY[id]) { const { pay, ...o } = d; d = o; }
  if (d.cad) return d; d = { ...d };
  if (id === 'pay' && d.pay) d.pay = Object.fromEntries(Object.entries(d.pay).filter(([k, v]) => v !== PAY[k]));
  if (id === 'wages' && d.pay) d.pay = Object.fromEntries(Object.entries(d.pay).map(([k, { total, ...q }]) => [k, q.cad ? { ...q, total } : q]));
  if (id === 'biz') { if (d.open === 2650000) delete d.open; if (d.budget) d.budget = Object.fromEntries(Object.entries(d.budget).filter(([k, v]) => v !== BUDGET[k])); }
  if (id === 'solar') { if (d.buy === 12) delete d.buy; if (d.sell === 8) delete d.sell; }
  if (id === 'buy') { if (d.budget === 500000) delete d.budget; if (d.list) d.list = Object.fromEntries(Object.entries(d.list).map(([k, q]) => {
    const i = q.std ? KEYS.findIndex((n, j) => k.startsWith('s' + n) && q.price === STOCK0[j]) : -1, was = ITEM[q.item], price = i >= 0 ? STOCKP[KEYS[i]] : was && q.price === was ? ITEMS[q.item][2] : q.src === 'fix' && q.price === 2800 ? 60 : q.src === 'fix' && q.price === 4600 ? 140 : q.guess && q.price === 2500 ? 120 : q.price; return [k, { ...q, price }]; })); }
  return d;
}
export const saved = (id, d) => { d = renamed(d); if (d && typeof d === 'object') d = resized(id, d); return d && (d.msgs || id === 'commands' || id === 'auto') ? dollars(d) : d?.brief ? { ...d, brief: dollars(d.brief) } : d; };
