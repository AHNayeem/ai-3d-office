// The way in from other computers, by the public address of a server: an account for each person, then a signed cookie.
// Kept apart from settings.json in data/login.json. Without that file nobody gets in from outside.
//   node app.mjs --login public  opens the address, at first with the demo login
//   node app.mjs --login own     makes an admin: reads the email and the password, one line each
//   node app.mjs --login off     closes the address, the accounts stay
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { writeSafe } from './store.js';

export const COOKIE = 'office_login', DAYS = 30, HOURS = 12, SHORTEST = 10, MOST = 200;
// Everybody can know this one. It opens the office and has a key of its own for other apps, which ends together with it.
// The real office key, the texts of the AI keys and the accounts are closed to it.
export const DEMO = { id: 'demo', name: 'Demo', email: 'demo@office.example', password: 'demo12345', role: 'demo', rev: 0 };
const token = n => randomBytes(n).toString('base64url'), low = v => String(v).trim().toLowerCase(), digest = v => createHash('sha256').update(low(v)).digest();
const hash = (password, salt) => promisify(scrypt)(password.normalize('NFKC'), Buffer.from(salt, 'base64url'), 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const equal = (a, b) => a.length === b.length && timingSafeEqual(a, b), NOBODY = token(16);
const bad = (code, text) => Object.assign(new Error(text), { status: 400, code });
export const newPassword = () => token(9);

const checkMail = email => { if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200) throw bad('mail', 'The email address is not complete.'); };
export class Login {
  constructor(dir) { this.file = path.join(dir, 'login.json'); this.data = null; this.queue = Promise.resolve(); }
  async load() {
    let d; try { d = JSON.parse(await readFile(this.file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; this.data = null; return this; } this.data = d;
    // The first form of this file knew only one login: the demo one or the owner's.
    if (!d.users) { const { email, salt, hash, ...o } = d; await this.save(() => ({ ...o, demo: !!d.demo, key: d.key || 'office_demo_' + token(24), users: d.demo ? [] : [{ id: 'u' + token(6), name: email.split('@')[0], email, role: 'admin', salt, hash, rev: 1 }] }), true); }
    return this;
  }
  // Changes run one after another, each on the newest version.
  save(change, whole) { const p = this.queue.then(async () => { const c = change(this.data || {}), next = whole ? c : { ...this.data, ...c }; await writeSafe(this.file, JSON.stringify(next, null, 2)); this.data = next; }); this.queue = p.catch(() => {}); return p; }
  renewKey() { return this.save(() => ({ key: 'office_demo_' + token(24) })); }
  async open(port, demo) { const now = this.data; await this.save(() => now ? { port, closed: false, ...(demo ? { demo: true } : {}) } : { port, demo: true, key: 'office_demo_' + token(24), salaries: false, secret: token(32), users: [] }); }
  async off() { if (this.data) await this.save(() => ({ closed: true })); }

  user(id) { return id === 'demo' ? this.data.demo ? DEMO : null : this.data.users.find(u => u.id === id) || null; }
  byMail(email) { return this.data.users.find(u => low(u.email) === low(email)) || null; }
  async secretOf(password) { if (typeof password !== 'string' || password.length < SHORTEST || password.length > 200) throw bad('short', `The password needs at least ${SHORTEST} characters.`); const salt = token(16); return { salt, hash: (await hash(password, salt)).toString('base64url') }; }
  async add({ name, email, role, password }) {
    checkMail(email); const s = await this.secretOf(password), u = { id: 'u' + token(6), name: name || email.split('@')[0], email, role, ...s, rev: 1 };
    await this.save(d => { if (low(email) === DEMO.email || d.users.some(q => low(q.email) === low(email))) throw bad('twice', 'This email already has an account.'); if (d.users.length >= MOST) throw bad('many', 'There are too many accounts.'); return { users: [...d.users, u] }; }); return u;
  }
  // A new password or another role signs the person out everywhere.
  async edit(id, { password, ...p }) {
    const s = password === undefined ? {} : await this.secretOf(password);
    await this.save(d => { const users = d.users.map(u => u.id === id ? { ...u, ...p, ...s, rev: u.rev + (password !== undefined || (p.role && p.role !== u.role) ? 1 : 0) } : u); if (!users.some(u => u.role === 'admin') && d.users.some(u => u.role === 'admin')) throw bad('last', 'One admin has to stay.'); return { users }; });
  }
  async remove(id) { await this.save(d => { const users = d.users.filter(u => u.id !== id); if (!users.some(u => u.role === 'admin')) throw bad('last', 'One admin has to stay.'); return { users }; }); }
  // From the terminal of the server: this email becomes an admin with this password, and the demo login ends.
  async owner(email, password, port) {
    await this.secretOf(password); if (password === DEMO.password) throw new Error('This is the demo password. Choose another one.');
    // Everything is checked before the first save, so that a typing mistake never leaves the demo login open.
    checkMail(email); if (low(email) === DEMO.email) throw bad('twice', 'This is the email of the demo login. Use your own.'); if (!this.data) await this.open(port); const u = this.byMail(email); if (u) await this.edit(u.id, { role: 'admin', password }); else await this.add({ email, role: 'admin', password }); await this.save(() => ({ port, demo: false, closed: false }));
  }

  // The person, or null. A password is always worked out, so that the time taken does not tell which emails exist.
  async who(email, password) {
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200) return null; const u = this.byMail(email);
    if (this.data.demo && low(email) === DEMO.email) { await hash(password, NOBODY); return equal(digest(password), digest(DEMO.password)) && password === DEMO.password ? DEMO : null; }
    const h = await hash(password, u?.salt || NOBODY); return u && equal(h, Buffer.from(u.hash, 'base64url')) ? u : null;
  }
  sign(u, until) { return createHmac('sha256', Buffer.from(this.data.secret, 'base64url')).update(`${u.id} ${u.rev} ${until}`).digest('base64url'); }
  ticket(u, remember, now = Date.now()) { const until = now + (remember ? DAYS * 24 : HOURS) * 36e5; return `${u.id}.${until}.${this.sign(u, until)}`; }
  holder(ticket, now = Date.now()) { const [, id, until, sign] = /^([\w-]{1,20})\.(\d{13})\.([\w-]{43})$/.exec(ticket || '') || [], u = id && this.user(id); return u && +until > now && equal(Buffer.from(sign), Buffer.from(this.sign(u, until))) ? u : null; }
  // Who has signed in and sends this request.
  of(req) { for (const c of (req.headers.cookie || '').split(/; */)) if (c.startsWith(COOKIE + '=')) { const u = this.holder(c.slice(COOKIE.length + 1)); if (u) return u; } return null; }
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (d, c = '') => `<svg${c && ` class="${c}"`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LEAF = '<svg viewBox="0 0 24 24" fill="#e8443a" aria-hidden="true"><path d="M12 1.5l2.2 4.1 2.6-1.4-.9 5.3 2.4-2.5.7 1.8 3.2-.6-1.3 3.3 1.6 1-5.2 4.2.6 1.9-5.2-.8V22.5h-1.4v-4.7l-5.2.8.6-1.9L1.5 12.5l1.6-1L1.8 8.2l3.2.6.7-1.8 2.4 2.5-.9-5.3 2.6 1.4z"/></svg>';
const EYE = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
// The sign-in page. Its files are in web/login, the only folder that is open without signing in.
export const loginPage = ({ name, logo }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sign in, ${esc(name)}</title><link rel="icon" href="/login/icon"><link rel="apple-touch-icon" href="/login/touch.png"><link rel="stylesheet" href="/login/login.css"></head><body>
<section class="left"><div class="brand">${logo ? '<img src="/login/logo" alt="">' : LEAF}<span>${esc(name)}</span></div><h1>Your smart office, live in 3D</h1><p>See who is in, what everybody is working on and every report in one place, where people and robots work side by side.</p><img class="art" src="/login/art.svg" alt=""></section>
<main class="right"><form id="f"><h2>Welcome back</h2><p class="sub">Sign in to continue to your office.</p>
<label class="t" for="e">Email</label><div class="in">${icon('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7.5L12 13l8.5-5.5"/>')}<input id="e" type="email" autocomplete="username" placeholder="you@company.com" required autofocus></div>
<label class="t" for="p">Password</label><div class="in">${icon('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>')}<input id="p" type="password" autocomplete="current-password" placeholder="Your password" required><button id="eye" type="button" aria-pressed="false" aria-label="Show the password">${icon(EYE, 'off')}${icon(EYE + '<path d="M4 4l16 16"/>', 'on')}</button></div>
<p class="hint">Capital and small letters are different.</p>
<div class="row"><label><input id="r" type="checkbox">Remember me</label><button class="link" id="fg" type="button" aria-expanded="false" aria-controls="h">Forgot password?</button></div>
<button id="b">Sign In</button><p id="m" role="alert"></p><p id="h" hidden>An admin of this office gives you a new password under Settings, Users. An admin who has forgotten it runs <code>./start-linux.sh login</code> on the server.</p>
<div class="or">PRIVATE OFFICE</div><p class="fine">Only for people who were given an email and a password by ${esc(name)}.</p></form><p class="foot">Don't have an account? Ask an admin of this office.</p></main><script src="/login/login.js"></script></body></html>`;
