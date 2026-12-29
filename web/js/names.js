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
