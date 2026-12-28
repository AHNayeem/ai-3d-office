// Turns the auto start on and off with a stand-in for macOS's launchctl.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmod, copyFile, cp, mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

const root = path.resolve(import.meta.dirname, '..'), PORT = 5840; let dir, app, env, file;
// Reads the file as macOS does, starts the program, and starts it again when it ends with an error.
const FAKE = `#!${process.execPath}
const fs = require('fs'), { spawn, execFileSync } = require('child_process'), [cmd, , file] = process.argv.slice(2), pid = process.env.HOME + '/pid';
if (cmd === 'keep') {
  const x = fs.readFileSync(process.env.PLIST, 'utf8'), un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), all = s => [...s.matchAll(/<string>(.*?)<\\/string>/g)].map(m => un(m[1]));
  const args = all(x.match(/<array>(.*?)<\\/array>/s)[1]), vars = x.match(/EnvironmentVariables<\\/key><dict>(.*?)<\\/dict>/s)[1], keys = [...vars.matchAll(/<key>(.*?)<\\/key>/g)].map(m => m[1]), v = all(vars), out = fs.openSync(un(x.match(/StandardOutPath<\\/key><string>(.*?)</)[1]), 'a'); let c, end = false;
  const go = () => { c = spawn(args[0], args.slice(1), { cwd: '/', env: { HOME: process.env.HOME, ...Object.fromEntries(keys.map((k, i) => [k, v[i]])) }, stdio: ['ignore', out, out] }); c.on('exit', code => end || !code ? process.exit() : setTimeout(go, 300)); };
  process.on('SIGTERM', () => { end = true; c.kill('SIGTERM'); }); go();
} else if (cmd === 'bootstrap') { const c = spawn(process.execPath, [__filename, 'keep'], { detached: true, stdio: 'ignore', env: { ...process.env, PLIST: file } }); fs.writeFileSync(pid, String(c.pid)); c.unref(); }
else if (cmd === 'bootout') { try { process.kill(+fs.readFileSync(pid, 'utf8'), 'SIGTERM'); fs.rmSync(pid); } catch { process.exit(3); } }
`;
const run = (mode, more = {}) => new Promise(ok => { const c = spawn('bash', [path.join(path.dirname(app), `Auto Start ${mode}.command`)], { env: { ...env, ...more }, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; for (const s of [c.stdout, c.stderr]) s.on('data', d => out += d); c.on('exit', () => ok(out)); });
const health = () => fetch(`http://127.0.0.1:${PORT}/health`).then(r => r.json()).catch(() => null), wait = ms => new Promise(r => setTimeout(r, ms));

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'office auto & ')); const office = path.join(dir, 'Documents', 'ascent-office'); app = path.join(office, 'app.mjs'); file = path.join(dir, 'Library/LaunchAgents/com.ascentgroup.office.plist');
  await mkdir(path.join(dir, 'bin'), { recursive: true }); await cp(path.join(root, 'web'), path.join(office, 'web'), { recursive: true });
  for (const f of ['app.mjs', 'Auto Start ON.command', 'Auto Start OFF.command']) await copyFile(path.join(root, f), path.join(office, f));
  await writeFile(path.join(dir, 'bin/launchctl'), FAKE); await chmod(path.join(dir, 'bin/launchctl'), 0o755);
  env = { ...process.env, HOME: dir, PATH: `${path.join(dir, 'bin')}:${path.dirname(process.execPath)}:${process.env.PATH}`, PORT, OFFICE_NO_BROWSER: '1' };
});
after(async () => { await run('OFF'); await rm(dir, { recursive: true, force: true }); });

test('on: the office runs in the background, also after an update', async () => {
  const out = await run('ON'); assert.match(out, /Done\. The office now runs in the background/); assert.equal((await health()).background, true);
  await utimes(app, new Date(), new Date(Date.now() + 5000)); let gone = false; for (let i = 0; i < 80 && !gone; i++) { await wait(200); gone = !await health(); } assert.ok(gone, 'ends after an update');
  let back = null; for (let i = 0; i < 40 && !back; i++) { await wait(200); back = await health(); } assert.equal(back?.background, true);
});
test('on again is harmless, off stops it and removes the file', async () => {
  assert.match(await run('ON'), /Done/); assert.match(await run('OFF'), /Auto start is off\. The office is stopped/); assert.equal(await health(), null); await assert.rejects(stat(file));
  assert.match(await run('OFF'), /Auto start is off/);
});
test('it waits for an office that is still open in a window', async () => {
  const c = spawn(process.execPath, [app], { env, stdio: 'ignore' }); while (!await health()) await wait(100); assert.equal((await health()).background, false);
  const on = run('ON'); await wait(1500); await assert.rejects(stat(file)); c.kill('SIGTERM'); assert.match(await on, /another Terminal window[\s\S]*Done/); await run('OFF');
});
test('when macOS blocks the folder it says what to do and leaves nothing behind', async () => {
  const keep = await readFile(app); const out = await run('ON', { OFFICE_DATA: '/proc/none', OFFICE_PATIENCE: '4' });
  assert.match(out, /did not start in the background[\s\S]*Privacy & Security/); await assert.rejects(stat(file)); assert.deepEqual(await readFile(app), keep);
});
