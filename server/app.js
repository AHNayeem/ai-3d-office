// The office of Navigate Group Canada on your own computer.
//   node app.mjs         starts the office at http://localhost:4820
//   node app.mjs --autostart on|off   starts it in the background at every login (Mac)
//   node app.mjs --mcp   speaks MCP over stdin/stdout, for apps that start the server themselves
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stat } from 'node:fs/promises';
import { Writer } from './ai.js';
import { autostart } from './autostart.js';
import { Engine } from './engine.js';
import { Mailer } from './mail.js';
import { Autopilot } from './autopilot.js';
import { createMcp } from './mcp.js';
import { Settings } from './settings.js';
import { Store } from './store.js';
import { networkApp, officeApp } from './web.js';

const here = fileURLToPath(import.meta.url), root = path.basename(path.dirname(here)) === 'server' ? path.dirname(path.dirname(here)) : path.dirname(here);
const dataDir = path.resolve(process.env.OFFICE_DATA || path.join(root, 'data')), first = +(process.env.PORT || 4820);
const dataId = createHash('sha256').update(dataDir).digest('hex').slice(0, 16), background = !!process.env.OFFICE_BACKGROUND;

// Resolves to the server, or to null when the port is taken.
const listen = (app, port, host) => new Promise((ok, no) => { const s = app.listen(port, host); s.once('listening', () => ok(s)); s.once('error', e => e.code === 'EADDRINUSE' ? ok(null) : no(e)); });
const openBrowser = url => { if (process.env.OFFICE_NO_BROWSER || background) return; const [cmd, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]; spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); };

async function stdio() {
  console.log = console.error; // stdout belongs to MCP
  const settings = new Settings(dataDir), store = new Store(dataDir); await settings.load(false);
  const live = { get data() { return settings.data; } }, engine = new Engine(store, { fresh: true }), now = engine.now.bind(engine);
  engine.now = async () => { await settings.load(false); return now(); }; // the switches may change while this runs
  await store.load(); await createMcp(engine, live).connect(new StdioServerTransport());
}

async function office() {
  const settings = await new Settings(dataDir).load(), store = await new Store(dataDir).load(), engine = new Engine(store), writer = new Writer(settings), mailer = new Mailer({ store, engine, writer }), pilot = new Autopilot({ store, engine });
  let port = 0, last = null; const seen = question => { last = { at: Date.now(), question }; };
  const network = {
    server: null, port: 0, error: false,
    async apply() {
      const on = settings.data.network; this.error = false; if (!on && this.server) { this.server.close(); this.server.closeAllConnections(); this.server = null; this.port = 0; }
      if (on && !this.server) { this.server = await listen(networkApp({ engine, settings, seen }), port + 100, '0.0.0.0').catch(() => null); this.port = this.server ? port + 100 : 0; this.error = !this.server; }
    },
  };
  const app = officeApp({ store, settings, engine, writer, seen, lastSeen: () => last, webDir: path.join(root, 'web'), port: () => port, network, about: { node: process.execPath, file: path.join(root, 'app.mjs'), dataDir, dataId, background } });
  let server = null;
  for (let p = first; p < first + 10 && !server; p++) {
    port = p; server = await listen(app, p, '127.0.0.1'); if (server) break;
    const other = await fetch(`http://127.0.0.1:${p}/health`, { signal: AbortSignal.timeout(2000) }).then(r => r.json()).catch(() => null);
    if (other?.app === 'ascent-office' && other.data === dataId) { console.log(`The office is already running at http://localhost:${p}`); return openBrowser(`http://localhost:${p}`); }
  }
  if (!server) throw new Error(`Ports ${first} to ${first + 9} are all in use. Start with another one, for example: PORT=5820 node app.mjs`);
  await network.apply(); const url = `http://localhost:${port}`;
  console.log(`\n  ${store.get('org', 'setup')?.co?.name || 'Navigate Group Canada'} office is running.\n\n  Office and dashboard:  ${url}\n  For other apps (MCP):  ${url}/mcp\n  Saved data:            ${dataDir}\n\n  Keep this window open. Press Ctrl+C to stop.\n`);
  const record = () => engine.record().catch(e => console.error('The day could not be saved:', e.message)); await record();
  let mailing = false; const mails = async () => { if (mailing) return; mailing = true; const open = async () => engine.pageOpen((await engine.now()).date); try { await mailer.tick(await open()); } catch (e) { console.error('Meeting notes:', e.message); } try { await pilot.tick(await open()); } catch (e) { console.error('Automation:', e.message); } mailing = false; };
  const timer = setInterval(() => record().then(mails), +(process.env.OFFICE_TICK || 60e3)); mails(); openBrowser(url);
  let ending = false; const stop = async (code = 0) => { if (ending) return; ending = true; clearInterval(timer); await record(); await store.queue; process.exit(code); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => stop());
  // In the background nobody restarts it by hand after an update, so it ends with a code that makes macOS start the new version.
  if (background) { const file = fileURLToPath(import.meta.url), age = () => stat(file).then(s => s.mtimeMs, () => 0), old = await age(); setInterval(async () => { const now = await age(); if (now && now !== old) stop(1); }, 10e3); }
}

const auto = process.argv.indexOf('--autostart');
(auto > 0 ? autostart(process.argv[auto + 1], { app: path.join(root, 'app.mjs'), first, dataId, open: openBrowser, patience: +(process.env.OFFICE_PATIENCE || 120) }) : process.argv.includes('--mcp') ? stdio() : office()).catch(e => { console.error(e.message); process.exit(1); });
