/* The loading screen: the company's logo and name on white, with a thin bar that follows what has really arrived.
   A plain script without imports, so that it stands long before Three.js is here.
   Opening.progress(0 to 1), Opening.finish(), Opening.brand(name, slogan, picture), Opening.fail(). */
(() => {
  const box = document.getElementById('load'), q = s => box.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, born = Date.now();
  const kept = k => { try { return localStorage.getItem('office-' + k); } catch { return null; } }, bn = kept('lang') === 'bn', bar = q('.lb i');
  const brand = (name, slogan, pic) => { if (!box.isConnected) return; if (name) q('.ln b').textContent = name; q('.ln small').textContent = slogan || ''; const s = q('.lg svg'), i = q('.lg img'); if (pic) i.src = pic; i.hidden = !pic; s.style.display = pic ? 'none' : ''; };
  brand(kept('co'), kept('slogan'), kept('logo'));
  q('.lt').textContent = bn ? 'অফিস রেডি হচ্ছে' : 'Getting the office ready'; box.lang = bn ? 'bn' : 'en'; box.setAttribute('aria-label', q('.lt').textContent);
  const say = [[0, 'Bringing in the building', 'বিল্ডিং আসছে'], [.42, 'Setting up rooms and furniture', 'রুম আর ফার্নিচার সাজানো হচ্ছে'], [.7, 'Turning on the lights', 'লাইট জ্বালানো হচ্ছে'], [.92, 'Opening the doors', 'দরজা খোলা হচ্ছে']];
  let want = 0, shown = 0, last = 0, busy = 0, end = false, slow = 0;
  const draw = () => { bar.style.transform = `scaleX(${shown.toFixed(4)})`; box.setAttribute('aria-valuenow', Math.round(shown * 100)); const w = say.filter(s => shown >= s[0]).pop()[bn ? 2 : 1], e = q('#loadt'); if (e.textContent !== w) e.textContent = w; };
  const step = now => { const dt = last ? Math.min(.25, (now - last) / 1000) : .016, gap = want - shown; last = now; shown = calm || gap < .001 ? want : Math.min(want, shown + gap * (1 - Math.exp(-dt / (end ? .07 : .35))) + dt * .01); draw(); busy = shown < want ? requestAnimationFrame(step) : 0; };
  const progress = k => { want = Math.max(want, Math.min(1, k)); box.classList.remove('wait'); clearTimeout(slow); slow = setTimeout(() => box.classList.add('wait'), 900); if (!busy && shown < want) { last = 0; busy = requestAnimationFrame(step); } };
  // the parts of the program come first
  let parts = 0, see = null; try { see = new PerformanceObserver(l => { for (const e of l.getEntries()) if (/\.js(\?|$)/.test(e.name)) parts++; progress(.05 + .33 * (1 - .965 ** parts)); }); see.observe({ type: 'resource', buffered: true }); } catch { }
  draw(); progress(.05);
  const rest = () => { see?.disconnect(); clearTimeout(slow); box.classList.remove('wait'); };
  window.Opening = {
    progress, brand,
    // the bar fills up, the logo goes, then the white gives way to the office
    finish: () => { if (end) return; end = true; rest(); progress(1); rest(); const go = () => { box.classList.add('gone'); setTimeout(() => { cancelAnimationFrame(busy); box.remove(); }, 800); }; setTimeout(go, window.__still ? 0 : Math.max(260, born + 1100 - Date.now())); },
    fail: words => { rest(); cancelAnimationFrame(busy); busy = 0; end = true; box.classList.add('fail'); q('.lt').textContent = words[bn ? 1 : 0]; q('#loadt').textContent = words[bn ? 3 : 2]; },
  };
})();
