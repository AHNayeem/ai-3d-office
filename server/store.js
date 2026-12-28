// The office database: one JSON file per record in data/db, photos in data/photos.
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { merge } from './merge.js';

export const COLLECTIONS = ['org', 'staff', 'tasks', 'days', 'chats', 'app', 'leaves', 'overtime', 'meetings', 'visitors'];
const ID = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,119}$/, PHOTO = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;
const KIND = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const bad = text => Object.assign(new Error(text), { status: 400 });
const none = e => { if (e.code !== 'ENOENT') throw e; return null; };

// Written next to the old file first, then put in its place, so a crash never leaves half a file.
export async function writeSafe(file, data) {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  await writeFile(tmp, data, { mode: 0o600 });
  await rename(tmp, file);
}

export class Store {
  constructor(dir) { this.dir = dir; this.data = new Map(); this.changed = new Map(); this.last = new Map(); this.version = 0; this.run1 = randomUUID().slice(0, 8); this.queue = Promise.resolve(); }

  // Reads every record. A damaged file is left alone and reported, and the rest still loads.
  async load() {
    const data = new Map();
    for (const c of COLLECTIONS) {
      const all = new Map(), names = await readdir(path.join(this.dir, 'db', c)).catch(none) || [];
      for (const n of names) if (n.endsWith('.json') && ID.test(n.slice(0, -5))) {
        try { all.set(n.slice(0, -5), JSON.parse(await readFile(path.join(this.dir, 'db', c, n), 'utf8'))); }
        catch (e) { console.error(`Could not read data/db/${c}/${n}: ${e.message}`); }
      }
      data.set(c, all);
    }
    this.data = data; this.version++; return this;
  }

  check(c, id) { if (!COLLECTIONS.includes(c) || (id !== undefined && !ID.test(id))) throw bad('No such record'); }
  list(c) { this.check(c); return [...this.data.get(c)].map(([id, data]) => ({ id, data })); }
  get(c, id) { this.check(c, id); return this.data.get(c).get(id); }

  // Writes run one after another, in the order they came in.
  put(c, id, value) {
    this.check(c, id); if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad('A record is an object');
    return this.run(async () => { await writeSafe(path.join(this.dir, 'db', c, `${id}.json`), JSON.stringify(value)); this.data.get(c).set(id, value); this.mark(c, id); });
  }
  delete(c, id) { this.check(c, id); return this.run(async () => { await rm(path.join(this.dir, 'db', c, `${id}.json`), { force: true }); this.data.get(c).delete(id); this.mark(c, id); }); }
  mark(c, id, by) { this.version++; this.changed.set(`${c}/${id}`, Date.now()); this.last.set(`${c}/${id}`, { v: this.version, by }); }

  // The number of a record's last change, to see whether somebody else has changed it since.
  rev(c, id) { return `${this.run1}.${this.last.get(`${c}/${id}`)?.v || 0}`; }
  // Saves what one page changed. Without the old version (was) it asks for it when somebody else was faster.
  change(c, id, { now, was, rev, part }, by) {
    this.check(c, id); if (now !== null && (!now || typeof now !== 'object' || Array.isArray(now))) throw bad('A record is an object');
    return this.run(async () => {
      const cur = this.data.get(c).get(id), fresh = rev === this.rev(c, id), file = path.join(this.dir, 'db', c, `${id}.json`); let v = now;
      if (now === null) { await rm(file, { force: true }); this.data.get(c).delete(id); this.mark(c, id, by); return { rev: this.rev(c, id) }; }
      if (part) { if (!cur) return { gone: true, rev: this.rev(c, id) }; v = { ...cur, ...now }; }
      else if (c === 'days') { if (v.brief == null && cur?.brief != null) v = { ...v, brief: cur.brief, ...(cur.briefAt != null ? { briefAt: cur.briefAt } : {}) }; }
      else if (!fresh) {
        if (rev && was === undefined && (cur || this.last.has(`${c}/${id}`))) return { need: 'was' };
        if (was && !cur && this.last.has(`${c}/${id}`)) return { gone: true, rev: this.rev(c, id) }; // removed by somebody else
        if (cur) { v = merge(was, now, cur); if (c === 'tasks' && cur.status === 'done' && now.status === 'review') v = cur; }
      }
      if (v !== cur) { await writeSafe(file, JSON.stringify(v)); this.data.get(c).set(id, v); this.mark(c, id, by); }
      return { rev: this.rev(c, id), ...(JSON.stringify(v) === JSON.stringify(now) || part || c === 'days' ? {} : { data: v }) };
    });
  }
  // What others have changed since then. null when the numbers are from before a restart, so the page has to start anew.
  since(mark, by) {
    const [run, v] = String(mark || '').split('.'); if (run !== this.run1) return null; const out = [];
    for (const [p, l] of this.last) if (l.v > +v && (!l.by || l.by !== by)) { const [c, id] = p.split('/'), d = this.data.get(c).get(id) ?? null; out.push({ path: p, rev: this.rev(c, id), data: c === 'days' ? { brief: d?.brief ?? null, briefAt: d?.briefAt ?? null } : d }); }
    return out;
  }
  get mark1() { return `${this.run1}.${this.version}`; }
  run(f) { const p = this.queue.then(f); this.queue = p.catch(() => {}); return p; }

  async addPhoto(type, bytes) {
    const ext = KIND[type]; if (!ext || !bytes?.length) throw bad('Only JPEG, PNG or WebP pictures');
    const id = `${randomUUID()}.${ext}`; await writeSafe(path.join(this.dir, 'photos', id), bytes); return id;
  }
  photo(id) { return PHOTO.test(id) ? path.resolve(this.dir, 'photos', id) : null; }
}
