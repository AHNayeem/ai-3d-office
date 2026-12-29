// Settings, Office look: the ready models of the office with a picture of each. One click builds the office in it, for everybody who opens this office.
import { LOOKS, lookOf } from './lookset.js';
export const LKWORDS = {
  lkT: ['Office look', ''], lkP: ['Ready models of the whole office: walls, desks, materials, roof line and yard. People, rooms, tasks and records stay as they are.', ''], lkUse: ['Use this look', ''], lkOn: ['In use', ''], lkBuild: ['Building', ''], lkDone: ['The office now stands in this look:', ''],
};
const wait = ms => new Promise(r => setTimeout(r, ms));
export function lookUi(x) {
  const { org, view, t, esc } = x, pic = id => new URL(`../tex/look-${id}.webp`, import.meta.url).href; let busy = null, el = null;
  const page = off => `<p style="margin-top:12px">${t('lkP')}</p><div class="lks">${LOOKS.map(l => { const on = lookOf(org.model).id === l.id; return `<button class="lk1${on ? ' on' : ''}" data-k="model:${l.id}" aria-pressed="${on}"${off}><img alt="" loading="lazy" width="480" height="270" src="${pic(l.id)}"><span class="lkn"><b>${esc(l.name)}</b><span class="lkc">${l.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span></span><span class="t">${esc(l.words)}</span><span class="lkb">${on ? '✓ ' + t('lkOn') : t('lkUse')}</span></button>`; }).join('')}</div>`;
  // The picture of the new look covers the office while it is being built, and fades when the first light is ready.
  async function change(run) {
    if (busy) { await busy; return run(); } let free; busy = new Promise(r => free = r); const l = lookOf(org.model); x.stopTour(); el?.remove(); el = document.createElement('div'); el.id = 'lkv'; el.setAttribute('role', 'status'); el.innerHTML = `<img alt="" src="${pic(l.id)}"><div><b>${esc(l.name)}</b><span>${esc(l.line)}</span><i></i><small>${t('lkBuild')}</small></div>`; document.body.append(el);
    try { const im = el.firstChild; await Promise.race([im.decode().catch(() => { }), wait(700)]); await wait(30); el.classList.add('on'); await wait(420); run(); for (let i = 0; i < 140 && !view.lightReady(); i++) await wait(100); await Promise.race([view.r.compileAsync(view.scene, view.cam).catch(() => { }), wait(5000)]); await wait(250); } finally { const e = el; el = null; e.classList.remove('on'); setTimeout(() => e.remove(), 700); busy = null; free(); }
  }
  // Follow the setup. Without a new look this only runs the update.
  const sync = (run, ready) => { x.keep.set('model', lookOf(org.model).id); if (!ready || lookOf(org.model).id === view.model) return run(); change(run).then(() => x.toast(`${t('lkDone')} ${lookOf(org.model).name}`)); };
  return { page, sync, change, busy: () => busy, DO: { model: id => x.attempt(() => { if (lookOf(org.model).id !== lookOf(id).id) org.setModel(lookOf(id).id); }), looks: () => x.DO.cset('look') } };
}
