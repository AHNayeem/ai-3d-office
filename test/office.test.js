// Starts the built app.mjs the way a person does and talks to it from outside.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { Engine } from '../server/engine.js';
import { Autopilot } from '../server/autopilot.js';
import { Command } from '../web/js/command.js';
import { Mailer } from '../server/mail.js';
import { Settings } from '../server/settings.js';
import { Store } from '../server/store.js';
import { asked, env, mode, start as startAi } from './fake-ai.js';

const app = path.resolve(import.meta.dirname, '../app.mjs'), PORT = 5820; let dir, child, base, state, fake;
const local = (p, o = {}) => fetch(base + '/local' + p, { ...o, headers: { 'x-office': '1', 'content-type': 'application/json', ...o.headers } });
const set = async v => (await local('/settings', { method: 'POST', body: JSON.stringify(v) })).json();
const api = (p, key = state.key) => fetch(base + '/api/' + p, { headers: { authorization: 'Bearer ' + key } });
// fetch does not let a caller choose the Host header, plain http does.
const raw = (p, headers) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port: PORT, path: p, headers }, r => { r.resume(); ok(r.statusCode); }).on('error', no));
async function start() {
  child = spawn(process.execPath, [app], { env: { ...process.env, OFFICE_DATA: dir, OFFICE_NO_BROWSER: '1', PORT, ...env(fake) } });
  await new Promise((ok, no) => { child.stdout.on('data', d => String(d).includes('is running') && ok()); child.once('exit', c => no(Error('stopped ' + c))); child.stderr.on('data', d => console.error(String(d))); });
  base = `http://localhost:${PORT}`; state = await (await local('/state')).json();
}
const stop = () => new Promise(ok => { child.removeAllListeners('exit'); child.once('exit', ok); child.kill('SIGINT'); });

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'office-'));
  fake = await startAi(0); await start();
});
after(async () => { await stop(); fake.close(); fake.closeAllConnections(); await rm(dir, { recursive: true }); });

test('only the office page on this computer reaches the database', async () => {
  assert.equal((await fetch(base + '/local/state')).status, 403);
  assert.equal((await local('/state', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal(await raw('/local/state', { host: 'evil.example:' + PORT, 'x-office': '1' }), 403);
  assert.equal((await local('/db/secrets')).status, 400);
  assert.equal((await local('/db/tasks/..%2F..%2Fsettings', { method: 'PUT', body: '{}' })).status, 400);
  assert.equal((await fetch(base + '/data/settings.json')).status, 404);
  assert.equal((await fetch(base + '/..%2fdata%2fsettings.json')).ok, false);
});

test('other apps need the key', async () => {
  assert.equal((await fetch(base + '/api/office_now')).status, 401); assert.equal((await api('office_now', 'wrong')).status, 401);
  assert.equal((await fetch(base + '/mcp', { method: 'POST', body: '{}' })).status, 401);
  const r = await api('office_now'); assert.equal(r.status, 200); const d = await r.json(); assert.equal(d.demo, true); assert.ok(d.people.length > 10);
  assert.equal((await api('get_report?from=2026-02-31&to=2026-03-01')).status, 400); assert.equal((await api('nothing')).status, 404);
});

test('every question is answered over MCP, over HTTP and over stdio', async () => {
  const web = new Client({ name: 't', version: '1' }), pipe = new Client({ name: 't', version: '1' });
  await web.connect(new StreamableHTTPClientTransport(new URL(base + '/mcp'), { requestInit: { headers: { authorization: 'Bearer ' + state.key } } }));
  await pipe.connect(new StdioClientTransport({ command: process.execPath, args: [app, '--mcp'], env: { ...process.env, OFFICE_DATA: dir } }));
  const { tools } = await web.listTools(); assert.equal(tools.length, 23); assert.ok(tools.every(t => t.annotations.readOnlyHint));
  const name = (await web.callTool({ name: 'list_employees', arguments: {} })).structuredContent.people[0].name;
  for (const c of [web, pipe]) for (const t of tools) {
    const args = { get_employee: { person: name }, get_report: { from: '2026-12-01', to: '2026-12-24', include_sample: true }, get_day: { date: '2026-12-22', include_sample: true }, get_performance: { days: 30 } }[t.name] || {}, r = await c.callTool({ name: t.name, arguments: args });
    if (t.name === 'get_salary_sheet') { assert.equal(r.isError, true); continue; } assert.ok(!r.isError, t.name + ' ' + r.content[0].text); assert.equal(r.structuredContent.demo, true);
    assert.doesNotMatch(r.content[0].text, /"(basic|net|salary|pay)"/);
  }
  const no = await web.callTool({ name: 'get_employee', arguments: { person: 'Nobody Here' } }); assert.equal(no.isError, true);
  await set({ salaries: true }); for (const c of [web, pipe]) { const r = await c.callTool({ name: 'get_salary_sheet', arguments: {} }); assert.ok(r.structuredContent.people.length > 10); }
  await set({ salaries: false }); assert.equal((await pipe.callTool({ name: 'get_salary_sheet', arguments: {} })).isError, true); await web.close(); await pipe.close();
});

test('what the page saves is seen by other apps and is still there after a restart', async () => {
  const today = (await (await api('office_now')).json()).date;
  await local('/db/tasks/utest1', { method: 'PUT', body: JSON.stringify({ id: 'utest1', title: 'Order new chairs', detail: '', who: 'h1', pri: 'high', est: 60, rt: 1, at: 1, date: today, prog: 0, status: 'review', made: 1 }) });
  const has = async () => (await (await api('list_tasks?status=needs_approval')).json()).tasks.some(t => t.title === 'Order new chairs'); assert.equal(await has(), true);
  await stop(); await start(); assert.equal(await has(), true);
  await local('/db/tasks/utest1', { method: 'DELETE' }); assert.equal(await has(), false); assert.deepEqual((await readdir(path.join(dir, 'db/tasks'))).filter(f => f[0] === 'u'), []);
});

test('the name and details of the company, set in the page, reach reports and other apps', async () => {
  const was = (await (await local('/db/org/setup')).json()).data, co = { name: 'Test Holdings', address: 'Road 2, Dhaka', web: 'www.test.example', logo: 'x.png' };
  await local('/db/org/setup', { method: 'PUT', body: JSON.stringify({ ...(was || { hours: { open: 540, close: 1080, lunch: 780, grace: 15 } }), co }) });
  const now = await (await api('office_now')).json(); assert.deepEqual(now.company, { name: 'Test Holdings', address: 'Road 2, Dhaka', website: 'www.test.example' });
  const pipe = new Client({ name: 't', version: '1' }); await pipe.connect(new StdioClientTransport({ command: process.execPath, args: ['app.mjs', '--mcp'], env: { ...process.env, OFFICE_DATA: dir } })); assert.match(pipe.getInstructions(), /Test Holdings office/); await pipe.close();
  if (was) await local('/db/org/setup', { method: 'PUT', body: JSON.stringify(was) }); else await local('/db/org/setup', { method: 'DELETE' });
});

test('photos', async () => {
  const r = await local('/photo', { method: 'POST', body: new Uint8Array([1, 2, 3]), headers: { 'content-type': 'image/png' } }), { id } = await r.json(), p = await fetch(base + '/_blob/' + id);
  assert.equal(p.headers.get('content-type'), 'image/png'); assert.equal((await p.arrayBuffer()).byteLength, 3);
  assert.equal((await local('/photo', { method: 'POST', body: '<svg/>', headers: { 'content-type': 'image/svg+xml' } })).status, 400); assert.equal((await fetch(base + '/_blob/..%2Fsettings.json')).status, 404);
});

test('other computers reach the answers and never the page', async () => {
  const at = `http://127.0.0.1:${PORT + 100}`; await assert.rejects(fetch(at + '/api')); await set({ network: true });
  assert.equal((await fetch(at + '/api')).status, 401); assert.equal((await fetch(at + '/api', { headers: { authorization: 'Bearer ' + state.key } })).status, 200);
  assert.equal((await fetch(at + '/')).status, 404); assert.equal((await fetch(at + '/local/state', { headers: { 'x-office': '1' } })).status, 404); await set({ network: false }); await assert.rejects(fetch(at + '/api'));
});

test('a new key replaces the old one', async () => { const old = state.key; state = await (await local('/key', { method: 'POST' })).json(); assert.equal((await api('office_now', old)).status, 401); assert.equal((await api('office_now')).status, 200); });

const ai = async hard => { const r = await local('/ai', { method: 'POST', body: JSON.stringify({ prompt: 'Hello', hard }) }); return (await r.text()).trim().split('\n').map(JSON.parse); };
const setAi = async v => (await local('/ai/settings', { method: 'POST', body: JSON.stringify(v) })).json(), models = async s => (await local('/ai/models/' + s)).json(), end = async () => (await ai()).at(-1);

test('nothing is sent before a key is saved', async () => { const s = await (await local('/state')).json(); assert.equal(s.ai.service, 'gemini'); assert.equal(s.aiOn, false); assert.deepEqual(await ai(), [{ error: 'off' }]); assert.equal((await models('gemini')).error, 'no_key'); assert.equal(asked.length, 0); });

test('free services: free models are listed, one is picked, another can be chosen', async () => {
  await setAi({ keys: { gemini: 'secret-gem' } }); const g = await models('gemini'); assert.deepEqual(g.models.map(m => m.id), ['gemini-2.5-flash', 'gemini-3.5-flash']); assert.equal(g.state.ai.model.gemini, 'gemini-3.5-flash'); assert.equal(g.state.aiOn, true);
  const l = await ai(); assert.equal(l.at(-1).text, 'Hello from gemini'); assert.equal(l.slice(0, -1).map(q => q.delta).join(''), 'Hello from gemini'); assert.equal(asked.at(-1).key, 'secret-gem');
  await setAi({ model: { gemini: 'gemini-2.5-flash' }, hard: { gemini: 'gemini-3.5-flash' } }); await ai(); assert.equal(asked.at(-1).body.model, 'gemini-2.5-flash'); await ai(true); assert.equal(asked.at(-1).body.model, 'gemini-3.5-flash');
  await setAi({ service: 'groq', keys: { groq: 'secret-groq' } }); assert.deepEqual((await models('groq')).models.map(q => q.id), ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b']); assert.equal((await end()).text, 'Hello from groq');
  await setAi({ keys: { openrouter: 'secret-or' } }); assert.deepEqual((await models('openrouter')).models.map(q => q.id), ['b/free:free']);
  assert.doesNotMatch(await (await local('/state')).text(), /secret-/); assert.equal((await stat(path.join(dir, 'settings.json'))).mode & 0o777, 0o600);
});

test('another free service takes over only when that is allowed, and never the paid one', async () => {
  mode.groq = 'limit'; await setAi({ keys: { claude: 'secret-claude' } }); assert.deepEqual(await ai(), [{ error: 'rate_limited' }]); await setAi({ spare: true }); assert.equal((await end()).text, 'Hello from gemini');
  mode.gemini = mode.openrouter = 'auth'; assert.deepEqual(await ai(), [{ error: 'rate_limited' }]); assert.ok(!asked.some(q => q.service === 'claude')); mode.groq = mode.gemini = mode.openrouter = 'ok'; await setAi({ spare: false });
});

test('Claude is used only when chosen, and deleted keys are gone', async () => {
  await setAi({ service: 'claude' }); assert.equal((await end()).text, 'Good morning'); assert.equal(asked.at(-1).body.model, 'claude-opus-5-6'); assert.equal(asked.at(-1).body.fallbacks, 'default'); mode.claude = 'auth'; assert.deepEqual(await ai(), [{ error: 'auth' }]); mode.claude = 'refusal'; assert.deepEqual(await end(), { error: 'refused' }); mode.claude = 'ok';
  await setAi({ service: 'off', keys: { claude: '', groq: '', gemini: '', openrouter: '' } }); assert.deepEqual(await ai(), [{ error: 'off' }]); assert.doesNotMatch(await readFile(path.join(dir, 'settings.json'), 'utf8'), /secret-/);
});

test('settings of the first version are taken over', async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), 'office-')), f = path.join(d, 'settings.json'); await writeFile(f, '{"key":"office_x","salaries":true,"network":false,"ai":"off","aiKey":""}'); let s = await new Settings(d).load(); assert.equal(s.data.key, 'office_x'); assert.equal(s.data.salaries, true); assert.equal(s.data.ai.service, 'gemini');
  await writeFile(f, '{"key":"office_x","ai":"key","aiKey":"k1"}'); s = await new Settings(d).load(); assert.equal(s.data.ai.service, 'claude'); assert.equal(s.data.ai.keys.claude, 'k1'); await rm(d, { recursive: true });
});

test('days are recorded without the page', async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(d).load(); let t = { date: '2026-12-29', min: 720 }; const e = new Engine(store, { clock: () => t });
  assert.equal(await e.record(), true); assert.equal(await e.record(), false, 'not twice within five minutes'); const noon = store.get('days', '2026-12-29'); assert.ok(noon.until < noon.end);
  store.changed.clear(); t = { date: '2026-12-29', min: 1300 }; assert.equal(await e.record(), true); const v = store.get('days', '2026-12-29'); assert.ok(v.until >= v.end); assert.ok(Object.values(v.att).every(a => a.out)); for (const [k, a] of Object.entries(noon.att)) assert.equal(v.att[k].in, a.in);
  store.changed.clear(); assert.equal(await e.record(), false, 'the day is complete'); t = { date: '2027-01-01', min: 700 }; assert.equal(await e.record(), false, 'Friday is a day off'); await rm(d, { recursive: true });
});

test('device settings made in the page change what other apps read', async () => {
  const one = async q => (await (await api('get_devices' + q)).json()), a = await one(''); assert.equal(a.sampleReadings, true); assert.equal(new Set(a.devices.map(d => d.system)).size, 12); assert.ok(a.devices.some(d => d.system === 'face')); assert.equal(a.emergencyOverride, false);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date()); assert.equal((await local('/db/app/devices', { method: 'PUT', body: JSON.stringify({ date: day, base: { 'light:fin': 'off' }, log: [{ at: 0, k: 'alarm', v: true }, { at: 0, k: 'cam:it', v: 'off' }] }) })).ok, true);
  const b = await one(''); assert.equal(b.emergencyOverride, true); assert.ok(b.rooms.every(r => r.lightOn && !r.acRunning)); assert.ok(b.devices.filter(d => d.system === 'door').every(d => d.access === 'held_open')); assert.equal(b.devices.find(d => d.id === 'cam:it').setting, 'off');
  assert.equal((await one('?system=door&room=finance')).devices.length, 1); assert.equal((await api('get_devices?room=nowhere')).status, 422);
  const e = await (await api('get_energy?days=5')).json(); assert.equal(e.days.length, 5); assert.ok(Math.abs(Object.values(e.todayByUse).reduce((n, v) => n + v, 0) - e.todayKwh) < .05);
});

test('an app with a simple MCP client connects and gets plain tool descriptions', async () => {
  const url = state.address, post = (body, h = {}) => fetch(url, { method: 'POST', headers: { authorization: 'Bearer ' + state.key, 'content-type': 'application/json', ...h }, body: JSON.stringify({ jsonrpc: '2.0', ...body }) }); assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/mcp$/);
  const hello = await (await post({ id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'app', version: '1' } } }, { accept: 'application/json' })).json(); assert.equal(hello.result.serverInfo.name, 'ascent-office');
  assert.equal((await post({ method: 'notifications/initialized' })).status, 202); const { tools } = (await (await post({ id: 2, method: 'tools/list' })).json()).result; assert.equal(tools.length, 23);
  for (const t of tools) for (const [k, p] of Object.entries(t.inputSchema.properties)) { assert.equal(typeof p.type, 'string', `${t.name}.${k}`); assert.ok(!('anyOf' in p) && !('const' in p)); }
  for (const args of [{ days: 30 }, { days: '7' }]) assert.ok((await (await post({ id: 3, method: 'tools/call', params: { name: 'get_performance', arguments: args } })).json()).result.structuredContent.office);
  assert.equal((await fetch(url, { headers: { authorization: 'Bearer ' + state.key, accept: 'text/event-stream' } })).status, 405);
  assert.equal((await fetch(url, { method: 'POST', body: '{}' })).status, 401);
});

test('while the page is closed the notes of a meeting are kept, written and marked as mailed', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load(), engine = new Engine(store, { clock: () => ({ date: '2026-12-28', min: 710 }) }); let asked = 0; const writer = { on: true, write: async p => { asked++; assert.match(p, /REPORTS/); return 'Clean notes.'; } }, mailer = new Mailer({ store, engine, writer }), id = 'team0-2026-12-28';
  try {
    await mailer.tick(true); assert.equal(store.get('meetings', id), undefined); await mailer.tick(false); await mailer.tick(false); const m = store.get('meetings', id); assert.equal(asked, 1); assert.equal(m.notes, 'Clean notes.'); assert.ok(m.minutes.lines.length > 2);
    assert.ok(m.mailed.to.length > 3); assert.equal(m.mailed.to[0].id, 'ceo'); assert.ok(m.mailed.to.every(q => q.mail.endsWith('@navigategroup.com'))); assert.equal(store.get('meetings', 'team1-2026-12-28'), undefined);
  } finally { await rm(box, { recursive: true }); }
});

test('activity, solar and minutes for other apps, without private data', async () => {
  const get = async p => { const r = await api(p), d = await r.json(); assert.equal(r.status, 200, p + JSON.stringify(d).slice(0, 200)); return d; };
  const a = await get('get_activity?date=2026-12-22&include_sample=true'); assert.ok(a.people.length > 10); const p = a.people.find(p => p.type === 'employee' && p.minutes.work > 60); assert.ok(p.minutes.idle + p.minutes.walking + p.minutes.chatting > 0); const one = await get(`get_activity?date=2026-12-22&include_sample=true&person=${p.id}`); assert.ok(one.people[0].timeline.length > 3);
  const s = await get('get_solar?days=5'); assert.equal(s.days.length, 5); assert.ok(s.days[0].madeKwh > 20); assert.equal((await api('get_activity?date=2026-12-22')).status, 422);
  for (const t of ['list_employees', 'office_now', 'get_employee?person=' + p.id, 'list_meetings']) assert.doesNotMatch(await (await api(t)).text(), /@|"faith"|"email"/);
});

test('the command box knows the whole office at every hour, also during a meeting', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load();
  try { for (const min of [500, 562, 690, 790, 940, 1100]) { const sim = await new Engine(store, { clock: () => ({ date: '2026-12-28', min }) }).now(), C = new Command(sim, sim.org, null, { hint: () => ['a', 'b', 'c'] }); assert.match(C.facts(), /TASKS/); const r = await C.ask('where is software development team today?'); assert.match(r.reply, /^Software Development: \d of \d/, min + ' ' + r.reply); assert.match((await C.ask('Finance team ke kothay?')).reply, /are in the office now/); assert.ok((await C.ask('something else entirely?')).reply.length > 40); } }
  finally { await rm(box, { recursive: true }); }
});

test('a running meeting can be ended by command, with full notes, once', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load(), id = 'team0-2026-12-28'; let min = 664, mailed = [];
  try {
    const sim = await new Engine(store, { clock: () => ({ date: '2026-12-28', min }) }).now(), C = new Command(sim, sim.org, null, { hint: () => ['a', 'b', 'c'], mailNotes: i => mailed.push(i) });
    assert.ok(sim.notes.running()); assert.ok(sim.notes.live(id).length); const r = C.run({ do: 'mailnotes' }); assert.ok(r.ok, r.en); assert.ok(sim.notes.running());
    for (const t of ['Meeting is over, now send the notes to everyone.', 'meeting over']) { const q = await C.ask(t); assert.ok(q.acts.length && q.acts.every(a => a.ok), t); assert.equal(sim.notes.running(), null); }
    const m = sim.hr.meeting(id); assert.equal(m.end, 664); assert.ok(m.minutes.here.every(w => w === 'ceo' || m.minutes.lines.some(l => l.w === w))); assert.deepEqual(new Set(mailed), new Set([id]));
  } finally { await rm(box, { recursive: true }); }
});

test('a visitor goes to reception, the lounge, the host and home again; the services answer', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load(); let min = 715;
  try {
    const sim = await new Engine(store, { clock: () => ({ date: '2026-12-28', min }) }).now(), C = new Command(sim, sim.org, null, { hint: () => ['a', 'b', 'c'], error: e => [e.message, e.message] }), V = sim.visitors, F = sim.fac;
    const r = C.run({ do: 'visitor', name: 'Ann Lee', company: 'Maple', who: 'ceo', minutes: 5 }); assert.ok(r.ok, r.en); const id = r.k.slice(4), seen = []; for (; min < 745; min += .5) { sim.step(); const s = V.step(V.get(id)); if (seen.at(-1) !== s) seen.push(s); } assert.deepEqual(seen.filter(s => s !== 'soon'), ['desk', 'lounge', 'meet', 'bye', 'gone']);
    assert.match(JSON.stringify(await C.ask('ke ke visitor asche aj?')), /Ann Lee/); assert.match(JSON.stringify(await C.ask('parking e koyta gari ache?')), /P10/); assert.match(C.facts(), /VISITORS TODAY[\s\S]*SERVICES/); assert.ok(sim.record().visitors.some(v => v.name === 'Ann Lee' && v.out));
    const v = await C.ask('visitor John Smith ashbe 3:30 pm interview'); assert.ok(v.acts[0]?.ok, JSON.stringify(v)); assert.equal(V.list().find(q => q.name === 'John Smith').at, 930); const n = await C.ask('notice: office closes early on Thursday'); assert.ok(n.acts[0].ok); assert.match(F.notices()[0].en, /^office closes early/);
    assert.equal(F.parking().length, 10); const k = F.stock()[0]; assert.ok(C.run({ do: 'order', item: k.id }).ok); assert.ok(F.stock()[0].way > 80); min = 1000; sim.step(); assert.ok(F.stock()[0].n >= k.n); assert.ok(F.parcels().length && F.fixes().length && F.air().length && F.lunch().list.length > 5); assert.ok(F.calendar(30).every(q => q.date >= '2026-12-28'));
    assert.ok((await C.ask('fire drill shuru koro')).acts[0].ok); for (const i of F.drill.list) { F.drill.t += 3; F.arrived(i); } assert.ok(F.drill.all > 10); assert.ok(C.run({ do: 'drill', end: true }).ok); assert.equal(F.d.drills.length, 1);
  } finally { await rm(box, { recursive: true }); }
});

test('answers take the form of their data, and it can be saved', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load();
  try {
    const sim = await new Engine(store, { clock: () => ({ date: '2026-12-28', min: 940 }) }).now(), C = new Command(sim, sim.org, null, { reply() {}, hint: () => ['a', 'b', 'c'], error: e => [e.message, e.message] }), kinds = r => r.views.map(q => q.k).join();
    const m = await C.ask('Ryan last month report'); assert.equal(m.reply, 'Ryan Campbell, November 2026'); assert.equal(kinds(m), 'num,cols,stack,table,table'); assert.equal(m.views[1].items.length, m.views.at(-1).rows.length); assert.equal(kinds(await C.ask('tar aj er report dao')).slice(0, 9), 'num,stack');
    assert.equal(kinds(await C.ask('attendance dekhao')), 'num,table'); assert.equal(kinds(await C.ask('stock?')), 'bars'); assert.equal((await C.ask('what is the capital of Canada?')).views.length, 0); assert.equal((await C.ask('Tell Ryan to write the monthly report')).acts[0].ok, true);
    // An AI chooses the form; the figures still come from the office. Damaged requests do no harm.
    sim.ai = async () => ({ text: '{"reply":"Two were late.","view":[{"v":"person","who":"h9","from":"2026-11-01","to":"2026-11-30"},{"v":"nonsense"},null,{"v":"table","head":["A"],"rows":[["1"],["2"]]}],"do":[]}' }); const a = await C.ask('report?'); assert.equal(a.reply, 'Two were late.'); assert.deepEqual(a.views[0], m.views[0]);
    const long = 'A long letter with rain and paper in it. '.repeat(12); sim.ai = async () => ({ text: JSON.stringify({ reply: long, do: [] }) }); const t = await C.ask('Write a letter about rain'); assert.equal(t.reply, long); assert.equal(t.views.length, 0);
    const flat = v => !Array.isArray(v) || !v.some(Array.isArray), walk = v => { assert.notEqual(v, undefined); assert.ok(flat(v)); if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(m.views); walk(a.views);
  } finally { await rm(box, { recursive: true }); }
});

test('the automation runs without a page, once each, and gives everything back the next morning', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load(); let now = { date: '2026-12-28', min: 583 };
  try {
    const engine = new Engine(store, { clock: () => ({ ...now }) }), pilot = new Autopilot({ store, engine }), run = async to => { for (; now.min < to; now.min++) await pilot.tick(false); };
    await pilot.tick(true); assert.equal(store.get('app', 'auto'), undefined); await run(590); assert.equal(store.list('tasks').filter(t => t.data.repeat === 'demo1').length, 1);
    now.min = 1100; await run(1135); let s = await engine.now(); assert.equal(s.dev.get('ac:dev', 'auto'), 'off'); now.min = 1199; await run(1204); s = await engine.now(); assert.equal(s.dev.get('light:dev', 'auto'), 'off');
    const log = s.auto.log().map(q => q.en); assert.equal(new Set(log.filter(q => /8:00 pm|Everybody/.test(q))).size, 2); assert.equal(log.filter(q => /8:00 pm/.test(q)).length, 1); assert.equal(store.list('tasks').filter(t => t.data.repeat === 'demo1').length, 1);
    now = { date: '2026-12-29', min: 500 }; await run(502); s = await engine.now(); assert.equal(s.dev.get('light:dev', 'auto'), 'auto'); assert.equal(s.dev.get('ac:dev', 'auto'), 'auto');
    // A faulty device opens a repair by itself, and works again when that is done.
    now.min = 660; s = await engine.now(); s.db = { doc: p => ({ set: d => store.put(...p.split('/'), JSON.parse(JSON.stringify(d))) }) }; s.auto.tryFault('net:wifi-c'); await s.q; now.min = 662; s = await engine.now(); const dev = () => s.dev.reading(s.dev.list().find(d => d.id === 'net:wifi-c')); assert.match(dev().text[0], /being repaired/); assert.match(s.fac.fixes()[0].en, /Wi-Fi/); now.min = 710; s = await engine.now(); assert.match(dev().text[0], /devices/);
    const C = new Command(s, s.org, null, { hint: () => ['a', 'b', 'c'], error: e => [e.code || e.message, ''] }), says = async t => (await C.ask(t)).acts.map(a => a.en).join(); assert.match(await says('protidin rat 9 tay shob light bondho koro'), /Every day at 9:00 pm: lights off/); assert.match(await says('প্রতি সোমবার সকাল ১১টায় মেগানকে বলো রিপোর্ট দিতে'), /every Monday at 11:00, Megan/); assert.match(await says('visitor ele amake janao'), /When a visitor arrives/);
    assert.equal(C.run({ do: 'rule', when: { k: 'nonsense' }, then: {} }).ok, false); assert.equal(C.run({ do: 'link', id: 'air', on: false }).ok, true); assert.equal(s.auto.links().find(l => l.id === 'air').on, false);
  } finally { await store.queue; await rm(box, { recursive: true }); }
});

test('business: payroll and tenders are decided once, amounts of salaries stay private, orders are followed', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load(), clock = { date: '2026-12-28', min: 640 };
  try {
    const as = async () => { const s = await new Engine(store, { clock: () => ({ ...clock }) }).now(); s.db = { doc: p => ({ set: d => store.put(...p.split('/'), JSON.parse(JSON.stringify(d))) }) }; return s; };
    const s = await as(), B = s.biz; assert.equal(B.payroll().step, 'ask'); assert.ok(s.alerts().some(a => a.type === 'biz')); assert.ok(B.approvePay()); assert.equal(B.approvePay(), null);
    const d = B.addDeal({ client: 'Moose Cafe', work: 'Website', value: 90000 }), i = B.addInvoice({ client: 'Moose Cafe', text: 'Website', sum: 90000 }), t = B.addTender({ body: 'City', title: 'Signs', value: 900000, days: 20 }); B.decide(t.id, true); B.setPaid(i.id); B.move(d.id, 'won'); await s.q;
    s.track.order({ id: 'o1', who: 'h3', text: 'Check the backup' }); s.track.end('o1', 'Done'); await store.put('app', 'track', JSON.parse(JSON.stringify(s.track.day)));
    assert.ok(!JSON.stringify(store.list('app').find(q => q.id === 'biz')).includes('"pay":{"2026')); const z = await as(); assert.equal(z.biz.payroll().ok, B.payroll().ok); assert.equal(z.biz.bid(t.id).go, 'yes'); assert.equal(z.biz.invoice(i.id).state, 'paid'); assert.equal(z.biz.deal(d.id).stage, 'won'); assert.equal(z.track.day.orders[0].say, 'Done');
    const C = new Command(z, z.org, null, { reply() {}, hint: () => ['a', 'b', 'c'], error: e => [e.message, e.message] }), f = C.business(); assert.match(f, /BUSINESS/); assert.ok(!f.includes(String(z.biz.payroll().total))); assert.match((await C.ask('Where was Lucas at 10:30?')).reply, /^Lucas Bergeron, at 10:30/);
  } finally { await rm(box, { recursive: true, force: true }); }
});

test('CPD buys: quotations, approval, order, delivery, and it is all there without a page', async () => {
  const box = await mkdtemp(path.join(os.tmpdir(), 'office-')), store = await new Store(box).load(); let now = { date: '2026-12-28', min: 600 };
  try {
    const engine = new Engine(store, { clock: () => ({ ...now }) }), pilot = new Autopilot({ store, engine }), run = async to => { for (; now.min < to; now.min += 2) await pilot.tick(false); };
    const as = async () => { const s = await engine.now(); s.db = { doc: p => ({ set: d => store.put(...p.split('/'), JSON.parse(JSON.stringify(d))) }) }; return s; };
    let s = await as(), q = s.buy.add({ item: 'chair', qty: 2, by: 'h1', why: 'new colleague' }); await s.q; assert.equal(s.buy.step(q), 'quote'); assert.equal(q.quotes.length, 3); assert.equal(q.need, true);
    // Nothing is ordered before the Director or the CEO has said yes, however long it takes.
    await run(720); s = await as(); assert.equal(s.buy.get(q.id).step, 'ceo'); assert.ok(s.alerts().some(a => a.type === 'buy'));
    s.buy.decide(q.id, 'ok'); await s.q; const seen = []; for (; now.min < 1075; now.min += 5) { await pilot.tick(false); const v = (await engine.now()).buy.get(q.id).step; if (seen.at(-1) !== v) seen.push(v); } assert.ok(seen.includes('order') && seen.includes('way'), seen.join());
    now = { date: '2027-01-14', min: 700 }; s = await as(); assert.equal(s.buy.get(q.id).step, 'done'); assert.ok(s.buy.assets().some(a => a.item === 'chair' || /chair/i.test(a.en)));
    // A rejected one is never ordered and costs nothing.
    now = { date: '2026-12-28', min: 800 }; s = await as(); const before = s.buy.spent(), n = s.buy.add({ item: 'laptop', qty: 1, by: 'h1', why: '' }); now.min = 860; s.step(); s.buy.decide(n.id, 'no', { note: 'later' }); await s.q; s = await as(); assert.equal(s.buy.get(n.id).step, 'no'); assert.equal(s.buy.spent(), before);
    // Supplies at agreed prices go without asking.
    const C = new Command(s, s.org, null, { reply() {}, hint: () => ['a', 'b', 'c'], error: e => [e.code || e.message, ''] }), k = s.fac.stock()[0]; assert.ok(C.run({ do: 'order', item: k.id }).ok); assert.ok(s.buy.list('2026-12-28').some(b => b.std && !b.need));
    assert.match((await C.ask('Ryan r jonno 2 ta laptop kino')).acts[0].en, /2 × Laptop, for Ryan/); assert.equal((await C.ask('purchase order lagle amake janao')).acts[0].k, 'auto:rule'); await s.q; await C.sim.q;
  } finally { await store.queue; await rm(box, { recursive: true }); }
});

test('the public address lets nobody in without the login', async () => {
  const dir2 = await mkdtemp(path.join(os.tmpdir(), 'office-')), port = 5870, out = `http://127.0.0.1:${port}`, env2 = { ...process.env, OFFICE_DATA: dir2, OFFICE_NO_BROWSER: '1', PORT: 5860, PUBLIC_PORT: port, ...env(fake) };
  const run = (args, input) => new Promise(ok => { const c = spawn(process.execPath, [app, ...args], { env: env2 }); let t = ''; c.stdout.on('data', d => t += d); c.once('exit', code => ok({ code, t })); c.stdin.end(input); });
  const key = async () => JSON.parse(await readFile(path.join(dir2, 'settings.json'), 'utf8')).key, up = async () => { const c = spawn(process.execPath, [app], { env: env2 }); await new Promise(ok => c.stdout.on('data', d => String(d).includes('is running') && ok())); return c; }, down = c => new Promise(ok => { if (c.exitCode !== null || c.signalCode) return ok(); c.once('exit', ok); c.kill('SIGINT'); });
  const login = (password, h = {}, email = 'Me@Example.com', remember = true) => fetch(out + '/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-office': '1', ...h }, body: JSON.stringify({ email, password, code: '123456', remember }) });
  let c = await up(); try {
    await assert.rejects(fetch(out + '/login')); const old = await key(); await down(c);
    assert.notEqual((await run(['--login', 'own'], 'me@example.com\nshort\n')).code, 0); assert.notEqual((await run(['--login', 'own'], 'me\na long password\n')).code, 0); assert.notEqual((await run(['--login', 'own'], 'demo@navigategroup.com\na long password\n')).code, 0); await assert.rejects(readFile(path.join(dir2, 'login.json'))); assert.equal((await run(['--login', 'own'], 'me@example.com\na long password\n')).code, 0); assert.notEqual(await key(), old);
    assert.equal((await stat(path.join(dir2, 'login.json'))).mode & 0o077, 0); assert.ok(!(await readFile(path.join(dir2, 'login.json'), 'utf8')).includes('a long password'));
    c = await up(); const first = await fetch(out + '/', { redirect: 'manual' }); assert.equal(first.status, 302); assert.equal(first.headers.get('location'), '/login');
    for (const p of ['/local/state', '/local/db/org', '/js/main.js', '/local.js', '/_blob/x', '/health', '/index.html/', '//', '/%2e%2e/data/settings.json', '/LOCAL/state']) assert.equal((await fetch(out + p, { headers: { 'x-office': '1' }, redirect: 'manual' })).status, 401, p);
    assert.equal((await fetch(out + '/api/office_now')).status, 401); assert.equal((await fetch(out + '/api/office_now', { headers: { authorization: 'Bearer ' + await key() } })).status, 200);
    assert.equal((await login('wrong password')).status, 401); assert.equal((await login({ a: 1 })).status, 401); assert.equal((await login('a long password', {}, 'you@example.com')).status, 401); assert.equal((await login('a long password', { 'x-office': '' })).status, 403); assert.equal((await login('a long password', { 'sec-fetch-site': 'cross-site' })).status, 403);
    { const go = code => fetch(out + '/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-office': '1' }, body: JSON.stringify({ email: 'me@example.com', password: 'a long password', code }) }), one = await go(); assert.equal(one.status, 200); assert.equal((await one.json()).step, 'code'); assert.equal(one.headers.get('set-cookie'), null); const two = await go('111111'); assert.equal(two.status, 401); assert.equal(two.headers.get('set-cookie'), null); }
    const ok = await login('a long password'), set = ok.headers.get('set-cookie'), cookie = set.split(';')[0]; assert.equal(ok.status, 200); assert.match(set, /HttpOnly; SameSite=Strict; Max-Age=2592000/); assert.doesNotMatch((await login('a long password', {}, undefined, false)).headers.get('set-cookie'), /Max-Age/); for (const p of ['/login', '/login/login.css', '/login/login.js', '/login/scene.js', '/login/aiart.js', '/login/logo']) assert.equal((await fetch(out + p)).status, 200, p); assert.equal((await fetch(out + '/login/../js/main.js')).status, 401);
    const at = (p, h) => fetch(out + p, { headers: { cookie, 'x-office': '1', ...h }, redirect: 'manual' }); assert.equal((await at('/')).status, 200); const s = await (await at('/local/state')).json(); assert.equal(s.outside, true); assert.equal(s.address, out + '/mcp');
    assert.equal((await at('/local/state', { 'x-office': '' })).status, 403); assert.equal((await at('/local/state', { cookie: cookie.slice(0, -2) + 'xx' })).status, 401);
    const [id, , sign] = cookie.split('.'); assert.equal((await at('/local/state', { cookie: `${id}.${Date.now() + 9e11}.${sign}` })).status, 401);
    for (let i = 0; i < 10; i++) await login('wrong password'); assert.equal((await login('a long password')).status, 429);
    await down(c); await run(['--login', 'own'], 'me@example.com\nanother password\n'); c = await up(); assert.equal((await at('/local/state')).status, 401);
    await down(c); assert.match((await run(['--login', 'demo'], '')).t, /^office@navigategroup\.com demo12345 5870/); c = await up(); { const r = await login('demo12345', {}, 'demo@navigategroup.com'); assert.equal(r.status, 200); const h = { cookie: r.headers.get('set-cookie').split(';')[0], 'x-office': '1', 'content-type': 'application/json' }, s = await (await fetch(out + '/local/state', { headers: h })).json(); assert.deepEqual([s.demo, s.data, s.file], [true, '', '']); const real = await key(), ask = (k, q = 'office_now') => fetch(out + '/api/' + q, { headers: { authorization: 'Bearer ' + k } }), post = async (p, v) => { const r = await fetch(out + '/local' + p, { method: 'POST', headers: h, body: JSON.stringify(v) }); return { status: r.status, ...await r.json() }; };
      assert.match(s.key, /^office_shared_/); assert.ok(!JSON.stringify(s).includes(real)); assert.equal((await ask(s.key)).status, 200);
      const mcp = new Client({ name: 't', version: '1' }); await mcp.connect(new StreamableHTTPClientTransport(new URL(s.address), { requestInit: { headers: { authorization: 'Bearer ' + s.key } } })); assert.equal((await mcp.listTools()).tools.length, 23); await mcp.close();
      assert.equal((await ask(s.key, 'get_salary_sheet')).status, 422); assert.equal((await post('/settings', { salaries: true })).salaries, true); assert.equal((await ask(s.key, 'get_salary_sheet')).status, 200); assert.equal((await ask(real, 'get_salary_sheet')).status, 422);
      assert.equal((await post('/settings', { network: true })).status, 403); assert.equal((await post('/ai/settings', { claudeSignIn: true })).status, 403); const ai = await post('/ai/settings', { keys: { gemini: 'secret-ai-key' } }); assert.deepEqual(ai.ai.keys, ['gemini']); assert.ok(!JSON.stringify(ai).includes('secret-ai-key'));
      const k2 = (await post('/key', {})).key; assert.notEqual(k2, s.key); assert.equal((await ask(s.key)).status, 401); assert.equal((await ask(k2)).status, 200); assert.equal(await key(), real);
      // The first forms of the login file: the demo login gets a key, the owner's login becomes the first admin.
      await down(c); const f = path.join(dir2, 'login.json'), now = JSON.parse(await readFile(f, 'utf8')), old = { port, salt: now.users[0].salt, hash: now.users[0].hash, secret: now.secret };
      await writeFile(f, JSON.stringify({ ...old, email: 'demo@navigategroup.com', demo: true })); c = await up(); const h3 = { ...h, cookie: (await login('demo12345', {}, 'demo@navigategroup.com')).headers.get('set-cookie').split(';')[0] }, k3 = (await (await fetch(out + '/local/state', { headers: h3 })).json()).key; assert.equal((await ask(k3)).status, 200);
      await down(c); await writeFile(f, JSON.stringify({ ...old, email: 'me@example.com', demo: false })); c = await up(); const s4 = await (await fetch(out + '/local/state', { headers: { ...h, cookie: (await login('another password')).headers.get('set-cookie').split(';')[0] } })).json(); assert.deepEqual([s4.me.role, s4.demo, s4.key], ['admin', false, real]); assert.equal((await ask(k3)).status, 401); await down(c); await run(['--login', 'demo'], ''); c = await up(); }
    { const r = await login('demo12345', {}, 'demo@navigategroup.com'), h = { cookie: r.headers.get('set-cookie').split(';')[0], 'x-office': '1', 'content-type': 'application/json' }; assert.equal((await fetch(out + '/local/db/tasks/a', { method: 'PUT', headers: h, body: '{"a":1}' })).status, 200); }
    await down(c); await run(['--login', 'off'], ''); assert.equal(JSON.parse(await readFile(path.join(dir2, 'login.json'), 'utf8')).users.length, 1); c = await up(); await assert.rejects(fetch(out + '/login'));
  } finally { await down(c); await rm(dir2, { recursive: true }); }
});

test('several people: accounts, rights, and nobody wipes out the work of another', async () => {
  const dir2 = await mkdtemp(path.join(os.tmpdir(), 'office-')), port = 5890, out = `http://127.0.0.1:${port}`, env2 = { ...process.env, OFFICE_DATA: dir2, OFFICE_NO_BROWSER: '1', PORT: 5880, PUBLIC_PORT: port, ...env(fake) };
  await new Promise(ok => { const c = spawn(process.execPath, [app, '--login', 'own'], { env: env2 }); c.once('exit', ok); c.stdin.end('boss@example.com\na long password\n'); });
  const c = spawn(process.execPath, [app], { env: env2 }); await new Promise(ok => c.stdout.on('data', d => String(d).includes('is running') && ok()));
  try {
    const enter = async (email, password, page) => { const r = await fetch(out + '/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-office': '1' }, body: JSON.stringify({ email, password, code: '123456' }) }), cookie = r.headers.get('set-cookie')?.split(';')[0]; const go = async (p, v, method = v === undefined ? 'GET' : 'POST') => { const q = await fetch(out + '/local' + p, { method, headers: { cookie: go.cookie, 'x-office': '1', 'x-page': page, 'content-type': 'application/json' }, ...(v === undefined ? {} : { body: JSON.stringify(v) }) }); if (q.headers.get('set-cookie')) go.cookie = q.headers.get('set-cookie').split(';')[0]; return { status: q.status, ...await q.json() }; }; go.cookie = cookie; return r.ok ? go : null; };
    const boss = await enter('boss@example.com', 'a long password', 'page-boss'), made = await boss('/users', { name: 'Rahim', email: 'rahim@example.com', role: 'user', password: '' }); assert.ok(made.made.password.length >= 10); assert.ok(!JSON.stringify(made.users).includes('hash'));
    for (const [v, code] of [[{ name: '', email: 'RAHIM@example.com', role: 'user', password: '' }, 'twice'], [{ name: '', email: 'x', role: 'user', password: '' }, 'mail'], [{ name: '', email: 'a@b.cd', role: 'user', password: 'short' }, 'short'], [{ name: '', email: 'a@b.cd', role: 'king', password: '' }, 'form']]) assert.equal((await boss('/users', v)).code, code);
    const rahim = await enter('rahim@example.com', made.made.password, 'page-rahim'), s = await rahim('/state'); assert.deepEqual([s.me.role, s.key, s.data], ['user', '', '']);
    // A user sees and changes neither accounts nor keys nor salaries.
    for (const [p, v] of [['/users'], ['/users', { name: '', email: 'z@example.com', role: 'admin', password: '' }], [`/users/${made.made.id}`, { role: 'admin' }], ['/users/demo', { on: true }], ['/key', {}], ['/settings', { salaries: true }], ['/ai/settings', {}], ['/db/org/pay', { now: { pay: {} }, rev: 'new' }]]) assert.equal((await rahim(p, v)).status, 403, p);
    await boss('/db/org/pay', { now: { pay: { h1: 5 } }, rev: 'new' }); assert.equal((await rahim('/db/org/pay')).data, null); assert.ok(!(await rahim('/db/org')).docs.some(d => d.id === 'pay')); await boss('/db/app/wages', { now: { pay: {} }, rev: 'new' }); assert.equal((await rahim('/db/app/wages')).data, null); assert.ok(!(await rahim('/db/app')).docs.some(d => d.id === 'wages')); await boss('/db/app/commands-x', { now: { list: [] }, rev: 'new' }); assert.ok(!(await rahim('/db/app')).docs.some(d => d.id === 'commands-x'));

    // Two pages know the same record, change different parts and save one after the other.
    const mark = (await rahim('/changes?since=')).mark, a = await boss('/db/app/together', { now: { notices: { n1: { t: 'one' } }, stock: [{ id: 'tea', n: 5 }], tags: ['a'] }, rev: 'new' }), known = { notices: { n1: { t: 'one' } }, stock: [{ id: 'tea', n: 5 }], tags: ['a'] };
    const b1 = { now: { ...known, notices: { ...known.notices, n2: { t: 'two' } }, stock: [{ id: 'tea', n: 4 }], tags: ['a', 'b'] }, rev: a.rev }, b2 = { notices: { n3: { t: 'three' } }, stock: [{ id: 'tea', n: 5 }, { id: 'milk', n: 1 }], tags: ['a', 'c'] };
    assert.equal((await boss('/db/app/together', b1)).data, undefined); assert.equal((await rahim('/db/app/together', { now: b2, rev: a.rev })).need, 'was');
    assert.deepEqual((await rahim('/db/app/together', { now: b2, was: known, rev: 'old' })).data, { notices: { n2: { t: 'two' }, n3: { t: 'three' } }, stock: [{ id: 'tea', n: 4 }, { id: 'milk', n: 1 }], tags: ['a', 'b', 'c'] });
    const seen = await boss(`/changes?since=${mark}`); assert.deepEqual(seen.docs.map(d => d.path), ['app/together']); assert.ok(!(await rahim(`/changes?since=${mark}`)).docs.some(d => d.path === 'org/pay')); assert.equal((await boss('/changes?since=other.1')).again, true);
    // What was deleted does not come back, and approved work stays approved.
    const t = await boss('/db/tasks/u1', { now: { title: 'A', status: 'doing' }, rev: 'new' }); await boss('/db/tasks/u1', { now: { title: 'A', status: 'done' }, rev: t.rev }); assert.equal((await rahim('/db/tasks/u1', { now: { title: 'A', status: 'review' }, was: { title: 'A', status: 'doing' }, rev: 'old' })).data.status, 'done');
    await boss('/db/tasks/u1', undefined, 'DELETE'); assert.equal((await rahim('/db/tasks/u1', { now: { title: 'B', status: 'done' }, was: { title: 'A', status: 'done' }, rev: 'old' })).gone, true); assert.equal((await boss('/db/tasks/u1')).data, null);
    // One page at a time runs the automation; when it goes to the background the next one takes over.
    assert.equal((await boss('/changes?since=')).lead !== (await rahim('/changes?since=')).lead, true); const first = (await boss('/changes?since=')).lead ? [boss, rahim] : [rahim, boss]; await first[0]('/changes?since=&away=1'); assert.equal((await first[1]('/changes?since=')).lead, true); assert.equal((await first[0]('/changes?since=&away=1')).lead, false);

    // Passwords and removal work at once.
    assert.equal((await rahim('/me/password', { old: 'wrong', password: 'my new password' })).code, 'old'); assert.equal((await rahim('/me/password', { old: made.made.password, password: 'my new password' })).ok, true); assert.equal((await rahim('/state')).status, 200); assert.equal(await enter('rahim@example.com', made.made.password, 'page-x'), null);
    const again = await boss(`/users/${made.made.id}`, { password: '' }); assert.equal((await rahim('/state')).status, 401); const r2 = await enter('rahim@example.com', again.made.password, 'page-rahim'); assert.ok(r2);
    assert.equal((await boss(`/users/${s.me.id}`, undefined, 'DELETE')).users.length, 1); assert.equal((await r2('/state')).status, 401); const me = (await boss('/state')).me.id; assert.equal((await boss(`/users/${me}`, undefined, 'DELETE')).code, 'self');
    await boss('/users/demo', { on: true }); const demo = await enter('office@navigategroup.com', 'demo12345', 'page-demo'); assert.equal((await demo('/users')).status, 403); await boss('/users/demo', { on: false }); assert.equal((await demo('/state')).status, 401);
    const icon = await fetch(out + '/login/icon'); assert.equal(icon.status, 200); assert.equal(icon.headers.get('content-type'), 'image/png'); const ico = await fetch(out + '/favicon.ico?v=2'); assert.equal(ico.status, 200); assert.match(ico.headers.get('content-type'), /icon/);
  } finally { await new Promise(ok => { c.once('exit', ok); c.kill('SIGINT'); }); await rm(dir2, { recursive: true }); }
});
