// The web side: the office page with its database, and the address other apps use.
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { models, pick, SERVICES } from './ai.js';
import { existsSync } from 'node:fs';
import { COOKIE, DAYS, DEMO_CODE, loginPage, newPassword } from './login.js';
import { createMcp } from './mcp.js';
import { ask, Refusal, TOOLS } from './tools.js';
import { company, ownLogo } from '../web/js/brand.js';

const digest = v => createHash('sha256').update(String(v)).digest(), same = (a, b) => timingSafeEqual(digest(a), digest(b));
const failed = (e, _req, res, _next) => { const code = e.status || e.statusCode || 500; if (code >= 500) console.error(e); if (!res.headersSent) res.status(code).json({ error: code >= 500 ? 'Something went wrong on the server' : e.message, ...(code < 500 && typeof e.code === 'string' ? { code: e.code } : {}) }); else res.end(); };
export const lanAddresses = () => Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address);

// For other apps: MCP at /mcp and the same answers as plain JSON at /api/<name>. Always behind the key.
function forApps({ engine, settings, seen, login }) {
  // Whose key it is decides which switches count: those of the owner or those of the demo login.
  const demoKey = key => login?.data?.demo && login.data.key && same(key, login.data.key), rights = req => req.demoKey ? { data: { salaries: !!login.data.salaries } } : settings;
  const r = express.Router(), limit = rateLimit({ windowMs: 60e3, limit: 20, skipSuccessfulRequests: true, requestWasSuccessful: (_q, s) => s.statusCode !== 401, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many wrong keys. Wait a minute.' } });
  r.use(['/mcp', '/api'], limit, (req, res, next) => {
    // The key protects these addresses, so a web app in a browser may use them too.
    res.set({ 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' });
    if (req.method === 'OPTIONS') return res.status(204).end();
    const [, key] = /^Bearer (.+)$/i.exec(req.headers.authorization || '') || []; req.demoKey = !!key && demoKey(key); if (!key || (!req.demoKey && !same(key, settings.data.key))) return res.status(401).set('www-authenticate', 'Bearer').json({ error: 'Send the office key as: Authorization: Bearer <key>' });
    next();
  });
  // Every request stands alone, so an app never has to reconnect after a restart.
  r.post('/mcp', express.json({ limit: '1mb' }), async (req, res) => {
    // Some apps leave out half of the Accept header that the standard asks for. The answer is plain JSON anyway.
    const accept = 'application/json, text/event-stream'; req.headers.accept = accept; const i = req.rawHeaders.findIndex((h, n) => n % 2 === 0 && h.toLowerCase() === 'accept'); if (i < 0) req.rawHeaders.push('Accept', accept); else req.rawHeaders[i + 1] = accept;
    const server = createMcp(engine, rights(req), seen), transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transport.close(); server.close(); }); await server.connect(transport); await transport.handleRequest(req, res, req.body);
  });
  r.all('/mcp', (_req, res) => res.status(405).set('allow', 'POST').json({ error: 'Use POST' }));
  r.get('/api', (_req, res) => res.json({ questions: TOOLS.map(t => ({ address: `/api/${t.name}`, what: t.description, parameters: Object.keys(t.input) })) }));
  r.get('/api/:name', async (req, res) => {
    const t = TOOLS.find(t => t.name === req.params.name); if (!t) return res.status(404).json({ error: 'No such address. GET /api lists them all.' });
    const a = z.object(t.input).safeParse({ ...req.query }); if (!a.success) return res.status(400).json({ error: a.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') });
    seen(t.name); try { res.json(await ask(engine, rights(req), t, a.data)); } catch (e) { if (!(e instanceof Refusal)) throw e; res.status(422).json({ error: e.message }); }
  });
  return r;
}

// What the whole network may reach, when the owner allows it: only the address for apps, never the office itself.
// The open pages, and which of them does the work that must happen only once: the one that has done it so far,
// or the next one when that is closed or in the background.
export class Pages {
  constructor() { this.all = new Map(); this.lead = null; }
  seen(id, user, away = false) {
    if (!id) return true; const now = Date.now(); this.all.set(id, { at: now, user, away }); for (const [k, p] of this.all) if (now - p.at > (p.away ? 90e3 : 15e3)) this.all.delete(k);
    const l = this.all.get(this.lead); if (!l || (l.away && !away)) this.lead = id; return this.lead === id;
  }
  has(user) { const now = Date.now(); return [...this.all.values()].some(p => p.user === user && now - p.at < 90e3); }
}

export function networkApp(ctx) { const app = express(); app.disable('x-powered-by'); app.use(forApps(ctx)); app.use((_req, res) => res.status(404).json({ error: 'Not found' })); app.use(failed); return app; }

const guard = res => res.set({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' });
// Other websites cannot send this header here.
const ownPage = (req, res, next) => req.headers['x-office'] !== '1' || !['same-origin', undefined].includes(req.headers['sec-fetch-site']) ? res.status(403).json({ error: 'Only for the office page' }) : (res.set('cache-control', 'no-store'), next());

// The company's logo, also as the small picture in the browser tab. The company's own name always has its own icon, drawn for small sizes; another company gets its uploaded logo.
function signs(app, { store, webDir }) {
  const send = (res, f) => res.set('cache-control', 'no-cache').sendFile(f, { dotfiles: 'allow' }, e => { if (e && !res.headersSent) res.status(404).end(); }), logo = () => { const co = company(store.get('org', 'setup')?.co), own = ownLogo(co); return co.logo ? store.photo(co.logo) : own && path.join(webDir, own.src); };
  app.get('/login/logo', (_req, res) => { const f = logo(); f ? send(res, f) : res.status(404).end(); });
  app.get(['/login/icon', '/favicon.ico'], (req, res) => { const co = company(store.get('org', 'setup')?.co), up = co.logo && !/^navigate\b/i.test(co.name || '') && store.photo(co.logo); send(res, up && existsSync(up) ? up : path.join(webDir, req.path === '/favicon.ico' ? 'login/favicon.ico' : 'login/icon.png')); });
}

// The same office at the public address of a server. Everything except the login page needs the password first.
export function publicApp(ctx) {
  const app = express(), { login, store, webDir } = ctx, co = () => company(store.get('org', 'setup')?.co); app.disable('x-powered-by');
  app.set('trust proxy', 'loopback'); // a web server on this machine, such as Caddy, says who is really asking and whether by https
  app.use((_req, res, next) => { guard(res); next(); });
  app.use(forApps(ctx)); // behind the office key, as everywhere
  const limit = rateLimit({ windowMs: 15 * 60e3, limit: 10, skipSuccessfulRequests: true, requestWasSuccessful: (_q, s) => s.statusCode !== 401, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many wrong passwords. Wait 15 minutes.' } });
  const cookie = (req, v, age) => `${COOKIE}=${v}; Path=/; HttpOnly; SameSite=Strict${req.secure ? '; Secure' : ''}${age === null ? '' : `; Max-Age=${age}`}`;
  app.get('/login', (_req, res) => res.set({ 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; script-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'" }).type('html').send(loginPage({ name: co().name, logo: !!(co().logo ? store.photo(co().logo) : ownLogo(co())), word: !!ownLogo(co())?.word })));
  signs(app, ctx);
  app.use('/login', express.static(path.join(webDir, 'login'), { index: false, redirect: false, setHeaders: res => res.set('cache-control', 'no-cache') }));
  app.post('/login', ownPage, limit, express.json({ limit: '4kb' }), async (req, res) => {
    const u = await login.who(req.body?.email, req.body?.password); if (!u) return res.status(401).json({ error: 'Wrong email or password' });
    const code = req.body.code; if (code === undefined) return res.json({ step: 'code' }); if (String(code).trim() !== DEMO_CODE) return res.status(401).json({ error: 'Wrong code' });
    res.set('set-cookie', cookie(req, login.ticket(u, req.body.remember === true), req.body.remember === true ? DAYS * 86400 : null)).json({ ok: true, name: u.name });
  });
  app.post('/logout', ownPage, (req, res) => res.set('set-cookie', cookie(req, '', 0)).json({ ok: true }));
  app.use((req, res, next) => (req.user = login.of(req)) ? next() : req.method === 'GET' && ['/', '/index.html'].includes(req.path) ? res.set('cache-control', 'no-store').redirect('/login') : res.status(401).json({ error: 'Sign in first' }));
  officePages(app, ctx, true); return app;
}

export function officeApp(ctx) {
  const app = express(), { port, about } = ctx; app.disable('x-powered-by');
  // Only this computer under its own name: a website cannot reach the office by pointing its name at this address.
  app.use((req, res, next) => { const h = req.headers.host; if (h !== `localhost:${port()}` && h !== `127.0.0.1:${port()}`) return res.status(403).json({ error: 'Open the office at http://localhost:' + port() }); guard(res); next(); });
  app.get('/health', (_req, res) => res.json({ app: 'ascent-office', data: about.dataId, background: about.background }));
  app.use(forApps(ctx)); signs(app, ctx); officePages(app, ctx, false); return app;
}

// The page itself, its database, photos and settings.
function officePages(app, { login, store, settings, writer, pages, lastSeen, webDir, port, network, about }, outside) {
  const local = express.Router(), json = express.json({ limit: '8mb' });
  local.use(ownPage);
  // At the public address everybody has an account. On this computer itself there is no login, and one may do everything.
  const me = req => outside ? req.user : null, role = req => me(req)?.role || 'admin', demo = req => role(req) === 'demo';
  const admin = (req, res, next) => role(req) === 'admin' ? next() : refuse(res), notUser = (req, res, next) => role(req) === 'user' ? refuse(res) : next(), refuse = res => res.status(403).json({ error: 'Not with this login' });
  // Salaries are closed to users, and a command chat to everybody but its owner.
  const hidden = (req, path) => (['org/pay', 'app/wages'].includes(path) && role(req) === 'user') || (path.startsWith('app/commands-') && path !== `app/commands-${me(req)?.id}`);
  local.use('/db/:c/:id', (req, res, next) => hidden(req, `${req.params.c}/${req.params.id}`) ? req.method === 'GET' ? res.json({ data: null }) : refuse(res) : next());
  const page = req => /^[\w-]{6,40}$/.exec(req.headers['x-page'] || '')?.[0];
  local.get('/db/:c', (req, res) => res.json({ docs: store.list(req.params.c).filter(d => !hidden(req, `${req.params.c}/${d.id}`)).map(d => ({ ...d, rev: store.rev(req.params.c, d.id) })) }));
  local.get('/db/:c/:id', (req, res) => res.json({ data: store.get(req.params.c, req.params.id) ?? null, rev: store.rev(req.params.c, req.params.id) }));
  local.post('/db/:c/:id', express.json({ limit: '16mb' }), async (req, res) => res.json(await store.change(req.params.c, req.params.id, req.body || {}, page(req))));
  // What the others have changed. One open page at a time does the work that must happen only once, such as the automation.
  local.get('/changes', (req, res) => { const l = store.since(req.query.since, page(req)); res.json({ mark: store.mark1, again: !l, docs: (l || []).filter(d => !hidden(req, d.path)), lead: pages.seen(page(req), me(req)?.id, req.query.away === '1') }); });
  local.put('/db/:c/:id', json, async (req, res) => { await store.put(req.params.c, req.params.id, req.body); res.json({ ok: true }); });
  local.delete('/db/:c/:id', async (req, res) => { await store.change(req.params.c, req.params.id, { now: null }, page(req)); res.json({ ok: true }); });
  local.post('/photo', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '8mb' }), async (req, res) => res.json({ id: await store.addPhoto(req.headers['content-type'], Buffer.isBuffer(req.body) ? req.body : null) }));

  const state = req => { const s = settings.data, host = req.headers.host; const u = me(req); /* The demo login is no secret: it has its own key and its own switch for salaries. */ return { outside, demo: demo(req), me: u && { id: u.id, name: u.name, email: u.email, role: u.role }, lead: pages.seen(page(req), u?.id), mark: store.mark1, address: `${outside ? req.protocol : 'http'}://${outside && /^[\w.:[\]-]+$/.test(host) ? host : '127.0.0.1:' + port()}/mcp`, key: role(req) === 'user' ? '' : demo(req) ? login.data.key : s.key, salaries: demo(req) ? !!login.data.salaries : s.salaries, network: s.network, networkError: network.error, networkAddresses: network.port ? lanAddresses().map(a => `http://${a}:${network.port}/mcp`) : [], aiOn: writer.on, ai: { service: s.ai.service, model: s.ai.model, hard: s.ai.hard, keys: Object.keys(s.ai.keys), claudeSignIn: s.ai.claudeSignIn, spare: s.ai.spare, error: writer.error, last: writer.last }, lastSeen: lastSeen(), ...(outside && role(req) !== 'admin' ? { node: '', file: '', data: '' } : { node: about.node, file: about.file, data: about.dataDir }) }; };
  local.get('/state', (req, res) => res.json(state(req)));
  const Change = z.strictObject({ salaries: z.boolean(), network: z.boolean() }).partial();
  local.post('/settings', notUser, json, async (req, res) => { const c = Change.safeParse(req.body); if (!c.success) return res.status(400).json({ error: 'Not a valid setting' }); if (demo(req)) { if ('network' in c.data) return refuse(res); await login.save(() => c.data); return res.json(state(req)); } await settings.save(c.data); if ('network' in c.data) await network.apply(); res.json(state(req)); });
  local.post('/key', notUser, async (req, res) => { await (demo(req) ? login : settings).renewKey(); res.json(state(req)); });

  // The accounts. Only admins see them; everybody may change the own password, except in the demo login.
  const Role = z.enum(['admin', 'user']), Text = z.string().trim(), Pass = z.string().max(200), user = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, here: pages.has(u.id) });
  const users = res => res.set('cache-control', 'no-store').json({ demo: login.data.demo, users: login.data.users.map(user) }), open = (_req, res, next) => login.data ? next() : res.status(404).json({ error: 'There is no public address yet' });
  const read = (schema, req) => { const r = schema.safeParse(req.body); if (!r.success) throw Object.assign(new Error('Not valid'), { status: 400, code: 'form' }); return r.data; };
  const small = express.json({ limit: '8kb' }), tries = rateLimit({ windowMs: 15 * 60e3, limit: 10, keyGenerator: req => me(req)?.id || 'here', skipSuccessfulRequests: true, message: { error: 'Too many attempts', code: 'tries' } });
  local.get('/users', open, admin, (_req, res) => users(res));
  local.post('/users', open, admin, small, async (req, res) => { const p = read(z.strictObject({ name: Text.max(80), email: Text.max(200), role: Role, password: Pass }), req), password = p.password || newPassword(); const u = await login.add({ ...p, password }); res.json({ demo: login.data.demo, users: login.data.users.map(user), made: { id: u.id, password } }); });
  local.post('/users/demo', open, admin, small, async (req, res) => { const { on } = read(z.strictObject({ on: z.boolean() }), req); await login.save(() => ({ demo: on })); users(res); });
  local.post('/users/:id', open, admin, small, async (req, res) => {
    const p = read(z.strictObject({ role: Role, password: Pass }).partial(), req), u = login.data.users.find(u => u.id === req.params.id); if (!u) return res.status(404).json({ error: 'No such account', code: 'gone' });
    if (u.id === me(req)?.id) return res.status(400).json({ error: 'Not your own account', code: 'self' }); const password = p.password === '' ? newPassword() : p.password; await login.edit(u.id, { ...p, ...(password !== undefined ? { password } : {}) });
    res.json({ demo: login.data.demo, users: login.data.users.map(user), ...(password !== undefined ? { made: { id: u.id, password } } : {}) });
  });
  local.delete('/users/:id', open, admin, async (req, res) => { if (req.params.id === me(req)?.id) return res.status(400).json({ error: 'Not your own account', code: 'self' }); await login.remove(req.params.id); users(res); });
  local.post('/me/password', open, tries, small, async (req, res) => {
    const u = me(req), p = read(z.strictObject({ old: Pass, password: Pass }), req); if (!u || u.role === 'demo') return refuse(res);
    if ((await login.who(u.email, p.old))?.id !== u.id) return res.status(400).json({ error: 'Wrong password', code: 'old' }); await login.edit(u.id, { password: p.password });
    const now = login.user(u.id); res.set('set-cookie', `${COOKIE}=${login.ticket(now, false)}; Path=/; HttpOnly; SameSite=Strict${req.secure ? '; Secure' : ''}`).json({ ok: true }); // stays signed in here
  });

  // Which AI writes. A key is taken in here and never given out again.
  const Service = z.enum(Object.keys(SERVICES)), Name = z.string().trim().max(200), each = v => z.partialRecord(Service, v);
  const Ai = z.strictObject({ service: z.enum(['off', ...Object.keys(SERVICES)]), model: each(Name), hard: each(Name), keys: each(z.string().trim().max(400)), claudeSignIn: z.boolean(), spare: z.boolean() }).partial();
  local.post('/ai/settings', notUser, json, async (req, res) => { const c = Ai.safeParse(req.body); if (!c.success) return res.status(400).json({ error: 'Not a valid setting' }); if (demo(req) && c.data.claudeSignIn) return refuse(res); await settings.setAi(c.data); writer.error = null; res.json(state(req)); });
  // The models a service offers now. A newly connected service gets a suitable one at once.
  local.get('/ai/models/:s', notUser, async (req, res) => {
    const s = Service.safeParse(req.params.s); if (!s.success) return res.status(404).json({ error: 'No such service' });
    try { const l = await models(s.data, writer.key(s.data)), now = settings.data.ai.model[s.data], connected = writer.key(s.data); if (connected && s.data !== 'claude' && l.length && !l.some(m => m.id === now)) await settings.setAi({ model: { [s.data]: pick(s.data, l) } }); res.json({ models: l, state: state(req) }); }
    catch (e) { res.json({ models: [], error: e.code && /^[a-z_]+$/.test(e.code) ? e.code : 'failed', state: state(req) }); }
  });

  // One JSON line per piece of text, then the whole text or an error.
  local.post('/ai', json, async (req, res) => {
    const { prompt, hard } = req.body || {}; if (typeof prompt !== 'string' || !prompt || prompt.length > 200000) return res.status(400).json({ error: 'No text' });
    const stop = new AbortController(), line = o => res.write(JSON.stringify(o) + '\n'); res.on('close', () => stop.abort()); res.type('application/x-ndjson');
    try { line({ text: await writer.write(prompt, { hard: !!hard, onText: d => line({ delta: d }), signal: stop.signal }) }); } catch (e) { if (!stop.signal.aborted) line({ error: e.code || 'failed' }); } res.end();
  });
  local.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/local', local);

  app.get('/_blob/:id', (req, res) => { const f = store.photo(req.params.id); f ? res.sendFile(f, { dotfiles: 'allow' }, e => { if (e && !res.headersSent) res.status(404).end(); }) : res.status(404).end(); });
  app.use(express.static(webDir, { dotfiles: 'ignore', setHeaders: res => res.set('cache-control', 'no-cache') }));
  app.use((_req, res) => res.status(404).type('text').send('Not found')); app.use(failed);
}
