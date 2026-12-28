// The company's name and logo as the 3D office shows them. Every sign paints itself again when they change.
export const brand = {
  name: 'Navigate Group Canada', logo: null, signs: new Set(),
  add(paint) { this.signs.add(paint); paint(this); return paint; },
  set(name, logo) { if (name === this.name && logo === this.logo) return; this.name = name; this.logo = logo; for (const p of this.signs) p(this); },
};
// The largest size at which the picture fits into w × h.
export const fit = (img, w, h) => { const k = Math.min(w / img.width, h / img.height); return [img.width * k, img.height * k]; };
