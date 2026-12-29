// Ordering tea from a room: the drinks, who gets one, and what became of today's orders.
import { DRINKS } from './tea.js';
export const TWORDS = {
  teaT: ['Order tea', 'চা অর্ডার'], teaR: ['Order tea to this room', 'এই রুমে চা অর্ডার করুন'], teaWhoL: ['For whom', 'কার জন্য'], teaAll: ['Everybody', 'সবাই'], teaB: ['Send the order', 'অর্ডার দিন'], teaOk: ['Order sent to the coffee shop', 'কফি শপে অর্ডার গেছে'], teaDone: ['Tea is served', 'চা দেওয়া হয়েছে'], teaL: ["Today's orders", 'আজকের অর্ডার'], teaN: ['No orders yet today.', 'আজ এখনো কোনো অর্ডার নেই।'], teaNo: ['Nobody is here to drink tea.', 'চা খাওয়ার মতো কেউ এখন এখানে নেই।'], teaShutP: ['Tea can be ordered while the office is open and the tea staff are working.', 'অফিস খোলা থাকলে আর চায়ের লোক কাজে থাকলে চা অর্ডার করা যায়।'], teaCup: ['cups', 'কাপ'],
  s_wait: ['Being made', 'তৈরি হচ্ছে'], s_way: ['On the way', 'আসছে'], s_ok: ['Served', 'দেওয়া হয়েছে'], s_no: ['Not there', 'জায়গায় ছিল না'],
};
export const TERRS = { teaWho: ['Choose who gets it.', 'কার জন্য তা বাছুন।'], teaShut: TWORDS.teaShutP, teaTwice: ['Tea is already on its way to them.', 'তাঁদের চা এর মধ্যেই আসছে।'] };

export function teaUi(x) {
  const { sim, view, esc, t, bn, clock, chip } = x, L = () => x.lang() === 'bn' ? 1 : 0, D = { drink: 'black', out: new Set(), room: '' };
  const drinker = id => id === 'ceo' || sim.person(id)?.kind === 'human' && !['serve', 'bar'].includes(sim.person(id).svc), name = id => id === 'ceo' ? x.org.boss.name : sim.person(id)?.name || '?', here = room => view.inRoom(room).filter(drinker), img = id => chip(id === 'ceo' ? { id } : sim.person(id));
  const state = o => o.to.some(q => q.s === 'way') ? 'way' : o.to.some(q => q.s === 'wait') ? 'wait' : o.to.some(q => q.s === 'ok') ? 'ok' : 'no', roomName = id => { const r = sim.dev.room(id); return r ? r[L() ? 'bn' : 'en'] : ''; };
  const line = o => { const s = state(o), at = Math.max(0, ...o.to.map(q => q.at || 0)); return `<div class="req"><i class="cupi">${CUP}</i><div><b>${bn(o.to.length)} × ${DRINKS[o.drink]?.[L()] || ''}</b><span>${esc(o.to.map(q => name(q.id)).join(', '))}</span><span>${esc(roomName(o.room))}, ${clock(o.at)}</span></div><em class="${s === 'ok' ? 'ok' : s === 'no' ? 'no' : ''}">${t('s_' + s)}${s === 'ok' && at ? ` ${clock(at)}` : ''}</em></div>`; };
  const list = room => { const l = sim.tea.list.filter(o => !room || o.room === room).slice(-8).reverse(); return l.length ? `<div class="card pad">${l.map(line).join('')}</div>` : ''; };
  // The part inside the panel of a room. The coffee shop shows every order of the day.
  function room(id) {
    if (id === 'coffee') return `<h3>${t('teaL')}</h3>${list() || `<p>${t('teaN')}</p>`}`; if (D.room !== id) { D.room = id; D.out.clear(); } const l = here(id), on = l.filter(i => !D.out.has(i));
    return `<h3>${t('teaR')}</h3>${!sim.tea.open ? `<p>${t('teaShutP')}</p>` : !l.length ? `<p>${t('teaNo')}</p>` : `<div class="seg">${Object.entries(DRINKS).map(([k, n]) => `<button data-k="tdrink:${k}" aria-pressed="${D.drink === k}">${n[L()]}</button>`).join('')}</div><label>${t('teaWhoL')} <small>${bn(on.length)}/${bn(l.length)}</small></label><div class="pick">${l.map(i => `<button data-k="twho:${i}" aria-pressed="${!D.out.has(i)}">${img(i)}<span>${esc(name(i))}</span></button>`).join('')}</div><div class="btns"><button class="btn" data-k="tea:${id}"${on.length ? '' : ' disabled'}>${t('teaB')}${on.length ? ` (${bn(on.length)})` : ''}</button></div>`}${list(id)}`;
  }
  const send = (drink, r, l) => x.attempt(() => { sim.tea.order(drink, r, l); x.toast(t('teaOk')); x.refresh(); });
  return { room, can: id => sim.tea.open && id !== 'coffee' && here(id).length > 0, on: id => drinker(id) && sim.tea.open && sim.act[id] !== 'off' && !!view.actors.get(id)?.on, DO: {
    tdrink: k => { D.drink = k; x.refresh(); }, twho: id => { D.out.has(id) ? D.out.delete(id) : D.out.add(id); x.refresh(); }, tea: id => send(D.drink, id, here(id).filter(i => !D.out.has(i))),
    teafor: id => send(D.drink, sim.dev.place(sim.person(id) || { id }, sim.act[id], sim.min) || view.seat(sim.person(id)?.seat)?.room || 'ceo', [id]), tearoom: id => x.show('room', id, false),
  }, name, served: o => o.to.some(q => q.s === 'ok') && x.toast(`${DRINKS[o.drink][0]} is served: ${o.to.filter(q => q.s === 'ok').map(q => name(q.id)).join(', ')}`) };
}
const CUP = '<svg viewBox="0 0 24 24"><path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5c-1 1 1 2 0 3M12 3.5c-1 1 1 2 0 3"/></svg>';
