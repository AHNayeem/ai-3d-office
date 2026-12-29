// Settings, Company: the name, logo and contact details of the company. They are saved with the office setup.
import { brand, ownLogo } from './brand.js';

// id, field, input type, longest text, example
const F = [['name', 'text', 60], ['line', 'text', 90], ['kind', 'text', 60], ['reg', 'text', 60], ['address', 'area', 200], ['phone', 'tel', 40], ['email', 'email', 80], ['web', 'url', 120]];
export const COWORDS = {
  coT: ['Company', 'কোম্পানি'], coP: ['The name and the logo appear at the top, on the wall of the reception, on the sign outside, in reports and in answers to other apps.', 'নাম আর লোগো উপরের বারে, রিসেপশনের দেয়ালে, বাইরের সাইনে, রিপোর্টে আর অন্য অ্যাপের উত্তরে দেখা যায়।'],
  co_name: ['Company name', 'কোম্পানির নাম'], co_line: ['Slogan', 'স্লোগান'], co_kind: ['Kind of business', 'ব্যবসার ধরন'], co_reg: ['Registration or trade license number', 'রেজিস্ট্রেশন বা ট্রেড লাইসেন্স নম্বর'], co_address: ['Address', 'ঠিকানা'], co_phone: ['Phone', 'ফোন'], co_email: ['Email', 'ইমেইল'], co_web: ['Website', 'ওয়েবসাইট'],
  coLogo: ['Logo', 'লোগো'], coPick: ['Choose a picture', 'ছবি বেছে নিন'], coDrop: ['Remove', 'সরান'], coLogoP: ['PNG with a transparent background looks best. Remove takes you back to the logo of navigategroup.com; remove that too and a maple leaf stands in its place.', 'স্বচ্ছ ব্যাকগ্রাউন্ডের PNG সবচেয়ে ভালো দেখায়। লোগো না দিলে ম্যাপল পাতা থাকবে।'], coBad: ['This picture could not be opened. Use a PNG or JPG.', 'এই ছবিটি খোলা যাচ্ছে না। PNG বা JPG দিন।'], coNo: ['The logo could not be saved. The other changes are saved.', 'লোগো সেভ হয়নি। বাকি পরিবর্তন সেভ হয়েছে।'],
  aiTab: ['AI keys', 'এআই কী'], aiNone: ['Here the AI of Claude writes, so no key is needed. In the office on your own computer the keys of Gemini, Groq, OpenRouter and Claude are entered on this page.', 'এখানে Claude-এর এআই লেখে, তাই কোনো কী লাগে না। আপনার কম্পিউটারের অফিসে Gemini, Groq, OpenRouter আর Claude-এর কী এই পেজেই দেওয়া যায়।'],
};
export const COERRS = { coName: ['Write the name of the company.', 'কোম্পানির নাম লিখুন।'], coMail: ['Check the email address.', 'ইমেইল ঠিকানাটি দেখুন।'], coWeb: ['Check the website address, for example www.yourcompany.com.', 'ওয়েবসাইটের ঠিকানা দেখুন, যেমন www.example.com।'] };

// A small copy of the logo stays in the browser: the loading screen shows it before the saved data is here.
const small = img => { if (!img) return ''; try { const k = Math.min(1, 240 / Math.max(img.width || 240, img.height || 240)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round((img.width || 240) * k)); c.height = Math.max(1, Math.round((img.height || 240) * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/png'); } catch { return ''; } };
export function companyUi(x) {
  const { org, $, esc, t } = x, built = () => D.saved ? null : ownLogo(org.co), url = () => org.co.logo ? '/_blob/' + org.co.logo : built()?.src || null; let D = {}, img = null, from = null;
  // The picture for the 3D signs and the top bar.
  function sync() {
    const u = D.saved || url(); if (u !== from) { from = u; img = null; if (u) { const i = new Image(); i.onload = () => { if (from === u) { img = i; sync(); } }; i.onerror = () => { if (from === u) sync(); }; i.src = u; } }
    const word = !!built()?.word; brand.set(org.company, img, word); x.keep.set('co', org.company); x.keep.set('word', word ? '1' : '0'); x.keep.set('slogan', org.co.line || ''); if (img || !u) x.keep.set('logo', built()?.src || small(img)); window.Opening?.brand?.(org.company, org.co.line, img?.src, word); document.title = org.company + (org.co.line ? ' - ' + org.co.line : ''); const h = document.querySelector('#top h1'), l = h.querySelector('img'); h.querySelector('span').textContent = org.company; document.getElementById('top').classList.toggle('word', word && !!img); h.querySelector('svg').style.display = img ? 'none' : '';
    if (!img) l?.remove(); else if (l) { if (l.src !== img.src) l.src = img.src; } else { const n = new Image(); n.alt = ''; n.src = img.src; h.querySelector('#logo').append(n); }
  }
  const page = off => { const c = org.co, now = D.prev || (D.drop ? null : D.saved || url());
    return `<p style="margin-top:12px">${t('coP')}</p><label for="co-file">${t('coLogo')}</label><div class="colg"><span>${now ? `<img alt="${t('coLogo')}" src="${esc(now)}">` : '–'}</span><label class="btn q file">${t('coPick')}<input type="file" id="co-file" accept="image/*"${off}></label>${now ? `<button class="btn q" data-k="cologo"${off}>${t('coDrop')}</button>` : ''}</div><p class="note">${t('coLogoP')}</p>
${F.map(([k, type, max]) => `<label for="co-${k}">${t('co_' + k)}</label>${type === 'area' ? `<textarea id="co-${k}" rows="2" maxlength="${max}">${esc(c[k] || '')}</textarea>` : `<input id="co-${k}" type="${type === 'url' ? 'text' : type}"${type === 'url' ? ' inputmode="url"' : ''} maxlength="${max}" autocomplete="off" value="${esc(c[k] || '')}">`}`).join('')}<div class="btns"><button class="btn" data-k="savecompany"${off}>${t('save')}</button></div>`; };
  document.addEventListener('change', async e => {
    if (e.target.id !== 'co-file') return; const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f);
    try { const i = new Image(); i.src = u; await i.decode(); const w = i.naturalWidth || 512, h = i.naturalHeight || 512, k = 512 / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); D.prev = c.toDataURL('image/png'); D.blob = await new Promise(r => c.toBlob(r, 'image/png')); D.drop = false; x.refresh(); }
    catch { x.toast(t('coBad')); } finally { URL.revokeObjectURL(u); }
  });
  return { page, sync, DO: {
    cologo: () => { D = { ...D, prev: null, blob: null, drop: true }; x.refresh(); },
    savecompany: () => x.attempt(async () => {
      const p = Object.fromEntries(F.map(([k]) => [k, $('co-' + k).value.trim()])); org.checkCompany(p); let ok = true; const { blob, prev, drop } = D;
      if (drop) { p.plain = org.co.logo ? '' : '1'; p.logo = ''; } if (blob) { let id = null; try { id = (await x.photos().upload(blob)).id; } catch { } if (id) { p.logo = id; p.plain = ''; } else ok = false; }
      D = blob && ok ? { saved: prev } : {}; org.setCompany(p); x.refresh(); x.toast(t(ok ? 'savedT' : 'coNo'));
    }),
  } };
}
