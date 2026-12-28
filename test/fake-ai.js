// Stands in for the free services and the Claude API. `mode` makes a service fail.
import http from 'node:http';
export const asked = [], mode = { groq: 'ok', gemini: 'ok', openrouter: 'ok', claude: 'ok' };
export const start = port => new Promise(ok => {
  const s = http.createServer(async (q, r) => {
    let b = ''; for await (const c of q) b += c; const service = q.url.startsWith('/v1/messages') ? 'claude' : q.url.split('/')[1], body = b && JSON.parse(b), key = (q.headers.authorization || '').replace('Bearer ', '') || q.headers['x-api-key'];
    const json = (c, o) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); }; asked.push({ service, url: q.url, key, body });
    if (mode[service] === 'limit') return json(429, { error: { message: 'slow down' } }); if (mode[service] === 'auth') return json(401, { type: 'error', error: { type: 'authentication_error', message: 'bad key ' + key } });
    if (q.url.endsWith('/models')) return json(200, { data: { groq: [{ id: 'whisper-large-v3' }, { id: 'llama-3.3-70b-versatile' }, { id: 'openai/gpt-oss-120b' }], gemini: [{ id: 'models/gemini-2.5-pro' }, { id: 'models/gemini-2.5-flash' }, { id: 'models/gemini-3.5-flash' }, { id: 'models/text-embedding-004' }], openrouter: [{ id: 'a/paid', name: 'Paid', pricing: { prompt: '0.1', completion: '0.1' } }, { id: 'b/free:free', name: 'B free', pricing: { prompt: '0', completion: '0' }, architecture: { output_modalities: ['text'] } }] }[service] });
    r.writeHead(200, { 'content-type': 'text/event-stream' });
    if (service !== 'claude') { for (const t of ['<thi', 'nk>hidden plan</th', 'ink>\n\nHello ', `from ${service}`]) r.write(`data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`); return r.end('data: [DONE]\n\n'); }
    const e = (t, o) => r.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...o })}\n\n`), no = mode.claude === 'refusal'; e('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } });
    if (!no) { e('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); for (const t of ['Good ', 'morning']) e('content_block_delta', { index: 0, delta: { type: 'text_delta', text: t } }); e('content_block_stop', { index: 0 }); } e('message_delta', { delta: { stop_reason: no ? 'refusal' : 'end_turn' }, usage: { output_tokens: 2 } }); e('message_stop', {}); r.end();
  }).listen(port, '127.0.0.1', () => ok(s));
});
export const env = s => { const b = `http://127.0.0.1:${s.address().port}`; return { GROQ_URL: b + '/groq', GEMINI_URL: b + '/gemini', OPENROUTER_URL: b + '/openrouter', ANTHROPIC_BASE_URL: b, ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '' }; };
