// The note taker. It follows every meeting, writes down who is there and where each person's work stands, and
// leaves the minutes with the meeting. Nobody really speaks in the 3D office: what a person "says" is taken from their
// tasks. Real words come from the owner, typed or spoken into the meeting. Knows nothing about 3D.
const two = n => String(n).padStart(2, '0'), digits = s => String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const at = (m, b) => { const h = Math.floor(m / 60), s = `${h % 12 || 12}:${two(m % 60)}`; return b ? digits(s) : `${s} ${h < 12 ? 'AM' : 'PM'}`; };
const T = [['Software team meeting', 'সফটওয়্যার টিম মিটিং'], ['Office team meeting', 'অফিস টিম মিটিং']];
export const isMail = v => /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"().]{2,}$/.test(v || '') && v.length < 200;

export class Notes {
  constructor(sim) { this.sim = sim; this.log = {}; }
  title(m, b) { return m.title || T[m.team]?.[b ? 1 : 0] || (b ? 'মিটিং' : 'Meeting'); }
  name(id) { return id === 'ceo' ? this.sim.org.boss.name : this.sim.person(id)?.name || '?'; }
  mail(id) { const v = id === 'ceo' ? this.sim.org.boss.email : this.sim.person(id)?.email; return isMail(v) ? v : ''; }
  // Everything the note taker has for a meeting: the saved minutes, or what it has written so far.
  of(m) { return m.minutes || this.log[m.id]?.minutes || null; }
  live(id) { return this.log[id]?.lines || []; }

  // Called for every minute of the day, also while a day is being replayed.
  minute(min) {
    for (const [a, z, people, m] of this.sim.meets) {
      if (min < a || min > z + 1) continue; const L = this.log[m.id] ||= { here: new Set(), lines: [], said: new Set() }, here = people.filter(id => id === 'ceo' || this.sim.act[id] === 'meet');
      if (min >= z) { if (!L.minutes) L.minutes = this.close(m, L, z); continue; } for (const id of here) L.here.add(id);
      const add = (w, en, bn) => { const l = { m: min, w, en, bn }; L.lines.push(l); if (!this.sim.replay) this.sim.emit('said', { id: m.id, room: m.room, line: l }); }, n = people.length, step = Math.min(2, Math.max(1, (z - a - 4) / Math.max(1, n))); // everybody reports early, so that a short meeting has full notes too
      if (!L.on) { L.on = true; const about = m.agenda ? [`Subject: ${this.title(m)}. ${m.agenda}`, `বিষয়: ${this.title(m, 1)}। ${m.agenda}`] : [`Subject: ${this.title(m)}. Everybody says where their work stands.`, `বিষয়: ${this.title(m, 1)}। সবাই নিজের কাজের অবস্থা জানাবেন।`]; add('note', ...about); }
      people.forEach((id, i) => { if (id === 'ceo' || L.said.has(id) || min < a + 1 + i * step || !here.includes(id)) return; L.said.add(id); add(id, ...this.speak(id)); });
    }
  }
  late(t) { const s = this.sim; return !!t.dueOn && t.due != null && (t.dueOn < s.date || (t.dueOn === s.date && t.due <= s.now)); }
  // Where the work of one person stands, in their own words.
  speak(id) {
    const s = this.sim, l = s.tasks.filter(t => t.who === id), done = l.filter(t => (t.status === 'done' && t.doneOn === s.date) || t.status === 'review'), now = s.active(id), next = l.find(t => t !== now && t.status === 'queued'), n = t => t.title, b = t => t.titleBn || t.title, en = [], bn = [];
    if (done.length) { const d = done.slice(-2); en.push(`I finished ${d.map(t => `"${n(t)}"`).join(' and ')}.`); bn.push(`${d.map(t => `“${b(t)}”`).join(' আর ')} শেষ করেছি।`); }
    if (now) { const p = Math.round(now.prog), late = this.late(now), due = now.dueOn === s.date && now.due != null; en.push(`I am on "${n(now)}", ${p}% done${late ? ', and it is past its deadline' : due ? `, due at ${at(now.due)}` : ''}.`); bn.push(`এখন করছি “${b(now)}”, ${digits(p)}% হয়েছে${late ? ', তবে ডেডলাইন পার হয়ে গেছে' : due ? `, ডেডলাইন ${at(now.due, 1)}` : ''}।`); }
    if (next) { en.push(`Next is "${n(next)}".`); bn.push(`এরপর “${b(next)}”।`); } if (!en.length) { en.push('I have no open task now.'); bn.push('এখন হাতে কোনো কাজ নেই।'); } return [en.join(' '), bn.join(' ')];
  }
  // The meeting that is running now; one with the CEO first.
  running() { const s = this.sim, l = s.hr.meetings(s.date).filter(m => s.min >= m.start && s.min < m.end && !m.minutes); return l.find(m => m.people.includes('ceo')) || l[0] || null; }
  // The notes so far, without ending the meeting.
  draft(m) { const L = this.log[m.id]; return this.of(m) || (L ? this.close(m, { ...L, lines: [...L.lines], said: new Set(L.said) }, Math.floor(this.sim.min)) : null); }
  // Ends a running meeting at once. Its notes are complete from that moment.
  end(id) {
    const s = this.sim, m = s.hr.meeting(id), now = Math.floor(s.min); if (!m || m.date !== s.date || now < m.start || now >= m.end) return null; const L = this.log[id] ||= { here: new Set(m.people.filter(w => w === 'ceo' || s.act[w] === 'meet')), lines: [], said: new Set() };
    const end = Math.max(m.start + 1, now); L.minutes = this.close({ ...m, end }, L, now); s.hr.edit(id, { end }); s.remeet(); this.keep(); return s.hr.meeting(id);
  }
  // Something the CEO says in a running meeting.
  say(id, text) { const s = this.sim, m = s.hr.meeting(id), l = { m: Math.floor(s.min), w: 'ceo', en: text, bn: text }; (this.log[id] ||= { here: new Set(['ceo']), lines: [], said: new Set() }).lines.push(l); s.hr.edit(id, { points: [m.points, text].filter(Boolean).join('\n').slice(0, 6000) }); s.emit('points', { id }); s.emit('said', { id, room: m.room, line: l }); }
  close(m, L, z) {
    for (const id of m.people) if (id !== 'ceo' && L.here.has(id) && !L.said.has(id)) { L.said.add(id); const [en, bn] = this.speak(id); L.lines.push({ m: z, w: id, en, bn }); }
    const s = this.sim, here = m.people.filter(id => L.here.has(id)), todo = here.filter(id => id !== 'ceo').flatMap(id => { const now = s.active(id), l = s.tasks.filter(t => t.who === id && t.status !== 'done' && t.status !== 'review').sort((a, b) => (b === now) - (a === now)).slice(0, 2); return l.map(t => ({ w: id, en: t.title, bn: t.titleBn || t.title, ...(t.dueOn && t.due != null ? { on: t.dueOn, due: t.due } : {}), late: this.late(t) })); });
    return { at: z, here, away: m.people.filter(id => !L.here.has(id)), names: Object.fromEntries(m.people.map(id => [id, this.name(id)])), lines: L.lines.map(l => ({ ...l })), todo };
  }
  // Saves the minutes of every meeting that has ended, once.
  keep() { const s = this.sim; if (!s.db || s.lead === false) return; for (const [id, L] of Object.entries(this.log)) if (L.minutes && !s.hr.meets[id]?.minutes) { s.hr.edit(id, { minutes: L.minutes }); s.emit('minutes', { id, fresh: s.min - L.minutes.at < 20 }); } }
  // Meetings with minutes, newest first.
  list() { const s = this.sim, l = Object.values(s.hr.meets).filter(m => m.minutes && !m.off), own = new Set(l.map(m => m.id)); for (const [id, L] of Object.entries(this.log)) if (L.minutes && !own.has(id)) { const m = s.hr.meeting(id); if (m && !m.off) l.push({ ...m, minutes: L.minutes }); } return l.sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start); }

  // What an AI is asked, to turn the minutes into good notes.
  prompt(m, lang) {
    const M = this.of(m), n = id => M?.names[id] || this.name(id); return `You are the note taker of ${this.sim.org.company}. Write clear, well ordered notes of this office meeting. Use only what is written below: never add decisions, names, dates or numbers that are not in it, and leave out a part that has nothing. The reports come from the task list of the office, the points were typed or spoken by the CEO; where they differ, the CEO's points count.
Order: a two-line summary; "Decisions" (only from the CEO's points); "Progress" with one short line per person; "To do" with who, what and by when; "Needs attention" for work past its deadline. Write in ${lang === 'bn' ? 'Bangla script' : 'plain English'}. Plain text with short lines, no Markdown symbols, at most 260 words.

Meeting: ${this.title(m)}\nDate: ${m.date}, ${at(m.start)} to ${at(m.end)}\nPresent: ${(M?.here || m.people).map(n).join(', ')}${M?.away.length ? `\nInvited but not there: ${M.away.map(n).join(', ')}` : ''}\nAgenda: ${m.agenda || 'none'}

REPORTS\n${(M?.lines || this.live(m.id)).filter(l => l.w !== 'note' && l.w !== 'ceo').map(l => `${n(l.w)}: ${l.en}`).join('\n') || 'none'}

OPEN TASKS\n${M?.todo.map(q => `${n(q.w)}: ${q.en}${q.on ? `, due ${q.on} ${at(q.due)}` : ''}${q.late ? ', PAST ITS DEADLINE' : ''}`).join('\n') || 'none'}

POINTS OF THE CEO\n${m.points || 'none'}`;
  }
  // The notes as plain text, for copying and mailing.
  text(m, lang) {
    const M = this.draft(m), b = lang === 'bn', n = id => M?.names[id] || this.name(id), o = [this.title(m, b), `${m.date}, ${at(m.start, b)} – ${at(m.end, b)}`, '']; const part = (en, bn, l) => { if (l.length) o.push(b ? bn : en, ...l, ''); };
    if (m.notes) o.push(m.notes, ''); if (!M) return o.join('\n').trim(); part('Present', 'উপস্থিত', [M.here.map(n).join(', ') || '–']); part('Not there', 'ছিলেন না', M.away.length ? [M.away.map(n).join(', ')] : []); part('Points of the CEO', 'সিইও-র কথা', m.points ? [m.points] : []);
    if (!m.notes) { part('Where the work stands', 'কার কাজ কোথায়', M.lines.filter(l => l.w !== 'note' && l.w !== 'ceo').map(l => `- ${n(l.w)}: ${b ? l.bn : l.en}`)); part('To do', 'করণীয়', M.todo.map(q => `- ${n(q.w)}: ${b ? q.bn : q.en}${q.on ? ` (${q.on === m.date ? '' : q.on + ' '}${at(q.due, b)})` : ''}${q.late ? b ? ', ডেডলাইন পার' : ', past the deadline' : ''}`)); }
    o.push(b ? `নোট নিয়েছে: নোটা, এআই নোট টেকার, ${this.sim.org.company}` : `Notes taken by Nota, AI note taker, ${this.sim.org.company}`); return o.join('\n').trim();
  }
  subject(m, lang) { return `${lang === 'bn' ? 'মিটিং নোট' : 'Meeting notes'}: ${this.title(m, lang === 'bn')}, ${m.date}`; }
  // Addresses for the mail demo. ".example" belongs to nobody, so these can never reach a real person.
  demo(name) { return `${String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'office'}@${this.sim.org.company.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 40) || 'office'}.example`; }
  address(id) { return this.mail(id) || this.demo(id === 'ceo' ? 'ceo' : this.name(id)); }
  // Who gets the mail: the people who were there, and always the CEO.
  receivers(m) { const l = (this.draft(m)?.here || []).filter(id => this.sim.person(id)?.kind === 'human'); return ['ceo', ...l].map(id => ({ id, name: this.name(id), mail: this.address(id) })); }
}
