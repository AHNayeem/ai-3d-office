// The agents in the smart office: a small light with an icon for each. It flies to the room it works in, leaves a short trail of light and shows what it does.
import * as THREE from 'three';
import { AGENTS } from './agents.js';
import { ROOMS, FH } from './plan.js';

const canvas = (s, f) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const DOTS = 22;
export class Agents3d {
  constructor(view, layer) {
    this.view = view; this.on = true; this.g = new THREE.Group(); view.scene.add(this.g); this.l = {}; this.queue = []; this.tags = []; const glow = canvas(64, x => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    for (const [k, a] of Object.entries(AGENTS)) {
      const icon = canvas(128, x => { x.fillStyle = a.color; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.stroke(); x.save(); x.translate(26, 26); x.scale(3.17, 3.17); x.strokeStyle = '#1b2229'; x.lineWidth = 2.1; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(a.icon)); x.restore(); });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon, toneMapped: false, depthTest: false })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: a.color, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })), ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })), dots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DOTS * 3), 3)), new THREE.PointsMaterial({ color: a.color, map: glow, size: .34, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      s.scale.setScalar(.46); s.renderOrder = 9; h.scale.setScalar(1.25); ring.rotation.x = -Math.PI / 2; dots.frustumCulled = false; for (const o of [s, h, ring, dots]) o.userData.noAO = true; const m = new THREE.Group(); m.add(h, s); this.g.add(m, ring, dots);
      const e = document.createElement('button'); e.className = 'tag agt'; e.style.setProperty('--ac', a.color); e.onclick = () => this.onPick?.(k); layer.append(e); const tag = { e, v: new THREE.Vector3(), pr: 7, on: false }; this.tags.push(tag);
      const p = this.homeOf(a); m.position.copy(p); this.l[k] = { k, a, m, ring, dots, tag, home: p, f: 0, from: null, to: null, t: 0, stay: 0, o: Math.random() * 6 };
    }
    view.extraTags = [...(view.extraTags || []), ...this.tags];
  }
  homeOf(a) { return new THREE.Vector3(a.home[1], 2.75, a.home[2]); }
  spot(id) { const r = ROOMS.find(o => o.id === id); if (!r) return null; const [x0, z0, x1, z1] = r.also && id === 'coffee' ? r.also : r.r; return [new THREE.Vector3((x0 + x1) / 2, (r.f || 0) * FH + 2.75, (z0 + z1) / 2), r.f || 0]; }
  // q comes from the log. Work is shown one piece after the other per agent; old pieces are dropped.
  send(q, text) { if (!this.on) return; const L = this.l[q.who]; if (L.next?.length > 1) L.next.shift(); (L.next ||= []).push({ q, text }); }
  // The tour puts an agent where its work is: it comes from a little way off, says a few words and stays for a while.
  put(who, at, text, f = 0, stay = 8) { const L = this.l[who]; if (!L) return; L.next = null; const near = L.called && L.f === f && L.m.position.distanceTo(at) < 14; L.from = near ? L.m.position.clone() : at.clone().add(new THREE.Vector3(Math.sin(L.o) * 1.6, .5, Math.cos(L.o) * 1.6)); L.to = at.clone(); L.f = f; L.t = 0; L.stay = stay; L.back = false; L.called = true; L.room = at.clone().setY(f * FH + .05); L.tag.e.innerHTML = ''; const b = document.createElement('b'), i = document.createElement('span'); b.textContent = L.a.name[0]; i.textContent = text; L.tag.e.append(b, i); L.tag.tw = L.tag.th = 0; }
  clear() { for (const L of Object.values(this.l)) { L.next = null; L.to = null; L.back = L.called = false; L.pulse = null; L.m.position.copy(L.home); } }
  begin(L, { q, text }) { const s = this.spot(q.room); if (!s) return; L.from = L.m.position.clone(); L.to = s[0].clone().add(new THREE.Vector3(((L.o * 7) % 1.6) - .8, 0, ((L.o * 11) % 1.4) - .7)); L.f = s[1]; L.t = 0; L.stay = 6.5; L.room = s[0].clone().setY(s[1] * FH + .05); L.tag.e.innerHTML = ''; const b = document.createElement('b'), i = document.createElement('span'); b.textContent = L.a.name[this.view.lang?.() === 'bn' ? 1 : 0]; i.textContent = text; L.tag.e.append(b, i); L.tag.tw = L.tag.th = 0; }
  frame(dt, t) {
    const show = !!(this.on && (!this.view.indoor || this.view.showAgents)), F = this.view.floor, plan = this.view.plan; this.g.visible = show;
    for (const L of Object.values(this.l)) {
      const p = L.m.position; if (!L.to && L.next?.length) this.begin(L, L.next.shift());
      if (L.to) {
        const d = L.from.distanceTo(L.to), T = Math.max(.7, Math.min(2.6, d / 9)); if (L.t < 1) { L.t = Math.min(1, L.t + dt / T); const k = L.t * L.t * (3 - 2 * L.t); p.lerpVectors(L.from, L.to, k); p.y += Math.sin(k * Math.PI) * Math.min(2.2, d * .16); this.trail(L, k, Math.min(2.2, d * .16)); if (L.t >= 1) L.pulse = 0; }
        else { p.y = L.to.y + Math.sin(t * 2 + L.o) * .07; L.dots.material.opacity *= 1 - Math.min(1, dt * 2); if ((L.stay -= dt) <= 0) { if (L.next?.length || L.back) { L.to = null; L.back = false; } else { L.back = true; L.from = p.clone(); L.to = L.home.clone(); L.f = 0; L.t = 0; L.stay = .1; } } }
      } else { p.y = L.home.y + Math.sin(t * 1.6 + L.o) * .06; L.dots.material.opacity = 0; }
      const seen = show && (p.y < (F + 1) * FH) && (L.to ? L.f <= F : F === 0); L.m.visible = seen && (L.f === F || F === 0 || !!L.to) && (!this.view.mood || !this.view.indoor || !!L.called); L.dots.visible = seen; L.tag.v.copy(p).setY(p.y + .3); L.tag.on = seen && !!L.to && !L.back && L.t > .55 && L.f === F && !this.view.cine; if (this.view.mood) { L.tag.keep = this.view.indoor && L.called; if (L.tag.keep && p.distanceTo(this.view.cam.position) > 5) L.tag.on = false; }
      if (L.pulse != null) { L.pulse += dt; const k = L.pulse / 2.2; L.ring.visible = seen && L.f === F; if (L.room) L.ring.position.copy(L.room); L.ring.scale.setScalar(.4 + k * 3.2); L.ring.material.opacity = Math.max(0, .7 * (1 - k)); if (k >= 1) { L.pulse = null; L.ring.visible = false; } } else L.ring.visible = false; const far = this.view.cam.position.distanceTo(L.m.position), near = plan ? 1 : Math.min(1, Math.max(.25, far / 14)); L.m.children[1].scale.setScalar((plan ? .7 : L.to ? .52 : .42) * near); L.m.children[0].scale.setScalar(1.25 * near);
    }
  }
  trail(L, k, up) { const a = L.dots.geometry.attributes.position; for (let i = 0; i < DOTS; i++) { const q = Math.max(0, k - i * .022); a.setXYZ(i, L.from.x + (L.to.x - L.from.x) * q, L.from.y + (L.to.y - L.from.y) * q + Math.sin(q * Math.PI) * up, L.from.z + (L.to.z - L.from.z) * q); } a.needsUpdate = true; L.dots.material.opacity = .8; }
}
