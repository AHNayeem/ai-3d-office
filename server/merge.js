// Several people work in the same office at once, and each page saves whole records. So that nobody wipes out what
// somebody else has just saved, only what a page really changed is put into the record as it is now.
//   was: the record as the page last knew it, now: as the page wants it, cur: as it is saved
const plain = v => !!v && typeof v === 'object' && !Array.isArray(v), str = v => JSON.stringify(v), eq = (a, b) => a === b || str(a) === str(b);
const named = l => l.length > 0 && l.every(v => plain(v) && typeof v.id === 'string') && new Set(l.map(v => v.id)).size === l.length;

export function merge(was, now, cur) {
  if (eq(now, was) || eq(now, cur)) return cur; if (eq(cur, was)) return now;
  if (plain(now) && plain(cur)) {
    const base = plain(was) ? was : {}, out = {};
    for (const k of new Set([...Object.keys(cur), ...Object.keys(now)])) { const v = merge(base[k], now[k], cur[k]); if (v !== undefined) Object.defineProperty(out, k, { value: v, enumerable: true, writable: true, configurable: true }); }
    return out;
  }
  if (Array.isArray(now) && Array.isArray(cur)) {
    const base = Array.isArray(was) ? was : [], all = [base, now, cur].filter(l => l.length);
    if (all.every(named)) { // lists of things with an id: thing by thing
      const at = l => new Map(l.map(v => [v.id, v])), B = at(base), N = at(now), C = at(cur), out = [];
      for (const id of new Set([...N.keys(), ...C.keys()])) { const v = merge(B.get(id), N.get(id), C.get(id)); if (v !== undefined) out.push(v); }
      return out;
    }
    // Other lists: take out what was taken out here, add what was added here.
    const b = new Set(base.map(str)), n = new Set(now.map(str)), c = new Set(cur.map(str)); return [...cur.filter(v => n.has(str(v)) || !b.has(str(v))), ...now.filter(v => !b.has(str(v)) && !c.has(str(v)))];
  }
  return now;
}
