// Maple, the voice of the office. She listens for her name, asks what she can do, has the order carried out and tells what came of it.
import { speakPart, loud, quiet, beep } from './voice.js';
const PART = { hello: [0, 2.2], yes: [2.5, 1.49], sure: [4.29, .94], bye: [5.53, 3.307], what: [9.137, 2.7], never: [12.137, 1.28] };
const LINE = { hello: 'Hi, I\'m Maple. How can I help you?', yes: 'Yes? How can I help you?', sure: 'Sure, I\'m on it.', bye: 'You\'re welcome. Just say "Hey Maple" whenever you need me.', what: 'Sorry, I didn\'t catch that. Could you say it again?', never: 'Okay, never mind.' };
// Speech to text does not always write the name right. Words that also mean something else count only after "hey".
const NAME = '(?:maple|maples|mapel|mapple|meple|maypole|mabel|may ?pull|may ?poll)', LIKE = 'hey[\\s,.!]+(?:apple|people|naples|able|april|purple|table|bubble)', CALL = '(?:hey|hay|hi|hello|ok|okay)';
const WAKE = new RegExp(`(?:^|[\\s,.!?])(?:${CALL}[\\s,.!]+${NAME}|${LIKE}|${NAME})(?=$|[\\s,.!?'])[\\s,.!?]*`, 'i'), HEY = new RegExp(`(?:^|[\\s,.!?])(?:${CALL}[\\s,.!]+${NAME}|${LIKE})(?=$|[\\s,.!?'])[\\s,.!?]*`, 'i');
// What was said after the name, or null when she was not called. Somebody who only mentions a maple tree does not wake her.
export function called(s, final) { const n = named(s); if (n !== null) return n; if (final && ALONE.test(s.trim())) return ''; const m = WAKE.exec(s); if (!m || s.slice(0, m.index).trim().split(/\s+/).filter(Boolean).length > 1 || /^(syrup|trees?|lea(f|ves)|wood|cookies?|street|avenue)\b/i.test(s.slice(m.index + m[0].length))) return null; return s.slice(m.index + m[0].length).trim(); }
// The name is also taken when only its sound was written down: "hey may paul", "hey mapol", "hey nepal".
const SOUND = /^(?:m[a-z]{0,3}[pb]{1,2}[a-z]{0,3}l(?:e|s|es|'s)?|nepal|naples?)$/, PAIR = /(?:^|[\s,.!?])(hey+|hay|hei|hi|hello|ok|okay|he|a)[\s,.!-]+([a-z']+)(?:[\s-]+([a-z']+))?/gi, GLUED = /(?:^|[\s,.!?])(?:hey|hay)(?:maple|mapel|mabel)(?=$|[\s,.!?'])[\s,.!?]*/i;
const ALONE = /^(?:hey+|hay)[\s,.!]+(?:may|maybe|may be|mail|male|mate|mayor|make|map|maps|mac|paul|pull|meatball)[.!?]*$/i;
export function named(s) {
  let h = HEY.exec(s) || GLUED.exec(s); if (h) return s.slice(h.index + h[0].length).trim(); PAIR.lastIndex = 0;
  while ((h = PAIR.exec(s))) { const [all, hi, a, b] = h, w = a.toLowerCase(), v = (b || '').toLowerCase(), weak = /^(he|a)$/i.test(hi), end = h.index + all.length, tail = b ? end - b.length : end; if (SOUND.test(w) && !(weak && (h.index > 0 || !/^ma/.test(w)))) return s.slice(tail).replace(/^[\s,.!?-]+/, '').trim(); if (!weak && v && /^m[a-z]{0,2}$/.test(w) && v.length < 6 && SOUND.test(w + v)) return s.slice(end).replace(/^[\s,.!?-]+/, '').trim(); PAIR.lastIndex = tail; }
  return null;
}
const END = /^(no|nope|stop|cancel|never ?mind|nothing|forget it|quiet|be quiet)([ ,]+(thanks?|thank you|it|that|maple))*[.! ]*$/i, BYE = /^(no[ ,]+)?(thanks?|thank you|bye|good ?bye|that'?s (all|it)|that is all|go to sleep)([ ,]+(maple|so much|a lot|very much|for now|bye))*[.! ]*$/i;
const RANK = [/clara|liam.*natural|en.ca.*(natural|neural)/i, /(ava|jenny|aria|emma|michelle|ana).*(natural|neural|premium)/i, /natural|neural|premium/i, /google us english/i, /enhanced/i, /samantha|ava|allison|zira/i];
export function voiceOf(l) { const en = l.filter(v => /^en[-_]/i.test(v.lang)); for (const r of RANK) { const v = en.find(v => r.test(v.name + ' ' + v.lang)); if (v) return v; } return en.find(v => /en[-_]ca/i.test(v.lang)) || en.find(v => /en[-_]us/i.test(v.lang)) || en[0] || null; }

export function maple(x) {
  const { $, esc, keep, sim } = x, S = { on: false, mode: 'off', mine: false, open: 0, said: '', text: '' }, G = globalThis;
  const orb = document.createElement('button'); orb.id = 'mpb'; orb.dataset.k = 'maple'; orb.innerHTML = '<i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10.500v3M8.500 7.500v9M12 4.500v15M15.500 7.500v9M19 10.500v3"/></svg>'; document.body.append(orb);
  const cap = document.createElement('section'); cap.id = 'mpc'; cap.className = 'glass'; cap.hidden = true; cap.setAttribute('aria-live', 'polite'); cap.setAttribute('aria-label', 'Maple'); document.body.append(cap);
  let pre = '', timer = 0, sleepAt = 0, busy = 0, until = 0, last = '', want = false, quick = 0, began = 0, armed = false, run = 0, asking = false, late = 0, ever = false, loose = 0, phrase = null; const line = [];
  const HEAD = { idle: 'Say "Hey Maple"', hear: 'Listening', work: 'Working on it', talk: 'Maple', rest: 'Tap anywhere to let me listen again' };
  function paint() {
    const m = S.mode; orb.className = m; orb.setAttribute('aria-pressed', S.on); orb.title = S.on ? 'Maple is listening for her name. Press to talk to her now' : 'Maple, your voice assistant. Press to talk to her'; orb.setAttribute('aria-label', orb.title);
    cap.hidden = !(S.on && !(m === 'rest' && x.story?.on) && (['hear', 'work', 'talk', 'rest'].includes(m) || S.text)); if (cap.hidden) return; const head = HEAD[m] || 'Maple', body = m === 'hear' ? S.said || S.text : m === 'work' ? S.said : S.text;
    const h = `<span class="mw ${m}"><i></i><i></i><i></i><i></i></span><div><b>${esc(head)}</b><p>${esc(body.length > 260 ? body.slice(0, 258) + '…' : body)}</p></div><button class="btn q" data-k="mapleoff">Turn off</button><button class="ib" data-k="maplehush" aria-label="Close">${x.I.x}</button>`; if (cap._h !== h) { cap._h = h; cap.innerHTML = h; }
  }
  const mode = m => { S.mode = m; paint(); }, idle = () => { clearTimeout(timer); pre = S.said = ''; if (S.on) mode(S.mode === 'rest' ? 'rest' : 'idle'); };
  const clear = () => { S.text = ''; paint(); }, chime = () => { if (!silent()) beep(); };

  /* speaking: one thing after the other, and nothing she says herself is taken for an order */
  const busySay = () => busy > 0 || Date.now() < until, silent = () => x.tk && !x.tk.says;
  let token = 0; async function out(f) { const k = busy = ++token; try { await f(); } catch { } if (busy === k) { busy = 0; until = Date.now() + 650; } }
  const stopTalk = () => { quiet(); G.speechSynthesis?.cancel(); x.hush(); if (busy) until = Date.now(); busy = 0; };
  const play = k => out(async () => { S.text = LINE[k]; last = LINE[k]; mode('talk'); if (silent()) return new Promise(r => setTimeout(r, 500)); loud(1); await speakPart('en', 'maple', PART[k]); await new Promise(r => setTimeout(r, PART[k][1] * 1000)); });
  function read(text) {
    last = text; const y = G.speechSynthesis; if (!y) return x.tts(text); const v = voiceOf(y.getVoices()), list = (text.match(/[^.!?\n]+[.!?]*\s*/g) || [text]).reduce((l, s) => { if (l.length && (l.at(-1) + s).length < 190) l[l.length - 1] += s; else l.push(s); return l; }, []).slice(0, 6);
    return Promise.race([new Promise(ok => { y.cancel(); list.forEach((s, i) => { const u = new SpeechSynthesisUtterance(s.trim()); u.lang = v?.lang || 'en-CA'; if (v) u.voice = v; u.rate = 1; if (i === list.length - 1) u.onend = u.onerror = ok; else u.onerror = ok; y.speak(u); }); }), new Promise(ok => setTimeout(ok, 1500 + text.length * 95))]);
  }
  const tell = text => out(async () => { S.text = text; mode('talk'); if (!silent()) await read(text.slice(0, 700)); else await new Promise(r => setTimeout(r, 1200)); });

  /* the talk itself */
  function ready(ms = 9000) { if (!S.on) return; pre = S.said = ''; mode('hear'); sleepAt = Date.now() + ms; clearTimeout(timer); timer = setTimeout(over, ms); }
  function over() { if (S.mode !== 'hear') return; if (S.said) return go(); S.text = ''; idle(); next(); }
  async function greet(k) { clearTimeout(timer); const n = ++run; asking = true; await play(k); if (n === run) { asking = false; if (S.on) ready(); } }
  async function go() {
    clearTimeout(timer); const text = S.said.trim(), n = ++run; if (loose) phrase = { n: loose, empty: !text, t: Date.now() }; loose = 0; pre = ''; if (!text) return greet('yes');
    if (END.test(text) || BYE.test(text)) { await play(BYE.test(text) ? 'bye' : 'never'); if (n === run) { S.text = ''; idle(); next(); } return; }
    if (text.replace(/[^a-z\u0980-\u09ff]/gi, '').length < 3) return greet('what');
    mode('work'); chime(); for (let i = 0; i < 80 && x.cmd.S.busy; i++) await new Promise(r => setTimeout(r, 250));
    const was = S.open; S.mine = true; let r = null; try { r = await x.cmd.send(text, 'maple'); } finally { S.mine = false; } if (!S.on) return; const going = S.open > was;
    if (r?.views?.length && !x.cmd.S.open && innerWidth > 860) x.cmd.show(); const acts = (r?.acts || []).map(a => a.t.replace(/^(Lights|AC), (.+?): (on|off)\b\.?$/, (_, k, w, v) => `The ${k === 'AC' ? 'AC' : 'lights'} in ${w} ${k === 'AC' ? 'is' : 'are'} ${v}.`)).join(' '), good = r?.acts?.length && r.acts.every(a => a.ok), own = r?.text && r.text.trim().split(/\s+/).length > 4 ? r.text : acts || r?.text, t = !r ? 'That did not work. Please say it again.' : going ? own : good ? /^done\b/i.test(own) ? own : `Done. ${own}` : r.text || acts || 'That did not work. Please say it again.';
    if (n !== run && late === n) { line.push(t.replace(/\s+/g, ' ')); next(); return; } if (going && n === run) await play('sure'); if (n !== run) return; await tell(t.replace(/\s+/g, ' ')); if (n === run) ready(going ? 5000 : 9000);
  }
  // What came of an order that was given to her: said as soon as nobody is speaking.
  function finished(who, text) { const p = sim.person(who), t = text.split('\n')[0], bad = /\b(not|nobody|stopped|could)\b/i.test(t); line.push(`${bad ? '' : 'It\'s done. '}${p ? `${p.name} says: ` : ''}${t}`); next(); }
  async function next() { if (!line.length) return; if (!S.on) { line.length = 0; return; } if (busySay() || S.mode === 'work' || S.mode === 'talk' || (S.mode === 'hear' && S.said) || x.story?.on || x.hearing()) { clearTimeout(next.t); next.t = setTimeout(next, 500); return; } clearTimeout(timer); const n = ++run; chime(); await tell(line.shift()); if (n !== run) return; if (line.length) { S.mode = 'idle'; next(); } else ready(6000); }

  /* the ears */
  const words = s => s.toLowerCase().match(/[a-z0-9']+/g) || [], echo = s => { const a = words(s), b = new Set(words(last)); return a.length > 2 && (busy || Date.now() < until + 2500) && a.filter(w => b.has(w)).length / a.length > .7; };
  function take(final, text, more = []) {
    if (!S.on || x.hearing()) return false; text = text.trim(); if (!text || x.story?.on) return true; const w = words(text), P = phrase; loose = final ? 0 : w.length;
    if (P) { if (final || Date.now() - P.t > 6000) phrase = null; if (Date.now() - P.t <= 6000 && (!P.empty || w.length <= P.n + 1)) { loose = 0; return true; } } // the rest of a sentence that is already being answered
    if (busySay() || S.mode === 'work' || S.mode === 'talk') { // her name counts at any time, also while she speaks or works; after her question an answer does too
      if (/maple/i.test(last) && (busy || Date.now() < until + 2500)) return true; const own = new Set(words(last)), over = asking && final && w.length > 2 && w.filter(q => own.has(q)).length / w.length < .34;
      if (!over && ![text, ...more].some(s => named(s) !== null)) return true; if (S.mode === 'work') late = run; run++; stopTalk(); clearTimeout(timer); pre = S.said = S.text = ''; if (over) { asking = false; mode('hear'); } else S.mode = 'idle';
    } else if (echo(text)) return true;
    const all = (pre + ' ' + text).trim(); let c = called(text, final); if (c === null) c = called(all, final); if (c === null && S.mode !== 'hear') for (const s of more) if ((c = named(s)) !== null) break;
    if (S.mode !== 'hear') { if (c === null) { pre = final ? all.split(/\s+/).slice(-3).join(' ') : pre; return true; } run++; asking = false; S.text = ''; pre = ''; mode('hear'); chime(); if (final) pre = c || 'hey maple'; S.said = c; paint(); clearTimeout(timer); timer = setTimeout(go, !c ? (final ? 700 : 1300) : final ? 1400 : 2500); return true; }
    if (final) pre = all; S.said = c ?? all; paint(); clearTimeout(timer); timer = setTimeout(go, !S.said ? (final ? 700 : 1300) : final ? 1400 : 2500); return true;
  }
  const local = () => !!G.officeLocal;
  // Has to come straight from a click where the page is not allowed to open the microphone by itself.
  function start(greeting) {
    const m = x.mic(); if (!m) return no(); want = true; S.on = true; armed = false; keep.set('maple', '1'); began = Date.now(); if (x.hot()) { mode('idle'); if (greeting) greet(greeting); return; } mode('idle'); if (greeting) { S.text = 'Please allow the microphone.'; paint(); }
    m.start({ language: 'en' }).then(() => { ever = true; quick = 0; S.text = ''; if (greeting) greet(greeting); else idle(); }).catch(e => { if (!want) return; if (e?.code === 'not_granted') { off(); no(); } else rest(); });
  }
  function no() { x.toast(local() && !G.isSecureContext ? 'Maple needs the microphone. Browsers allow it only on https or localhost. You can type to her here.' : x.mic() ? 'The microphone is not allowed for this page. You can type to Maple here.' : 'Maple can listen in Chrome, Edge or Safari. You can type to her here.'); if (!x.cmd.S.open) x.cmd.show(); }
  function rest() { if (!S.on) return; clearTimeout(timer); S.text = ''; S.mode = 'rest'; armed = true; paint(); }
  // The microphone went off by itself: opened again at once, when the page comes back to the front, or with the next click where the browser wants one.
  function ended(reason) { if (!want || x.hearing()) return; if (reason === 'viewer_stopped' || reason === 'not_granted') return off(); if (document.hidden) return; quick = Date.now() - began < 1500 ? quick + 1 : 0; if (quick > 3) return rest(); setTimeout(reopen, 60); }
  function reopen() {
    if (!want || !ever || opening || x.hot() || x.hearing() || document.hidden) return; const m = x.mic(); if (!m) return; opening = true; began = Date.now();
    m.start({ language: 'en' }).then(() => { opening = false; armed = false; if (S.mode === 'rest') idle2(); }, e => { opening = false; if (want && !x.hot()) local() && e?.code === 'not_granted' ? off() : rest(); });
  }
  let opening = false; const idle2 = () => { S.mode = 'idle'; paint(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(reopen, 150); }); setInterval(() => { if (local() && !x.story?.on) reopen(); }, 5000);
  function hush() { run++; asking = false; clearTimeout(timer); stopTalk(); S.text = ''; if (S.mode !== 'rest') S.mode = 'idle'; idle(); }
  function off() { want = false; armed = false; hush(); S.on = false; S.mode = 'off'; line.length = 0; keep.set('maple', '0'); if (x.hot() && !x.hearing()) x.mic()?.stop().catch(() => { }); paint(); }
  document.addEventListener('click', e => { if (armed && want && !e.target.closest?.('#mpb,[data-k=mapleoff]') && !x.story?.on) start(); }, true);
  // Switched on before: she listens again, at once where the browser has allowed it, else from the first click on.
  function begin() { const k = keep.get('maple'); if (k === '0' || !x.mic()) return; const wait = () => { if (k === '1' && !S.on) { want = S.on = true; rest(); } }; if (local() && navigator.permissions) navigator.permissions.query({ name: 'microphone' }).then(p => p.state === 'granted' ? S.on || start() : wait()).catch(wait); else wait(); }
  paint();
  return { S, take, ended, begin, finished, hush, get on() { return S.on; }, said: t => { if (S.on) return tell(t).then(() => { if (S.mode === 'talk') { S.text = ''; S.mode = 'idle'; idle(); } }); }, DO: {
    maple: () => { if (!S.on) return start('hello'); if (S.mode === 'rest') return start('yes'); if (S.mode === 'talk' || S.mode === 'work') return hush(); if (S.mode === 'hear') return S.said ? go() : hush(); greet('yes'); }, mapleoff: off, maplehush: hush,
  } };
}
