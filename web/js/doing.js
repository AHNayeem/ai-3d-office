// What somebody is doing at this moment, why somebody cannot come now, and the orders to stop, to go on and to come later.
import { ROOMS, roomAt, seats } from './plan.js';
const hm = m => m == null ? '' : `${Math.floor(m / 60) % 12 || 12}:${String(Math.floor(m % 60)).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`, join = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '';

export const DOING = {
  // In words: "cleaning the Lounge", "working on ...". Without the name.
  doing(id) {
    const s = this.sim, p = s.person(id), a = this.view?.actors?.get(id), act = s.act[id] || 'off'; if (!p) return ''; const t = s.active(id), z = s.life.doing(id)?.k, place = q => { const r = q && (ROOMS.find(o => o.id === q) || roomAt(q.x, q.z, q.f || 0)); return r ? r.en || this.roomName(r.id) : 'the corridor'; };
    if (act === 'off') return this.away(id); if (this.view?.drilling) return 'outside at the assembly point, because of the drill';
    if (a?.visit === 2) { const r = a.calledTo && this.roomName(a.calledTo); return a.walk ? `on the way to ${r || 'the room'}` : `waiting in ${r || 'the room'}, as you asked`; }
    if (p.svc === 'clean') { const g = a?.goal, at = g && { x: g.m.position.x, z: g.m.position.z, f: g.f }; if (g) return a.busy > 0 ? `cleaning the floor in ${place(at)}` : `on the way to ${place(at)} to clean the floor there`; return s.dev.get('vac:' + id, 'auto') === 'dock' ? 'standing at the dock, waiting until you let it clean again' : 'at the dock, ready: the floors are clean at the moment'; }
    if (p.svc === 'serve') { const l = [a?.to, ...(a?.job || [])].filter(Boolean).map(q => this.name(q.who || q)).filter(n => n !== '?'); if (a?.job) return l.length ? `bringing drinks to ${join(l.slice(0, 4))}` : 'getting the drinks ready'; return 'at the coffee shop, ready for the next order'; }
    if (act === 'pray') return 'at prayer'; if (act === 'break') return 'on a break'; if (act === 'meet') { const m = s.meets.find(q => s.min >= q[0] && s.min < q[1] && q[2].includes(id)); return `in a meeting${m ? `, "${s.notes.title(m[3])}", until ${hm(m[1])}` : ''}`; }
    if (z === 'gossip') return 'chatting with a colleague'; if (z === 'walk') return 'taking a short walk'; if (z === 'idle' && !t) return 'free at the moment';
    if (t) return `working on "${t.title}", ${Math.round(t.prog)}% done${z === 'idle' ? ', with a short pause right now' : ''}`;
    if (p.svc) return (p.duty || p.role || 'on duty').replace(/\.$/, '').replace(/^([A-Z])(?=[a-z])/, c => c.toLowerCase()).replace(/^/, 'on duty: '); const h = s.tasks.find(q => q.who === id && q.hold && q.status !== 'done'); return h ? `free, "${h.title}" is on hold` : 'free, with no open task';
  },
  // Why somebody is not in the office.
  away(id) { const s = this.sim, a = s.day.att[id], n = s.person(id); if (s.closed) return 'off today, the office is closed'; if (s.plans[id]?.leave) return 'on leave today'; if (a?.out) return `gone for the day, left at ${hm(a.out)}`; if (n?.kind === 'robot') return s.min < s.org.open ? 'switched off until the office opens' : 'switched off, the office day is over'; return s.min < s.org.open ? 'not here yet, the office is not open' : s.min >= s.org.close ? 'gone for the day' : 'not in the office today'; },
  // One sentence about a person, for a question without an AI.
  tells(id) {
    const s = this.sim, p = s.person(id), a = s.day.att[id], off = (s.act[id] || 'off') === 'off', n = s.day.done[id] || 0; const w = this.doing(id), x = p.svc === 'clean' ? ` ${s.day.cleaned} spots were cleaned today.` : p.svc === 'serve' ? ` ${s.day.served} cups were served today.` : n ? ` ${n} task${n > 1 ? 's' : ''} finished today.` : '';
    return `${p.name} is ${w}.${!off && p.kind === 'human' && a ? ` In since ${hm(a.in)}.` : ''}${x}`;
  },
  // {text, later}: later is true when it is over in a short while, so the order can wait for it.
  why(id) {
    const a = this.view?.actors?.get(id), act = this.sim.act[id] || 'off', p = this.sim.person(id); if (act === 'off' && !this.view?.staged || !a?.on && !a?.coming) return { text: `is ${this.away(id)}` }; if (this.view.drilling) return { text: 'is outside at the assembly point, because of the drill' }; if (p?.svc === 'note') return { text: 'writes the notes of the meetings and stays there' };
    if (act === 'pray') return { text: 'is at prayer', later: 1 }; if (a.coming) return { text: 'is just arriving', later: 1 }; if (a.lead) return { text: 'is being walked around by you' }; if (a.ride) return { text: 'is in the lift', later: 1 }; if (a.job) return { text: `is ${this.doing(id)}`, later: 1 }; if ([3, 4, 5, 7].includes(a.visit)) return { text: 'is with a visitor', later: 1 }; return { text: `is ${this.doing(id)}`, later: 1 };
  },
  do_call(a) {
    const room = this.room(a.room || 'ceo') || 'ceo', ids = this.who(a.who).filter(i => i !== 'ceo'), out = []; if (!ids.length) return { ok: false, en: 'Who should come?', bn: '' };
    const V = this.view, went = V.summon(ids.slice(0, 24), room), R = this.roomName(room); if (went[0]) this.ui.reply(went[0], ['Coming.', '']); if (went.length) out.push({ ok: true, k: 'goroom:' + room, en: `${join(went.map(i => this.name(i)))} ${went.length > 1 ? 'are' : 'is'} on the way to ${R}.`, bn: '' });
    for (const id of ids.slice(0, 24).filter(i => !went.includes(i))) { const w = this.why(id); if (w.later) V.soon(id, () => { const ok = V.summon([id], room).length > 0; if (ok) { this.ui.reply(id, ['Coming.', '']); this.ui.watch?.({ do: 'call', who: [id], room }, [{ ok: true, k: 'goroom:' + room, en: `${this.name(id)} is on the way to ${R}.`, bn: '' }]); } return ok; }); out.push({ ok: !!w.later, k: (this.sim.act[id] || 'off') === 'off' ? undefined : 'p:' + id, en: `${this.name(id)} ${w.text}${w.later ? ` and comes to ${R} right after that` : ', so cannot come now'}.`, bn: '' }); } return out;
  },
  // Stop: a cleaning robot goes to its dock, a task is put on hold, somebody walking or chatting goes back to the desk.
  do_stop(a) {
    const s = this.sim, V = this.view, ids = this.who(a.who || []).filter(i => i !== 'ceo'); if (!ids.length) return { ok: false, en: 'Who should stop?', bn: '' };
    if (ids.length > 4) { const l = ids.map(id => this.do_stop({ who: [id] })[0]).filter(r => r.ok); return { ok: l.length > 0, k: 'tab:tasks', en: l.length ? `${l.length} have stopped and put their work on hold or gone back to the desk. Say "everybody, go on" to continue.` : 'Nobody is doing anything that could be stopped.', bn: '' }; }
    return ids.slice(0, 12).map(id => {
      const p = s.person(id), n = p.name, act = s.act[id] || 'off', t = s.active(id), z = s.life.doing(id)?.k, k = 'p:' + id, x = V.actors.get(id), was = this.doing(id); V.forget(id); if (act === 'off' && !x?.on) return { ok: false, en: `${n} is ${this.away(id)}, there is nothing to stop.`, bn: '' };
      if (p.svc === 'clean') { V.halt(id); if (s.dev.get('vac:' + id, 'auto') !== 'dock') s.dev.set('vac:' + id, 'dock'); this.ui.reply(id, ['Stopping.', '']); return { ok: true, k, en: `${n} has stopped ${/^clean/.test(was) ? was : 'cleaning'} and drives to the dock. Say "${n}, clean again" to go on.`, bn: '' }; }
      if (p.svc === 'serve' && x?.job) return { ok: false, k, en: `${n} is ${was} and finishes that round first.`, bn: '' };
      if (x?.visit && [1, 2, 6].includes(x.visit) || z === 'gossip' || z === 'walk') { V.halt(id); this.ui.reply(id, ['All right.', '']); return { ok: true, k, en: `${n} stops that and goes back to the desk.`, bn: '' }; }
      if (t && act !== 'off') { t.hold = 1; delete t.first; if (t.status === 'doing') t.status = 'queued'; s.saveTask(t); s.emit('tick', true); const nx = s.active(id); this.ui.reply(id, ['All right, I stop.', '']); return { ok: true, k: 't:' + t.id, en: `${n} has stopped working on "${t.title}" at ${Math.round(t.prog)}%. It is on hold.${nx ? ` Next is "${nx.title}".` : ''}`, bn: '' }; }
      return { ok: false, k, en: `${n} is ${was}. There is nothing to stop.`, bn: '' };
    });
  },
  do_resume(a) {
    const s = this.sim, ids = this.who(a.who || []).filter(i => i !== 'ceo'); if (!ids.length) return { ok: false, en: 'Who should go on?', bn: '' };
    if (ids.length > 4) { const l = ids.map(id => this.do_resume({ who: [id] })[0]).filter(r => r.ok); return { ok: l.length > 0, k: 'tab:tasks', en: l.length ? `${l.length} go on with what was on hold.` : 'Nothing was on hold.', bn: '' }; }
    return ids.slice(0, 12).map(id => {
      const p = s.person(id), n = p.name, k = 'p:' + id, l = s.tasks.filter(t => t.who === id && t.hold && t.status !== 'done'), t = l.at(-1);
      if (p.svc === 'clean') { if (s.dev.get('vac:' + id, 'auto') === 'dock') s.dev.set('vac:' + id, 'auto'); this.view.halt(id); this.ui.reply(id, ['Going on.', '']); return { ok: true, k, en: `${n} cleans again wherever the floor needs it.`, bn: '' }; }
      if (!t) return { ok: false, k, en: `${n} has nothing on hold and is ${this.doing(id)}.`, bn: '' }; for (const q of s.tasks) if (q.who === id) { delete q.first; if (q.status === 'doing') q.status = 'queued'; } delete t.hold; t.first = 1; s.saveTask(t); s.emit('tick', true); this.ui.reply(id, ['Going on with it.', '']); return { ok: true, k: 't:' + t.id, en: `${n} goes on with "${t.title}" from ${Math.round(t.prog)}%.`, bn: '' };
    });
  },
};

// The part of the 3D view that belongs to it.
export const LATER = {
  // A robot on wheels leaves the spot it is cleaning; a tray of drinks is brought first.
  freeCart(id) { const a = this.actors.get(id); if (!a?.on || !a.cart || a.lead || a.ride || a.coming || a.act !== 'work' && !this.staged || this.drilling || a.job && a.who.svc !== 'clean') return null; a.goal = a.job = null; a.busy = 0; a.wait = 0; a.then = null; return a; },
  halt(id) { const a = this.actors.get(id); if (!a?.on || a.lead || a.ride) return; if (a.who.svc === 'clean') { this.freeCart(id); a.visit = null; if (a.seat !== (a.who.dock || a.who.seat) || a.walk) a.go(a.who.dock || a.who.seat); return; } for (const g of this.talks) if (g.l.includes(a)) g.t = g.i = 1e9; a.hold = false; a.out2 = false; a.wait = 0; a.then = null; a.visit ||= 1; a.pose = a.walk ? a.pose : a.pose; this.home2(a); },
  // Tried again every second until it works, for half an hour at most.
  soon(id, f) { this.forget(id); (this.due ||= []).push({ id, f, end: Date.now() + 18e5 }); },
  forget(id) { if (this.due) this.due = this.due.filter(q => q.id !== id); },
  dueNow(dt) { if (!this.due?.length || (this.dueT = (this.dueT || 0) - dt) > 0) return; this.dueT = 1; this.due = this.due.filter(q => { try { return !q.f() && Date.now() < q.end; } catch (e) { console.warn('later', e); return false; } }); },
};
