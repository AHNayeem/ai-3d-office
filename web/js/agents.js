// The eight AI agents that run the building. Each has a name and one job; what they write in the log comes from what really happens in the office.
// Knows nothing about 3D: agents3d.js shows them flying to the room they work in.
import { WHY } from './visitors.js';

export const AGENTS = {
  pahara: { name: ['Jasper', 'Jasper'], job: ['Doors and entry', 'দরজা ও প্রবেশ'], does: ['Reads the cards, opens the doors and keeps the locked rooms locked.', 'কার্ড পড়ে, দরজা খোলে, তালা দেওয়া রুম বন্ধ রাখে।'], color: '#ff7a59', home: ['recep', 22, 21], icon: 'M6 11V8a6 6 0 0 1 12 0v3M4.5 11h15v9.5h-15zM12 14.5v2.5' },
  apon: { name: ['Acadia', 'Acadia'], job: ['Welcome and visitors', 'স্বাগত ও ভিজিটর'], does: ['Runs the kiosk, tells the host and makes the pass.', 'কিয়স্ক চালায়, হোস্টকে জানায়, পাস বানায়।'], color: '#ff78b4', home: ['recep', 25.4, 20], icon: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c.6-4 3.3-6 7-6s6.4 2 7 6' },
  jonaki: { name: ['Aurora', 'Aurora'], job: ['Lights', 'লাইট'], does: ['Turns the lights on when somebody comes in and off when the room is empty.', 'কেউ এলে লাইট জ্বালায়, রুম খালি হলে নেভায়।'], color: '#ffc933', home: ['work', 22.9, 8.9], icon: 'M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.5 10.8c.5.4.8 1 .8 1.7h5.4c0-.7.3-1.3.8-1.7A6 6 0 0 0 12 3.5z' },
  shitol: { name: ['Yukon', 'Yukon'], job: ['Air and temperature', 'বাতাস ও তাপমাত্রা'], does: ['Cools the rooms people are in and brings in fresh air.', 'যে রুমে মানুষ আছে সেটা ঠান্ডা রাখে, তাজা বাতাস আনে।'], color: '#4fc3ff', home: ['dev', 4.8, 15], icon: 'M3.5 9H14a2.7 2.7 0 1 0-2.6-3.5M3.5 13h14a2.7 2.7 0 1 1-2.6 3.5M3.5 17h6.5' },
  panji: { name: ['Regina', 'Regina'], job: ['Calendar and rooms', 'ক্যালেন্ডার ও রুম'], does: ['Books the rooms and calls everybody when a meeting starts.', 'রুম বুক করে, মিটিং শুরু হলে সবাইকে ডাকে।'], color: '#a98bff', home: ['ceo', 17.6, 16.8], icon: 'M4.5 6h15v14h-15zM4.5 10.5h15M8.5 3.5V8M15.5 3.5V8' },
  kolom: { name: ['Harper', 'Harper'], job: ['Meeting notes', 'মিটিং নোট'], does: ['Writes down what is said, then decisions and tasks.', 'যা বলা হয় লিখে রাখে, তারপর সিদ্ধান্ত ও কাজ আলাদা করে।'], color: '#48d68f', home: ['meet', 30.6, 1.4], icon: 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM13.5 7.5l3 3' },
  dak: { name: ['Gander', 'Gander'], job: ['Messages', 'মেসেজ'], does: ['Carries notices, notes, tea orders and approvals to the right person.', 'নোটিশ, নোট, চায়ের অর্ডার ও অনুমোদন ঠিক লোকের কাছে পৌঁছায়।'], color: '#5f9dff', home: ['fin', 31, 11.4], icon: 'M4 6h16v12H4zM4 7l8 6 8-6' },
  urja: { name: ['Niagara', 'Niagara'], job: ['Power', 'বিদ্যুৎ'], does: ['Watches what every room uses, the solar panels and the battery.', 'কোন রুমে কত বিদ্যুৎ যাচ্ছে, সোলার ও ব্যাটারি দেখে।'], color: '#b6e33f', home: ['it', 2.6, 2.4], icon: 'M13 3L5.5 13.5H11L10 21l8-11h-5.5z' },
};
export const badge = (k, s = 34) => `<span class="agb" style="--ac:${AGENTS[k].color};width:${s}px;height:${s}px"><svg viewBox="0 0 24 24"><path d="${AGENTS[k].icon}"/></svg></span>`;

export class Agents extends EventTarget {
  constructor(sim) {
    super(); this.sim = sim; this.log = []; this.count = {}; this.was = null; this.n = 0; const S = sim, on = (e, f) => S.addEventListener(e, q => { if (!S.replay) f(q.detail); }), name = i => i === 'ceo' ? S.org.boss.name : S.person(i)?.name || '';
    on('punch', ({ s, way }) => this.add('pahara', 'recep', way === 'in' ? `Opened the door for ${s.name}` : `${s.name} has left, card closed`, way === 'in' ? `${s.name}-এর জন্য দরজা খুলল` : `${s.name} বেরিয়ে গেলেন, কার্ড বন্ধ`));
    on('visit', ({ v, step }) => { const h = S.visitors.hostName(S.visitors.hostOf(v)); if (step === 'desk') { this.add('apon', 'recep', `Checks in ${v.name} at the kiosk: ${WHY[v.why][0].toLowerCase()}`, `কিয়স্কে ${v.name}-কে চেক ইন করছে: ${WHY[v.why][1]}`); this.add('dak', this.home(v.host) || 'recep', `Tells ${h} that ${v.name} is here`, `${h}-কে জানাল, ${v.name} এসেছেন`); } if (step === 'meet') this.add('pahara', this.home(S.visitors.hostOf(v)) || 'lounge', `The pass of ${v.name} opens the way to ${h}`, `${v.name}-এর পাসে ${h}-এর কাছে যাওয়ার দরজা খুলল`); if (step === 'gone') this.add('apon', 'recep', `${v.name} has left, the pass is switched off`, `${v.name} চলে গেছেন, পাস বন্ধ`); });
    on('pass', ({ v, ok }) => this.add('apon', 'recep', ok ? `Made a pass for ${v.name}` : `No pass for ${v.name}, the host said no`, ok ? `${v.name}-এর পাস বানাল` : `${v.name}-এর পাস হয়নি, হোস্ট না বলেছেন`));
    on('tea', o => this.add('dak', o?.room || 'coffee', 'Sends a tea order to the kitchen', 'চায়ের অর্ডার কিচেনে পাঠাল')); on('notice', () => this.add('dak', 'recep', 'Reads a notice to the whole office', 'পুরো অফিসে নোটিশ জানাল')); on('review', q => this.add('dak', 'ceo', `Asks the CEO to approve the work of ${name(q.who)}`, `${name(q.who)}-এর কাজ অনুমোদনের জন্য সিইও-কে জানাল`));
    on('minutes', q => { const m = S.hr.meetings(S.date).find(m => m.id === q.id), r = m?.room || 'meet'; this.add('kolom', r, 'The notes are ready: points, decisions and tasks', 'নোট তৈরি: পয়েন্ট, সিদ্ধান্ত ও কাজ'); this.add('dak', r, 'Sends the notes to everybody who was there', 'যারা ছিলেন সবাইকে নোট পাঠাল'); });
    on('buy', q => { if (q.step === 'ceo') this.add('dak', 'ceo', 'Brings a purchase for approval', 'একটা কেনাকাটার অনুমোদন চাইল'); }); on('autofix', q => this.add('dak', q.room, `Calls ${name(q.who)} to a faulty device`, `নষ্ট ডিভাইসের জন্য ${name(q.who)}-কে ডাকল`));
    on('devices', k => { const d = S.dev, i = k?.indexOf(':') ?? -1, a = i < 0 ? k : k.slice(0, i), r = k?.slice(i + 1), v = d.get(k, 'auto'), R = d.room(r); if (k === 'alarm') { if (v === true) this.add('pahara', 'recep', 'Emergency: opened every door', 'জরুরি অবস্থা: সব দরজা খুলে দিল'); return; } if (a === 'door' && R) this.add('pahara', r, `Door of ${R.en}: ${v === 'open' ? 'held open' : v === 'locked' ? 'locked' : 'automatic'}`, `${R.bn}-এর দরজা: ${v === 'open' ? 'খোলা রাখা' : v === 'locked' ? 'তালা দেওয়া' : 'অটোমেটিক'}`); });
    on('tick', () => this.watch()); on('day', () => { this.was = null; this.log = []; this.count = {}; this.earlier(); });
  }
  // What was already done today when the page opens: read from the attendance and the calendar.
  earlier() {
    const s = this.sim, now = Math.floor(s.min), l = [], put = (at, ...a) => { if (at != null && at <= now) l.push([at, a]); }; let first = null;
    for (const [id, r] of Object.entries(s.day.att || {})) { const p = s.person(id); if (!p || p.kind !== 'human') continue; if (r.in != null) { first = Math.min(first ?? 1e9, r.in); put(r.in, 'pahara', 'recep', `Opened the door for ${p.name}`, `${p.name}-এর জন্য দরজা খুলল`); } if (r.out) put(r.out, 'pahara', 'recep', `${p.name} has left, card closed`, `${p.name} বেরিয়ে গেলেন, কার্ড বন্ধ`); }
    if (first != null) { put(first + 1, 'jonaki', 'recep', 'Lights on for the first people', 'প্রথম যারা এলেন তাদের জন্য লাইট জ্বালাল'); put(first + 3, 'shitol', 'recep', 'Starts to cool the rooms people sit in', 'যে রুমে মানুষ বসছেন সেগুলো ঠান্ডা করা শুরু'); }
    for (const q of s.meets || []) { const o = q[3], R = s.dev.room(o.room); if (!R) continue; put(q[0], 'panji', o.room, `The meeting starts in ${R.en}, everybody is called`, `${R.bn}-এ মিটিং শুরু, সবাইকে ডাকা হলো`); put(q[0] + 1, 'kolom', o.room, 'Starts writing the notes', 'নোট লেখা শুরু করল'); if (q[1] <= now) put(q[1], 'dak', o.room, 'Sends the notes to everybody who was there', 'যারা ছিলেন সবাইকে নোট পাঠাল'); }
    l.sort((a, b) => a[0] - b[0]).forEach(([at, a]) => this.add(...a, at));
  }
  home(id) { return id === 'ceo' ? 'ceo' : this.sim.dev.rooms.find(r => r.seats.includes(this.sim.person(id)?.seat))?.id; }
  add(who, room, en, bn, at) { const s = this.sim, l = this.log[0]; if (l && l.en === en && (at ?? s.min) - l.at < 2) return null; const q = { n: ++this.n, who, room: s.dev.room(room) ? room : 'recep', en, bn, at: at ?? s.min }; this.log.unshift(q); if (this.log.length > 160) this.log.length = 160; this.count[who] = (this.count[who] || 0) + 1; if (at == null) this.dispatchEvent(new CustomEvent('do', { detail: q })); return q; }
  // The demonstrations of fire and smoke: these steps are the agents' work too.
  join(inc) { inc.addEventListener('step', e => { const { key, q } = e.detail, w = q.steps.at(-1), [who, room] = q.kind === 'fire' ? { power: ['urja', 'coffee'], air: ['shitol', 'coffee'], tell: ['dak', 'recep'] }[key] || [] : { shut: ['shitol', 'ceo'], send: ['dak', 'ceo'] }[key] || []; if (who) this.add(who, room, w.en, w.bn); }); }
  // Once a minute: what changed in the rooms since the last look.
  watch() {
    const s = this.sim, m = Math.floor(s.min); if (this.at === m && this.was) return; this.at = m; const d = s.dev, now = { m, light: {}, ac: {}, meet: new Set(s.meets.filter(q => m >= q[0] && m < q[1]).map(q => q[3].id)) }, was = this.was; this.was = now; for (const r of d.rooms) { now.light[r.id] = d.lit(r.id); now.ac[r.id] = !!d.of(r.id)?.ac; }
    if (!was || m - was.m > 10 || m < was.m) return; const off = [];
    for (const r of d.rooms) {
      if (now.light[r.id] !== was.light[r.id]) { now.light[r.id] ? this.add('jonaki', r.id, `Lights on in ${r.en}, somebody came in`, `${r.bn}-এ কেউ এসেছেন, লাইট জ্বালাল`) : this.add('jonaki', r.id, `Lights off in ${r.en}, nobody is there`, `${r.bn} খালি, লাইট নেভাল`); if (!now.light[r.id]) off.push(r); }
      if (now.ac[r.id] !== was.ac[r.id]) { const c = Math.round(d.of(r.id).temp); now.ac[r.id] ? this.add('shitol', r.id, `Cools ${r.en}, it is ${c}°C`, `${r.bn} ঠান্ডা করছে, এখন ${c}°সে`) : this.add('shitol', r.id, `AC off in ${r.en}, ${c}°C is fine`, `${r.bn}-এর এসি বন্ধ, ${c}°সে ঠিক আছে`); }
    }
    for (const r of off) this.add('urja', r.id, `${r.en} is asleep and saves power`, `${r.bn} ঘুমিয়ে আছে, বিদ্যুৎ বাঁচছে`);
    for (const q of s.meets) { const o = q[3], R = d.room(o.room); if (!R) continue; if (now.meet.has(o.id) && !was.meet.has(o.id)) { this.add('panji', o.room, `The meeting starts in ${R.en}, everybody is called`, `${R.bn}-এ মিটিং শুরু, সবাইকে ডাকা হলো`); this.add('kolom', o.room, 'Starts writing the notes', 'নোট লেখা শুরু করল'); } if (!now.meet.has(o.id) && was.meet.has(o.id)) this.add('panji', o.room, `${R.en} is free again`, `${R.bn} আবার খালি`); if (Math.abs(q[0] - 10 - m) < .5) this.add('panji', o.room, `10 minutes until the meeting in ${R.en}`, `${R.bn}-এ মিটিংয়ের ১০ মিনিট বাকি`); }
    if (m % 30 === 0) { const w = Math.round(d.now().power * 10) / 10; this.add('urja', 'it', `The office uses ${w} kW now`, `অফিসে এখন ${String(w).replace(/\d/g, c => '০১২৩৪৫৬৭৮৯'[c])} কিলোওয়াট যাচ্ছে`); }
  }
  // One example of every agent's work, for looking at them when little happens.
  show(who) {
    const d = this.sim.dev, full = d.rooms.filter(r => d.lit(r.id)), any = full.length ? full : d.rooms, pick = l => l[Math.floor(Math.random() * l.length)], r = pick(any), P = { pahara: ['Checks the door', 'দরজা ঠিক আছে কি না দেখছে'], apon: ['Looks after the kiosk', 'কিয়স্ক দেখছে'], jonaki: ['Checks who is in the room', 'রুমে কেউ আছে কি না দেখছে'], shitol: [`Measures ${Math.round(d.of(r.id)?.temp ?? 24)}°C`, `তাপমাত্রা মাপল: ${Math.round(d.of(r.id)?.temp ?? 24)}°সে`], panji: ['Looks up the next booking', 'পরের বুকিং দেখছে'], kolom: ['Files the last notes', 'শেষ নোটগুলো গুছিয়ে রাখছে'], dak: ['Collects the messages', 'মেসেজ সংগ্রহ করছে'], urja: ['Reads the meter', 'মিটার দেখছে'] }[who], room = who === 'apon' ? 'recep' : who === 'kolom' ? 'meet' : r.id;
    return { n: ++this.n, who, room, en: P[0], bn: P[1], at: this.sim.min, look: true };
  }
}
