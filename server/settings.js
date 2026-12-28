// The owner's switches and secrets. Kept in data/settings.json, readable only by this user of the computer.
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeSafe } from './store.js';

const newKey = () => 'office_' + randomBytes(24).toString('base64url');
// model and hard hold one model for each service. Without a key nothing is sent anywhere.
const noAi = () => ({ service: 'gemini', model: {}, hard: {}, keys: {}, claudeSignIn: false, spare: false });

export class Settings {
  constructor(dir) { this.file = path.join(dir, 'settings.json'); this.data = { key: '', salaries: false, network: false, ai: noAi() }; }
  async load(create = true) {
    let d = {}; try { d = JSON.parse(await readFile(this.file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    // The first version had only Claude, with ai as a word and aiKey next to it.
    if (typeof d.ai === 'string') { const on = d.ai !== 'off'; d.ai = { service: on ? 'claude' : 'gemini', claudeSignIn: d.ai === 'computer', keys: d.aiKey ? { claude: d.aiKey } : {} }; } delete d.aiKey;
    this.data = { ...this.data, ...d, ai: { ...noAi(), ...d.ai } };
    if (!this.data.key && create) await this.save({ key: newKey() });
    return this;
  }
  async save(change) { const next = { ...this.data, ...change }; await writeSafe(this.file, JSON.stringify(next, null, 2)); this.data = next; }
  setAi(c) { const a = this.data.ai, mix = k => c[k] ? Object.fromEntries(Object.entries({ ...a[k], ...c[k] }).filter(e => e[1])) : a[k]; return this.save({ ai: { ...a, ...c, model: mix('model'), hard: mix('hard'), keys: mix('keys') } }); }
  renewKey() { return this.save({ key: newKey() }); }
}
