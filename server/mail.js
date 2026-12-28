// What the note taker does while the page is closed: it keeps the minutes of every finished meeting, lets the
// AI write clean notes, and marks them as mailed. The mailing is a demo: no real mail leaves this computer.
const LATE = 180, tidy = v => JSON.parse(JSON.stringify(v)); // minutes after a meeting in which its notes are still finished

export class Mailer {
  constructor({ store, engine, writer }) { Object.assign(this, { store, engine, writer }); }
  async tick(pageOpen) {
    if (pageOpen) return; const s = await this.engine.now(), get = id => this.store.get('meetings', id), put = (id, v) => this.store.put('meetings', id, tidy(v));
    for (const m of s.notes.list().filter(m => m.date === s.date && s.min >= m.end)) {
      const age = s.min - m.end; if (!get(m.id)?.minutes) await put(m.id, { ...m, ...get(m.id), minutes: m.minutes });
      if (!m.notes && this.writer.on && age < LATE && this.tried !== m.id) { this.tried = m.id; try { const lang = 'en', notes = (await this.writer.write(s.notes.prompt(m, lang), {})).trim(); if (notes && !get(m.id)?.notes) await put(m.id, { ...get(m.id), notes, lang }); } catch (e) { console.error('Meeting notes:', e.message); } }
      if (!m.mailed && !get(m.id)?.mailed && age < LATE) await put(m.id, { ...get(m.id), mailed: { date: s.date, at: Math.floor(s.min), to: s.notes.receivers(m) } });
    }
  }
}
