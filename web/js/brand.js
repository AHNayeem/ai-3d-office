// The company's name and logo as the smart office shows them. Every sign paints itself again when they change.
// Name, slogan and logo come from the company's website, navigategroup.com. The sail icon stands in front of the name written out, so where the logo stands the name is not written a second time.
export const OWN = { name: 'Navigate Group', line: 'Branding Agency Toronto', web: 'navigategroup.com', logo: 'tex/navigate.png', mark: 'tex/icon.png' };
// The built-in picture for these company details: the logo for the company's own name, only the icon for a longer name such as "Navigate Group Canada".
export const ownLogo = co => co.logo || co.plain ? null : co.name?.trim() === OWN.name ? { src: OWN.logo, word: true } : /^navigate\b/i.test(co.name || '') ? { src: OWN.mark, word: false } : null;
// Details as they were saved. The first name of this office was given by the app itself, so it makes way; a name that somebody saved in the settings stays.
export const company = co => !co?.name ? { name: OWN.name, line: OWN.line, web: OWN.web } : co.own || co.name !== 'Navigate Group Canada' ? { ...co } : { line: OWN.line, web: OWN.web, ...co, name: OWN.name };
export const brand = {
  name: OWN.name, logo: null, word: false, signs: new Set(),
  add(paint) { this.signs.add(paint); paint(this); return paint; },
  set(name, logo, word = false) { if (name === this.name && logo === this.logo && word === this.word) return; this.name = name; this.logo = logo; this.word = !!(word && logo); for (const p of this.signs) p(this); },
};
// The largest size at which the picture fits into w × h.
export const fit = (img, w, h) => { const k = Math.min(w / img.width, h / img.height); return [img.width * k, img.height * k]; };
