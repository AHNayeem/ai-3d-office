// Claude through the owner's own Claude API account. This one is billed.
import Anthropic from '@anthropic-ai/sdk';

const code = e => e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError ? 'auth' : e instanceof Anthropic.RateLimitError ? 'rate_limited' : e instanceof Anthropic.APIConnectionError ? 'offline' : e instanceof Anthropic.APIError && e.status === 402 ? 'billing' : e instanceof Anthropic.APIError && e.status ? 'failed' : 'no_sign_in';

export async function fromClaude({ model, prompt, hard, onText, signal, key, signIn }) {
  let m;
  try {
    const client = signIn ? new Anthropic() : new Anthropic({ apiKey: key, authToken: null });
    const stream = client.beta.messages.stream({ model, max_tokens: 64000, output_config: { effort: hard ? 'medium' : 'low' }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', messages: [{ role: 'user', content: prompt }] }, { signal });
    stream.on('text', onText); m = await stream.finalMessage();
  } catch (e) { if (signal?.aborted) throw e; throw Object.assign(new Error(e.message), { code: code(e) }); }
  if (m.stop_reason === 'refusal') throw Object.assign(new Error('Claude declined this request'), { code: 'refused' });
  return m.content.filter(b => b.type === 'text').map(b => b.text).join('');
}
