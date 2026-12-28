// Sends finished day reports to the owner's own app through an MCP connection. Nothing leaves before the owner presses Connect.
import { outgoing, recordedDates } from './reports.js';

// The connection as it is named in Claude: a connector on the internet, or a server on the owner's computer (Claude desktop app only).
export const SERVERS = ['Ascent Office', 'host:ascent-office'], TOOL = 'save_day';
export const LWORDS = {
  lT: ['Send the reports to your own app', 'রিপোর্ট নিজের অ্যাপে পাঠান'], lP: ['Your app takes in the daily reports over MCP and can read them any time after that. It gets attendance, working time, tasks and the briefing. Salaries are never sent.', 'আপনার অ্যাপ MCP দিয়ে প্রতিদিনের রিপোর্ট নেয়, পরে যেকোনো সময় পড়তে পারে। হাজিরা, কাজের সময়, কাজ আর ব্রিফিং যায়। বেতন কখনো পাঠানো হয় না।'],
  lOff: ['Not connected', 'যুক্ত নেই'], lOn: ['Connected', 'যুক্ত আছে'], lErr: ['Connection problem', 'সংযোগে সমস্যা'], lBusy: ['Sending…', 'পাঠানো হচ্ছে…'], lGo: ['Connect and send', 'যুক্ত করে পাঠান'], lNow: ['Send now', 'এখনই পাঠান'], lStop: ['Stop sending', 'পাঠানো বন্ধ করুন'], lFile: ['Download all recorded days (JSON)', 'রেকর্ড করা সব দিন নামান (JSON)'],
  l1: ['Your developer starts the receiving server and puts it on an https address.', 'আপনার ডেভেলপার গ্রহণকারী সার্ভার চালু করে https ঠিকানায় রাখবেন।'], l2: ['Open claude.ai/customize/connectors and add a custom connector with that address. The name must be exactly', 'claude.ai/customize/connectors খুলে ঐ ঠিকানা দিয়ে custom connector যোগ করুন। নাম হুবহু এটি হতে হবে:'], l3: ['Come back here and press Connect and send. Claude asks once for your permission.', 'এখানে ফিরে "যুক্ত করে পাঠান" চাপুন। Claude একবার অনুমতি চাইবে।'],
  lAuto: ['Sent by itself while this page is open: today every 30 minutes and after closing, and any earlier day that is missing.', 'পেজ খোলা থাকলে নিজে থেকেই যায়: আজকের রিপোর্ট ৩০ মিনিট পরপর ও ছুটির পরে, আর আগের কোনো দিন বাদ থাকলে সেটিও।'], lSent: ['Sent days', 'পাঠানো দিন'], lWait: ['waiting', 'বাকি'], lLast: ['Last sent', 'শেষ পাঠানো'], lOnly: ['Only days that were really recorded are sent, never sample days. While the people here are demo people, every report is marked as demo.', 'শুধু সত্যি রেকর্ড করা দিন পাঠানো হয়, নমুনা দিন নয়। কর্মীরা যতদিন ডেমো, প্রতিটি রিপোর্টে ডেমো লেখা থাকে।'], lNone: ['No day has been recorded yet.', 'এখনো কোনো দিন রেকর্ড হয়নি।'],
  eNo: ['Claude has no connection named Ascent Office yet. Do steps 1 and 2 first.', 'Claude-এ Ascent Office নামে কোনো সংযোগ নেই। আগে ১ ও ২ নম্বর ধাপ করুন।'], eAuth: ['The connection needs you to sign in again. Open claude.ai/customize/connectors.', 'সংযোগে আবার সাইন ইন করতে হবে। claude.ai/customize/connectors খুলুন।'], eAsk: ['Permission was not given, so nothing was sent. Press Send now to be asked again.', 'অনুমতি দেওয়া হয়নি, তাই কিছু পাঠানো হয়নি। আবার চাইলে "এখনই পাঠান" চাপুন।'], eDown: ['Your app did not answer. It will be tried again in a few minutes.', 'আপনার অ্যাপ সাড়া দেয়নি। কয়েক মিনিট পরে আবার চেষ্টা হবে।'], eTool: ['Your app refused the report:', 'আপনার অ্যাপ রিপোর্ট নেয়নি:'], eHere: ['This view cannot reach your connectors. Open the page in Claude while signed in.', 'এখান থেকে সংযোগ ব্যবহার করা যাচ্ছে না। Claude-এ সাইন ইন করে পেজটি খুলুন।'],
};
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + s.length; };
const errKey = c => ['server_not_connected', 'server_not_found', 'selection_required'].includes(c) ? 'eNo' : c === 'needs_reauth' ? 'eAuth' : ['approval_required', 'cancelled', 'not_in_manifest', 'consent_required', 'blocked_by_policy'].includes(c) ? 'eAsk' : c === 'tool_error' || c === 'refused' ? 'eTool' : ['held_export', 'none'].includes(c) ? 'eHere' : 'eDown';

export class Link {
  constructor(x) { this.x = x; this.state = { on: false, server: null, sent: {} }; this.mcp = null; this.ready = false; this.busy = false; this.err = null; this.next = 0; }
  async start(mcp) {
    const { sim } = this.x; this.mcp = mcp; if (!sim.db) return; try { const d = await sim.db.doc('app/link').get(); if (d.exists) this.state = { ...this.state, ...structuredClone(d.data()) }; this.ready = true; } catch { return; } this.x.dashPaint(); this.tick();
    sim.addEventListener('end', () => { this.next = 0; this.tick(); });
  }
  save() { this.x.sim.put('app/link', structuredClone(this.state)); }
  // Days whose report differs from what the other app already has.
  todo() { const o = []; for (const date of recordedDates(this.x.sim)) { const day = outgoing(this.x.sim, date); if (!day) continue; const h = hash(JSON.stringify(day)); if (this.state.sent[date]?.h !== h) o.push({ day, h }); } return o; }
  tick() { if (this.ready && this.mcp && this.state.on && !this.busy && Date.now() >= this.next) this.send(); }
  async send(ask) {
    if (this.busy) return; this.err = null; if (!this.mcp || !this.ready) { this.err = { k: 'eHere' }; return this.x.dashPaint(); } this.busy = true; this.x.dashPaint(); let n = 0;
    try { for (const q of this.todo()) { await this.one(q, ask); n++; this.state.on = true; this.save(); this.x.dashPaint(); } if (ask && !n && this.state.server) this.state.on = true; this.next = Date.now() + 30 * 6e4; }
    catch (e) { const k = errKey(e?.code); this.err = { k, m: k === 'eTool' ? String(e.message || '').slice(0, 300) : '' }; this.next = Date.now() + (k === 'eDown' ? 5 : 1440) * 6e4; } this.busy = false; this.x.dashPaint();
  }
  async one({ day, h }) {
    const names = this.state.server ? [this.state.server, ...SERVERS.filter(s => s !== this.state.server)] : [...SERVERS].reverse(); let last;
    for (const s of names) try {
      const r = await this.mcp.callTool(s, TOOL, { day: { ...day, updatedAt: new Date().toISOString() } }), p = r?.payload; if (p?.date !== day.date || p.saved !== true) throw Object.assign(Error(p?.reason || 'unexpected answer'), { code: 'refused' }); this.state.server = s; this.state.sent[day.date] = { h, at: Date.now() }; return;
    } catch (e) { if (!last || last.code === 'server_not_connected') last = e; if (!['server_not_connected', 'server_not_found'].includes(e?.code)) break; } throw last;
  }
  stop() { this.state.on = false; this.err = null; this.save(); this.x.dashPaint(); }
  file() { const l = recordedDates(this.x.sim).map(d => outgoing(this.x.sim, d)).filter(Boolean).map(d => ({ ...d, updatedAt: new Date().toISOString() })); return this.x.saveFile('ascent-office-days.json', new Blob([JSON.stringify(l, null, 1)], { type: 'application/json' })); }
  html() {
    const { t, esc, bn, sim, clock, clockAt, dayName } = this.x, l = recordedDates(sim), sent = l.filter(d => this.state.sent[d]), at = Math.max(0, ...Object.values(this.state.sent).map(s => s.at)), c = at && clockAt(at), on = this.state.on, st = this.busy ? 'lBusy' : this.err ? 'lErr' : on ? 'lOn' : 'lOff';
    return `<div class="dc lk"><h3>${t('lT')}</h3><p>${t('lP')}</p><div class="ls"><i class="dot" data-a="${this.err ? 'break' : on ? 'work' : 'off'}"></i><b role="status">${t(st)}</b><span>${l.length ? `${t('lSent')}: ${bn(sent.length)}/${bn(l.length)}${c ? `. ${t('lLast')}: ${dayName(c.date, { day: 'numeric', month: 'short' })}, ${clock(c.min)}` : ''}` : t('lNone')}</span></div>${this.err ? `<p class="late">${t(this.err.k)} ${esc(this.err.m)}</p>` : ''}
<div class="btns"><button class="btn" data-k="lsend"${this.busy || !l.length ? ' disabled' : ''}>${t(on ? 'lNow' : 'lGo')}</button>${on ? `<button class="btn q" data-k="lstop">${t('lStop')}</button>` : ''}${this.x.canSave() && l.length ? `<button class="btn q" data-k="lfile">${t('lFile')}</button>` : ''}</div>${on ? `<p>${t('lAuto')}</p>` : `<ol><li>${t('l1')}</li><li>${t('l2')} <code>${SERVERS[0]}</code></li><li>${t('l3')}</li></ol>`}<p>${t('lOnly')}</p></div>`;
  }
}
