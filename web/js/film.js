// What lies over the 3D picture while the tour runs, so that it feels like a film: the opening and the end, the name of each chapter,
// cards that show who does what and how a thing works, the real dashboard with a frame round what is being talked about, and the bar at the bottom.
// It only shows things. No order is given and nothing is saved.
import { AGENTS, badge } from './agents.js';
import { build, draw } from './views.js';
import { ownLogo } from './brand.js';
const ACC = /^account/i, PAY = /payroll/i, CTO = /\bcto\b/i, how = (h, ...l) => ({ how: [h, l] }), page = (p, b, ...spot) => ({ page: [p, b], spot });
export const SCENES = {
  'hello.1': how('In this tour', 'Who does what', 'How the AI helps', 'How each part works'),
  'door.1': how('Attendance', 'A card at the reader', 'The time is saved', 'The report is up to date'),
  'door.2': page('dash', '', '.kp', '.dg'),
  'visitor.1': how('A visit', 'The visitor checks in', 'The host says yes', 'The pass opens the right rooms', 'It ends by itself'),
  'teams.0': { team: /software/i }, 'teams.2': { team: /^sales/i }, 'teams.3': { team: /^financ/i }, 'teams.4': { team: /^hr\b/i },
  'tasks.0': how('From words to work', 'You say what you need', 'The AI understands it', 'The right person starts', 'The result comes back to you'),
  'tasks.1': page('kan', '', '.kb'),
  'tasks.2': how('When it is done', 'The colleague tells you', 'You look at the result', 'You approve it'),
  'ceo.1': page('biz', 'lead', '.dc', '@For the CEO'),
  'ceo.2': how('The briefing', 'What went well', 'What is late', 'What needs a decision'),
  'ask.0': { cmd: 0 }, 'ask.1': { cmd: 1 }, 'ask.2': { cmd: 2 },
  'meeting.1': how('Notes by the AI', 'What was said', 'Main points', 'Decisions', 'Tasks, each with a name'),
  'agents.0': { agents: 1 }, 'agents.3': page('auto', '', '.dc'),
  'upstairs.0': how('A purchase', 'Somebody asks for it', 'Three prices come in', 'The best one is suggested', 'The Director or CEO approves', 'It is delivered'),
  'upstairs.1': { team: /tender/i },
  'business.0': { team: ACC }, 'business.1': { team: PAY }, 'business.2': { team: CTO },
  'business.3': page('biz', 'over', '.kp', '@Income and costs'), 'business.4': { ...page('biz', 'doc', '#bzdrop'), ...how('Read by the AI', 'The main points', 'The deadlines', 'The amounts', 'The risks') },
  'track.0': page('track', '', '.tkg .dc'), 'track.1': page('track', '', '#dashb > .dc'),
  'safety.0': how('The alarm', 'The alarm sounds', 'Every door opens', 'The power there goes off', 'Everybody is counted outside'),
};
const ASK = 'How are sales this month?', TELL = 'Give me a glass of water.';
const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d.split('|').map(p => `<path d="${p}"/>`).join('')}</svg>`, TICK = ic('M5 12.500l4.500 4.500L19 7.500');
const G = { prev: 'M18 6l-8 6 8 6z|M7 6v12', next: 'M6 6l8 6-8 6z|M17 6v12', play: 'M8 5l11 7-11 7z', stop: 'M9 6v12M15 6v12', loud: 'M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12', mute: 'M4 9v6h4l5 4V5L8 9zM17 9.500l4.500 5M21.500 9.500l-4.500 5', list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01', shut: 'M6 6l12 12M18 6L6 18' };
export class Film {
  constructor(x) {
    this.x = x; this.cur = null; const e = this.el = document.createElement('div'); e.id = 'film'; e.hidden = true;
    e.innerHTML = '<div class="xfv"></div><div class="xft"><b></b><i></i></div><div class="xfc glass"></div><div class="xfs"></div><div class="xfi"></div>'; document.body.append(e); for (const [k, c] of [['title', 'ft'], ['card', 'fc'], ['spot', 'fs'], ['face', 'fi']]) this[k] = e.querySelector('.x' + c); this.card.hidden = this.spot.hidden = this.face.hidden = true;
  }
  get S() { return this.x.story; }
  sign() { const o = this.x.org, own = ownLogo(o.co), src = o.co.logo ? '/_blob/' + o.co.logo : own?.src; return src ? `<img class="${own ? 'own' : ''}${own?.word ? ' word' : ''}" src="${this.x.esc(src)}" alt="">` : ''; }
  /* the opening: the name of the company over the office, then the picture clears */
  open(locked) {
    const { esc, org } = this.x, f = this.face; this.el.hidden = false; f.className = 'xfi'; f.innerHTML = `<div>${this.sign()}<h2>Welcome to ${esc(org.company)}</h2><p>A smart office, run by people, robots and AI together.</p>${locked ? `<button class="btn" data-k="toursound">${ic(G.loud)}Start with sound</button>` : ''}<span class="xfl"><i></i></span></div>`; f.hidden = false;
  }
  clear() { const f = this.face; if (f.hidden) return; f.classList.add('go'); setTimeout(() => { if (f.classList.contains('go')) f.hidden = true; }, 900); }
  end() {
    const { esc, org } = this.x, f = this.face; this.el.hidden = false; this.x.$('subs').hidden = true; f.className = 'xfi fin'; f.innerHTML = `<div>${this.sign()}<h2>${esc(org.company)} is yours now</h2><p>Click a person, open a room, or ask the round button on the right.</p><div class="btns"><button class="btn" data-k="tourclose">Look around</button><button class="btn q" data-k="touragain">Watch again</button></div></div>`; f.hidden = false; f.querySelector('button').focus({ preventScroll: true });
  }
  shut() { this.off(); this.el.hidden = this.face.hidden = true; }
  // The dashboard goes back to the state it was in before.
  off() { this.spot.hidden = true; this.card.hidden = true; if (this.paged) { this.paged = false; this.leave(); } this.cur = null; }
  // The dashboard is closed last: a page chosen while it is closed would open it again, and opening it ends the tour.
  leave() { const [p, m, b] = this.back, { DO, view, $ } = this.x; try { DO.dmode(m); DO.bztab(b); DO.dpage(p); } catch (e) { console.warn('tour', e); } $('dash').hidden = true; view.quiet = 0; document.body.classList.remove('paged'); }
  /* one sentence: its title, its card or its page */
  line(ch, q, first, len) {
    const { x } = this, k = `${ch.id}.${q.i}`, s = SCENES[k] || {}, t = this.title; this.el.hidden = false; this.cur = { s, k, at: -1, step: -1, els: null, look: 0 }; clearTimeout(this.tt);
    if (first) { t.firstChild.textContent = ch.name[0]; t.className = 'xft'; void t.offsetWidth; t.classList.add('on'); this.tt = setTimeout(() => t.classList.remove('on'), Math.min(4200, len * 1000 - 300)); } else t.classList.remove('on');
    if (s.page) { const d = x.$('dash'); if (!this.paged) { this.back = x.dashAt(); this.paged = true; x.view.quiet = 1; document.body.classList.add('paged'); } d.hidden = false; if (s.page[1]) x.DO.bztab(s.page[1]); x.DO.dpage(s.page[0]); if (s.page[0] === 'dash') x.DO.dmode('day'); x.$('dashs').scrollTop = 0; } else if (this.paged) { this.paged = false; this.leave(); }
    this.spot.hidden = true; const h = s.how ? this.steps(s.how) : s.team ? this.team(s.team) : s.agents ? this.eight() : s.cmd != null ? this.command(s.cmd) : ''; this.card.hidden = !h; if (h !== this.h || !s.cmd) { this.h = h; this.card.className = 'xfc glass' + (s.cmd != null ? ' cmd' : s.agents ? ' ag' : s.page ? ' mid' : ''); this.card.innerHTML = h; void this.card.offsetWidth; this.card.classList.add('in'); if (s.cmd) this.card.classList.add('still'); }
  }
  steps([h, l]) { return `<h3>${h}</h3><ol>${l.map((w, i) => `<li><i>${TICK}</i><span>${w}</span></li>`).join('')}</ol>`; }
  team(re) { const { org, sim, esc, face, role } = this.x, d = org.depts.find(q => re.test(q.en)); if (!d) return ''; const l = sim.staff.filter(s => s.dept === d.id && s.kind === 'human').slice(0, 5); return l.length ? `<h3>${esc(d.en)}</h3><ul>${l.map(s => `<li><img src="${esc(face(s))}" alt=""><span><b>${esc(s.name)}</b>${esc(role(s))}</span></li>`).join('')}</ul>` : ''; }
  eight() { return `<h3>The eight AI agents</h3><ul>${Object.entries(AGENTS).map(([k, a]) => `<li>${badge(k, 34)}<span><b>${a.name[0]}</b>${a.job[0]}</span></li>`).join('')}</ul>`; }
  // The command box as it looks in use. The figures in the answer are the live ones; nothing is sent.
  command(n) {
    const { esc, bn, cmd } = this.x; let v = ''; if (n === 1) try { v = draw([].concat(build(cmd.C, { v: 'sales' }, 0)).slice(0, 2), { esc, bn, i: 0, at: 0 }); } catch (e) { console.warn('tour', e); }
    const me = w => `<div class="msg me">${w}</div>`, he = (w, who, c = '') => `<div class="msg ${c}">${who ? `<b class="cw">${esc(who)}</b>` : ''}${w}</div>`, by = this.x.sim.staff.find(s => s.svc === 'serve');
    return `<h3>Command the office</h3><div class="xfm">${n === 0 ? '<p>Give anybody work or ask anything.</p>' : n === 1 ? me(ASK) + he('Here is this month so far.', '', 'a1') + `<div class="msg wv a2">${v}</div>` : me(TELL) + he('A glass of water is on its way to you.', '', 'a1') + he('Here is your water.', by?.name || '', 'a3')}</div><div class="xfw"><span></span>${ic('M12 19V5M6 11l6-6 6 6')}</div>`;
  }
  // k: how far the sentence is, 0 to 1. The steps light up with the voice, and the frame moves on to the next part of the page.
  at(k) {
    const c = this.cur; if (!c) return; const { s } = c; if (s.how) { const n = s.how[1].length, i = Math.min(n - 1, Math.floor(k * 1.08 * n)); if (i !== c.step) { c.step = i; this.card.querySelectorAll('li').forEach((l, j) => { l.className = j < i ? 'ok' : j === i ? 'at' : ''; }); } }
    if (s.cmd === 0) { const w = ASK.slice(0, Math.max(0, Math.round((k - .3) / .5 * ASK.length))), e = this.card.querySelector('.xfw span'); if (e && e.textContent !== w) e.textContent = w; } else if (s.cmd) for (const [q, a] of [['.a1', .12], ['.a2', .3], ['.a3', .72]]) this.card.querySelector(q)?.classList.toggle('on', k > a);
    if (!s.page || !this.paged) return; const box = this.x.$('dashs'), i = Math.min(s.spot.length - 1, Math.floor(k * s.spot.length)), e = k > .06 && (s.spot[i][0] === '@' ? [...box.querySelectorAll('.dc')].find(q => q.querySelector('h3')?.textContent.startsWith(s.spot[i].slice(1))) : box.querySelector(s.spot[i])); if (!e) { this.spot.hidden = true; return; }
    if (c.look !== s.spot[i]) { c.look = s.spot[i]; const a = e.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.bottom > b.bottom - 20 || a.top < b.top) box.scrollTo({ top: box.scrollTop + a.top - b.top - 70, behavior: 'smooth' }); }
    const a = e.getBoundingClientRect(), b = box.getBoundingClientRect(), T = Math.max(a.top - 6, b.top + 6), H = Math.min(a.bottom + 6, b.bottom - 6) - T, z = this.spot.style; this.spot.hidden = H < 20; z.transform = `translate(${a.left - 6}px,${T}px)`; z.width = a.width + 12 + 'px'; z.height = H + 'px';
  }
  /* the bar */
  bar() {
    const S = this.S, { $, t, sim, clock, view } = this.x, e = $('tour'); if (!e._film) { e._film = true; const b = (k, d, n) => `<button class="ib" data-k="${k}" aria-label="${n}" title="${n}">${ic(d)}</button>`; e.innerHTML = `<div class="tprt glass" hidden><b>Parts of the tour</b><ol></ol></div>${b('tourprev', G.prev, t('stPrev'))}<button class="pp" data-k="tourpause"></button>${b('tournext', G.next, t('stNext'))}<div class="tn"><span><b></b><small></small></span><div class="xtp"></div></div><button class="btn ts" data-k="toursound">${ic(G.loud)}Turn on the sound</button>${b('tourvoice', G.loud, t('stVoice'))}${b('tourlist', G.list, 'Parts of the tour')}${b('tour', G.shut, t('stStop'))}`; }
    const q = s => e.querySelector(s), set = (n, w) => { if (n._w !== w) { n._w = w; n.innerHTML = w; } }, ch = S.list[S.c], left = Math.max(0, S.rest()), P = q('.pp');
    set(P, ic(S.paused ? G.play : G.stop)); P.title = t(S.paused ? 'stGo' : 'stPause'); P.setAttribute('aria-label', P.title); set(q('.tn b'), ch.name[0]); set(q('.tn small'), `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left`);
    set(q('.xtp'), S.list.map((c, i) => `<button data-k="tourat:${i}" aria-label="${c.name[0]}" title="${c.name[0]}"${i < S.c ? ' class="on"' : ''}><i></i></button>`).join('')); S.list.forEach((c, i) => { q('.xtp').children[i].firstChild.style.transform = `scaleX(${i < S.c ? 1 : i > S.c ? 0 : ((S.l + (S.k1 || 0)) / c.lines.length).toFixed(3)})`; });
    set(q('.tprt ol'), S.list.map((c, i) => `<li><button data-k="tourat:${i}"${i === S.c ? ' aria-current="step"' : ''}><i>${i + 1}</i>${c.name[0]}</button></li>`).join('')); q('.ts').hidden = !S.mute; const v = q('[data-k=tourvoice]'); v.hidden = S.mute; set(v, ic(S.voice ? G.loud : G.mute)); v.setAttribute('aria-pressed', S.voice);
  }
  list(on) { const l = this.x.$('tour').querySelector('.tprt'); if (l) l.hidden = on == null ? !l.hidden : !on; }
}
