// Safety demonstrations: a fire in the coffee shop and a small smoke on the balcony. A timeline says what happens and when;
// incident3d.js draws the flames, smoke and arrows. Everything here is a simulation: nobody outside the office is called.
export const FIRE = [
  [0, 'spark', ['A pan on the coffee counter catches fire', 'কফি কাউন্টারে একটা প্যানে আগুন ধরল']],
  [4, 'detect', ['The smoke detector sees it, the alarm starts', 'স্মোক ডিটেক্টর ধরল, অ্যালার্ম শুরু']],
  [6, 'doors', ['Pahara opens every door', 'পাহারা সব দরজা খুলে দিল']],
  [8, 'power', ['Urja cuts the power in the coffee shop', 'ঊর্জা কফি শপের বিদ্যুৎ বন্ধ করল']],
  [10, 'air', ['Shitol stops the AC, so that the smoke does not spread', 'শীতল এসি বন্ধ করল, ধোঁয়া যেন না ছড়ায়']],
  [12, 'out', ['Green arrows show the way out, everybody leaves', 'সবুজ তীর বের হওয়ার পথ দেখাচ্ছে, সবাই বের হচ্ছেন']],
  [16, 'tell', ['Dak sends a message to every phone (demo)', 'ডাক সবার ফোনে মেসেজ দিল (ডেমো)']],
  [20, 'call', ['The fire service is told the address and the room (demo)', 'ফায়ার সার্ভিসকে ঠিকানা ও রুম জানানো হলো (ডেমো)']],
  [30, 'water', ['The sprinkler over the counter opens', 'কাউন্টারের ওপরের স্প্রিংকলার চালু']],
  [48, 'dead', ['The fire is out', 'আগুন নিভে গেছে']],
];
export const SMOKE = [
  [0, 'spark', ['Smoke rises from the bin on the balcony', 'বারান্দার ডাস্টবিন থেকে ধোঁয়া উঠছে']],
  [3, 'detect', ['The detector sees the smoke', 'ডিটেক্টর ধোঁয়া ধরল']],
  [5, 'shut', ['Shitol closes the fresh air inlet on that side', 'শীতল ওই পাশের বাতাস ঢোকার পথ বন্ধ করল']],
  [6, 'send', ['The nearest colleague is asked to help', 'কাছের একজন সহকর্মীকে জানানো হলো']],
];
export const LATER = { spray: ['uses the extinguisher', 'এক্সটিংগুইশার চালাচ্ছেন'], clear: ['The smoke is gone, the inlet is open again', 'ধোঁয়া নেই, বাতাসের পথ আবার খোলা'], all: ['Everybody is out and counted', 'সবাই বাইরে, গোনা শেষ'] };

export class Incident extends EventTarget {
  constructor(sim) { super(); this.sim = sim; this.on = null; }
  get history() { return this.sim.fac.d.inc || []; }
  start(kind) {
    if (this.on) return null; if (kind === 'fire' && this.sim.fac.drill && !this.sim.fac.drill.end) this.sim.fac.endDrill();
    this.on = { kind, t: 0, i: 0, steps: [], heat: 0, smoke: 0, at: Math.floor(this.sim.min), date: this.sim.date, by: null, people: null, end: false }; this.step(0); return this.on;
  }
  say(key, w) { const q = this.on; q.steps.push({ key, t: Math.round(q.t), en: w[0], bn: w[1] }); this.dispatchEvent(new CustomEvent('step', { detail: { key, q } })); }
  step(dt) {
    const q = this.on; if (!q || q.end) return; q.t += dt; const L = q.kind === 'fire' ? FIRE : SMOKE; while (q.i < L.length && q.t >= L[q.i][0]) { const [, key, w] = L[q.i++]; this.happen(key); this.say(key, w); } const go = (v, to, k) => v + (to - v) * Math.min(1, dt * k);
    if (q.kind === 'fire') {
      const wet = q.t > 30; q.heat = q.t > 48 ? go(q.heat, 0, 2) : wet ? go(q.heat, .12, .16) : go(q.heat, 1, .09); q.smoke = q.t > 56 ? go(q.smoke, 0, .35) : go(q.smoke, 1, .08); const d = this.sim.fac.drill;
      if (q.ran && d) { q.people = { out: Object.keys(d.in).length, all: d.list.length }; if (!q.safe && d.all != null) { q.safe = d.all; this.say('all', LATER.all); } if (d.end && !q.closed) { q.closed = true; } }
    } else { q.smoke = q.sprayed ? go(q.smoke, 0, .5) : go(q.smoke, 1, .3); if (q.spray) { q.spray -= dt; if (q.spray <= 0) { q.spray = 0; q.sprayed = true; q.clearAt = q.t + 5; } } if (q.clearAt && q.t > q.clearAt && !q.done) { q.done = true; this.say('clear', LATER.clear); this.close(); } }
  }
  happen(key) {
    const q = this.on, s = this.sim; if (q.kind !== 'fire') return; if (key === 'detect') { q.alarm = true; s.dev.set('alarm', true); } if (key === 'out') q.ran = !!s.fac.startDrill();
  }
  // The helper stands beside the bin.
  arrived(name) { const q = this.on; if (!q || q.kind !== 'smoke' || q.sprayed || q.spray) return; q.by = name; q.spray = 5; this.say('spray', [`${name} ${LATER.spray[0]}`, `${name} ${LATER.spray[1]}`]); }
  // All clear: the alarm ends, everybody goes back, and the report is kept.
  close() {
    const q = this.on; if (!q) return null; q.end = true; const s = this.sim, F = s.fac; if (q.alarm && s.dev.alarm) s.dev.set('alarm', false); if (q.ran && F.drill && !F.drill.end) F.endDrill();
    const r = { kind: q.kind, date: q.date, at: q.at, sec: Math.round(q.t), ...(q.people ? { out: q.people.out, all: q.people.all, safe: q.safe ?? null } : {}), ...(q.by ? { by: q.by } : {}) }; F.d.inc = [r, ...(F.d.inc || [])].slice(0, 20); F.save(); this.on = null; this.last = { ...q, report: r }; this.dispatchEvent(new CustomEvent('step', { detail: { key: 'end', q, r } })); return r;
  }
}
