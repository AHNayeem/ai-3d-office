// What appears in the picture while the tour speaks: the name of whoever it is about, what they say, light that runs from a sensor to a device,
// messages that fly from one room to another, a request with its answer, and the board with the clock, the log and the eight agents.
import * as THREE from 'three';
import { AGENTS, badge } from './agents.js';
import { FH } from './plan.js';
import { isSitting } from './people.js';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>', soft = k => k * k * (3 - 2 * k);
export class TourFx {
  constructor(x) {
    this.x = x; this.view = x.view; this.g = new THREE.Group(); x.view.scene.add(this.g); this.l = []; this.moves = []; const v = x.view; v.extraTags ||= []; this.tags = v.extraTags;
    const e = this.el = document.createElement('div'); e.id = 'tboard'; e.className = 'glass'; e.hidden = true; e.innerHTML = '<div class="xbt"><span>Auto tour</span><b></b></div><h3></h3><dl><div><dd></dd><dt>people in</dt></div><div><dd></dd><dt>rooms lit</dt></div><div><dd></dd><dt>kW</dt></div></dl><ol></ol><div class="xba"></div>'; document.body.append(e);
    e.querySelector('.xba').innerHTML = Object.entries(AGENTS).map(([k, a]) => `<span data-a="${k}" title="${a.name[0]}: ${a.job[0]}">${badge(k, 30)}<small>${a.name[0]}</small></span>`).join('');
  }
  /* labels in the picture */
  put(cls, html, at, pr = 20, sec = 1e9) { const e = document.createElement('div'); e.className = 'tag xtg ' + cls; e.innerHTML = html; this.view.layer.append(e); const q = { e, v: new THREE.Vector3(), pr, on: true, keep: true, at, sec, t: 0 }; this.l.push(q); this.tags.push(q); requestAnimationFrame(() => e.classList.add('in')); return q; }
  drop(q) { q.e.remove(); this.l = this.l.filter(o => o !== q); const i = this.tags.indexOf(q); if (i >= 0) this.tags.splice(i, 1); }
  top(a, up = 0) { return () => [a.pos.x, a.pos.y + (a.who.body === 'clean' ? .55 : a.cart ? 1.5 : isSitting(a.pose) && !a.walk ? 1.56 : 1.98) + up, a.pos.z]; }
  // The name and the role over somebody. One label for each person.
  name(a) { if (!a?.on || this.l.some(q => q.who === a.who.id && q.kind === 'name')) return; const { esc, face, role } = this.x, img = !a.who.guest && a.who.kind === 'human' ? face(a.who) : ''; const q = this.put('xnm', `${img ? `<img src="${esc(img)}" alt="">` : ''}<span><b>${esc(a.who.name)}</b><small>${esc(a.who.note || role(a.who) || '')}</small></span>`, this.top(a), 12); q.who = a.who.id; q.kind = 'name'; return q; }
  // Words over a person, or beside an agent.
  say(a, text, sec = 5) { this.l.filter(q => q.kind === 'say').forEach(q => this.drop(q)); this.l.filter(q => q.who === a.who?.id && q.kind === 'name').forEach(q => this.drop(q)); const { esc } = this.x, q = this.put('xsy', `<b>${esc(a.who.name)}</b><span>${esc(text)}</span>`, this.top(a, .05), 22, sec); q.kind = 'say'; q.who = a.who.id; return q; }
  // A request and its answer. yes() turns it green.
  ask(at, who, text, btn) { const q = this.put('xak', `<i>${badge(who, 30)}</i><span><b>${text[0]}</b><small>${text[1]}</small><em>${btn}</em></span>`, typeof at === 'function' ? at : this.top(at, .12), 24); q.kind = 'ask'; q.yes = w => { if (q.e.classList.contains('ok')) return; q.e.classList.add('ok'); q.e.querySelector('em').innerHTML = TICK + w; q.tw = q.th = 0; }; return q; }
  note(at, html, sec, cls = 'xnt') { return this.put(cls, html, typeof at === 'function' ? at : () => at, 18, sec); }
  // The temperature goes down while the voice speaks.
  temp(at, from, to, sec = 5) { const q = this.put('xtm', `<b>${from}°</b><span>cooling to ${to}°</span>`, at, 21); q.step = () => { const v = Math.round(from + (to - from) * Math.min(1, q.t / sec)); if (q.w !== v) { q.w = v; q.e.firstChild.textContent = v + '°'; if (v === to) { q.e.lastChild.textContent = 'just right'; q.tw = 0; } } }; }
  /* light in the picture */
  pulse(p, color, n = 3) { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.position.set(...p); m.userData.noAO = true; m.renderOrder = 8; this.g.add(m); this.moves.push({ m, t: 0, T: n * 1.1, f: (t, o) => { const k = t % 1.1 / 1.1; o.quaternion.copy(this.view.cam.quaternion); o.scale.setScalar(.06 + k * .3 * Math.max(1, this.view.cam.position.distanceTo(o.position) / 5)); o.material.opacity = .85 * (1 - k); } }); }
  // Light runs along a bow from one place to another, and a spark goes with it.
  arc(a, b, color, sec = 6, wait = 0) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = A.distanceTo(B), M = A.clone().lerp(B, .5); M.y = Math.max(A.y, B.y) + Math.min(3.6, .5 + d * .2); const c = new THREE.QuadraticBezierCurve3(A, M, B), n = 48, r = Math.min(.045, .012 + d * .0022), m = new THREE.Mesh(new THREE.TubeGeometry(c, n, r, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthTest: false, depthWrite: false, toneMapped: false })), s = new THREE.Mesh(new THREE.SphereGeometry(r * 3.4, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, toneMapped: false }));
    m.add(s); m.userData.noAO = s.userData.noAO = true; m.renderOrder = 8; s.renderOrder = 9; m.geometry.setDrawRange(0, 0); this.g.add(m); this.moves.push({ m, t: -wait, T: sec, f: t => { const k = Math.min(1, t / 1.1); m.geometry.setDrawRange(0, Math.floor(n * soft(k)) * 36); s.position.copy(c.getPoint(soft(t / 1.6 % 1))); const o = Math.min(1, (sec - t) / .8); m.material.opacity = .8 * o; s.material.opacity = o; } });
  }
  // A message flies over and is there.
  fly(a, b, who, text, sec = 1.9, stay = 2.4) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), up = Math.min(2.4, .25 + A.distanceTo(B) * .13), q = this.put('xfy', `${badge(who, 24)}<span>${text}</span>`, () => { const k = soft(Math.min(1, q.t / sec)), p = A.clone().lerp(B, k); return [p.x, p.y + Math.sin(k * Math.PI) * up, p.z]; }, 23, sec + stay); return q; }
  /* the board */
  show(on) { this.el.hidden = !on; if (on) this.board = {}; }
  set(k, v) { if (this.board[k] === v) return; this.board[k] = v; this.el.querySelector({ clock: '.xbt b', title: 'h3', in: 'dl div:nth-child(1) dd', lit: 'dl div:nth-child(2) dd', kw: 'dl div:nth-child(3) dd' }[k]).textContent = v; }
  log(who, text, at) { const o = this.el.querySelector('ol'), l = document.createElement('li'); l.innerHTML = `${badge(who, 26)}<span>${this.x.esc(text)}<small>${AGENTS[who].name[0]} · ${this.x.clockAt ? this.time(at) : ''}</small></span>`; o.prepend(l); while (o.children.length > 5) o.lastChild.remove(); this.busy(who); }
  time(m) { m = Math.floor(m); return `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`; }
  busy(who, all) { this.el.querySelectorAll('.xba span[data-a]').forEach(e => { e.classList.toggle('on', all || e.dataset.a === who); }); clearTimeout(this.bt); this.bt = setTimeout(() => this.busy(''), 6000); }
  // A new sentence: names and words of the last one go, a request stays until it is answered.
  tidy() { for (const q of [...this.l]) if (q.kind !== 'ask' || q.e.classList.contains('ok')) this.drop(q); for (const q of this.moves) this.end(q); this.moves = []; }
  wipe(logs) { [...this.l].forEach(q => this.drop(q)); for (const q of this.moves) this.end(q); this.moves = []; if (logs) this.el.querySelector('ol').innerHTML = ''; }
  end(q) { this.g.remove(q.m); q.m.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  tick(dt, still) {
    if (!still) for (const q of [...this.l]) { q.t += dt; if (q.t > q.sec) { this.drop(q); continue; } } for (const q of this.l) { const p = q.at(); if (p) q.v.set(...p); q.step?.(); if (q.on = !!p && !this.view.quiet) { q.fade = 1; } }
    if (still) return; for (const q of [...this.moves]) { q.t += dt; q.m.visible = q.t >= 0; if (q.t < 0) continue; if (q.t >= q.T) { this.end(q); this.moves = this.moves.filter(o => o !== q); } else q.f(q.t, q.m); }
  }
}
export const up = (p, h, f = 0) => [p.x ?? p[0], f * FH + h, p.z ?? p[1]];
