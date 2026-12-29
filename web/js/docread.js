// Takes the text out of a file, in the browser. Nothing is uploaded. PDF needs pdf.js, which is loaded only then.
const PDF = '../lib/pdf/';
export const ACCEPT = '.pdf,.docx,.xlsx,.txt,.md,.csv,.tsv,.json,.html,.htm,.log,.eml', LIMIT = 15e6;
const bad = c => { throw Object.assign(Error(c), { code: c }); }, xml = s => new DOMParser().parseFromString(s, 'application/xml');
// The files of a zip that are asked for; .docx and .xlsx are zips.
async function unzip(buf, want) {
  const v = new DataView(buf), n = buf.byteLength; let e = -1; for (let i = n - 22; i >= Math.max(0, n - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; } if (e < 0) bad('zFile'); const out = {}, dec = new TextDecoder(); let p = v.getUint32(e + 16, true), total = 0;
  for (let i = v.getUint16(e + 10, true); i > 0 && p + 46 <= n && v.getUint32(p, true) === 0x02014b50; i--) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), a = v.getUint16(p + 28, true), b = v.getUint16(p + 30, true), c = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true), name = dec.decode(new Uint8Array(buf, p + 46, a)); p += 46 + a + b + c; if (!want(name)) continue;
    const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Uint8Array(buf, s, size); if (!how) { out[name] = dec.decode(raw); continue; }
    const r = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), l = []; for (;;) { const q = await r.read(); if (q.done) break; total += q.value.length; if (total > 6e7) bad('zBig'); l.push(q.value); } out[name] = await new Blob(l).text();
  } return out;
}
async function docx(buf) { const z = await unzip(buf, n => n === 'word/document.xml'), d = xml(z['word/document.xml'] || bad('zFile')); return [...d.getElementsByTagName('w:p')].map(p => [...p.getElementsByTagName('*')].map(e => e.nodeName === 'w:t' ? e.textContent : e.nodeName === 'w:tab' ? '\t' : e.nodeName === 'w:br' ? '\n' : '').join('')).join('\n'); }
async function xlsx(buf) {
  const z = await unzip(buf, n => /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(n)), S = z['xl/sharedStrings.xml'] ? [...xml(z['xl/sharedStrings.xml']).getElementsByTagName('si')].map(e => [...e.getElementsByTagName('t')].map(t => t.textContent).join('')) : [], L = Object.keys(z).filter(k => /sheet\d/.test(k)).sort((a, b) => +/\d+/.exec(a) - +/\d+/.exec(b)); if (!L.length) bad('zFile');
  const col = r => [...(/^[A-Z]+/.exec(r || '') || ['A'])[0]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1, one = k => [...xml(z[k]).getElementsByTagName('row')].slice(0, 5000).map(r => { const o = []; for (const c of r.getElementsByTagName('c')) { const v = c.getElementsByTagName('v')[0]?.textContent ?? c.getElementsByTagName('t')[0]?.textContent ?? '', i = Math.min(60, col(c.getAttribute('r'))); o[i] = c.getAttribute('t') === 's' ? S[+v] ?? '' : v; } return Array.from(o, x => String(x ?? '').replace(/[\t\n]/g, ' ')).join('\t'); }).join('\n'); return L.slice(0, 5).map(one).filter(Boolean).join('\n\n');
}
async function pdf(buf) {
  let L, W; try { [L, W] = await Promise.all([import(PDF + 'pdf.min.mjs'), import(PDF + 'pdf.worker.min.mjs')]); } catch { bad('zPdf'); } globalThis.pdfjsWorker = W;
  const d = await L.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise.catch(e => bad(e?.name === 'PasswordException' ? 'zLock' : 'zFile')), out = [];
  for (let i = 1; i <= Math.min(d.numPages, 150); i++) { const c = await (await d.getPage(i)).getTextContent(); let y = null, s = ''; for (const q of c.items) { if (y !== null && Math.abs(q.transform[5] - y) > 3) s += '\n'; s += q.str + (q.hasEOL ? '\n' : ''); y = q.hasEOL ? null : q.transform[5]; } out.push(s.replace(/\n{2,}/g, '\n')); } await d.destroy(); const t = out.join('\n\n'); if (t.replace(/\s/g, '').length < 20) bad('zScan'); return t;
}
export async function readFile(f) {
  if (f.size > LIMIT) bad('zBig'); const k = (/\.([a-z0-9]+)$/i.exec(f.name) || [])[1]?.toLowerCase() || '', buf = await f.arrayBuffer(); if (k === 'pdf') return pdf(buf); if (k === 'docx') return docx(buf); if (k === 'xlsx') return xlsx(buf); if (/^(png|jpe?g|webp|gif|heic|tiff?)$/.test(k)) bad('zScan'); if (!ACCEPT.split(',').includes('.' + k)) bad('zKind');
  let t = new TextDecoder().decode(buf); if (/^html?$/.test(k)) { const d = new DOMParser().parseFromString(t, 'text/html'); d.querySelectorAll('script,style').forEach(e => e.remove()); t = d.body.innerText || d.body.textContent; } return t;
}
