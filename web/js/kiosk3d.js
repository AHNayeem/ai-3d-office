// The live picture on the kiosk beside the entrance: scan, photo or not, the host's answer, the pass.
import * as THREE from 'three';
import { qr } from './qr.js';

export const KIOSK = { x: 25.05, z: 21.15 }, STEPS = [2, 4, 5.5, 7.5]; // where a visitor stands; seconds at which each step ends
export class KioskScreen {
  constructor(view) {
    this.view = view; const c = this.c = document.createElement('canvas'); c.width = 300; c.height = 480; const t = this.t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(.5, .8), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })), g = new THREE.Group(); g.position.set(25.4, 0, 20.2); g.rotation.y = -.35; m.position.set(0, 1.234, .097); m.rotation.x = -.25; m.userData.noAO = true; m.userData.fur = true; g.add(m); view.scene.add(g); this.draw('idle');
  }
  frame(dt) { const k = this.view.kiosk; let s = 'idle'; if (k) { k.t = Math.min(k.max ?? 1e9, k.t + dt); s = k.t < STEPS[0] ? 'scan' : k.t < STEPS[1] ? 'ask' : k.t < STEPS[2] ? 'photo' : k.t < STEPS[3] ? 'host' : 'pass'; if (k.t > 13) { this.view.kiosk = null; s = 'idle'; } } const b = this.view.lang?.() === 'bn', key = s + b + (k?.v.id || ''); if (key !== this.key) { this.key = key; this.draw(s, k?.v, b); } }
  draw(s, v, b) {
    const x = this.c.getContext('2d'), L = (en, bn) => b ? bn : en, T = (t, y, z, col = '#fff', w = 700) => { x.fillStyle = col; x.font = `${w} ${z}px "Anek Latin",Arial,sans-serif`; x.fillText(t, 150, y, 270); }, P = v && this.view.sim.visitors.passOf(v); x.fillStyle = s === 'pass' ? '#0c5a3c' : '#0d3a4a'; x.fillRect(0, 0, 300, 480); x.textAlign = 'center'; x.textBaseline = 'middle';
    const code = (text, y, z) => { const m = qr(text), q = z / (m.length + 4); x.fillStyle = '#fff'; x.fillRect(150 - z / 2, y, z, z); x.fillStyle = '#111'; m.forEach((r, j) => r.forEach((c, i) => { if (c) x.fillRect(150 - z / 2 + (i + 2) * q, y + (j + 2) * q, q + .4, q + .4); })); }, face = (y, r) => { x.strokeStyle = '#4fe3d6'; x.lineWidth = 7; x.beginPath(); x.arc(150, y, r, 0, 7); x.stroke(); x.fillStyle = '#9fe9e2'; x.beginPath(); x.arc(150, y - r * .22, r * .32, 0, 7); x.fill(); x.beginPath(); x.arc(150, y + r * .72, r * .55, Math.PI * 1.08, Math.PI * 1.92); x.fill(); };
    if (s === 'idle') { T(L('Welcome', 'স্বাগতম'), 60, 44); T(L('Show your QR code', 'আপনার QR কোড দেখান'), 108, 25, '#9fe9e2', 500); x.strokeStyle = '#4fe3d6'; x.lineWidth = 7; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.beginPath(); x.moveTo(150 + i * 80, 260 + j * 40); x.lineTo(150 + i * 80, 260 + j * 80); x.lineTo(150 + i * 40, 260 + j * 80); x.stroke(); } T(L('or touch to start', 'অথবা ছুঁয়ে শুরু করুন'), 410, 24, '#9fe9e2', 500); }
    else if (s === 'scan') { T(L('Reading the code', 'কোড পড়ছে'), 70, 30); code(P.code, 130, 210); T(v.name, 400, 28); }
    else if (s === 'ask') { T(L('May we take a photo', 'আপনার ছবি তুলতে'), 90, 28); T(L('for the pass?', 'পারি?'), 126, 28); T(L('It is deleted tonight', 'আজ রাতেই মুছে যাবে'), 176, 21, '#9fe9e2', 500); for (const [i, w, on] of [[0, L('Yes', 'হ্যাঁ'), P.photo], [1, L('No', 'না'), !P.photo]]) { x.fillStyle = on ? '#4fe3d6' : '#24596b'; x.beginPath(); x.roundRect(40, 240 + i * 90, 220, 66, 20); x.fill(); T(w, 275 + i * 90, 30, on ? '#08323a' : '#fff'); } }
    else if (s === 'photo') { face(200, 95); T(P.photo ? L('Thank you', 'ধন্যবাদ') : L('No photo taken', 'ছবি তোলা হয়নি'), 370, 30); }
    else if (s === 'host') { T(L('Asking the host', 'হোস্টকে জানানো হচ্ছে'), 90, 28); T(this.view.sim.visitors.hostName(v.host), 140, 26, '#9fe9e2', 600); for (let i = 0; i < 3; i++) { x.fillStyle = '#4fe3d6'; x.beginPath(); x.arc(105 + i * 45, 260, 13, 0, 7); x.fill(); } }
    else { const ok = P.state !== 'wait'; T(ok ? L('Your pass', 'আপনার পাস') : L('Please wait', 'একটু অপেক্ষা করুন'), 52, 34); code(P.code, 90, 210); T(P.code, 334, 26); T(P.rooms.map(i => { const r = this.view.sim.dev.room(i); return b ? r?.bn : r?.en; }).filter(Boolean).join(', '), 384, 20, '#c9f5e4', 500); T(v.name, 436, 26); }
    this.t.needsUpdate = true;
  }
}
