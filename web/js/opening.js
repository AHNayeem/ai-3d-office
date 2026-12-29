/* The loading screen: an office of glass that the AI builds room by room, with a ring of light that follows what has really arrived.
   A plain script without imports, so that it stands long before Three.js is here.
   Opening.progress(0 to 1), Opening.finish(), Opening.brand(name, slogan, picture), Opening.fail(). */
(() => {
  const box = document.getElementById('load'), q = s => box.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, born = Date.now();
  const kept = k => { try { return localStorage.getItem('office-' + k); } catch { return null; } }, bar = q('.lp b');
  const brand = (name, slogan, pic, word) => { if (!box.isConnected) return; if (name) q('.ln b').textContent = name; q('.ln small').textContent = slogan || ''; const s = q('.lg svg'), i = q('.lg img'); if (pic) i.src = pic; i.hidden = !pic; s.style.display = pic ? 'none' : ''; q('.lg').classList.toggle('word', !!(word && pic)); i.alt = word ? name : ''; };
  if (kept('word') !== null) brand(kept('co'), kept('slogan'), kept('logo'), kept('word') === '1');
  q('.lt').textContent = 'Getting the office ready'; box.setAttribute('aria-label', q('.lt').textContent);
  const say = [[0, 'Building the rooms'], [.42, 'Setting up desks and screens'], [.7, 'Waking up the AI team'], [.92, 'Opening the doors']];
  let want = 0, shown = 0, last = 0, busy = 0, end = false, slow = 0;
  const draw = () => { const n = String(Math.round(shown * 100)); if (bar.textContent !== n) bar.textContent = n; box.setAttribute('aria-valuenow', Math.round(shown * 100)); const w = say.filter(s => shown >= s[0]).pop()[1], e = q('#loadt'); if (e.textContent !== w) e.textContent = w; };
  const still = window.AiArt?.apart(q('.aiart'), { dark: true, full: true, progress: () => shown });
  const step = now => { const dt = last ? Math.min(.25, (now - last) / 1000) : .016, gap = want - shown; last = now; shown = calm || gap < .001 ? want : Math.min(want, shown + gap * (1 - Math.exp(-dt / (end ? .07 : .35))) + dt * .01); draw(); busy = shown < want ? requestAnimationFrame(step) : 0; };
  const progress = k => { want = Math.max(want, Math.min(1, k)); box.classList.remove('wait'); clearTimeout(slow); slow = setTimeout(() => box.classList.add('wait'), 900); if (!busy && shown < want) { last = 0; busy = requestAnimationFrame(step); } };
  // the parts of the program come first
  let parts = 0, see = null; try { see = new PerformanceObserver(l => { for (const e of l.getEntries()) if (/\.js(\?|$)/.test(e.name)) parts++; progress(.05 + .33 * (1 - .965 ** parts)); }); see.observe({ type: 'resource', buffered: true }); } catch { }
  draw(); progress(.05);
  const rest = () => { see?.disconnect(); clearTimeout(slow); box.classList.remove('wait'); };
  window.Opening = {
    progress, brand,
    // the ring closes, the words go, and the picture flies into the office
    finish: () => { if (end) return; end = true; rest(); progress(1); rest(); const go = () => { box.classList.add('gone'); setTimeout(() => { cancelAnimationFrame(busy); still?.(); box.remove(); }, 1000); }; setTimeout(go, window.__still ? 0 : Math.max(260, born + 1100 - Date.now())); },
    fail: words => { rest(); cancelAnimationFrame(busy); busy = 0; end = true; box.classList.add('fail'); q('.lt').textContent = words[0]; q('#loadt').textContent = words[1]; },
  };
})();
