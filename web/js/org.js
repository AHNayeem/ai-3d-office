// Company setup: office hours, floors, departments and employees. Everything here can be changed from the Manage panel and is saved.
import { demoSource as src } from './data.js';
import { slotsOf } from './plan.js';

export const MAX_FLOORS = 6;
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fail = code => { throw Object.assign(new Error(code), { code }); };

// Records from before the religion was kept: a demo person keeps theirs. For anybody else it is known only when they took the prayer break, never guessed from a name.
const faith = (s, d) => d.faith !== undefined || s.kind !== 'human' ? {} : s && d.name === s.name ? { faith: s.faith, pray: true } : { faith: d.pray ? 'islam' : '' };
export class Org extends EventTarget {
  constructor() {
    super(); this.co = { name: src.company }; this.hours = { ...src.hours }; this.floors = structuredClone(src.floors); this.depts = structuredClone(src.depts); this.staff = structuredClone(src.staff); this.boss = { ...src.boss }; this.saveTo = null; this.gone = new Set(); this.allocate();
  }
  /* office hours, minutes from midnight */
  get open() { return this.hours.open; } get close() { return this.hours.close; } get late() { return this.hours.open + this.hours.grace; }
  get start() { return this.hours.open - 35; } get end() { return this.hours.close + 60; }
  get company() { return this.co.name; }
  dept(id) { return this.depts.find(d => d.id === id); } level(fid) { return Math.max(0, this.floors.findIndex(f => f.id === fid)); }
  // The department that buys for the office: the sample one, or the one made here under that name.
  get cpd() { return this.depts.find(d => d.id === 'cpd') || this.depts.find(d => /\bcpd\b|procure|purchas|সিপিডি|ক্রয়/i.test(`${d.en} ${d.bn}`)); }
  team(id) { return this.staff.filter(s => s.dept === id); }
  slots(fid) { const n = this.level(fid); return slotsOf(n, fid); }
  freeSlots(fid) { const used = new Set(this.depts.filter(d => d.floor === fid).map(d => d.slot)); return this.slots(fid).filter(s => !used.has(s.id)); }
  // Two team meetings a day: the software team in the morning, everyone else in the afternoon. Nine places each.
  meetings() { const p = this.staff.filter(s => s.kind === 'human' && !s.svc), first = this.depts.find(d => !d.fixed)?.id, has = id => this.staff.some(s => s.id === id) ? [id] : []; return [[this.open + 120, this.open + 160, [...p.filter(s => s.dept === first).slice(0, 8).map(s => s.id), ...has('r1')]], [this.open + 390, this.open + 425, [...p.filter(s => s.dept !== first).slice(0, 8).map(s => s.id), ...has('r2')]]]; }

  // Give every department a room and every employee a desk. Rooms and desks already in use stay as they are.
  allocate() {
    const move = this.depts.filter(d => !d.fixed), used = new Set(); const ok = d => this.slots(d.floor).some(s => s.id === d.slot) && !used.has(d.slot);
    for (const d of move) if (ok(d)) used.add(d.slot); else d.slot = null;
    for (const d of move) if (!d.slot) { const need = Math.max(4, this.team(d.id).length), l = this.slots(d.floor).filter(s => !used.has(s.id)).sort((a, b) => a.seats.length - b.seats.length), s = l.find(q => q.seats.length >= need) || l[l.length - 1]; if (s) { d.slot = s.id; used.add(s.id); } }
    const taken = new Set(this.staff.filter(s => this.dept(s.dept)?.fixed).map(s => s.seat)), people = this.staff.filter(s => !this.dept(s.dept)?.fixed);
    const live = new Set(this.floors.flatMap(f => this.slots(f.id).filter(s => s.id !== 'lounge' || used.has('lounge')).flatMap(s => s.seats)));
    const own = s => { const d = this.dept(s.dept), q = d && this.slots(d.floor).find(k => k.id === d.slot); return q ? q.seats : []; }, sit = (s, n) => { s.seat = n; taken.add(n); };
    for (const s of people) if (s.seat && own(s).includes(s.seat) && !taken.has(s.seat)) taken.add(s.seat); else s.was = s.seat, s.seat = null;
    for (const s of people) if (!s.seat) { const n = own(s).find(k => !taken.has(k)); if (n) sit(s, n); }
    for (const s of people) if (!s.seat) { const f = this.dept(s.dept)?.floor, near = this.floors.map(x => x.id).sort((a, b) => (b === f) - (a === f)).flatMap(x => this.slots(x).flatMap(k => k.seats)).filter(k => live.has(k) && !taken.has(k)); if (near.length) sit(s, near.includes(s.was) ? s.was : near[0]); }
    for (const s of people) delete s.was;
  }
  freeDesks() { const taken = new Set(this.staff.map(s => s.seat)), used = new Set(this.depts.map(d => d.slot)); return this.floors.flatMap(f => this.slots(f.id)).filter(s => s.id !== 'lounge' || used.has('lounge')).flatMap(s => s.seats).filter(k => !taken.has(k)).length; }
  changed(what) { this.allocate(); this.dispatchEvent(new CustomEvent('change', { detail: what })); }

  /* editing */
  setHours(h) { if (h.prayer) for (const v of Object.values(h.prayer)) if (typeof v === 'number' && !Number.isFinite(v)) fail('prayer'); if (!(h.close - h.open >= 240) || h.lunch < h.open + 60 || h.lunch > h.close - 75 || h.open < 60 || h.close > 1380) fail('hours'); if (h.off?.length > 6) fail('days'); this.hours = { ...this.hours, ...h }; this.save(); this.changed('hours'); }
  // Name, logo and contact details of the company.
  checkCompany(c) { if (!c.name?.trim()) fail('coName'); if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) fail('coMail'); if (c.web && !/^(https?:\/\/)?[^\s/:]+\.[^\s]+$/i.test(c.web)) fail('coWeb'); }
  setCompany(c) { this.checkCompany(c); const n = { ...this.co, ...c }; for (const k in n) if (!n[k]) delete n[k]; this.co = n; this.save(); this.changed('names'); return n; }
  addFloor(name) { if (this.floors.length >= MAX_FLOORS) fail('floors'); const f = { id: uid('f'), name: name || '' }; this.floors.push(f); this.save(); this.changed('layout'); return f; }
  renameFloor(id, name) { this.floors.find(f => f.id === id).name = name; this.save(); this.changed('names'); }
  removeFloor(id) { if (this.level(id) === 0) fail('ground'); if (this.depts.some(d => d.floor === id)) fail('floorUsed'); this.floors = this.floors.filter(f => f.id !== id); this.save(); this.changed('layout'); }
  addDept(name, floor) { if (!this.freeSlots(floor).length) fail('full'); const d = { id: uid('d'), en: name, bn: name, floor }; this.depts.splice(this.depts.findIndex(x => x.fixed), 0, d); this.changed('layout'); this.save(); return d; }
  editDept(id, name, floor) { const d = this.dept(id); if (!d.fixed && floor && floor !== d.floor) { if (!this.freeSlots(floor).length) fail('full'); d.floor = floor; d.slot = null; } if (name && name !== d.en && name !== d.bn) d.en = d.bn = name; this.changed('layout'); this.save(); }
  removeDept(id) { if (this.dept(id).fixed) fail('fixed'); if (this.team(id).length) fail('deptUsed'); this.depts = this.depts.filter(d => d.id !== id); this.changed('layout'); this.save(); }
  addPerson(p) { if (!this.freeDesks()) fail('desks'); const s = { kind: 'human', made: Date.now(), ...p, id: uid('e') }; s.skills = skills(s, this.dept(s.dept)); const i = this.staff.findIndex(x => this.dept(x.dept)?.fixed); this.staff.splice(i < 0 ? this.staff.length : i, 0, s); this.changed('people'); this.saveStaff(s); return s; }
  editPerson(id, p) { const s = this.staff.find(x => x.id === id); if (p.duty === s.duty || p.duty === s.dutyBn) delete p.duty; const role = p.role && p.role !== s.role && p.role !== s.roleBn; if (!role) delete p.role; Object.assign(s, p); if (p.duty !== undefined) s.dutyBn = p.duty; if (role) { s.roleBn = p.role; } if (role || p.skillList) s.skills = skills(s, this.dept(s.dept)); s.edited = true; this.changed('people'); this.saveStaff(s); return s; }
  // The CEO is not on the staff list, so attendance and salary never count them.
  editBoss(p) { const b = this.boss; if (p.duty !== b.duty && p.duty !== b.dutyBn) b.duty = b.dutyBn = p.duty; if (p.role && p.role !== b.role && p.role !== b.roleBn) b.role = b.roleBn = p.role; const { duty, role, ...q } = p; Object.assign(b, q); this.changed('people'); this.save(); return b; }
  removePerson(id) { this.staff = this.staff.filter(s => s.id !== id); this.gone.add(id); this.changed('people'); this.saveTo?.(`staff/${id}`, { removed: true }); }

  /* saving */
  save() { this.saveTo?.('org/setup', { hours: this.hours, floors: this.floors, boss: clean(this.boss), co: clean(this.co), depts: this.depts.map(d => ({ ...d, slot: d.slot || null })) }); }
  saveStaff(s) { this.saveTo?.(`staff/${s.id}`, clean(s)); }
  restore(setup, docs) {
    if (setup) { this.hours = { ...this.hours, ...setup.hours }; if (setup.boss) Object.assign(this.boss, setup.boss); if (setup.co?.name) this.co = { ...setup.co }; if (setup.floors?.length) this.floors = structuredClone(setup.floors); if (setup.depts?.length) this.depts = structuredClone(setup.depts); }
    if (this.cpd && this.cpd.id !== 'cpd') this.staff = this.staff.map(s => s.dept === 'cpd' ? { ...s, dept: this.cpd.id, seat: null } : s); const m = new Map(docs.map(d => [d.id, d])), extra = docs.filter(d => !d.removed && !this.staff.some(s => s.id === d.id)).sort((a, b) => (a.made || 0) - (b.made || 0)); let l = this.staff.filter(s => !m.get(s.id)?.removed).map(s => m.has(s.id) ? { ...s, ...m.get(s.id), ...faith(s, m.get(s.id)) } : s);
    const i = l.findIndex(x => this.dept(x.dept)?.fixed); l.splice(i < 0 ? l.length : i, 0, ...extra); this.staff = l.filter(s => this.dept(s.dept)); this.allocate();
  }
}
const clean = s => { const o = structuredClone(s); delete o.photoTmp; for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
const skills = (s, d) => [...new Set(`${(s.skillList || []).join(' ')} ${s.role} ${d?.en || ''}`.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => w.length > 1 && !['and', 'the', 'of', 'senior', 'junior', 'officer', 'manager', 'executive'].includes(w)))].join(' ');
