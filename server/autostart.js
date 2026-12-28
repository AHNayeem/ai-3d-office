// Starts the office in the background at every login on a Mac, and turns that off again.
//   node app.mjs --autostart on | off
// macOS itself (launchd) keeps the office running, from one small file in ~/Library/LaunchAgents.
import { execFile } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const LABEL = 'com.ascentgroup.office';
const wait = ms => new Promise(r => setTimeout(r, ms)), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const home = os.homedir(), file = path.join(home, 'Library/LaunchAgents', `${LABEL}.plist`), log = path.join(home, 'Library/Logs/ascent-office.log'), domain = `gui/${process.getuid?.()}`;
const launchctl = (...a) => new Promise((ok, no) => execFile('launchctl', a, (e, _out, err) => e?.code === 'ENOENT' ? no(new Error('Starting by itself is only available on a Mac.')) : ok({ done: !e, text: err.trim() })));

// The name of node that stays the same after an update of node, where there is one.
export const nodePath = (named = process.env.OFFICE_NODE) => named && path.isAbsolute(named) && !named.includes('fnm_multishells') ? named : process.execPath;

export const plist = ({ node, app, env = {} }) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${esc(node)}</string><string>${esc(app)}</string></array>
  <key>EnvironmentVariables</key><dict>${Object.entries({ OFFICE_BACKGROUND: '1', ...env }).map(([k, v]) => `<key>${esc(k)}</key><string>${esc(v)}</string>`).join('')}</dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>StandardOutPath</key><string>${esc(log)}</string>
  <key>StandardErrorPath</key><string>${esc(log)}</string>
</dict></plist>
`;

// Finds this office among the ports it may have taken.
async function running(first, dataId) {
  const all = await Promise.all(Array.from({ length: 10 }, (_, i) => first + i).map(port => fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(2000) }).then(r => r.json()).then(h => h.app === 'ascent-office' && h.data === dataId ? { port, background: !!h.background } : null).catch(() => null)));
  return all.find(Boolean) || null;
}
const until = async (test, seconds) => { for (const end = Date.now() + seconds * 1000; ;) { const v = await test(); if (v) return v; if (Date.now() > end) return null; await wait(500); } };

async function off(first, dataId) {
  await launchctl('bootout', `${domain}/${LABEL}`); await rm(file, { force: true });
  return until(async () => !(await running(first, dataId))?.background, 30);
}

export async function autostart(mode, { app, first, dataId, open, patience = 120 }) {
  if (!['on', 'off'].includes(mode)) throw new Error('Use: node app.mjs --autostart on   or   node app.mjs --autostart off');
  if (!await off(first, dataId)) throw new Error('The office in the background did not stop. Restart the Mac and try again.');
  if (mode === 'off') { const still = await running(first, dataId); return console.log(`\n  Auto start is off. ${still ? 'The office in your Terminal window is still running.' : 'The office is stopped.'}\n  To use it again, double-click Start Ascent Office.command.\n`); }

  if (await running(first, dataId)) {
    console.log('\n  The office is open in another Terminal window. Close that window now, this one waits for it...');
    if (!await until(async () => !await running(first, dataId), patience)) throw new Error('The other window is still open. Close it and double-click this file again.');
  }
  await mkdir(path.dirname(file), { recursive: true }); await mkdir(path.dirname(log), { recursive: true }); await writeFile(log, '');
  const env = {}; for (const k of ['PORT', 'OFFICE_DATA']) if (process.env[k]) env[k] = process.env[k];
  await writeFile(file, plist({ node: nodePath(), app, env }));
  await launchctl('enable', `${domain}/${LABEL}`); let last;
  if (!await until(async () => (last = await launchctl('bootstrap', domain, file)).done, 10)) { await off(first, dataId); throw new Error(`macOS did not accept the auto start: ${last.text}`); }
  console.log('\n  Starting the office in the background.\n  If macOS asks whether node may access files in your Documents folder, press Allow.');
  const here = await until(async () => { const r = await running(first, dataId); return r?.background && r; }, patience);
  if (!here) {
    const why = (await readFile(log, 'utf8').catch(() => '')).trim().split('\n').slice(-6).join('\n'); await off(first, dataId);
    throw new Error(`The office did not start in the background, so auto start was turned off again.\n${why ? `\n${why}\n` : ''}\nOpen System Settings, Privacy & Security, Files and Folders, and allow Documents for node. Then double-click this file again.\nStart Ascent Office.command still works as before.`);
  }
  console.log(`\n  Done. The office now runs in the background and starts by itself when you log in.\n\n  Office and dashboard:  http://localhost:${here.port}\n  Turn it off:           Auto Start OFF.command\n  Messages of the office: ${log}\n\n  You can close this window.\n`); open(`http://localhost:${here.port}`);
}
