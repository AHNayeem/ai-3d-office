// Phones and tablets: when the small layout is used, the sheet that can be pulled up and down, and the keyboard.
export const small = () => innerWidth <= 960, flat = () => small() && innerHeight <= 520;
// a phone has little memory for pictures: the people and the shadows are drawn from smaller ones
export const lite = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
export function phone(x) {
  const B = document.body.classList, R = document.documentElement.style, P = x.$('panel'), g = document.createElement('button'); g.id = 'grab'; g.type = 'button'; g.setAttribute('aria-label', x.t('phPull')); P.prepend(g);
  let y0 = null, h0 = 0, moved = false, h = 0, v = 0, at = 0;
  const set = tall => { B.toggle('tall', tall); P.style.height = ''; x.layout(); };
  g.addEventListener('pointerdown', e => { y0 = e.clientY; at = e.timeStamp; h = h0 = P.offsetHeight; v = 0; moved = false; g.setPointerCapture(e.pointerId); B.add('pull'); });
  g.addEventListener('pointermove', e => { if (y0 === null) return; const d = y0 - e.clientY; if (Math.abs(d) > 6) moved = true; if (!moved) return; const n = Math.max(60, Math.min(innerHeight - 70, h0 + d)); v = (n - h) / Math.max(1, e.timeStamp - at); at = e.timeStamp; h = n; P.style.height = n + 'px'; });
  // let go: a quick flick decides, otherwise the nearest of closed, half and tall
  g.addEventListener('pointerup', () => { if (y0 === null) return; y0 = null; B.remove('pull'); if (!moved) return; const k = h / innerHeight, was = B.contains('tall'); if (v < -.6 ? !was : v <= .6 && k < .3) { P.style.height = ''; x.DO.close(); } else set(v > .6 || v >= -.6 && k > .64); });
  g.addEventListener('pointercancel', () => { y0 = null; moved = true; B.remove('pull'); P.style.height = ''; });
  g.addEventListener('click', e => { e.stopPropagation(); if (moved) { moved = false; return; } set(!B.contains('tall')); });
  // the keyboard of a phone lies over the page: what is being written in stays above it
  const V = window.visualViewport, typing = () => document.activeElement?.matches?.('input:not([type=checkbox]):not([type=range]):not([type=file]),textarea');
  const kb = () => { const k = V && V.scale < 1.05 && small() && typing() ? Math.max(0, Math.round(innerHeight - V.height - V.offsetTop)) : 0, on = k > 120; if (on === B.contains('kb') && R.getPropertyValue('--kb') === (on ? k + 'px' : '')) return; on ? R.setProperty('--kb', k + 'px') : R.removeProperty('--kb'); B.toggle('kb', on); if (on) setTimeout(() => document.activeElement?.scrollIntoView?.({ block: 'nearest' }), 60); };
  V?.addEventListener('resize', kb); V?.addEventListener('scroll', kb); addEventListener('focusout', () => setTimeout(kb, 80));
  return { cover: () => !B.contains('open') ? 0 : B.contains('tall') ? innerHeight - 124 : innerHeight * .5 };
}
