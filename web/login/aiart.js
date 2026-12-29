/* The moving picture of the sign-in page and the loading screen: an office that builds itself room by room,
   with the AI above it that sends work to every room. A plain script without imports. AiArt(canvas, { dark, progress }) returns stop().
   full: the whole screen, with a field of dots and a ring of light on the ground that shows the progress. AiArt.apart draws in a thread
   of its own where the browser can, so that the picture stays smooth while the office is loading. */
window.AiArt = (cv, { dark = false, full = false, progress = () => 1, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, size = () => [cv.clientWidth, cv.clientHeight, Math.min(2, devicePixelRatio || 1)] } = {}) => {
  const g = cv.getContext('2d'), clamp = v => Math.max(0, Math.min(1, v)), ease = v => 1 - (1 - v) ** 3;
  const ink = dark ? '190,240,238' : '20,96,102', C = dark ? { base: '#14494b', edge: '#2f7a7b', floor: '#1b5a5b', wall: 'rgba(150,236,234,.20)', wall2: 'rgba(150,236,234,.12)', top: '#e9f6f5', desk: ['#e8d3b4', '#c6ab84', '#a88c66'], lamp: '#7ff0ea' }
    : { base: '#eef5f5', edge: '#c3dada', floor: '#e0efee', wall: 'rgba(47,160,164,.22)', wall2: 'rgba(47,160,164,.13)', top: '#ffffff', desk: ['#e9d2ae', '#cdb186', '#b2946a'], lamp: '#1fa6a4' };
  const ROOMS = [[0, 0, 3.8, 3], [4.2, 0, 7.8, 3], [8.2, 0, 12, 3], [0, 3.6, 3, 5.9], [9, 3.6, 12, 5.9], [0, 6.5, 3.8, 9.4], [4.2, 6.5, 7.8, 9.4], [8.2, 6.5, 12, 9.4]], ORDER = [6, 3, 1, 4, 7, 0, 5, 2], CLOTH = ['#e2725b', '#2f8f7f', '#e0a63c', '#7a5fb0', '#c9566f', '#3e7d4f'];
  let W = 0, H = 0, s = 1, X = 0, Y = 0, raf = 0, t0 = performance.now(), off = false, P = 0;
  const p = (x, y, z = 0) => [X + (x - y) * s * .866, Y + (x + y) * s * .5 - z * s];
  const poly = (pts, fill, line) => { g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.stroke(); } };
  const box = (x, y, w, d, z, h, c) => { const x1 = x + w, y1 = y + d, k = z + h; poly([p(x, y1, z), p(x1, y1, z), p(x1, y1, k), p(x, y1, k)], c[1]); poly([p(x1, y, z), p(x1, y1, z), p(x1, y1, k), p(x1, y, k)], c[2]); poly([p(x, y, k), p(x1, y, k), p(x1, y1, k), p(x, y1, k)], c[0]); };
  const shade = (x, y, r) => { const [a, b] = p(x, y); g.fillStyle = `rgba(0,30,34,${dark ? .28 : .12})`; g.beginPath(); g.ellipse(a, b, r * s, r * s * .5, 0, 0, 7); g.fill(); };
  const person = (x, y, c, z = 0) => { if (!z) shade(x, y, .24); const [a, b] = p(x, y, z); g.fillStyle = c; g.beginPath(); g.roundRect(a - .19 * s, b - .86 * s, .38 * s, .84 * s, .17 * s); g.fill(); g.fillStyle = '#e9b893'; g.beginPath(); g.arc(a, b - 1.04 * s, .2 * s, 0, 7); g.fill(); g.fillStyle = '#4a3428'; g.beginPath(); g.arc(a, b - 1.09 * s, .2 * s, Math.PI, 0); g.fill(); };
  const robot = (x, y, t) => { shade(x, y, .27); const [a, b] = p(x, y, .05); g.fillStyle = dark ? '#f4fbfb' : '#ffffff'; g.strokeStyle = `rgba(${ink},.5)`; g.beginPath(); g.roundRect(a - .22 * s, b - .66 * s, .44 * s, .64 * s, .2 * s); g.fill(); g.stroke(); g.beginPath(); g.roundRect(a - .26 * s, b - 1.12 * s, .52 * s, .38 * s, .17 * s); g.fill(); g.stroke(); g.fillStyle = '#0f3e3f'; g.beginPath(); g.roundRect(a - .19 * s, b - 1.04 * s, .38 * s, .21 * s, .1 * s); g.fill(); if (t % 3.1 > .14) { g.fillStyle = '#6ff2ea'; for (const q of [-1, 1]) { g.beginPath(); g.arc(a + q * .08 * s, b - .935 * s, .042 * s, 0, 7); g.fill(); } } };
  const glass = (a, b, v, side) => { if (!dark) return side ? C.wall2 : C.wall; const q = g.createLinearGradient(0, a, 0, b); q.addColorStop(0, `rgba(176,250,244,${v})`); q.addColorStop(1, `rgba(120,226,222,${v * .22})`); return q; };
  // The office floats: light under it, and rings of light that go out over the ground.
  function under(t) {
    const [x, y] = p(6, 4.7, -2.4), q = g.createRadialGradient(x, y, 0, x, y, 9.4 * s); q.addColorStop(0, 'rgba(70,220,210,.34)'); q.addColorStop(1, 'rgba(70,220,210,0)'); g.save(); g.translate(x, y); g.scale(1, .5); g.translate(-x, -y); g.fillStyle = q; g.beginPath(); g.arc(x, y, 9.4 * s, 0, 7); g.fill(); g.restore();
    if (full) ring(x, y, t); for (let i = 0; i < 3; i++) { const u = (t * .13 + i / 3) % 1; g.strokeStyle = `rgba(127,240,234,${.3 * Math.sin(u * Math.PI)})`; g.lineWidth = Math.max(1, s * .05); g.beginPath(); g.ellipse(x, y, (3 + u * 7) * s, (1.5 + u * 3.5) * s, 0, 0, 7); g.stroke(); }
  }
  // Waves of light run through the dots, away from the office.
  function field(t, r) {
    const q = 46 * r, a = W / 2, b = H * .5; g.fillStyle = '#a5fff6'; for (let i = (a % q); i < W; i += q) for (let j = (b % q); j < H; j += q) { const d = Math.hypot(i - a, j - b), v = Math.max(0, Math.sin(d / (92 * r) - t * 1.7)) ** 6; g.globalAlpha = .17 + .5 * v; g.beginPath(); g.arc(i, j, (1 + 1.1 * v) * r, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  // The ring on the ground fills up with the progress. Its head is a point of light.
  function ring(x, y, t) {
    const R = 10.6 * s, a0 = -Math.PI / 2, a1 = a0 + Math.max(.001, P) * Math.PI * 2, at = a => [x + Math.cos(a) * R, y + Math.sin(a) * R * .5]; g.lineCap = 'round'; g.lineWidth = Math.max(1, s * .05); g.strokeStyle = 'rgba(165,255,246,.2)'; g.beginPath(); g.ellipse(x, y, R, R * .5, 0, 0, 7); g.stroke();
    g.lineWidth = Math.max(1, s * .03); g.strokeStyle = 'rgba(165,255,246,.3)'; for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2 + t * .05, e = i % 6 ? 1.035 : 1.06; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 1.02, y + Math.sin(a) * R * .51); g.lineTo(x + Math.cos(a) * R * e, y + Math.sin(a) * R * .5 * e); g.stroke(); }
    for (const [w, c] of [[.7, .1], [.36, .22], [.13, 1]]) { g.lineWidth = s * w; g.strokeStyle = `rgba(${c === 1 ? '190,255,249' : '80,226,216'},${c})`; g.beginPath(); g.ellipse(x, y, R, R * .5, 0, a0, a1); g.stroke(); }
    const [u, v] = at(a1), q = g.createRadialGradient(u, v, 0, u, v, 1.5 * s); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.2, 'rgba(150,255,246,.7)'); q.addColorStop(1, 'rgba(95,224,212,0)'); g.fillStyle = q; g.beginPath(); g.arc(u, v, 1.5 * s, 0, 7); g.fill(); g.lineCap = 'butt';
  }
  // While a room is built, the AI shines on it and sparks rise from its walls.
  function build([x0, y0, x1, y1], i, k, t, cx, cy) {
    if (k <= 0 || k >= 1) return; const v = Math.sin(k * Math.PI), c = [p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)], m = Math.min(...c.map(q => q[0])), n = Math.max(...c.map(q => q[0])), b = (c[0][1] + c[2][1]) / 2, q = g.createLinearGradient(cx, cy, (m + n) / 2, b); q.addColorStop(0, `rgba(170,255,247,${.5 * v})`); q.addColorStop(1, `rgba(95,224,212,${.1 * v})`); poly([[cx, cy], [m, b], c[2], [n, b]], q);
    for (let j = 0; j < 16; j++) { const e = (j * .37 + t * .9) % 1, w = (j * .618) % 1, side = j % 2, [u, z] = side ? p(x0 + (x1 - x0) * w, y1, e * 2.4) : p(x1, y0 + (y1 - y0) * w, e * 2.4); g.fillStyle = `rgba(210,255,250,${v * (1 - e)})`; g.beginPath(); g.arc(u, z, s * .06, 0, 7); g.fill(); }
  }
  // A band of light that passes over the floor now and then, and the bright rim of the plate.
  function shine(t) {
    const T = [p(-.5, -.5), p(12.5, -.5), p(12.5, 9.9), p(-.5, 9.9)], u = (t * .16) % 1.5 * 1.5 - .4, x = T[3][0] + (T[1][0] - T[3][0]) * u, w = 3.2 * s, q = g.createLinearGradient(x - w, 0, x + w, w * .5); q.addColorStop(0, 'rgba(160,255,248,0)'); q.addColorStop(.5, 'rgba(160,255,248,.2)'); q.addColorStop(1, 'rgba(160,255,248,0)'); poly(T, q);
    g.strokeStyle = 'rgba(150,250,243,.75)'; g.lineWidth = Math.max(1, s * .06); g.beginPath(); g.moveTo(...T[3]); g.lineTo(...T[2]); g.lineTo(...T[1]); g.stroke();
  }
  function room([x0, y0, x1, y1], i, k, t) {
    const line = `rgba(${ink},${.16 + .3 * k})`; g.lineWidth = Math.max(1, s * .035); poly([p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)], k ? C.floor : null, line); if (!k) return;
    // The room lights up when the AI has sent it something.
    const hot = !dark ? 0 : k > .9 ? Math.max(0, 1 - ((t * .42 + i * .37) % 1) * 2.2) : full ? Math.sin(k * Math.PI) : 0; if (hot) { poly([p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1)], `rgba(95,240,226,${.34 * hot})`, `rgba(170,255,248,${.3 + .7 * hot})`); g.lineWidth = Math.max(1, s * .035); }
    const h = 1.5 * ease(k); poly([p(x0, y0), p(x1, y0), p(x1, y0, h), p(x0, y0, h)], glass(p(x0, y0, h)[1], p(x1, y0)[1], .3 + .2 * hot), line); poly([p(x0, y0), p(x0, y1), p(x0, y1, h), p(x0, y0, h)], glass(p(x0, y0, h)[1], p(x0, y1)[1], .2 + .2 * hot, 1), line); if (dark) { g.strokeStyle = `rgba(214,255,251,${.5 + .5 * hot})`; g.lineWidth = Math.max(1, s * .055); g.beginPath(); g.moveTo(...p(x0, y1, h)); g.lineTo(...p(x0, y0, h)); g.lineTo(...p(x1, y0, h)); g.stroke(); } if (k < .45) return;
    const a = clamp((k - .45) / .55); g.globalAlpha = a; const n = x1 - x0 > 3.2 ? 2 : 1; for (let q = 0; q < n; q++) { const x = x0 + .75 + q * 1.62, y = y0 + 1; person(x + .5, y + .02, CLOTH[(i * 2 + q) % 6], .1); box(x, y + .1, 1.05, .6, .45, .09, C.desk); box(x + .1, y + .6, .06, .06, 0, .45, C.desk); box(x + .86, y + .6, .06, .06, 0, .45, C.desk); const on = .72 + .28 * Math.sin(t * 2 + i + q * 2); g.fillStyle = C.lamp; g.globalAlpha = a * on; poly([p(x + .28, y + .36, .56), p(x + .8, y + .36, .56), p(x + .8, y + .36, .96), p(x + .28, y + .36, .96)], C.lamp); g.globalAlpha = a; }
    if (i === 1 || i === 6) robot(x1 - .5, y1 - .55, t + i); else if (i % 2) { box(x1 - .62, y1 - .66, .36, .36, 0, .3, ['#fff', '#dfe7e6', '#c9d5d4']); const [u, v] = p(x1 - .44, y1 - .48, .3); g.fillStyle = '#4f9a5d'; for (const [dx, dy] of [[0, -.42], [-.2, -.22], [.2, -.22]]) { g.beginPath(); g.ellipse(u + dx * s, v + dy * s, .17 * s, .3 * s, dx * 2, 0, 7); g.fill(); } } g.globalAlpha = 1;
  }
  // Two people and a robot on their way along the corridors.
  const LOOP = [[3.4, 3.3], [8.6, 3.3], [8.6, 6.2], [3.4, 6.2]], along = u => { const L = [5.2, 2.9, 5.2, 2.9]; let d = (u % 1) * 16.2, i = 0; while (d > L[i]) d -= L[i++]; const a = LOOP[i], b = LOOP[(i + 1) % 4], q = d / L[i]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; };
  function draw(now) {
    const t = calm ? 2 : (now - t0) / 1000, [w, h, r] = size(); if (!w || !h) return; if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    W = cv.width; H = cv.height; s = Math.min(W / 19.6, H / (dark ? 17.4 : 15.6)); X = W / 2 - 1.3 * s * .866; Y = H - (dark ? 13 : 11.3) * s; if (full) { const wide = W > H * 1.1; s = Math.min(W / (wide ? 27 : 23.6), H * (wide ? .74 : .6) / 15.6); X = W / 2 - 1.3 * s * .866; Y = H * (wide ? .445 : .47) - 3.4 * s + (calm ? 0 : Math.sin(t * .9) * .1 * s); } g.clearRect(0, 0, W, H); if (full) field(t, r); P += (clamp(progress()) - P) * (calm ? 1 : .08);
    if (dark) under(t); g.lineWidth = Math.max(1, s * .04); box(-.5, -.5, 13, 10.4, -.35, .35, [C.base, C.edge, C.edge]); if (dark) shine(t); const K = ROOMS.map((_, i) => clamp(P * 8.6 - ORDER.indexOf(i)));
    const cast = ROOMS.map((q, i) => [q[0] + q[1] + (i > 4 ? 3 : 0), () => room(q, i, K[i], t)]); for (const [u, c] of [[0, '#e2725b'], [.55, '#2f8f7f'], [.3, 0]]) { const [x, y] = along(u + t * .035); cast.push([x + y, () => { g.globalAlpha = clamp(P * 5); c ? person(x, y, c) : robot(x, y, t); g.globalAlpha = 1; }]); } cast.sort((a, b) => a[0] - b[0]).forEach(c => c[1]());
    // the AI
    const bob = Math.sin(t * 1.6) * .16, [cx, cy] = p(6, 4.75, 4.6 + bob), [fx, fy] = p(6, 4.75), R = .82 * s, beam = g.createLinearGradient(0, cy, 0, fy); beam.addColorStop(0, `rgba(64,214,208,${dark ? .42 : .3})`); beam.addColorStop(1, 'rgba(64,214,208,0)'); poly([[cx - .3 * s, cy], [cx + .3 * s, cy], [fx + 1.5 * s, fy + .2 * s], [fx - 1.5 * s, fy + .2 * s]], beam);
    if (full) ROOMS.forEach((q, i) => build(q, i, K[i], t, cx, cy)); ROOMS.forEach(([x0, y0, x1, y1], i) => { if (K[i] < .6) return; const [a, b] = p((x0 + x1) / 2, (y0 + y1) / 2, 1), mx = (cx + a) / 2, my = Math.min(cy, b) - 1.1 * s; g.setLineDash([s * .1, s * .2]); g.strokeStyle = `rgba(${ink},.38)`; g.lineWidth = Math.max(1, s * .05); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(mx, my, a, b); g.stroke(); g.setLineDash([]);
      for (let q = 0; q < 6; q++) { const u = (t * .42 + i * .37 - q * .018) % 1; if (u < 0) continue; const v = 1 - u; g.fillStyle = i % 3 ? `rgba(38,178,174,${1 - q * .16})` : `rgba(226,114,91,${1 - q * .16})`; g.beginPath(); g.arc(v * v * cx + 2 * v * u * mx + u * u * a, v * v * cy + 2 * v * u * my + u * u * b, s * (.15 - q * .018), 0, 7); g.fill(); } });
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, R * 2.6); glow.addColorStop(0, 'rgba(72,222,214,.5)'); glow.addColorStop(1, 'rgba(72,222,214,0)'); g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 2.6, 0, 7); g.fill();
    const ball = g.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R); ball.addColorStop(0, '#d9fffb'); ball.addColorStop(.45, '#3fc6c1'); ball.addColorStop(1, '#0d6468'); g.fillStyle = ball; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${R * .92}px Poppins,"Barlow Condensed",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AI', cx, cy + R * .05);
    for (let i = 0; i < 3; i++) { const a = t * (.9 - i * .5) + i * 2.1, q = R * (1.4 + i * .32); g.save(); g.translate(cx, cy); g.rotate((i - 1) * .5); g.scale(1, .36); g.strokeStyle = `rgba(${dark ? '150,244,238' : '22,140,142'},${.8 - i * .2})`; g.lineWidth = s * .07; g.beginPath(); g.arc(0, 0, q, a, a + 4.2); g.stroke(); g.restore(); const e = [Math.cos(a) * q, Math.sin(a) * q * .36], c = Math.cos((i - 1) * .5), n = Math.sin((i - 1) * .5); g.fillStyle = i === 1 ? '#e2725b' : '#26b2ae'; g.beginPath(); g.arc(cx + e[0] * c - e[1] * n, cy + e[0] * n + e[1] * c, s * .13, 0, 7); g.fill(); }
  }
  const step = now => { if (off) return; draw(now); if (!calm || P < .995) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); addEventListener('resize', () => calm && draw(performance.now()));
  return () => { off = true; cancelAnimationFrame(raf); };
};
window.AiArt.apart = (cv, { progress, ...o }) => {
  const make = window.AiArt, z = () => [cv.clientWidth, cv.clientHeight, Math.min(2, devicePixelRatio || 1)], calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let w = null, stop = null, on = false;
  const here = () => { if (on) return; on = true; w?.terminate(); w = null; stop = make(cv, { ...o, progress }); }, tell = () => { if (on && w) w.postMessage({ k: progress(), z: z() }); };
  try {
    if (calm || !cv.transferControlToOffscreen) throw 0; const src = `const make = ${make}; let k = 0, z = null; onmessage = ({ data: d }) => { if (d.z) z = d.z; if (d.k !== undefined) k = d.k; if (d.cv) make(d.cv, { ...d.o, calm: false, progress: () => k, size: () => z }); }; postMessage(1);`, url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    w = new Worker(url); w.onerror = here; w.onmessage = () => { if (on) return; const q = cv.transferControlToOffscreen(); on = true; w.postMessage({ cv: q, o, z: z(), k: progress() }, [q]); URL.revokeObjectURL(url); }; setTimeout(here, 1500);
  } catch { here(); }
  const id = setInterval(tell, 60); addEventListener('resize', tell); return () => { clearInterval(id); removeEventListener('resize', tell); w?.terminate(); stop?.(); };
};
