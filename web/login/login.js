// The sign-in form. The page of a server uses it, and so does the office itself after Log out (js/signin.js). send(answers) gives {ok, status, step, name}.
globalThis.officeLogin = (root, send, done) => {
const $ = i => root.getElementById(i), cells = [...root.querySelectorAll('.cells i')], body = root.querySelector('.body') || document.body; let step = 1, busy = false;
const ready = () => { $('b').disabled = busy || !(step === 1 ? $('e').value.trim() && $('p').value : $('c').value.length === 6); };
for (const i of ['e', 'p']) $(i).addEventListener('input', ready); ready(); setTimeout(ready, 400); // the browser may fill both in
$('eye').addEventListener('click', () => { const on = $('p').type === 'password'; $('p').type = on ? 'text' : 'password'; $('eye').setAttribute('aria-pressed', on); $('p').focus(); });
$('fg').addEventListener('click', () => { $('h').hidden = !$('h').hidden; $('fg').setAttribute('aria-expanded', !$('h').hidden); });
const show = n => { step = n; $('s1').hidden = n !== 1; $('s2').hidden = n !== 2; $('h').hidden = true; $('b').firstChild.textContent = n === 1 ? 'Sign In' : 'Verify'; $('m').textContent = ''; if (n === 2) { $('to').textContent = $('e').value.trim(); $('c').value = ''; paint(); $('c').focus(); } else $('p').focus(); ready(); };
const paint = () => { const v = $('c').value; cells.forEach((c, i) => { c.textContent = v[i] || ''; c.className = v[i] ? 'on' : i === v.length ? 'at' : ''; }); };
$('c').addEventListener('input', () => { $('c').value = $('c').value.replace(/\D/g, '').slice(0, 6); $('m').textContent = ''; paint(); ready(); if ($('c').value.length === 6) $('f').requestSubmit(); });
$('bk').addEventListener('click', () => { $('p').value = ''; show(1); $('e').focus(); });
const welcome = name => { $('go').querySelector('p').textContent = name ? 'Welcome, ' + name : 'Welcome'; $('go').hidden = false; body.classList.add('dive'); setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : 1900); };
$('f').addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return; busy = true; ready(); $('f').classList.add('busy'); $('b').firstChild.textContent = step === 1 ? 'Checking' : 'Verifying'; $('m').textContent = '';
  const r = await send({ email: $('e').value, password: $('p').value, remember: $('r').checked, ...(step === 2 ? { code: $('c').value } : {}) }).catch(() => null), d = r;
  busy = false; $('f').classList.remove('busy'); if (r?.ok && d?.step === 'code') return show(2); if (r?.ok) return welcome(d?.name);
  $('b').firstChild.textContent = step === 1 ? 'Sign In' : 'Verify'; $('f').classList.remove('no'); void $('f').offsetWidth; $('f').classList.add('no'); if (step === 1) $('p').select(); else { $('c').value = ''; paint(); $('c').focus(); } ready();
  $('m').textContent = r?.status === 401 ? step === 1 ? 'The email or the password is not right.' : 'This code is not right. Try again.' : r?.status === 429 ? 'Too many attempts. Wait 15 minutes and try again.' : 'The office does not answer. Try again in a moment.';
});
return { focus: () => $('e').focus() };
};
if (location.pathname === '/login') {
  officeScene(document);
  officeLogin(document, async q => { const r = await fetch('/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-office': '1' }, body: JSON.stringify(q) }), d = await r.json().catch(() => null); return { ...d, ok: r.ok, status: r.status }; }, () => location.replace('/'));
}
