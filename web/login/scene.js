/* The moving side of the sign-in page: the office of glass that builds itself with the AI above it (aiart.js), a field of
   dots that answers the pointer, and one line that tells what an AI agent does. */
globalThis.officeScene = root => {
  const $ = i => root.getElementById(i), left = $('left'), cv = $('dots'), art = $('art'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const A = [['Jasper', 'opens the doors and knows every card', '#ff7a59'], ['Aurora', 'turns the lights on when somebody comes in', '#ffc933'], ['Harper', 'writes the notes of every meeting', '#48d68f'], ['Acadia', 'welcomes the visitors and tells the host', '#ff78b4'], ['Yukon', 'keeps the air fresh and the rooms cool', '#5fe0d4'], ['Regina', 'plans the rooms and the calendar', '#c3a6ff'], ['Gander', 'carries messages, orders and approvals', '#ffa45c'], ['Niagara', 'watches the power, the sun and the battery', '#b6e33f']];
  globalThis.AiArt(art, { dark: true, progress: () => Math.max(0, (performance.now() - t0 - 350) / 2600) });
  const GAP = 44; let n = -1, x = -999, y = -999, tx = -999, ty = -999, px = 0, py = 0, qx = 0, qy = 0;
  left.addEventListener('pointermove', e => { const b = left.getBoundingClientRect(); tx = e.clientX - b.left; ty = e.clientY - b.top; if (x < -900) { x = tx; y = ty; } qx = tx / b.width - .5; qy = ty / b.height - .5; }); left.addEventListener('pointerleave', () => { tx = ty = x = y = -999; qx = qy = 0; });
  function tell(k) { const e = $('now'), [name, does, c] = A[k % A.length], b = document.createElement('b'); b.textContent = name; e.lastElementChild.replaceChildren(b, ' ' + does); e.style.setProperty('--c', c); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  function draw(now) {
    const t = calm ? 3 : Math.max(0, now - t0) / 1000, r = Math.min(2, devicePixelRatio || 1), w = left.clientWidth, h = left.clientHeight, k = calm ? 0 : Math.floor(t / 4.2); if (k !== n) { n = k; tell(k); }
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); x += (tx - x) * .16; y += (ty - y) * .16; g.fillStyle = '#a5fff6';
    // Waves of light go through the dots, out of the AI.
    for (let i = GAP * .8; i < w; i += GAP) for (let j = GAP * .8; j < h; j += GAP) { const d = Math.hypot(i - w * .5, j - h * .66), v = Math.max(0, Math.sin(d / 90 - t * 1.5)) ** 6, m = Math.max(0, 1 - Math.hypot(i - x, j - y) / 170); g.globalAlpha = Math.min(.95, .2 + .34 * v + .7 * m); g.beginPath(); g.arc(i, j, 1.05 + .8 * v + 2.1 * m, 0, 7); g.fill(); }
    g.globalAlpha = 1; px += (qx - px) * .07; py += (qy - py) * .07; art.style.transform = `translate(${(-px * 22).toFixed(2)}px,${(-py * 16 + (calm ? 0 : Math.sin(t * .9) * 5)).toFixed(2)}px)`;
  }
  const step = now => { if (!cv.isConnected) return; draw(now); if (!calm) requestAnimationFrame(step); }; requestAnimationFrame(step); addEventListener('resize', () => calm && draw(0));
};
