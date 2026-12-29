// The recorded voice: one file per chapter and language. Plays a part of a file and tells how far it is, by the clock of the sound card.
const files = new Map(); let ctx = null, gain = null;
export const wake = () => { try { ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); if (!gain) { gain = ctx.createGain(); gain.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume().catch(() => { }); } catch { ctx = null; } return ctx; };
export const locked = () => !!wake() && ctx.state !== 'running';
export const unlock = async () => { try { await Promise.race([wake()?.resume(), new Promise(r => setTimeout(r, 400))]); } catch { } };
export const loud = v => { if (gain) gain.gain.value = v; };
export function load(lang, name) {
  const k = `${lang}/${name}`; if (!files.has(k)) files.set(k, (async () => { try { if (!wake()) return null; const r = await fetch(`voice/${k}.mp3`); return r.ok ? await ctx.decodeAudioData(await r.arrayBuffer()) : null; } catch { return null; } })().then(b => { if (!b) files.delete(k); return b; })); return files.get(k);
}
export class Part {
  constructor(buf, from, len) { this.t0 = performance.now() / 1000; this.len = len; if (!buf || !ctx) return; const s = this.s = ctx.createBufferSource(); s.buffer = buf; s.connect(gain); this.c0 = ctx.currentTime + .03; s.start(this.c0, from, len); }
  // Seconds since the start. A sound card that stands still must not stop the tour.
  get at() { const p = performance.now() / 1000 - this.t0; if (!this.s || ctx.state !== 'running') return p; const c = ctx.currentTime - this.c0; return p - c > 2.5 ? p - 2.5 : Math.max(0, c); }
  stop() { try { this.s?.stop(); } catch { } this.s = null; }
}
let now = null; export async function speakPart(lang, name, [from, len]) { const b = await load(lang, name); now?.stop(); now = b && new Part(b, from, len + .1); }
export const quiet = () => { now?.stop(); now = null; };
// Two short soft notes: heard you.
export const beep = () => { try { const c = wake(); if (!c || c.state !== 'running') return; [660, 990].forEach((h, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .09; o.frequency.value = h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .015); g.gain.exponentialRampToValueAtTime(.0005, t + .2); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .22); }); } catch { } };
