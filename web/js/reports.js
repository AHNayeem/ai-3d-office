// One office day in a fixed, documented form. The dashboard, the downloads and the connection to other apps all read this.
import { total } from './sim.js';
import { demoSource as src, isOff } from './data.js';
import { addDays } from './hr.js';

export const FORMAT = 'ascent-office/day@1';
export const hm = m => m == null ? null : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// Where a day comes from: recorded to the end, recorded only in part (the page was closed), or sample.
export function origin(sim, date) { const v = sim.saved[date]; return date === sim.date ? 'partial' : !v?.rt ? 'sample' : v.until !== undefined && v.until < (v.end ?? sim.org.close) ? 'partial' : 'recorded'; }

// Everybody who belonged to the office that day, with name, role and department as they were then.
function roster(sim, d) {
  const o = sim.org, dep = id => o.dept(id), now = s => ({ id: s.id, name: s.name, role: s.role, dept: s.dept, department: dep(s.dept)?.en || '', kind: s.kind }), m = new Map();
  for (const s of sim.staff) if (!(s.from && d.date < s.from) && (!d.people || d.people[s.id] || d.att[s.id])) m.set(s.id, now(s));
  for (const [id, p] of Object.entries(d.people || {})) m.set(id, { id, ...p });
  for (const id of Object.keys(d.att)) if (!m.has(id)) m.set(id, { id, name: d.names?.[id] || id, role: '', dept: '', department: '', kind: id[0] === 'r' ? 'robot' : 'human' });
  return [...m.values()];
}

export function dayReport(sim, d) {
  const o = sim.org, today = d.date === sim.date, x = today ? { ...d, ...sim.results() } : d, lim = d.late ?? o.late, early = today && sim.min < o.open + 60;
  const log = sim.life.day(d), people = roster(sim, x).map(s => {
    const a = x.att[s.id], bot = s.kind === 'robot', l = a || bot ? null : sim.hr.leaveOn(s.id, d.date), min = k => Math.round(total(a, k)), L = sim.life.sum(log[s.id]);
    return { id: s.id, name: s.name, type: bot ? 'robot' : 'employee', role: s.role || '', department: s.department || '', dept: s.dept, status: bot ? 'robot' : a ? a.in > lim ? 'late' : 'on_time' : l ? 'leave' : early ? 'not_arrived' : 'absent', leaveType: l?.type || null, in: a?.in ?? null, out: a?.out ?? null,
      minutes: { work: Math.round(L.work), meeting: min('meet'), break: min('break'), prayer: min('pray'), idle: Math.round(L.idle), walking: Math.round(L.walk), chatting: Math.round(L.gossip) }, overtimeMinutes: bot || !a ? 0 : Math.round(sim.hr.worked(s.id, x)), tasksDone: x.done?.[s.id] || 0, tasksDue: x.due?.[s.id] || 0, tasksOnTime: x.hit?.[s.id] || 0, doneTasks: (x.did?.[s.id] || []).map(q => q.t) };
  });
  const names = new Map(people.map(p => [p.id, p.name]));
  return { date: d.date, origin: origin(sim, d.date), today, late: lim, people, overdue: (x.stuck || []).map(q => ({ personId: q.who, name: names.get(q.who) || q.who, task: q.t, due: `${q.on} ${hm(q.due)}` })), briefing: x.brief || sim.saved[d.date]?.brief || null };
}

// The form other apps receive. Pay is never part of it.
export function outgoing(sim, date) {
  const v = date === sim.date ? sim.record() : sim.saved[date]; if (!v?.rt || !Object.keys(v.att).length) return null; const r = dayReport(sim, v), o = sim.org, done = date === sim.date ? sim.over : r.origin === 'recorded';
  return { format: FORMAT, date, demo: !!src.demo, origin: done ? 'recorded' : 'partial', complete: done, office: { name: o.company, timezone: src.zone, open: hm(o.open), close: hm(o.close), lateAfter: hm(r.late) }, people: r.people.map(({ dept, ...p }) => ({ ...p, in: hm(p.in), out: hm(p.out) })), overdue: r.overdue, briefing: r.briefing };
}
export const recordedDates = sim => [...new Set([...Object.keys(sim.saved).filter(d => sim.saved[d].rt && d < sim.date), ...(Object.keys(sim.day.att).length ? [sim.date] : [])])].sort();

// Days from one date to another, oldest first: saved ones, and sample days where nothing was recorded.
export function range(sim, from, to) {
  let n = 0; for (let k = addDays(sim.date, -1); k >= from; k = addDays(k, -1)) if (!isOff(k, sim.org.hours)) n++; const m = new Map(); if (n) for (const d of sim.past(n)) if (d.date >= from && d.date <= to) m.set(d.date, d);
  for (const [k, v] of Object.entries(sim.saved)) if (v.rt && k >= from && k <= to && k < sim.date && !m.has(k) && Object.keys(v.att).length) m.set(k, v); if (sim.date >= from && sim.date <= to && Object.keys(sim.day.att).length) m.set(sim.date, sim.day);
  return [...m.values()].sort((a, b) => a.date < b.date ? -1 : 1).map(d => dayReport(sim, d));
}

const pct = (a, b) => b ? a / b * 100 : null;
export function sum(rows) {
  const t = { on_time: 0, late: 0, absent: 0, leave: 0, done: 0, due: 0, hit: 0, ot: 0, mins: 0, full: 0, work: 0, meeting: 0, break: 0, prayer: 0, idle: 0, walking: 0, chatting: 0 };
  for (const p of rows) { if (p.status in t) t[p.status]++; t.done += p.tasksDone; t.due += p.tasksDue; t.hit += p.tasksOnTime; t.ot += p.overtimeMinutes; if (p.type === 'employee') { for (const k of ['work', 'meeting', 'break', 'prayer', 'idle', 'walking', 'chatting']) t[k] += p.minutes[k]; if (p.out !== null) { t.full++; t.mins += p.minutes.work + p.minutes.meeting; } } }
  const here = t.on_time + t.late; return { ...t, here, att: pct(here, here + t.absent), punct: pct(t.on_time, here), dead: pct(t.hit, t.due), hours: t.full ? t.mins / t.full : null };
}
