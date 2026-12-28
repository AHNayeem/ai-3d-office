const $ = i => document.getElementById(i), ready = () => { $('b').disabled = !($('e').value.trim() && $('p').value); };
for (const i of ['e', 'p']) $(i).addEventListener('input', ready); ready(); setTimeout(ready, 400); // the browser may fill both in
$('eye').addEventListener('click', () => { const on = $('p').type === 'password'; $('p').type = on ? 'text' : 'password'; $('eye').setAttribute('aria-pressed', on); $('p').focus(); });
$('fg').addEventListener('click', () => { $('h').hidden = !$('h').hidden; $('fg').setAttribute('aria-expanded', !$('h').hidden); });
$('f').addEventListener('submit', async e => {
  e.preventDefault(); $('b').disabled = true; $('b').textContent = 'Signing in…'; $('m').textContent = '';
  const r = await fetch('/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-office': '1' }, body: JSON.stringify({ email: $('e').value, password: $('p').value, remember: $('r').checked }) }).catch(() => null);
  if (r?.ok) return location.replace('/');
  $('b').textContent = 'Sign In'; ready(); $('p').select();
  $('m').textContent = r?.status === 401 ? 'The email or the password is not right.' : r?.status === 429 ? 'Too many attempts. Wait 15 minutes and try again.' : 'The office does not answer. Try again in a moment.';
});
