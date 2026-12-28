// The way in from other computers, by the public address of a server: a password, then a signed cookie.
// Kept apart from settings.json in data/login.json. Without that file nobody gets in from outside.
//   node app.mjs --login demo   the demo login
//   node app.mjs --login own    reads the email and the password, one line each
//   node app.mjs --login off    closes it again
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { writeSafe } from './store.js';

export const COOKIE = 'office_login', DAYS = 30, HOURS = 12, SHORTEST = 10;
// Everybody can know this one. It opens the office, but not its keys and not the switches for other apps.
export const DEMO = { email: 'demo@office.example', password: 'demo12345' };
const same = v => createHash('sha256').update(String(v).trim().toLowerCase()).digest();
const hash = (password, salt) => promisify(scrypt)(password.normalize('NFKC'), Buffer.from(salt, 'base64url'), 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const equal = (a, b) => a.length === b.length && timingSafeEqual(a, b);

export class Login {
  constructor(dir) { this.file = path.join(dir, 'login.json'); this.data = null; }
  async load() { try { this.data = JSON.parse(await readFile(this.file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; this.data = null; } return this; }
  // A new secret with every password, so that a change signs everybody out.
  async set({ email, password }, port, demo = false) {
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200) throw new Error('The email address is not complete.');
    if (!demo && password === DEMO.password) throw new Error('This is the demo password. Choose another one.');
    if ((!demo && password.length < SHORTEST) || password.length > 200) throw new Error(`The password needs at least ${SHORTEST} characters.`);
    const salt = randomBytes(16).toString('base64url'); const d = { port, email, demo, salt, hash: (await hash(password, salt)).toString('base64url'), secret: randomBytes(32).toString('base64url') };
    await writeSafe(this.file, JSON.stringify(d, null, 2)); this.data = d;
  }
  async off() { await rm(this.file, { force: true }); this.data = null; }
  // Both are always worked out, so that the time taken does not tell which emails exist.
  async right(email, password) { return typeof email === 'string' && typeof password === 'string' && password.length <= 200 && [equal(same(email), same(this.data.email)), equal(await hash(password, this.data.salt), Buffer.from(this.data.hash, 'base64url'))].every(Boolean); }
  sign(until) { return createHmac('sha256', Buffer.from(this.data.secret, 'base64url')).update(String(until)).digest('base64url'); }
  ticket(remember, now = Date.now()) { const until = now + (remember ? DAYS * 24 : HOURS) * 36e5; return `${until}.${this.sign(until)}`; }
  valid(ticket, now = Date.now()) { const [, until, sign] = /^(\d{13})\.([\w-]{43})$/.exec(ticket || '') || []; return !!until && +until > now && equal(Buffer.from(sign), Buffer.from(this.sign(until))); }
  // Whether this request comes from somebody who has signed in.
  knows(req) { return (req.headers.cookie || '').split(/; */).some(c => c.startsWith(COOKIE + '=') && this.valid(c.slice(COOKIE.length + 1))); }
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (d, c = '') => `<svg${c && ` class="${c}"`} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const LEAF = '<svg viewBox="0 0 24 24" fill="#e8443a" aria-hidden="true"><path d="M12 1.5l2.2 4.1 2.6-1.4-.9 5.3 2.4-2.5.7 1.8 3.2-.6-1.3 3.3 1.6 1-5.2 4.2.6 1.9-5.2-.8V22.5h-1.4v-4.7l-5.2.8.6-1.9L1.5 12.5l1.6-1L1.8 8.2l3.2.6.7-1.8 2.4 2.5-.9-5.3 2.6 1.4z"/></svg>';
const EYE = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
// The sign-in page. Its files are in web/login, the only folder that is open without signing in.
export const loginPage = ({ name, logo }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sign in, ${esc(name)}</title><link rel="stylesheet" href="/login/login.css"></head><body>
<section class="left"><div class="brand">${logo ? '<img src="/login/logo" alt="">' : LEAF}<span>${esc(name)}</span></div><h1>Your smart office, live in 3D</h1><p>See who is in, what everybody is working on and every report in one place, where people and robots work side by side.</p><img class="art" src="/login/art.svg" alt=""></section>
<main class="right"><form id="f"><h2>Welcome back</h2><p class="sub">Sign in to continue to your office.</p>
<label class="t" for="e">Email</label><div class="in">${icon('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7.5L12 13l8.5-5.5"/>')}<input id="e" type="email" autocomplete="username" placeholder="you@company.com" required autofocus></div>
<label class="t" for="p">Password</label><div class="in">${icon('<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>')}<input id="p" type="password" autocomplete="current-password" placeholder="Your password" required><button id="eye" type="button" aria-pressed="false" aria-label="Show the password">${icon(EYE, 'off')}${icon(EYE + '<path d="M4 4l16 16"/>', 'on')}</button></div>
<p class="hint">Capital and small letters are different.</p>
<div class="row"><label><input id="r" type="checkbox">Remember me</label><button class="link" id="fg" type="button" aria-expanded="false" aria-controls="h">Forgot password?</button></div>
<button id="b">Sign In</button><p id="m" role="alert"></p><p id="h" hidden>The owner of the server sets a new email and password there with <code>./start-linux.sh login</code></p>
<div class="or">PRIVATE OFFICE</div><p class="fine">Only for people who were given an email and a password by ${esc(name)}.</p></form><p class="foot">Don't have an account? Ask the owner of this office.</p></main><script src="/login/login.js"></script></body></html>`;
