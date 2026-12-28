// Writing by AI: robot tasks, chat, briefing and meeting notes. The owner picks the service and the model.
import { fromClaude } from './claude.js';

const fail = (code, message = code) => { throw Object.assign(new Error(message), { code }); };
const NOT_CHAT = /embed|whisper|tts|speech|audio|guard|safeguard|imagen|image|veo|aqa|rerank|orpheus|transcribe|live|robotics|computer-use|lyria|moderation|ocr/i;

// Every service but Claude speaks the same chat format. The text leaves this computer.
export const SERVICES = {
  gemini: { url: process.env.GEMINI_URL || 'https://generativelanguage.googleapis.com/v1beta/openai' },
  groq: { url: process.env.GROQ_URL || 'https://api.groq.com/openai/v1' },
  openrouter: { url: process.env.OPENROUTER_URL || 'https://openrouter.ai/api/v1' },
  claude: { paid: true },
};
const FREE = ['gemini', 'groq', 'openrouter'];

const byStatus = s => s === 401 || s === 403 ? 'auth' : s === 429 ? 'rate_limited' : s === 402 ? 'billing' : s === 404 ? 'no_model' : 'failed';
async function ask(url, { key, body, signal, wait = 10e3 }) {
  // Until the answer starts there is a time limit; after that only the page can stop it.
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait), sig = signal ? AbortSignal.any([signal, stop.signal]) : stop.signal; let r;
  try { r = await fetch(url, { method: body ? 'POST' : 'GET', signal: sig, headers: { ...(key ? { authorization: 'Bearer ' + key } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); } catch (e) { if (signal?.aborted) throw e; fail('offline', e.message); } finally { clearTimeout(t); }
  if (!r.ok) { const text = (await r.text().catch(() => '')).slice(0, 500); fail(r.status === 400 && /api.?key/i.test(text) ? 'auth' : byStatus(r.status), `${r.status} ${text}`); } return r;
}
async function* lines(r) { const d = new TextDecoder(); let rest = ''; for await (const b of r.body) { rest += d.decode(b, { stream: true }); const l = rest.split('\n'); rest = l.pop(); yield* l; } if (rest) yield rest; }

// Some models write down their thinking first, between <think> marks. That part is not shown.
function cleaner(send) { let all = '', sent = ''; return { add(t) { all += t; const s = all.replace(/<think>[\s\S]*?(<\/think>\s*|$)/g, '').replace(/^\s+/, ''); if (/<[a-z]{0,5}$/.test(s) || !s.startsWith(sent) || s === sent) return; send(s.slice(sent.length)); sent = s; }, get text() { return all.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim(); } }; }

async function fromChat({ service, key, model, prompt, onText, signal }) {
  const c = cleaner(onText), r = await ask(SERVICES[service].url + '/chat/completions', { key, signal, wait: 90e3, body: { model, stream: true, messages: [{ role: 'user', content: prompt }] } });
  for await (const l of lines(r)) { const s = l.startsWith('data:') && l.slice(5).trim(); if (!s || s === '[DONE]') continue; const m = JSON.parse(s); if (m.error) fail(byStatus(+m.error.code), String(m.error.message)); const t = m.choices?.[0]?.delta?.content; if (t) c.add(t); } return c.text;
}

export async function models(service, key) {
  if (service === 'claude') return [{ id: 'claude-opus-5-6', name: 'Claude Opus 5.6', note: '' }];
  if (!key && service !== 'openrouter') fail('no_key');
  const { data = [] } = await (await ask(SERVICES[service].url + '/models', { key })).json(); let l = data.filter(m => !NOT_CHAT.test(m.id) && m.active !== false);
  // OpenRouter also sells models: only the free ones that write text are listed.
  if (service === 'openrouter') l = l.filter(m => m.pricing && +m.pricing.prompt === 0 && +m.pricing.completion === 0 && !(+m.pricing.request > 0) && (m.architecture?.output_modalities || ['text']).join() === 'text');
  // Google does not say which models are free. The Flash and Gemma ones are the free kind.
  if (service === 'gemini') l = l.filter(m => /flash|gemma/i.test(m.id));
  return l.map(m => ({ id: m.id.replace(/^models\//, ''), name: m.name || m.id.replace(/^models\//, ''), note: '' })).sort((a, b) => a.name.localeCompare(b.name));
}
// One suitable model out of a list, for a service that was just connected.
export function pick(service, l) {
  if (service === 'gemini') { const f = l.filter(m => /^gemini-[\d.]+-flash$/.test(m.id)).sort((a, b) => parseFloat(b.id.slice(7)) - parseFloat(a.id.slice(7))); return (l.find(m => m.id === 'gemini-flash-latest') || f[0] || l[0])?.id || ''; }
  for (const re of [/llama-?[34].*(70b|versatile|maverick)/i, /gpt-oss-120b/i, /gemma|qwen|deepseek/i]) { const m = l.find(q => re.test(q.id)); if (m) return m.id; } return l[0]?.id || '';
}

export class Writer {
  constructor(settings) { this.settings = settings; this.error = null; this.last = null; }
  get ai() { return this.settings.data.ai; }
  key(s) { return this.ai.keys[s] || ''; }
  // What is chosen and can be used, best first. Others follow only when the owner allows it, and never the paid one.
  order(hard) {
    const a = this.ai; if (!a.service || a.service === 'off') return []; const m = (s, h) => (h && a.hard[s]) || a.model[s], usable = s => s === 'claude' ? a.claudeSignIn || !!this.key(s) : !!m(s) && !!this.key(s);
    const l = [a.service, ...(a.spare ? FREE.filter(s => s !== a.service) : [])].filter(usable); return l.map(s => ({ service: s, model: s === 'claude' ? 'claude-opus-5-6' : m(s, hard) }));
  }
  get on() { return this.order().length > 0; }

  async one({ service, model }, prompt, { hard, onText, signal }) {
    const o = { service, model, prompt, hard, onText, signal, key: this.key(service) }; const text = service === 'claude' ? await fromClaude({ ...o, signIn: this.ai.claudeSignIn }) : await fromChat(o); if (!text) fail('empty'); return text;
  }
  // Calls onText with each new piece and gives back the whole text.
  async write(prompt, { hard = false, onText = () => {}, signal } = {}) {
    const l = this.order(hard); if (!l.length) fail('off'); let first = null;
    for (const q of l) {
      let begun = false;
      try { const text = await this.one(q, prompt, { hard, signal, onText: d => { begun = true; onText(d); } }); this.error = first; this.last = { ...q, at: Date.now() }; return text; }
      catch (e) { if (signal?.aborted) throw e; const code = e.code && /^[a-z_]+$/.test(e.code) ? e.code : 'failed'; console.error(`AI (${q.service}, ${q.model}): ${e.message.replaceAll(this.key(q.service) || '\0', '***')}`); first ||= { service: q.service, code }; if (begun) break; }
    }
    this.error = first; fail(first.code);
  }
}
