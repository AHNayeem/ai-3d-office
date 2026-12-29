// The sign-in page over the office, after Log out. The same page as on a server, in a tree of its own so that its styles touch nothing else.
// Here it keeps nobody out of the data, a server does that with its own page.
import { form } from './signform.js';
const SHARED = { mail: ['office@navigategroup.com', 'demo@navigategroup.com'], word: 'demo12345', code: '123456' };
let fonts = false;
export function signIn({ name, logo, word, done }) {
  const el = document.createElement('div'), root = el.attachShadow({ mode: 'open' }); el.id = 'out'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Sign in');
  if (!fonts) { fonts = true; const s = document.createElement('style'); s.textContent = [400, 500, 600, 700].map(w => `@font-face{font-family:Poppins;font-weight:${w};font-display:swap;src:url(login/poppins-latin-${w}-normal.woff2) format("woff2")}`).join(''); document.head.append(s); }
  root.innerHTML = `<link rel="stylesheet" href="login/login.css"><div class="body" hidden>${form({ name, logo, word, help: 'An admin of this office gives you a new password.', fine: `Only for people who were given an email and a password by ${name}.`, foot: `Don't have an account? Ask an admin of this office.` })}</div>`;
  for (const k of ['keydown', 'keyup', 'keypress', 'click', 'pointerdown', 'pointerup', 'pointermove', 'wheel', 'input', 'change', 'submit']) el.addEventListener(k, e => e.stopPropagation());
  document.body.append(el); const body = root.querySelector('.body'), css = root.querySelector('link'), seen = new Promise(ok => { css.onload = css.onerror = ok; });
  Promise.all([import('../login/scene.js'), import('../login/login.js'), seen]).then(() => {
    if (!el.isConnected) return; body.hidden = false; globalThis.officeScene(root); const wait = ms => new Promise(ok => setTimeout(ok, ms));
    globalThis.officeLogin(root, async q => { await wait(600); const ok = SHARED.mail.includes(q.email.trim().toLowerCase()) && q.password === SHARED.word; if (!ok) return { ok, status: 401 }; if (q.code === undefined) return { ok, step: 'code' }; return q.code === SHARED.code ? { ok, name } : { ok: false, status: 401 }; }, done).focus();
  }).catch(e => { console.error(e); done(); });
  return el;
}
