// Makes the office page work on this computer: its database, photos, downloads and Claude come from the local server.
// The page itself is the same one that runs as an artifact in Claude; there these services come from Claude.
const call = async (path, o = {}) => {
  const r = await fetch('/local' + path, { ...o, headers: { 'x-office': '1', ...(typeof o.body === 'string' ? { 'content-type': 'application/json' } : {}), ...o.headers } });
  if (r.status === 401) location.replace('/login'); // signed out, at the public address of a server
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).error || r.statusText), { code: r.status === 403 && state?.demo ? 'demo' : 'failed' }); return r;
}, get = p => call(p).then(r => r.json()), post = (p, v) => call(p, { method: 'POST', body: JSON.stringify(v ?? {}) }).then(r => r.json());
// Browsers give the clipboard only to https and localhost. At the plain address of a server the older way still works.
if (!navigator.clipboard) Object.defineProperty(navigator, 'clipboard', { value: { writeText: async s => { const a = document.createElement('textarea'), was = document.activeElement; a.value = s; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); was?.focus?.(); if (!ok) throw new Error('not copied'); } } });
let state = await get('/state').catch(() => null), x = null;

const db = {
  collection: c => ({ get: async () => ({ docs: (await get(`/db/${c}`)).docs.map(d => ({ id: d.id, data: () => d.data })) }) }),
  doc: p => ({ get: async () => { const { data } = await get(`/db/${p}`); return { exists: data !== null, data: () => data }; }, set: d => call(`/db/${p}`, { method: 'PUT', body: JSON.stringify(d) }), delete: () => call(`/db/${p}`, { method: 'DELETE' }) }),
};
const assets = { upload: async b => { const { id } = await (await call('/photo', { method: 'POST', body: b, headers: { 'content-type': b.type } })).json(); return { id, url: '/_blob/' + id }; } };
const downloads = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } };

// Text written by Claude, piece by piece.
async function sample(prompt, { modelTier, onText } = {}) {
  const r = await call('/ai', { method: 'POST', body: JSON.stringify({ prompt, hard: modelTier === 'complex' }) }), rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '', text = '', done = null;
  for (;;) {
    const { value, done: end } = await rd.read(); if (value) rest += value; const l = rest.split('\n'); rest = l.pop();
    for (const s of l) { const m = JSON.parse(s); if (m.error) { state = await get('/state').catch(() => state); follow(); x?.dashPaint(); throw Object.assign(new Error(m.error), { code: m.error }); } if (m.delta) { text += m.delta; onText?.({ text, delta: m.delta }); } if ('text' in m) done = m.text; } if (end) break;
  }
  if (done === null) throw Object.assign(new Error('The connection was lost'), { code: 'failed' }); return { text: done };
}

// The office asks for text only while an AI is chosen, so this follows every change of the settings.
const writer = (...a) => sample(...a), follow = () => { if (!x || !state) return; const on = state.aiOn ? writer : null; if (x.sim.ai !== on) { x.sim.ai = on; x.refresh(); } };

// Speech to text by the browser itself, where it has it (Chrome, Edge, Safari).
function dictation() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return null; let r = null; const on = { partial() {}, final() {}, state() {} };
  return {
    onPartial: f => on.partial = f, onFinal: f => on.final = f, onState: f => on.state = f,
    start: () => new Promise((ok, no) => {
      r = new R(); r.lang = (x?.micLang || x?.lang()) === 'bn' ? 'bn-BD' : 'en-US'; r.continuous = r.interimResults = true; r.onstart = () => { on.state({ state: 'listening' }); ok(); };
      r.onresult = e => { let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) e.results[i].isFinal ? on.final({ text: e.results[i][0].transcript.trim() }) : t += e.results[i][0].transcript; if (t) on.partial({ text: t }); };
      r.onerror = e => no(Object.assign(new Error(e.error), { code: ['not-allowed', 'service-not-allowed'].includes(e.error) ? 'not_granted' : 'failed' })); r.onend = () => on.state({ state: 'idle' }); r.start();
    }),
    stop: () => new Promise(ok => { if (!r) return ok(); const end = r.onend; r.onend = () => { end(); ok(); }; r.stop(); }),
  };
}

window.claude = { use: async n => n === 'db' ? db : n === 'assets' ? assets : n === 'downloads' ? downloads : n === 'sample' ? (state?.aiOn ? writer : null) : n === 'dictation' ? dictation() : null };

/* ---------- the tab "Connect your app" ---------- */
const S = {
  gemini: { n: 'Google Gemini', free: 'fFree', url: 'https://aistudio.google.com/apikey', p: ['Writes good Bangla. Needs a free key from Google AI Studio.', 'বাংলা ভালো লেখে। Google AI Studio থেকে একটি ফ্রি কী লাগে।'] },
  groq: { n: 'Groq', free: 'fFree', url: 'https://console.groq.com/keys', p: ['Very fast, with open models. Needs a free key from Groq.', 'খুব দ্রুত, ওপেন মডেল চলে। Groq থেকে একটি ফ্রি কী লাগে।'] },
  openrouter: { n: 'OpenRouter', free: 'fFree', url: 'https://openrouter.ai/keys', p: ['One key for many models. Only the free ones are listed here.', 'এক কী দিয়ে অনেক মডেল। এখানে শুধু ফ্রি মডেলগুলো দেখানো হয়।'] },
  claude: { n: 'Claude', free: 'fPaid', url: 'https://platform.claude.com/settings/keys', p: ['Needs your own Claude API account, which is billed for use.', 'নিজের Claude API অ্যাকাউন্ট লাগে, ব্যবহার অনুযায়ী বিল হয়।'] },
};
const A = {
  dAi: ['AI model', 'এআই মডেল'], aT: ['Which AI writes', 'কোন এআই লিখবে'], aP: ['Robot tasks, chat answers, the briefing and meeting notes are written by the AI you choose here. You can change it at any time. Nothing is installed on this computer. Everything else works without AI.', 'রোবটের কাজ, চ্যাটের উত্তর, ব্রিফিং আর মিটিং নোট এখানে বেছে নেওয়া এআই লেখে। যেকোনো সময় বদলাতে পারেন। এই কম্পিউটারে কিছু ইনস্টল হয় না। বাকি সব এআই ছাড়াই চলে।'],
  restart: ['The office was updated. Close its Terminal window, start it again with Start Ascent Office.command and reload this page.', 'অফিস আপডেট হয়েছে। টার্মিনালের উইন্ডো বন্ধ করে Start Ascent Office.command আবার চালু করুন, তারপর এই পেজ রিলোড করুন।'],
  off: ['No AI', 'এআই ছাড়া'], offP: ['Tasks get no written result, and chat gives ready-made answers.', 'কাজের লেখা ফলাফল থাকবে না, চ্যাটে তৈরি উত্তর আসবে।'], fFree: ['free plan', 'ফ্রি প্ল্যান'], fPaid: ['paid', 'পেইড'],
  model: ['Model', 'মডেল'], hard: ['Model for difficult work', 'কঠিন কাজের মডেল'], same: ['The same model', 'একই মডেল'], load: ['Looking for models…', 'মডেল খোঁজা হচ্ছে…'], again: ['Refresh the list', 'তালিকা আবার আনুন'], test: ['Try it', 'পরীক্ষা করুন'], testing: ['Writing…', 'লিখছে…'], took: ['seconds', 'সেকেন্ড'],
  keyL: ['Key', 'কী'], keyS: ['A key is saved', 'একটি কী সেভ আছে'], keyGet: ['Get a key', 'কী নিন'], save: ['Save key', 'কী সেভ করুন'], drop: ['Delete key', 'কী মুছুন'], aKeyP: ['The key stays in data/settings.json on this computer and is never shown again.', 'কী এই কম্পিউটারের data/settings.json ফাইলে থাকে, আর কখনো দেখানো হয় না।'], cloud: ['The office data needed for the text is sent to this company. On a free plan it may use the text to improve its models, so think twice before using it with real employee data. The free plan has a limit for each day and minute.', 'লেখার জন্য দরকারি অফিসের তথ্য এই কোম্পানির কাছে যায়। ফ্রি প্ল্যানে তারা লেখা দিয়ে মডেল উন্নত করতে পারে, তাই আসল কর্মীর তথ্য দেওয়ার আগে ভেবে নিন। ফ্রি প্ল্যানে দিনে ও মিনিটে সীমা আছে।'], gemP: ['Google does not mark which models are free. The list shows the Flash and Gemma kinds. If billing is switched on in your Google project, use is billed.', 'কোন মডেল ফ্রি তা Google চিহ্নিত করে না। তালিকায় Flash আর Gemma ধরনের মডেল আছে। আপনার Google প্রজেক্টে বিলিং চালু থাকলে বিল হবে।'],
  kP: ['Put the keys of your AI services here. One is enough, and a free one works.', 'আপনার এআই সার্ভিসের কী এখানে দিন। একটি হলেই চলে, ফ্রি কী দিয়েও হয়।'], kYes: ['key saved', 'কী সেভ আছে'], kPut: ['Paste the key here', 'কী এখানে পেস্ট করুন'], kDone: ['The key is saved.', 'কী সেভ হয়েছে।'], kSure: ['Press again to delete', 'মুছতে আবার চাপুন'], kApp: ['Key for other apps (MCP)', 'অন্য অ্যাপের কী (MCP)'],
  signIn: ['Use the sign-in on this computer (ant auth login or ANTHROPIC_API_KEY)', 'এই কম্পিউটারের সাইন-ইন ব্যবহার করুন (ant auth login বা ANTHROPIC_API_KEY)'], claudeP: ['The office data needed for the text is sent to Anthropic.', 'লেখার জন্য দরকারি অফিসের তথ্য Anthropic-এ যায়।'],
  spare: ['When a limit is reached, use another connected free service', 'সীমা শেষ হলে যুক্ত করা অন্য ফ্রি সার্ভিস ব্যবহার করুন'], spareP: ['Only Gemini, Groq and OpenRouter with a saved key take over. The text then goes to them. Claude is never used this way.', 'শুধু কী সেভ করা Gemini, Groq আর OpenRouter দায়িত্ব নেয়। তখন লেখা তাদের কাছে যায়। Claude কখনো এভাবে ব্যবহার হয় না।'], last: ['Last text written by', 'শেষ লেখাটি লিখেছে'],
  auth: ['The key or sign-in was not accepted.', 'কী বা সাইন-ইন গ্রহণ করা হয়নি।'], no_sign_in: ['No sign-in was found on this computer.', 'এই কম্পিউটারে কোনো সাইন-ইন পাওয়া যায়নি।'], rate_limited: ['The limit is reached for now. Wait a little or choose another model.', 'আপাতত সীমা শেষ। একটু পরে চেষ্টা করুন অথবা অন্য মডেল নিন।'], billing: ['This model needs a payment. Choose another one.', 'এই মডেলে পেমেন্ট লাগবে। অন্য মডেল নিন।'], offline: ['The service could not be reached. Check the internet.', 'সার্ভিসে সংযোগ হয়নি। ইন্টারনেট দেখুন।'], no_model: ['This model is not available any more. Choose another one.', 'এই মডেল আর নেই। অন্য মডেল নিন।'], no_key: ['Save a key first.', 'আগে একটি কী সেভ করুন।'], refused: ['The model declined the last request.', 'শেষ অনুরোধটি মডেল নেয়নি।'], empty: ['The model gave no text. Try another one.', 'মডেল কোনো লেখা দেয়নি। অন্য মডেল নিন।'], failed: ['The last request failed. Try again or choose another model.', 'শেষ অনুরোধটি হয়নি। আবার চেষ্টা করুন অথবা অন্য মডেল নিন।'], off_: ['Choose a model first.', 'আগে একটি মডেল বাছুন।'],
};
const W = {
  title: ['Connect another app', 'অন্য অ্যাপ যুক্ত করুন'], intro: ['Your app asks this office over MCP and gets live information and every report. It can only read, never change anything.', 'আপনার অ্যাপ MCP দিয়ে এই অফিসকে প্রশ্ন করে লাইভ তথ্য আর সব রিপোর্ট পায়। শুধু পড়তে পারে, কিছু বদলাতে পারে না।'],
  demo: ['Not possible with the demo login', 'ডেমো লগইন দিয়ে এটা করা যায় না'], demoP: ['You are signed in with the demo login. The key for other apps, the AI keys and these switches work only with your own login. The owner of the server sets it with ./start-linux.sh login', 'আপনি ডেমো লগইন দিয়ে ঢুকেছেন। অন্য অ্যাপের কী, এআই কী আর এই সুইচগুলো শুধু নিজের লগইন দিয়ে কাজ করে। সার্ভারে ./start-linux.sh login চালিয়ে নিজের লগইন দিন।'], formO: ['Your app can run anywhere. This address has no https, so use it only for a trial and a domain with https for daily work.', 'আপনার অ্যাপ যেকোনো জায়গায় চলতে পারে। এই ঠিকানায় https নেই, তাই এটা শুধু পরীক্ষার জন্য। রোজকার কাজে https সহ ডোমেইন ব্যবহার করুন।'], lout: ['Sign out on this device', 'এই ডিভাইস থেকে বের হন'], formT: ['Fill in the form of your app', 'আপনার অ্যাপের ফর্মে যা লিখবেন'], formP: ['In your app open MCP servers, Add MCP server, and copy each line into the field with the same name. Then press Test connection and Save & discover tools.', 'আপনার অ্যাপে MCP servers, Add MCP server খুলুন। প্রতিটি লাইন একই নামের ঘরে কপি করুন। তারপর Test connection আর Save & discover tools চাপুন।'], formN: ['Your app must run on this computer, and this office must be running. If your app says that local addresses are blocked, its administrator adds 127.0.0.1 to MCP_ALLOWED_HOSTS on its server.', 'আপনার অ্যাপ এই কম্পিউটারেই চলতে হবে আর এই অফিস চালু থাকতে হবে। অ্যাপ যদি বলে লোকাল ঠিকানা ব্লক করা, তাহলে ঐ অ্যাপের সার্ভারে MCP_ALLOWED_HOSTS-এ 127.0.0.1 যোগ করতে হবে।'], other: ['Other ways to connect', 'যুক্ত করার অন্য উপায়'],
  addr: ['Address', 'ঠিকানা'], key: ['Key', 'কী'], copy: ['Copy', 'কপি'], copied: ['Copied', 'কপি হয়েছে'], keyP: ['The app sends the key with every question, as the header Authorization: Bearer and then the key. Anyone with the key can read the reports.', 'অ্যাপ প্রতিটি প্রশ্নের সাথে কী পাঠায়: Authorization: Bearer লিখে তারপর কী। যার কাছে কী আছে সে রিপোর্ট পড়তে পারে।'], renew: ['Make a new key', 'নতুন কী বানান'], sure: ['The old key stops working. Press again', 'আগের কী আর চলবে না। আবার চাপুন'],
  seen: ['Last question from an app', 'অ্যাপের শেষ প্রশ্ন'], never: ['No app has asked anything yet.', 'এখনো কোনো অ্যাপ প্রশ্ন করেনি।'], conf: ['Copy the settings for Claude desktop or Cursor', 'Claude ডেস্কটপ বা Cursor-এর সেটিং কপি করুন'], confP: ['Paste them into the MCP settings file of that app on this computer. The app then starts the connection by itself.', 'এই কম্পিউটারে ঐ অ্যাপের MCP সেটিং ফাইলে পেস্ট করুন। অ্যাপ নিজেই সংযোগ চালু করবে।'],
  can: ['What an app may get', 'অ্যাপ কী কী পাবে'], canP: ['Who is in now, attendance, tasks, leave, overtime, meetings with notes, how the time was spent, scores, smart devices, electricity, solar and the reports of any day or period.', 'এখন কে আছে, হাজিরা, কাজ, ছুটি, ওভারটাইম, মিটিং ও নোট, কে কীভাবে সময় কাটাল, স্কোর, স্মার্ট ডিভাইস, বিদ্যুৎ, সোলার আর যেকোনো দিনের বা সময়ের রিপোর্ট।'], pay: ['Also give the salary sheet', 'বেতনের হিসাবও দিন'], net: ['Allow apps on other computers in this network', 'একই নেটওয়ার্কের অন্য কম্পিউটারের অ্যাপকেও দিন'], netP: ['Use this address there, with the same key. Only the reports can be reached, not this page. The network carries it unencrypted, so use it only on a network you trust.', 'সেখানে এই ঠিকানা দিন, কী একই। শুধু রিপোর্ট পাওয়া যায়, এই পেজ নয়। তথ্য এনক্রিপ্ট ছাড়া যায়, তাই শুধু বিশ্বস্ত নেটওয়ার্কে চালু করুন।'], netE: ['The network address could not be opened.', 'নেটওয়ার্কের ঠিকানা খোলা যায়নি।'], netN: ['This computer is not on a network now.', 'এই কম্পিউটার এখন কোনো নেটওয়ার্কে নেই।'],
  data: ['Saved data', 'সেভ করা তথ্য'], dataP: ['Everything is in this folder on your computer. Copy the folder to make a backup.', 'সব কিছু আপনার কম্পিউটারের এই ফোল্ডারে আছে। ব্যাকআপের জন্য ফোল্ডারটি কপি করুন।'], rec: ['Recorded days', 'রেকর্ড করা দিন'], recP: ['Days are recorded while the office is running on this computer, also when this page is closed.', 'এই কম্পিউটারে অফিস চালু থাকলে দিন রেকর্ড হয়, এই পেজ বন্ধ থাকলেও।'], file: ['Download all recorded days (JSON)', 'রেকর্ড করা সব দিন নামান (JSON)'], down: ['The office server does not answer. Start it again.', 'অফিসের সার্ভার সাড়া দিচ্ছে না। আবার চালু করুন।'],
};
// What to write into the form of another app that asks for an MCP server.
const FORM = { fName: 'Ascent Office', fTrans: 'Streamable HTTP', fDesc: 'Live information and reports of the office', fAuth: 'Bearer token (Authorization header)', fAgent: 'Ascent Office Agent', fHandles: 'Who is in the office, attendance, employees, tasks, leave, overtime, meetings and their notes, activity (work, idle, walking, chatting), performance reports, smart devices, room temperature, electricity and solar power' };
class LocalLink {
  constructor(app) {
    x = app; this.lists = {}; this.trial = null; Object.assign(x.DO, {
      locopy: async k => { const v = this.form(k) || (k === 'key') && state.key || (k === 'key' ? '' : k === 'conf' ? this.conf() : k === 'addr' ? state.address : state.networkAddresses[+k]); try { await navigator.clipboard.writeText(v); x.toast(this.t('copied')); } catch { } },
      lout: async () => { await fetch('/logout', { method: 'POST', headers: { 'x-office': '1' } }); location.replace('/login'); },
      lokey: () => x.arm('lokey', async () => { try { state = await post('/key'); } catch (e) { this.refused(e); } x.refresh(); }), lopay: () => this.set({ salaries: !state.salaries }), lonet: () => this.set({ network: !state.network }),
      aiset: k => { this.trial = null; this.setAi({ service: k }); if (k !== 'off') this.list(k); }, ailist: () => this.list(state.ai.service),
      aisave: async () => { const s = state.ai.service, v = document.getElementById('lo-key').value.trim(); if (!v) return; document.getElementById('lo-key').value = ''; await this.setAi({ keys: { [s]: v }, ...(s === 'claude' ? { claudeSignIn: false } : {}) }); this.list(s); },
      aikey: async s => { const e = document.getElementById('lo-k-' + s), v = e.value.trim(); if (!v) return e.focus(); e.value = ''; const first = state.ai.service !== s && (state.ai.service === 'off' || !state.ai.keys.includes(state.ai.service)) && !state.aiOn; await this.setAi({ keys: { [s]: v }, ...(first ? { service: s } : {}), ...(s === 'claude' ? { claudeSignIn: false } : {}) }); if (!this.lost && !state.demo) x.toast(this.t('kDone')); this.list(s); },
      aikdel: s => x.arm('aik' + s, async () => { delete this.lists[s]; await this.setAi({ keys: { [s]: '' } }); }), aidrop: async () => { const s = state.ai.service; delete this.lists[s]; await this.setAi({ keys: { [s]: '' } }); }, aisign: () => this.setAi({ claudeSignIn: !state.ai.claudeSignIn }), aispare: () => this.setAi({ spare: !state.ai.spare }), aitry: () => this.try(),
    });
  }
  form(k) { return k === 'fDesc' ? `Live information and reports of the ${x.org.company} office` : FORM[k]; }
  t(k) { return (W[k] || A[k])[x.lang() === 'bn' ? 1 : 0]; }
  // The demo login may use the office, but not its keys and switches.
  refused(e) { if (e.code === 'demo') x.toast(this.t('demo')); else this.lost = true; }
  async set(v) { try { state = await post('/settings', v); this.lost = false; } catch (e) { this.refused(e); } x.refresh(); }
  async start() { document.addEventListener('change', e => { const s = state?.ai.service; if (e.target.id === 'lo-model') { this.trial = null; this.setAi({ model: { [s]: e.target.value } }); } if (e.target.id === 'lo-hard') this.setAi({ hard: { [s]: e.target.value } }); }); this.days = await import('./js/reports.js'); x.refresh(); }
  async setAi(v) { try { state = await post('/ai/settings', v); this.lost = false; } catch (e) { this.refused(e); return x.refresh(); } follow(); x.refresh(); }
  // Asks the service which models it offers now.
  async list(s) { if (s === 'claude' || !state.ai.keys.includes(s)) return; this.lists[s] = { busy: true }; x.refresh(); try { const r = await get('/ai/models/' + s); state = r.state; this.lists[s] = r; } catch { this.lists[s] = { models: [], error: 'failed' }; } follow(); x.refresh(); }
  async try() { if (this.trial?.busy) return; const T = this.trial = { busy: true, text: '' }, at = Date.now(); x.refresh(); try { const r = await sample(x.lang() === 'bn' ? 'তুমি একটি অফিসের রোবট। এক বাক্যে বাংলায় সুন্দর করে সালাম দাও। শুধু বাক্যটি লেখো।' : 'You are an office robot. Greet the CEO in one friendly sentence. Write only the sentence.', { onText: ({ text }) => { T.text = text; if (this.trial === T) x.refresh(); } }); T.text = r.text; T.s = ((Date.now() - at) / 1000).toFixed(1); } catch (e) { T.error = e.code; } T.busy = false; state = await get('/state').catch(() => state); x.refresh(); }
  // Shows at once when an app has asked something.
  async tick() { if (document.getElementById('dash').hidden && !document.getElementById('lo-keys')) return; try { state = await get('/state'); this.lost = false; } catch { this.lost = true; } follow(); x.refresh(); }
  send() {} stop() {}
  conf() { return JSON.stringify({ mcpServers: { 'ascent-office': { command: state.node, args: [state.file, '--mcp'] } } }, null, 2); }
  file() { const l = this.days.recordedDates(x.sim).map(d => this.days.outgoing(x.sim, d)).filter(Boolean); return x.saveFile('ascent-office-days.json', new Blob([JSON.stringify(l, null, 1)], { type: 'application/json' })); }
  html() {
    const t = k => this.t(k), { esc } = x; if (!state || this.lost) return `<div class="dc lk"><p class="late">${t('down')}</p></div>`;
    const row = (name, v, k, dots) => `<div class="lr"><span>${name}</span><code${dots ? ' class="hid" tabindex="0"' : ''}>${esc(v)}</code><button class="btn q" data-k="locopy:${k}">${t('copy')}</button></div>`, pick = (name, v) => `<div class="lr"><span>${name}</span><code>${esc(v)}</code></div>`, check = (k, on, name) => `<label class="chk"><input type="checkbox" data-k="${k}"${on ? ' checked' : ''}>${name}</label>`;
    const c = state.lastSeen && x.clockAt(state.lastSeen.at), n = this.days ? this.days.recordedDates(x.sim).length : 0;
    return `<div class="dc lk"><h3>${t('title')}</h3><p>${t('intro')}</p><div class="ls"><i class="dot" data-a="${c ? 'work' : 'off'}"></i><span>${c ? `${t('seen')}: ${x.dayName(c.date, { day: 'numeric', month: 'short' })}, ${x.clock(c.min)} (${esc(state.lastSeen.question)})` : t('never')}</span></div>
<h4>${t('formT')}</h4><p>${t('formP')}</p><div class="lf">${row('Server name', FORM.fName, 'fName')}${pick('Transport', FORM.fTrans)}${row('MCP server URL', state.address, 'addr')}${row('Description', this.form('fDesc'), 'fDesc')}${pick('Authentication', FORM.fAuth)}${state.demo ? pick('Bearer token / API key', '–') : row('Bearer token / API key', state.key, 'key', true)}${row('Agent name', FORM.fAgent, 'fAgent')}${row('What the agent handles', FORM.fHandles, 'fHandles')}</div>${state.demo ? `<p class="late">${t('demoP')}</p>` : ''}<p>${t(state.outside && location.protocol === 'http:' ? 'formO' : 'formN')}</p><p>${t('keyP')}</p><div class="btns"><button class="btn q" data-k="lokey">${t(x.armed() === 'lokey' ? 'sure' : 'renew')}</button></div>${state.outside ? '' : `<h4>${t('other')}</h4><div class="btns"><button class="btn q" data-k="locopy:conf">${t('conf')}</button></div><p>${t('confP')}</p>`}</div>
<div class="dc lk"><h3>${t('can')}</h3><p>${t('canP')}</p>${check('lopay', state.salaries, t('pay'))}${check('lonet', state.network, t('net'))}${state.network ? state.networkError ? `<p class="late">${t('netE')}</p>` : state.networkAddresses.length ? state.networkAddresses.map((a, i) => row(t('addr'), a, i)).join('') + `<p>${t('netP')}</p>` : `<p>${t('netN')}</p>` : ''}</div>
<div class="dc lk"><h3>${t('data')}</h3><p>${t('dataP')}</p>${state.data ? `<p><code>${esc(state.data)}</code></p>` : ''}<p>${t('rec')}: ${x.bn(n)}. ${t('recP')}</p>${n ? `<div class="btns"><button class="btn q" data-k="lfile">${t('file')}</button></div>` : ''}${state.outside ? `<div class="btns"><button class="btn q" data-k="lout">${t('lout')}</button></div>` : ''}</div>`;
  }
  // Settings, AI keys: every service with its key, then the choice of the model.
  keysHtml() {
    const t = k => this.t(k), { esc } = x; if (!state || this.lost) return `<p class="late">${t('down')}</p>`; if (typeof state.ai !== 'object') return `<p class="late">${t('restart')}</p>`;
    return `<div id="lo-keys">${state.demo ? `<p class="late" style="margin-top:12px">${t('demoP')}</p>` : ''}<p style="margin-top:12px">${t('kP')}</p>${Object.entries(S).map(([s, v]) => { const has = state.ai.keys.includes(s); return `<div class="dc lk kcard"><label for="lo-k-${s}">${v.n} <em class="${has ? 'yes' : ''}">${t(has ? 'kYes' : v.free)}</em></label><input id="lo-k-${s}" type="password" autocomplete="off" placeholder="${has ? t('keyS') : t('kPut')}"><div class="btns"><button class="btn" data-k="aikey:${s}">${t('save')}</button><a class="btn q" href="${v.url}" target="_blank" rel="noopener noreferrer">${t('keyGet')}</a>${has ? `<button class="btn q del" data-k="aikdel:${s}">${t(x.armed() === 'aik' + s ? 'kSure' : 'drop')}</button>` : ''}</div></div>`; }).join('')}<p class="note">${t('aKeyP')}</p></div>${this.aiHtml(true)}<div class="btns"><button class="btn q" data-k="cgo:conn">${t('kApp')}</button></div>`;
  }
  aiHtml(own) {
    const t = k => this.t(k), { esc } = x, bn = x.lang() === 'bn' ? 1 : 0; if (!state || this.lost) return `<div class="dc lk"><p class="late">${t('down')}</p></div>`;
    if (typeof state.ai !== 'object') return `<div class="dc lk"><p class="late">${t('restart')}</p></div>`;
    const a = state.ai, s = a.service, L = this.lists[s]; if (s !== 'off' && !L && s !== 'claude' && a.keys.includes(s)) { this.lists[s] = { busy: true }; setTimeout(() => this.list(s)); }
    const err = k => `<p class="late">${t(W[k] || A[k] ? k === 'off' ? 'off_' : k : 'failed')}</p>`, pickRow = (k, name, p, tag) => `<button class="svc" role="radio" aria-checked="${s === k}" data-k="aiset:${k}"><b>${name}</b>${tag ? `<em class="${tag}">${t(tag)}</em>` : ''}<span>${p}</span></button>`;
    const opt = (m, v) => `<option value="${esc(m.id)}"${m.id === v ? ' selected' : ''}>${esc(m.name)}</option>`; let body = '';
    if (s !== 'off') {
      const key = !own && !(s === 'claude' && a.claudeSignIn), has = a.keys.includes(s), l = L?.models || [];
      if (key) body += `<label for="lo-key">${S[s].n} ${t('keyL')}</label><input id="lo-key" type="password" autocomplete="off" placeholder="${has ? t('keyS') : ''}"><div class="btns"><button class="btn" data-k="aisave">${t('save')}</button><a class="btn q" href="${S[s].url}" target="_blank" rel="noopener noreferrer">${t('keyGet')}</a>${has ? `<button class="btn q del" data-k="aidrop">${t('drop')}</button>` : ''}</div><p>${t('aKeyP')}</p>`;
      if (s === 'claude') body += `<label class="chk"><input type="checkbox" data-k="aisign"${a.claudeSignIn ? ' checked' : ''}>${t('signIn')}</label><p>${t('claudeP')}</p>`;
      else {
        if (L?.busy) body += `<p>${t('load')}</p>`; else if (L?.error && L.error !== 'no_key') body += err(L.error);
        if (l.length) body += `<label for="lo-model">${t('model')}</label><select id="lo-model">${l.map(m => opt(m, a.model[s])).join('')}</select><label for="lo-hard">${t('hard')}</label><select id="lo-hard"><option value="">${t('same')}</option>${l.map(m => opt(m, a.hard[s])).join('')}</select>`;
        body += `<p>${t('cloud')}</p>${s === 'gemini' ? `<p>${t('gemP')}</p>` : ''}`;
        if (has) body += `<div class="btns"><button class="btn q" data-k="ailist">${t('again')}</button></div>`;
      }
      if (state.aiOn) { const T = this.trial; body += `<div class="btns"><button class="btn" data-k="aitry"${T?.busy ? ' disabled' : ''}>${t(T?.busy ? 'testing' : 'test')}</button></div>${T?.text ? `<p class="said">${esc(T.text)}${T.s ? ` <span>(${x.bn(T.s)} ${t('took')})</span>` : ''}</p>` : ''}${T?.error ? err(T.error) : ''}`; }
      if (a.error && !this.trial) body += `<p>${esc(S[a.error.service]?.n || '')}:</p>${err(a.error.code)}`; if (a.last) body += `<p>${t('last')}: ${esc(S[a.last.service].n)}, ${esc(a.last.model)}</p>`;
    }
    return `<div class="dc lk"><h3>${t('aT')}</h3><p>${t('aP')}</p><div class="svcs" role="radiogroup" aria-label="${t('aT')}">${Object.entries(S).map(([k, v]) => pickRow(k, v.n, v.p[bn], v.free)).join('')}${pickRow('off', t('off'), t('offP'))}</div></div>${body ? `<div class="dc lk"><h3>${S[s].n}</h3>${body}</div>` : ''}<div class="dc lk"><label class="chk"><input type="checkbox" data-k="aispare"${a.spare ? ' checked' : ''}>${t('spare')}</label><p>${t('spareP')}</p></div>`;
  }
}
window.officeLocal = { link: app => new LocalLink(app) };
