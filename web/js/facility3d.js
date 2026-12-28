// What the building services look like: the car park with its cars, the meeting point outside, and the coloured floors of the air and space map.
import * as THREE from 'three';
import { M } from './kit.js';
import { FH } from './plan.js';

const LOT = { x0: 40.6, z0: 5.4, w: 2.75, n: 5 }, Y = -.24, ROW = [8.1, 19.3], AISLE = 13.7, GATE = 51.6, ROAD = 41;
export const slotAt = i => [LOT.x0 + LOT.w * (i % LOT.n + .5), ROW[i < LOT.n ? 0 : 1]];
function sign(text, w, h, bg, fg = '#fff') { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = text.split('\n'); l.forEach((s, i) => { g.font = `700 ${Math.round(c.height / (l.length + .7))}px "Anek Bangla",Arial,sans-serif`; g.fillText(s, 256, c.height * (i + .5) / l.length + 4, 480); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); }

export function buildLot(o, scene, asphalt, white, kerb) {
  const cx = LOT.x0 + LOT.w * LOT.n / 2, cz = AISLE; o.box(asphalt, 16.2, .1, 17.6, cx + .3, -.36, cz); o.box(asphalt, 4, .1, 12.4, GATE, -.34, 27.8); o.box(kerb, 16.4, .16, .2, cx + .3, -.36, cz - 8.8);
  for (const [k, z] of ROW.entries()) for (let i = 0; i <= LOT.n; i++) o.box(white, .1, .012, 5, LOT.x0 + LOT.w * i, -.258, z + (k ? .1 : -.1));
  for (const i of [1, 4, 8]) { const [x, z] = slotAt(i), s = i < LOT.n ? -1 : 1, p = o.at(x + .9, z + s * 2.75); p.box(M.white, .34, 1.25, .24, 0, -.3, 0, { r: .04 }); p.box(M.led, .2, .1, .02, 0, .6, -s * .13); p.cyl(M.dark, .02, .02, .7, -.2, 0, 0); }
  o.box(M.dark, .07, 2.6, .07, GATE + 2.3, -.3, 25.4); const s = sign('P', .8, .8, '#1f5fbf'); s.position.set(GATE + 2.3, 2.1, 25.45); scene.add(s); const v = sign('VISITORS', 2.2, .4, '#c8102e'); v.position.set(LOT.x0 + LOT.w * 4, .75, ROW[1] + 3); scene.add(v); o.box(M.dark, .06, 1.1, .06, LOT.x0 + LOT.w * 4 - 1, -.3, ROW[1] + 3.04); o.box(M.dark, .06, 1.1, .06, LOT.x0 + LOT.w * 4 + 1, -.3, ROW[1] + 3.04);
  o.box(M.dark, .07, 2.5, .07, 34.6, -.3, 31.1); const a = sign('ASSEMBLY\nPOINT', 1.1, .7, '#0a7d46'); a.position.set(34.6, 1.95, 31.16); scene.add(a);
}

const COLORS = [0xb3261e, 0x2f5f8f, 0xe9e9e6, 0x1d1f22, 0x8d9297, 0x3f8f6a, 0xd9a02b, 0xf3f3f0, 0x27405e, 0x6b2d2a];
export class Lot {
  constructor(scene, make) { this.scene = scene; this.make = make; this.cars = []; this.first = true; }
  // list: which of the places have a car now. A new car drives in from the road, a leaving one drives out.
  set(list) {
    for (const q of list) { const c = this.cars[q.slot]; if (q.car && (!c || c.out)) { const n = c || { m: this.make(COLORS[q.slot], ['suv', 'sedan', 'sedan', 'suv', 'sedan'][q.slot % 5]) }; if (!c) { this.scene.add(n.m); this.cars[q.slot] = n; } n.out = false; n.m.visible = true; const [x, z] = slotAt(q.slot); if (this.first) { n.path = null; n.m.position.set(x, Y, z); n.m.rotation.y = q.slot < LOT.n ? Math.PI / 2 : -Math.PI / 2; } else { n.m.position.set(GATE + 26, Y, ROAD); n.m.rotation.y = Math.PI; n.path = [[GATE, ROAD], [GATE, AISLE], [x, AISLE], [x, z]]; } }
      else if (!q.car && c && !c.out) { c.out = true; if (this.first) { c.m.visible = false; c.path = null; } else { const [x] = slotAt(q.slot); c.path = [[x, AISLE, 1], [GATE, AISLE], [GATE, ROAD], [GATE + 40, ROAD]]; } } }
    this.first = false;
  }
  update(dt) {
    for (const c of this.cars) { if (!c?.path) continue; const p = c.path[0], P = c.m.position, dx = p[0] - P.x, dz = p[1] - P.z, d = Math.hypot(dx, dz), v = Math.min(5, .8 + d * 1.2) * dt; if (d < .06 || v >= d) { P.x = p[0]; P.z = p[1]; c.path.shift(); if (!c.path.length) { c.path = null; if (c.out) c.m.visible = false; } continue; } P.x += dx / d * v; P.z += dz / d * v; const back = p[2] ? Math.PI : 0; let e = Math.atan2(-dz, dx) + back - c.m.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); c.m.rotation.y += e * Math.min(1, dt * 4); }
  }
}

// Coloured floors: how full a room is, or how good its air is.
export class Heat {
  constructor(scene) { this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.m = new Map(); }
  show(rooms, mode, floor) {
    this.g.visible = !!mode; if (!mode) return; const on = new Set(); for (const q of rooms) { if (!q.r || (q.f || 0) !== floor) continue; on.add(q.id); let m = this.m.get(q.id); if (!m) { const [x0, z0, x1, z1] = q.r; m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - .15, z1 - z0 - .15), new THREE.MeshBasicMaterial({ transparent: true, opacity: .5, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, (q.f || 0) * FH + .035, (z0 + z1) / 2); m.userData.noAO = true; m.renderOrder = 2; this.g.add(m); this.m.set(q.id, m); } const k = mode === 'air' ? Math.min(1, Math.max(0, (q.co2 - 430) / 750)) : q.fill; mode === 'zone' ? m.material.color.setHSL(q.hue, .62, .5) : m.material.color.setHSL(.36 - .36 * k, .85, .45); m.material.opacity = mode === 'zone' ? .42 : .5; }
    for (const [id, m] of this.m) m.visible = on.has(id);
  }
}
