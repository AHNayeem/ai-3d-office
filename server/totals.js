// Adds up saved days. Percentages are null when there is nothing to count.
const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : null;

export function totals(people) {
  const t = { onTime: 0, late: 0, absent: 0, leave: 0, workedMinutes: 0, overtimeMinutes: 0, tasksDone: 0, tasksDue: 0, tasksOnTime: 0 };
  for (const p of people) {
    if (p.status === 'on_time') t.onTime++; else if (p.status === 'late') t.late++; else if (p.status === 'absent') t.absent++; else if (p.status === 'leave') t.leave++;
    if (p.type === 'employee') t.workedMinutes += p.minutes.work + p.minutes.meeting;
    t.overtimeMinutes += p.overtimeMinutes; t.tasksDone += p.tasksDone; t.tasksDue += p.tasksDue; t.tasksOnTime += p.tasksOnTime;
  }
  const here = t.onTime + t.late;
  // Approved leave is not counted against attendance.
  return { ...t, attendancePercent: pct(here, here + t.absent), onTimePercent: pct(t.onTime, here), deadlinesMetPercent: pct(t.tasksOnTime, t.tasksDue) };
}

export function report(days, { department, person } = {}) {
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const pick = p => (!department || same(p.department, department)) && (!person || p.id === person || same(p.name, person));
  const byDay = [], everyone = [], byPerson = new Map();
  for (const d of days) {
    const people = d.people.filter(pick); everyone.push(...people);
    byDay.push({ date: d.date, origin: d.origin, complete: d.complete, demo: d.demo, ...totals(people) });
    for (const p of people) { const e = byPerson.get(p.id) || { list: [] }; e.last = p; e.list.push(p); byPerson.set(p.id, e); }
  }
  return {
    from: days[0]?.date ?? null, to: days.at(-1)?.date ?? null, days: days.length, demo: days.some(d => d.demo), totals: totals(everyone), byDay,
    byPerson: [...byPerson].map(([id, { last, list }]) => ({ id, name: last.name, type: last.type, role: last.role, department: last.department, ...totals(list) })),
  };
}
