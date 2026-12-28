// The web side: the office page with its database, and the address other apps use.
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import os from 'node:os';
import { z } from 'zod';
import { models, pick, SERVICES } from './ai.js';
import { createMcp } from './mcp.js';
import { ask, Refusal, TOOLS } from './tools.js';

const digest = v => createHash('sha256').update(String(v)).digest(), same = (a, b) => timingSafeEqual(digest(a), digest(b));
const failed = (e, _req, res, _next) => { const code = e.status || e.statusCode || 500; if (code >= 500) console.error(e); if (!res.headersSent) res.status(code).json({ error: code >= 500 ? 'Something went wrong on the server' : e.message }); else res.end(); };
export const lanAddresses = () => Object.values(os.networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal).map(a => a.address);

// For other apps: MCP at /mcp and the same answers as plain JSON at /api/<name>. Always behind the key.
function forApps({ engine, settings, seen }) {
  const r = express.Router(), limit = rateLimit({ windowMs: 60e3, limit: 20, skipSuccessfulRequests: true, requestWasSuccessful: (_q, s) => s.statusCode !== 401, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many wrong keys. Wait a minute.' } });
  r.use(['/mcp', '/api'], limit, (req, res, next) => {
    // The key protects these addresses, so a web app in a browser may use them too.
    res.set({ 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' });
    if (req.method === 'OPTIONS') return res.status(204).end();
    const [, key] = /^Bearer (.+)$/i.exec(req.headers.authorization || '') || []; if (!key || !same(key, settings.data.key)) return res.status(401).set('www-authenticate', 'Bearer').json({ error: 'Send the office key as: Authorization: Bearer <key>' });
    next();
  });
  // Every request stands alone, so an app never has to reconnect after a restart.
  r.post('/mcp', express.json({ limit: '1mb' }), async (req, res) => {
    // Some apps leave out half of the Accept header that the standard asks for. The answer is plain JSON anyway.
    const accept = 'application/json, text/event-stream'; req.headers.accept = accept; const i = req.rawHeaders.findIndex((h, n) => n % 2 === 0 && h.toLowerCase() === 'accept'); if (i < 0) req.rawHeaders.push('Accept', accept); else req.rawHeaders[i + 1] = accept;
    const server = createMcp(engine, settings, seen), transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transport.close(); server.close(); }); await server.connect(transport); await transport.handleRequest(req, res, req.body);
  });
  r.all('/mcp', (_req, res) => res.status(405).set('allow', 'POST').json({ error: 'Use POST' }));
  r.get('/api', (_req, res) => res.json({ questions: TOOLS.map(t => ({ address: `/api/${t.name}`, what: t.description, parameters: Object.keys(t.input) })) }));
  r.get('/api/:name', async (req, res) => {
    const t = TOOLS.find(t => t.name === req.params.name); if (!t) return res.status(404).json({ error: 'No such address. GET /api lists them all.' });
    const a = z.object(t.input).safeParse({ ...req.query }); if (!a.success) return res.status(400).json({ error: a.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') });
    seen(t.name); try { res.json(await ask(engine, settings, t, a.data)); } catch (e) { if (!(e instanceof Refusal)) throw e; res.status(422).json({ error: e.message }); }
  });
  return r;
}

// What the whole network may reach, when the owner allows it: only the address for apps, never the office itself.
export function networkApp(ctx) { const app = express(); app.disable('x-powered-by'); app.use(forApps(ctx)); app.use((_req, res) => res.status(404).json({ error: 'Not found' })); app.use(failed); return app; }

export function officeApp({ store, settings, engine, writer, seen, lastSeen, webDir, port, network, about }) {
  const app = express(), local = express.Router(), json = express.json({ limit: '8mb' }); app.disable('x-powered-by');
  // Only this computer under its own name: a website cannot reach the office by pointing its name at this address.
  app.use((req, res, next) => { const h = req.headers.host; if (h !== `localhost:${port()}` && h !== `127.0.0.1:${port()}`) return res.status(403).json({ error: 'Open the office at http://localhost:' + port() }); res.set({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' }); next(); });
  app.get('/health', (_req, res) => res.json({ app: 'ascent-office', data: about.dataId, background: about.background }));
  app.use(forApps({ engine, settings, seen }));

  // The page's own calls. Other websites cannot send this header here.
  local.use((req, res, next) => req.headers['x-office'] !== '1' || !['same-origin', undefined].includes(req.headers['sec-fetch-site']) ? res.status(403).json({ error: 'Only for the office page' }) : (res.set('cache-control', 'no-store'), next()));
  local.get('/db/:c', (req, res) => res.json({ docs: store.list(req.params.c) }));
  local.get('/db/:c/:id', (req, res) => res.json({ data: store.get(req.params.c, req.params.id) ?? null }));
  local.put('/db/:c/:id', json, async (req, res) => { await store.put(req.params.c, req.params.id, req.body); res.json({ ok: true }); });
  local.delete('/db/:c/:id', async (req, res) => { await store.delete(req.params.c, req.params.id); res.json({ ok: true }); });
  local.post('/photo', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '8mb' }), async (req, res) => res.json({ id: await store.addPhoto(req.headers['content-type'], Buffer.isBuffer(req.body) ? req.body : null) }));

  const state = () => { const s = settings.data; return { address: `http://127.0.0.1:${port()}/mcp`, key: s.key, salaries: s.salaries, network: s.network, networkError: network.error, networkAddresses: network.port ? lanAddresses().map(a => `http://${a}:${network.port}/mcp`) : [], aiOn: writer.on, ai: { service: s.ai.service, model: s.ai.model, hard: s.ai.hard, keys: Object.keys(s.ai.keys), claudeSignIn: s.ai.claudeSignIn, spare: s.ai.spare, error: writer.error, last: writer.last }, lastSeen: lastSeen(), node: about.node, file: about.file, data: about.dataDir }; };
  local.get('/state', (_req, res) => res.json(state()));
  const Change = z.strictObject({ salaries: z.boolean(), network: z.boolean() }).partial();
  local.post('/settings', json, async (req, res) => { const c = Change.safeParse(req.body); if (!c.success) return res.status(400).json({ error: 'Not a valid setting' }); await settings.save(c.data); if ('network' in c.data) await network.apply(); res.json(state()); });
  local.post('/key', async (_req, res) => { await settings.renewKey(); res.json(state()); });

  // Which AI writes. A key is taken in here and never given out again.
  const Service = z.enum(Object.keys(SERVICES)), Name = z.string().trim().max(200), each = v => z.partialRecord(Service, v);
  const Ai = z.strictObject({ service: z.enum(['off', ...Object.keys(SERVICES)]), model: each(Name), hard: each(Name), keys: each(z.string().trim().max(400)), claudeSignIn: z.boolean(), spare: z.boolean() }).partial();
  local.post('/ai/settings', json, async (req, res) => { const c = Ai.safeParse(req.body); if (!c.success) return res.status(400).json({ error: 'Not a valid setting' }); await settings.setAi(c.data); writer.error = null; res.json(state()); });
  // The models a service offers now. A newly connected service gets a suitable one at once.
  local.get('/ai/models/:s', async (req, res) => {
    const s = Service.safeParse(req.params.s); if (!s.success) return res.status(404).json({ error: 'No such service' });
    try { const l = await models(s.data, writer.key(s.data)), now = settings.data.ai.model[s.data], connected = writer.key(s.data); if (connected && s.data !== 'claude' && l.length && !l.some(m => m.id === now)) await settings.setAi({ model: { [s.data]: pick(s.data, l) } }); res.json({ models: l, state: state() }); }
    catch (e) { res.json({ models: [], error: e.code && /^[a-z_]+$/.test(e.code) ? e.code : 'failed', state: state() }); }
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
  app.use((_req, res) => res.status(404).type('text').send('Not found')); app.use(failed); return app;
}
