// 3D view: renderer, light, camera, labels, picking and the people walking around.
import { lite } from './phone.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeMaterials, M, ready } from './kit.js';
import { Post } from './post.js';
import { Field, F as LIGHT } from './field.js';
import { buildCeiling, lampsOf, LOW } from './ceiling.js';
import { site, put, mirrored } from './layouts.js';
import { look, crowns, cuts, buildOffice, buildUpper, furnishLounge, lightFloor, lifts, ROOMS, roomAt, outer, lamps, seats, W, D, FH, LIFT, PUNCH, DOOR, isFree, open, doors, dimScreens, readers, faceOf } from './plan.js';
import { lookOf } from './lookset.js';
import { Walk } from './walk.js';
import { CAMERA } from './camera.js';
import { PERFORM } from './perform.js';
import { STAR } from './star.js';
import { LATER } from './doing.js';
import { brand, fit } from './brand.js';
import { clocks, drawLeaf } from './canada.js';
import { Heat } from './facility3d.js';
import { ARRIVE, BYE, TALK } from './guesttalk.js';
import { buildWorld, buildSky } from './world.js';
import { sunTimes } from './sky.js';
import { loadClips, loadLook, faceMap, dress } from './avatars.js';
import { Near } from './face.js';
import { KIOSK } from './kiosk3d.js';
import { Actor, cupMesh, plateMesh, isSitting } from './people.js';
import { TALKS, GROUP } from './chatter.js';
import { SYSTEMS, roomsOf } from './devices.js';

const CX = W / 2, CZ = D / 2;

const sex = l => l.includes('Female') ? 'f' : 'm';
export const LOOKS = ['Business_Male_01', 'Business_Male_02', 'Business_Male_03', 'Business_Male_05', 'Business_Male_06', 'Male_Adult_02', 'Male_Adult_06', 'Male_Adult_07', 'Male_Adult_08', 'Male_Adult_10', 'Male_Adult_11', 'Male_Adult_12', 'Male_Adult_16', 'Male_Adult_20', 'Male_Adult_04', 'Business_Female_01', 'Business_Female_04', 'Female_Adult_15', 'Female_Adult_11', 'Female_Adult_07', 'Female_Adult_05', 'Female_Adult_01', 'Female_Adult_14', 'Chef_Female_01', 'Pilot_Male_01', 'Police_Male_03'];

export const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('picture')); i.src = src; });

const SCREEN = { clone() { const [x, z] = put('meet', 27.6, .15); return new THREE.Vector3(x, 1.75, z); } }, pickOf = l => l[Math.floor(Math.random() * l.length)], hashed = s => [...s].reduce((n, c) => n + c.charCodeAt(0), 0) % 2;
// Everything that needs another figure when it changes.
const shape = s => s.kind === 'robot' ? [s.look, s.body, s.style, s.tint, s.shell, s.svc].join('|') : s.look;
export class View {
  constructor(canvas, layer) {
    this.canvas = canvas; this.layer = layer; this.sky2 = ''; this.labels = true; this.layers = { walls: false, ceiling: false, people: true, zones: false, empty: false }; this.quality = 'auto'; this.devOn = new Set(); this.floor = 0; this.boss = null;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    const s = this.scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), .03).texture; s.environmentIntensity = .5; s.background = new THREE.Color(0xbfd9ea); s.fog = new THREE.Fog(0xbfd9ea, 90, 230);
    this.cam = new THREE.PerspectiveCamera(32, 1, .5, 420); this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, { screenSpacePanning: false, enableDamping: true, dampingFactor: .08, minDistance: 4, maxDistance: 100, minPolarAngle: .12, maxPolarAngle: 1.45, zoomSpeed: .8, rotateSpeed: .6 }); this.ctl.addEventListener('start', () => { this.fly = null; this.follow = null; this.onManual?.(); });
    const sun = this.sun = new THREE.DirectionalLight(0xfff0da, 3); sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 27, bottom: -27, near: 5, far: 110 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3; sun.target.position.set(CX, 0, CZ + 4); s.add(sun, sun.target); this.hemi = new THREE.HemisphereLight(0xf3f8ff, 0xb9a88f, .55); s.add(this.hemi);
    makeMaterials(); buildOffice(s, globalThis.__model); this.model = look.id; this.layer?.classList.toggle('pale', !!site.studio); this.world = buildWorld(s); this.world.show(!!site.studio); this.heat = new Heat(s); this.heatOn = null; this.sky = buildSky(s); this.wx = { cloud: 0, rain: 0, fog: 0, wind: 6 }; this.wxGoal = null; this.dev = {}; this.devTags = []; this.actors = new Map();
    this.comp = new Post(r, s, this.cam); this.ao = this.comp.ao; this.field = new Field(r); r.shadowMap.autoUpdate = false; this.ceils = {};
    this.ray = new THREE.Raycaster(); this.floors = []; this.roomTags = []; this.cups = {}; this.plates = {}; this.orders = []; this.dirt = []; this.talks = []; this.greet = null; this.card = null;
    let down; canvas.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]); canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < (e.pointerType === 'touch' ? 14 : 6)) this.pick(e); });
    this.walk = new Walk(this); this.lead = null; this.cine = null; this.plan = false; this.cut = new Set(); // cut: rooms without power
     this.pcs = []; this.pool = []; this.ceiling(); this.px = Math.min(devicePixelRatio, 1.5); this.pad = { l: 0, r: 0, t: 0, b: 0 }; this.resize(); this.home(true);
  }
  ceiling() {
    // flat roof and the company sign, for when you stand outside
    const g = this.roof = new THREE.Group(), slab = new THREE.Mesh(new THREE.BoxGeometry(W + .7, .34, D + .8), new THREE.MeshStandardMaterial({ color: 0x2b2f34, roughness: .6 })); slab.position.set(CX, .19, CZ); const k = document.createElement('canvas'); k.width = 1024; k.height = 160; const q = k.getContext('2d'); q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; const s = new THREE.CanvasTexture(k); s.colorSpace = THREE.SRGBColorSpace; s.anisotropy = 8; brand.add(b => { q.clearRect(0, 0, 1024, 160); if (b.word) { const [w1, h1] = fit(b.logo, 980, 148); q.drawImage(b.logo, 512 - w1 / 2, 80 - h1 / 2, w1, h1); s.needsUpdate = true; return; } const [lw, lh] = b.logo ? fit(b.logo, 230, 148) : [124, 124]; let f = 102, tw; do { q.font = `700 ${f}px "Anek Latin",Arial,sans-serif`; f *= .96; } while ((tw = q.measureText(b.name).width) > 980 - lw); const l = 512 - (lw + 20 + tw) / 2; if (b.logo) q.drawImage(b.logo, l, 80 - lh / 2, lw, lh); else drawLeaf(q, l + 62, 80, 124); q.fillStyle = '#fff'; q.fillText(b.name, l + lw + 20 + tw / 2, 88); s.needsUpdate = true; }); const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, .84), new THREE.MeshBasicMaterial({ map: s, transparent: true })), back = new THREE.Mesh(new THREE.BoxGeometry(5.8, .95, .1), slab.material); this.slab = slab; slab.scale.x = (site.x1 - site.x0 + .7) / (W + .7); back.position.set(23.2, .5, D + .44); sign.position.set(23.2, .5, D + .5); g.add(slab, back, sign); g.visible = false; this.scene.add(g);
  }
  // Start or stop walking through the office in first person.
  stroll(on) { const w = this.walk; if (on === w.on) return; this.calm(); this.follow = this.fly = null; this.watching = null; this.ctl.enabled = !on; this.cam.fov = on ? 64 : 32; this.cam.near = on ? .07 : .5; if (on) w.start(this.floor); else { w.stop(); this.go(w.f); this.home(true); } this.shell(); this.outs = null; this.levels(); this.shift(); }
  // Go into a room and look around in it.
  enter(id) { const o = ROOMS.find(r => r.id === id); if (!o) return false; if (!this.walk.on) this.stroll(true); const f = o.f || 0; if (this.floor !== f) { this.floor = f; lightFloor(f); this.onFloor?.(); } this.walk.into(o); this.shell(); this.outs = null; this.levels(); return true; }
  ride(f) { this.floor = f; this.walk.lift(f); lightFloor(f); this.levels(); this.onFloor?.(); }
  onDeck(x, z) { return site.cut ? x < 3.6 && z > 8.1 && z < 15.4 : x > 36 && z > 7 && z < 22.8; }
  get front() { return site.studio ? [[33, 11, 50], [22.4, .4, 19]] : null; }
  // Step out on the verandah and look over the lawn.
  verandah() { if (!this.walk.on) this.stroll(true); if (this.floor) { this.floor = 0; lightFloor(0); this.onFloor?.(); } const [vx, vz] = site.cut ? [2.7, 14.5] : put('ver', 36.95, 13.9); Object.assign(this.walk, { f: 0, x: vx, z: vz, yaw: site.cut ? .42 : Math.PI + .62, pitch: -.12, path: null, goal: null, vel: [0, 0] }); this.walk.apply(); this.shell(); this.outs = null; this.levels(); }
  // What was clicked: a PC, a person or a room. Only the floor that is shown counts, so a click never changes the floor.
  pick(e) { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); const w = this.walk, mk = this.ray.intersectObjects(Object.values(this.dev).flatMap(l => l.filter(g => g.visible).flatMap(g => g.children.flatMap(q => q.children.filter(m => m.userData.list && (!w.on || this.devOn.has(m.userData.list[0].type)))))), false)[0]; if (mk) return this.onDevice?.(mk.object.userData.list[mk.instanceId]); const h = this.ray.intersectObjects([...this.actors.values()].filter(a => a.group.visible && a.floor === this.floor && !a.who.quiet).map(a => a.hit), false)[0], s = this.ray.intersectObjects(this.pcs.filter(m => m.userData.f === this.floor), false)[0]; if (s && (!h || s.distance < h.distance + (w.on ? .4 : 0)) && s.distance < (w.on ? 12 : 26)) return this.onScreen?.(s.object.userData.pc); if (h) return this.onPerson?.(h.object.userData.actor.who.id);
    const sp = this.scene.userData.solar; if (sp && !this.floor && this.ray.intersectObject(sp, false)[0] && !this.ray.intersectObjects(this.floors.filter(m => !m.userData.room.f), false)[0]) return this.onSolar?.();
    if (w.on) { const p = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -w.f * FH), new THREE.Vector3()); if (p && p.distanceTo(this.cam.position) < 30) w.to(Math.max(-7, Math.min(43, p.x)), Math.max(.3, Math.min(w.f ? D - .4 : 31, p.z))); return; } const f = this.ray.intersectObjects(this.floors.filter(m => (m.userData.room.f || 0) === this.floor), false)[0]; f ? this.onRoom?.(f.object.userData.room.id) : this.onNothing?.(); }

  // Build what depends on the company setup: upper floors, room names, lights, labels.
  layout(org) {
    this.org = org; furnishLounge(this.scene, org.depts.some(d => d.slot === 'lounge'));
    const named = roomsOf(org), nameOf = id => named.find(q => q.id === id); for (const o of ROOMS) if (!o.f) { const q = nameOf(o.id); o.en = q.en; o.bn = q.bn; o.dept = q.dept; }
    const list = org.floors.slice(1).map(f => ({ id: f.id, label: f.name, slots: org.slots(f.id).map(q => { const n = nameOf(q.id); return { id: q.id, dept: n.dept, kind: n.kind, name: [n.en, n.bn] }; }) })), key = JSON.stringify(list);
    if (key !== this.key) { this.key = key; this.upper = buildUpper(this.scene, list); for (const [k, c] of Object.entries(this.cups)) if (!seats[k] || seats[k].f) { this.scene.remove(c); delete this.cups[k]; } }
    for (const m of this.floors) { this.scene.remove(m); m.geometry.dispose(); } this.floors = ROOMS.map(o => { const [a, b, c, d] = o.r, m = new THREE.Mesh(new THREE.BoxGeometry(c - a, .1, d - b), new THREE.MeshBasicMaterial({ visible: false })); m.position.set((a + c) / 2, (o.f || 0) * FH, (b + d) / 2); m.userData.room = o; m.updateMatrixWorld(); this.scene.add(m); return m; });
    for (const t of this.roomTags) t.e.remove(); this.roomTags = ROOMS.map(o => { const e = document.createElement('button'); e.className = 'tag room'; e.onclick = () => this.onRoom?.(o.id); this.layer.append(e); const [a, b, c, d] = o.r; return { o, e, v: new THREE.Vector3((a + c) / 2, (o.f || 0) * FH + 3, b + (d - b) * .3), pr: 5 }; }); { const e = document.createElement('button'); e.className = 'tag room'; e.onclick = () => this.onVerandah?.(); this.layer.append(e); this.roomTags.push({ o: { id: 'ver', f: 0, ver: 1 }, e, v: new THREE.Vector3(site.cut ? 1.8 : 37.8, 3, site.cut ? 11.6 : 17.5), pr: 4 }); }
    this.buildDevices(); if (this.floor >= org.floors.length) this.go(0); else { lightFloor(this.floor); this.levels(); }
  }
  // A click area over the monitors of every desk that belongs to somebody.
  screens(staff) { for (const m of this.pcs) this.scene.remove(m); const g = this.pcGeo ||= new THREE.BoxGeometry(1.36, .46, .34), mat = this.pcMat ||= new THREE.MeshBasicMaterial({ visible: false }); this.pcs = staff.filter(s => seats[s.seat]?.mon).map(s => { const S = seats[s.seat], m = new THREE.Mesh(g, mat); m.position.set(S.mon.x - .31 * Math.cos(S.ry), (S.f || 0) * FH + 1.1, S.mon.z); m.rotation.y = S.ry; m.userData = { pc: s.id, f: S.f || 0 }; m.updateMatrixWorld(); this.scene.add(m); return m; }); }
  // Put a live picture on somebody's main monitor.
  onDesk(mesh, seat) { const S = seats[seat], m = S.mon; mesh.position.set(m.x + Math.sin(m.ry) * .022, (S.f || 0) * FH + m.y, m.z + Math.cos(m.ry) * .022); mesh.rotation.y = m.ry; }
  // The nearest desks get live screens while you are close. Returns the next one to redraw as {id, canvas, done}.
  nearScreens(staff, now) {
    const w = this.walk.on, p = w ? this.cam.position : this.ctl.target, far = w ? 0 : this.cam.position.distanceTo(p); if (now - (this.poolAt || 0) > 500) {
      this.poolAt = now; const l = far > 13 ? [] : staff.map(s => [s, seats[s.seat]]).filter(([s, S]) => S?.mon && (S.f || 0) === this.floor && s.id !== this.watching).map(([s, S]) => [s, Math.hypot(S.x - p.x, S.z - p.z)]).filter(q => q[1] < 8).sort((a, b) => a[1] - b[1]).slice(0, 6).map(q => q[0]), want = new Set(l.map(s => s.id));
      for (const q of this.pool) if (q.id && !want.has(q.id)) { q.id = null; q.mesh.visible = false; } for (const s of l) { let q = this.pool.find(q => q.id === s.id); if (!q) { q = this.pool.find(q => !q.id); if (!q) { const c = document.createElement('canvas'); c.width = 576; c.height = 330; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; q = { canvas: c, tex: t, mesh: new THREE.Mesh(new THREE.PlaneGeometry(.585, .335), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })) }; q.mesh.userData.noAO = true; this.scene.add(q.mesh); this.pool.push(q); } q.id = s.id; q.fresh = true; } this.onDesk(q.mesh, s.seat); } }
    const live = this.pool.filter(q => q.id); if (!live.length) return null; const q = live.find(q => q.fresh) || live[this.poolI = ((this.poolI || 0) + 1) % live.length]; return { id: q.id, canvas: q.canvas, done: () => { q.fresh = false; q.mesh.visible = true; q.tex.needsUpdate = true; } };
  }
  // Whose desk am I standing at? Also reports the lift.
  beside(staff) {
    const w = this.walk; let best = null, bs = 2.5; if (this.org.floors.length > 1 && Math.hypot(w.x - LIFT.x, w.z - LIFT.front) < 1.5) return 'lift';
    for (const s of staff) { const a = this.actors.get(s.id), S = seats[s.seat], here = a?.on && !a.ride && a.floor === w.f, p = here ? a.pos : S?.mon && (S.f || 0) === w.f ? S : null; if (!p) continue; const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz), v = d + (1 - (-Math.sin(w.yaw) * dx - Math.cos(w.yaw) * dz) / (d || 1)) * .9 + (here ? 0 : .3); if (d < 2.6 && v < bs) { bs = v; best = s.id; } } return best;
  }
  levels() { this.relight(); this.furnish(); (this.upper || []).forEach((g, i) => g.visible = i + 1 <= this.floor); this.tops(); this.showDevices(); }
  // The roof line stands on the highest floor that is shown.
  tops() { const top = this.outs ? (this.upper || []).length : this.floor; for (const c of crowns) c.g.visible = c.f === top; }
  // Look at another floor; floors above it are hidden so that you can see inside.
  go(f) { const dy = (f - this.floor) * FH; this.floor = f; lightFloor(f); this.levels(); this.follow = null; this.fly = null; this.cam.position.y += dy; this.ctl.target.y += dy; }

  /* smart devices: a marker for each, an AC unit in the ceiling and its cool air, and the reading next to it */
  buildDevices() {
    const D = this.sim?.dev; if (!D) return; const list = D.list(); if (this.devList === list) return; this.devList = list;
    D.live = { people: id => this.staged ? 0 : this.inRoom(id, true).filter(i => this.actors.get(i)?.who.kind !== 'robot').length, occupied: id => !this.staged && !!this.occ?.has(id), door: d => doors.some(q => this.doorOf(q) === d && q.k > .1), face: id => { const q = this.faces?.[id]; return q && !this.staged ? { ...q, now: this.skyT !== undefined && q.t > 0 } : null; }, vacuum: id => { const a = this.actors.get(id); return a?.on && (a.busy > 0 || a.goal) ? 'clean' : 'dock'; } };
    for (const l of Object.values(this.dev)) for (const g of l) { g.removeFromParent(); g.traverse(m => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); }); } for (const q of this.devTags) q.e.remove(); this.dev = {}; this.devTags = [];
    const white = this.devWhite ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35 }), grille = this.devGrille ||= new THREE.MeshStandardMaterial({ color: 0x8f989f, roughness: .5 }), m4 = new THREE.Matrix4(), mats = this.devMats ||= {};
    for (const [k, v] of Object.entries(SYSTEMS)) {
      const top = mats[k] ||= new THREE.MeshStandardMaterial({ color: v[2], roughness: .3, emissive: v[2], emissiveIntensity: .3 }), ink = mats[k + 'L'] ||= new THREE.LineBasicMaterial({ color: v[2], transparent: true, opacity: .45 }); this.dev[k] = [];
      for (let f = 0; f < this.org.floors.length; f++) {
        const l = list.filter(d => d.type === k && d.f === f), g = new THREE.Group(), y0 = f * FH, sets = k === 'vacuum' ? l.map(d => [d]) : l.length ? [l] : []; g.userData.f = f; g.visible = false;
        for (const q of sets) {
          const h = new THREE.Group(), mv = k === 'vacuum', ac = k === 'climate', a = new THREE.InstancedMesh(ac ? new THREE.BoxGeometry(.84, .09, .84) : new THREE.CylinderGeometry(.17, .17, .07, 28), white, q.length), b = new THREE.InstancedMesh(new THREE.CylinderGeometry(.11, .11, .02, 24), top, q.length), pts = [];
          q.forEach((d, i) => { const x = mv ? 0 : d.x, z = mv ? 0 : d.z, y = (mv ? 0 : y0) + d.y; a.setMatrixAt(i, m4.makeTranslation(x, y, z)); b.setMatrixAt(i, m4.makeTranslation(x, y + (ac ? .055 : .04), z)); pts.push(x, y, z, x, (mv ? 0 : y0) + .02, z); });
          a.userData.noAO = b.userData.noAO = true; a.userData.list = q; h.add(a, b); const ln = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), ink); ln.userData.noAO = true; h.add(ln);
          if (ac) { const s = new THREE.InstancedMesh(new THREE.BoxGeometry(.62, .02, .62), grille, q.length); q.forEach((d, i) => s.setMatrixAt(i, m4.makeTranslation(d.x, y0 + d.y - .05, d.z))); s.userData.noAO = true; const air = new THREE.InstancedMesh(new THREE.CylinderGeometry(.36, 1.15, 2.2, 28, 1, true), this.airMat ||= new THREE.MeshBasicMaterial({ color: 0x6db4ff, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }), q.length); air.count = 0; air.userData.noAO = true; air.frustumCulled = false; h.add(s, air); g.userData.air = air; g.userData.list = q; g.userData.line = ln; }
          if (mv) h.userData.who = q[0].who; g.add(h);
        }
        this.dev[k].push(g); this.scene.add(g);
      }
    }
    this.devAt = -9; this.showDevices();
  }
  doorOf(q) { if (q.dev === undefined || q.devOf !== this.devList) { q.devOf = this.devList; q.dev = this.devList?.find(d => d.type === 'door' && d.f === q.f && Math.hypot(d.x - q.x, d.z - q.z) < 1.1) || null; } return q.dev; }
  showDevices() {
    const alarm = this.sim?.dev.alarm, on = k => this.devOn.has(k) || (alarm && k === 'safety'); for (const k in this.dev) for (const g of this.dev[k]) g.visible = g.userData.f === this.floor && (on(k) || (k === 'climate' && this.walk.on)); for (const g of this.dev.climate || []) if (g.userData.line) { const w = !this.devOn.has('climate'); g.userData.line.visible = g.userData.air.visible = !w; }
    // Readings are written next to the markers while only a few systems are shown.
    const want = this.devOn.size && this.devOn.size < 3 ? (this.devList || []).filter(d => this.devOn.has(d.type) && d.f === this.floor) : []; for (const q of this.devTags) if (!want.includes(q.d)) q.e.remove(); this.devTags = want.map(d => this.devTags.find(q => q.d === d) || this.devTag(d)); this.devAt = -9;
  }
  devTag(d) { const e = document.createElement('button'), i = document.createElement('i'), b = document.createElement('span'); e.className = 'tag dvl'; i.style.background = SYSTEMS[d.type][2]; e.append(i, b); e.onclick = () => this.onDevice?.(d); this.layer.append(e); return { d, e, b, v: new THREE.Vector3(d.x, d.f * FH + d.y + .14, d.z), pr: 6 }; }
  // Once a second: which units blow cool air, and what every shown device says.
  deviceTick(now) {
    const D = this.sim?.dev; if (!D || !this.devList) return; if (D.alarm !== this.wasAlarm) { this.wasAlarm = D.alarm; this.showDevices(); } if (this.walk.on !== this.wasWalk) { this.wasWalk = this.walk.on; this.showDevices(); }
    for (const g of this.dev.vacuum[this.floor]?.children || []) g.visible = false; for (const g of this.dev.vacuum) for (const h of g.children) { const a = this.actors.get(h.userData.who); if (a && g.visible) { h.visible = a.on && a.floor === this.floor; h.position.copy(a.pos); } } for (const q of this.devTags) if (q.d.type === 'vacuum') { const a = this.actors.get(q.d.who); q.on = !!a?.on && a.floor === this.floor; if (a) q.v.copy(a.pos).setY(a.pos.y + 1.25); } else q.on = true;
    if (this.devMats) this.devMats.safety.emissiveIntensity = D.alarm ? 1.2 + Math.sin(now * 6) : .3; if (now - this.devAt < 1 && now >= this.devAt) return; this.devAt = now; const lang = this.lang?.() === 'bn' ? 1 : 0, g = this.dev.climate[this.floor], air = g?.userData.air;
    if (air) { const m = new THREE.Matrix4(); let n = 0; for (const d of g.userData.list) if (D.of(d.room)?.ac) air.setMatrixAt(n++, m.makeTranslation(d.x, d.f * FH + d.y - 1.16, d.z)); air.count = n; air.instanceMatrix.needsUpdate = true; }
    for (const q of this.devTags) { const r = D.reading(q.d), named = ['energy', 'network', 'display', 'solar'].includes(q.d.type) || (q.d.type === 'safety' && !q.d.id.startsWith('smoke')), s = (named ? q.d.name[lang] + ': ' : '') + (r.short || r.text)[lang]; if (q.s !== s) { q.s = s; q.b.textContent = s; q.e.title = q.d.name[lang]; q.tw = 0; } q.e.dataset.s = r.state; }
  }

  /* people */
  tag(a) { a.tag?.e.remove(); const e = document.createElement('button'); e.className = 'tag who ' + a.who.kind; e.onclick = () => this.onPerson?.(a.who.id); this.layer.append(e); a.tag = { e, v: new THREE.Vector3(), pr: 1 }; const i = document.createElement('i'), n = document.createElement('span'), p = a.who.photo && this.photo?.(a.who); if (p) { const g = document.createElement('img'); g.src = p; g.alt = ''; e.append(g); } n.textContent = a.who.name; e.append(i, n); a.dot = i; }
  async populate(staff, step) {
    const all = LOOKS.length + 2; let n = 0; const tick = v => { step?.(++n / all); return v; };
    const [m, f, ...l] = await Promise.all([loadClips('m').then(tick), loadClips('f').then(tick), ...LOOKS.map(k => loadLook(k).then(tick))]); this.clips = { m, f }; this.looks = Object.fromEntries(LOOKS.map((k, i) => [k, l[i]])); const people = staff.filter(s => s.look);
    for (const s of [...staff, this.boss]) this.join(s);
    // people passing by on the pavement
    this.walkers = [0, 3, 5, 9].map((k, i) => { const p = people[k % people.length], a = new Actor({ id: 'p' + i, kind: 'human', name: '', look: p.look, quiet: 1 }, this.looks[p.look], this.clips[sex(p.look)]); this.scene.add(a.group); a.on = true; a.group.visible = !site.studio; a.pos.set(-30 + i * 24, 0, i % 2 ? 45.2 : 30.4); a.dir = i % 3 ? 1 : -1; return a; });
    for (const [k, s] of Object.entries(seats)) if (s.plate) { const c = plateMesh(); c.position.set(s.plate[0], .742, s.plate[1]); c.visible = false; this.scene.add(c); this.plates[k] = c; }
    this.orders = []; this.dirt = []; this.dirtMat = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: .55, transparent: true, opacity: .82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  join(s) { const a = new Actor(s, s.look ? this.looks[s.look] : null, s.look ? this.clips[sex(s.look)] : null); this.actors.set(s.id, a); this.scene.add(a.group); this.tag(a); this.wear(a); a.act = 'off'; a.lookId = shape(s); a.look0 = s.look; a.photo = s.photo; return a; }
  leave(id) { const a = this.actors.get(id); if (!a) return; if (this.lead?.a === a) { this.lead = null; this.onLead?.(); } if (this.greet?.a === a) this.bye(); this.scene.remove(a.group); a.tag.e.remove(); if (a.av) { a.faceKey = '-'; dress(a.av, this.looks[a.look0], null); } this.actors.delete(id); this.orders = this.orders.filter(q => (q.who || q) !== id); if (this.star?.a === a) this.starEnd(true); if (this.follow === a) this.follow = null; if (this.sel === a) this.sel = null; }
  // Put the person's own photo on the face of the 3D figure, or take it off again.
  async wear(a) {
    const s = a.who, src = a.av && s.face3d !== false && this.photo?.(s), key = src ? `${src.length}${src.slice(-48)}${JSON.stringify(s.fit || 0)}` : ''; if ((a.faceKey || '') === key) return; a.faceKey = key; const look = this.looks[s.look]; if (!key) return dress(a.av, look, null);
    try { const im = await picture(src); if (a.faceKey === key) dress(a.av, look, faceMap(this.r, look, im, s.fit)); } catch (e) { console.warn('photo on face', e?.message); if (a.faceKey === key) { a.faceKey = ''; dress(a.av, look, null); } }
  }
  // Build the office in another look. Rooms, people and records stay; what stood on the old furniture is put up again by layout, settle and life.
  remodel(id) {
    this.calm(); this.leadEnd?.(true); this.bye?.(); buildOffice(this.scene, id); this.slab.scale.x = (site.x1 - site.x0 + .7) / (W + .7); this.model = look.id; this.layer.classList.toggle('pale', !!site.studio); this.world.show(!!site.studio); for (const a of this.walkers || []) a.group.visible = !site.studio; this.key = null; this.field.reset(); for (const c of Object.values(this.cups)) this.scene.remove(c); this.cups = {}; for (const k in this.plates) { this.plates[k]?.removeFromParent?.(); } this.plates = {};
    for (const [, q] of this.black || []) { q.removeFromParent(); q.geometry.dispose(); } this.black = null; this.devList = null; this.faces = {}; for (const c of this.rchairs || []) { const s = seats[c.n]; if (s) { c.g.position.set(s.x, 0, s.z); c.g.rotation.y = s.ry; } }
  }
  moved() { for (const o of outer) if (o.s != null) o.s = Math.round(o.s); if (this.sim) { const st = this.staged; this.settle(this.sim); if (st && !this.staged) this.stage(true); this.screens(this.org.staff); } const w = this.walk; if (w.on && !open(w.x, w.z, w.f)) w.into(ROOMS.find(o => (o.f || 0) === w.f && w.x >= o.r[0] && w.x <= o.r[2] && w.z >= o.r[1] && w.z <= o.r[3]) || ROOMS.find(o => (o.f || 0) === w.f)); this.outs = null; this.levels(); this.r.shadowMap.needsUpdate = true; }
  lightReady() { return !!this.field.done.get(this.floor)?.id?.endsWith(this.lightKey()); }
  lightKey() { return this.model + this.key + (this.org?.depts.some(d => d.slot === 'lounge') ? 'd' : ''); }
  // The setup changed: rebuild rooms if needed, then add, remove or reseat people.
  sync(org) {
    const anew = !!org.model && lookOf(org.model).id !== this.model; if (anew) this.remodel(org.model); this.layout(org); if (anew) queueMicrotask(() => this.moved()); this.boss = org.boss; { const b = this.boss, a = this.actors.get('ceo'); if (a && a.lookId !== shape(b)) { this.bye(); const act = a.act; this.leave('ceo'); const n = this.join(b); n.act = act; if (act !== 'off') n.place(this.target(b, act)); } else if (a) { if (a.tag.e.textContent !== b.name || a.photo !== b.photo) { a.photo = b.photo; this.tag(a); } this.wear(a); } } const ids = new Set(org.staff.map(s => s.id)); for (const [id, a] of [...this.actors]) if (id !== 'ceo' && !a.who.guest && !ids.has(id)) this.leave(id);
    this.screens(org.staff); for (const s of org.staff) { let a = this.actors.get(s.id); if (a && a.lookId !== shape(s)) { const on = a.on, act = a.act; this.leave(s.id); a = this.join(s); a.act = act; if (on && act !== 'off') a.place(this.target(s, act)); continue; } if (!a) { this.join(s); continue; } const tag = a.who !== s || a.tag.e.textContent !== s.name || a.photo !== s.photo; a.who = s; a.photo = s.photo; if (tag) this.tag(a); this.wear(a);
      if (!a.on || a.act === 'off' || a.coming || (s.svc && a.job)) continue; const to = this.target(s, a.act); if (a.seat !== to || (a.seat && !seats[a.seat])) { if (a.floor || !seats[a.seat] || a.ride) a.place(to); else if (!a.walk || a.walk.seat !== to) a.go(to); } }
  }
  // Small face pictures for the panels, taken from the real avatars.
  portraits(staff) { return this.shoot([...LOOKS.map(k => [k, { id: k, kind: 'human', name: '', look: k }]), ...staff.filter(s => !s.look).map(s => [s.id, s])]); }
  // One figure with a photo on its face, for the fitting preview.
  preview(look, img, fit) { return this.shoot([['x', { id: 'x', kind: 'human', name: '', look }]], a => dress(a.av, this.looks[look], faceMap(this.r, this.looks[look], img, fit)), 200, -.12).x; }
  shoot(l, dressUp, S = 112, turn = -.3) {
    const r = this.r, out = {}, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(13, 1, .1, 10), buf = new Uint8Array(S * S * 4), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); rt.texture.colorSpace = THREE.SRGBColorSpace; sc.background = new THREE.Color(0x4a6076); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.2)); const L = new THREE.DirectionalLight(0xfff0dd, 2.4); L.position.set(-1, 2, 3); sc.add(L);
    const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    for (const [key, who] of l) { const a = new Actor(who, who.look ? this.looks[who.look] : null, who.look ? this.clips[sex(who.look)] : null), g = a.group; dressUp?.(a); sc.add(g); g.visible = a.on = true; g.rotation.y = turn; a.update(.001, 1); const y = a.cart ? (who.body === 'clean' ? .25 : 1.05) : 1.58, z = a.cart ? 3.2 : 1.55; cam.position.set(0, y + .03, z); cam.lookAt(0, y, 0); r.setRenderTarget(rt); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, S, S, buf); const im = x.createImageData(S, S); for (let j = 0; j < S; j++) im.data.set(buf.subarray((S - 1 - j) * S * 4, (S - j) * S * 4), j * S * 4); x.putImageData(im, 0, 0); out[key] = c.toDataURL('image/jpeg', .85); sc.remove(g); if (a.av?.own) dress(a.av, this.looks[who.look], null); }
    r.setRenderTarget(null); r.shadowMap.autoUpdate = sh; rt.dispose(); return out;
  }

  /* where each activity happens */
  target(s, act) {
    if (act === 'meet' && s.svc !== 'note') { const m = this.sim.meets.find(q => this.min >= q[0] - 1 && this.min < q[1] + 1 && q[2].includes(s.id))?.[3], n = m && this.sim.hr.seat(m, s.id); return seats[n] ? n : s.seat; }
    if (s.svc === 'note') { const m = act === 'meet' && this.sim.meets.find(q => this.min >= q[0] - 1 && this.min < q[1] + 1)?.[3], n = m && m.room !== 'meet' ? m.room + '-note' : 'note'; return seats[n] ? n : 'note'; }
   
    if (act === 'break') { const l = this.lunch ||= {}; if (l[s.id] == null) { const used = new Set(Object.values(l)); let k = 0; while (used.has(k)) k++; l[s.id] = k; } const k = l[s.id], out = this.wx?.rain > .2 ? [] : [0, 1, 2, 3, 4, 5].map(i => 'ver' + i), l2 = []; for (let i = 0, c = 0; c < 16; i++) l2.push(i % 3 === 1 && out.length ? out.shift() : 'cafe' + c++); l2.push('sofa0', 'sofa1', 'sofa2', 'sofa3', 'lib0', 'lib1'); return l2.filter(q => seats[q])[k] || s.seat; }
    if (s.svc === 'host' && act === 'work') return this.sim.staff.find(p => p.svc === 'desk' && !['work', 'meet'].includes(this.sim.act[p.id]) && this.min >= this.org.open - 5 && this.min < this.org.close + 20 && seats[p.seat])?.seat || s.seat;
    if (act === 'idle') return s.dock; return s.seat;
  }
  bossAct(min) { const o = this.org; return this.sim?.closed || min < o.open + 2 || min >= Math.max(o.close + 28, ...this.sim.meets.filter(m => m[2].includes('ceo')).map(m => m[1])) ? 'off' : this.sim.meets.some(m => min >= m[0] && min < m[1] && m[2].includes('ceo')) ? 'meet' : 'work'; }
  // After hours the tour shows a sample morning: everybody at the desk, one team in the meeting room. Only the picture; nothing of it is counted or saved.
  stage(on) {
    this.staged = on; this.coverT = 0; for (const a of this.actors.values()) a.out2 = false; if (!on) { this.sample = false; this.settle(this.sim); return; } this.endTalks(); for (const [id, a] of [...this.actors]) if (a.who.guest) this.leave(id); const S = this.sim, free = Object.keys(seats).filter(k => seats[k].room === 'meet' && k !== 'note').sort((a, b) => (b === 'present') - (a === 'present'));
    for (const s of [...S.staff, this.boss]) { const a = this.actors.get(s.id); if (!a) continue; const meet = s.svc === 'note' || s.kind === 'human' && !s.svc && s.id !== 'ceo' && ROOMS.find(o => o.id === 'dev')?.dept === s.dept && S.staff.filter(q => q.dept === s.dept).indexOf(s) % 3 !== 2 && free.length > 2; Object.assign(a, { act: meet ? 'meet' : 'work', job: null, look: null, eating: false, visit: null, wait: 0, coming: null, after: null, goal: null }); a.carry(0); const k = s.svc === 'note' ? 'note' : meet ? free.shift() : s.seat; const n = s.svc === 'clean' ? s.dock : k; if (seats[n]) a.place(n); }
    // a few are at the coffee shop, on the verandah and in the lounge
    const spots = ['ver0', 'cafe1', 'ver1', 'cafe4', 'sofa1', 'rail0'], sit = [...this.actors.values()].filter(a => a.on && a.who.kind !== 'robot' && !a.who.svc && a.act === 'work' && a.who.id !== 'ceo' && !a.floor); sit.filter((_, i) => i % 3 === 1).slice(0, spots.length).forEach((a, i) => { a.place(spots[i]); a.out2 = true; this.later(a, 20 + i * 9, () => a.go(a.who.seat, () => { a.out2 = false; })); });
  }
  // While the sample day is on show, somebody gets up now and then: to the coffee shop, to the verandah, to a colleague, and back.
  stageLife(dt) {
    for (const a of this.actors.values()) if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) { const f = a.then; a.then = null; f?.(); } }
    if (this.tour || (this.roam = (this.roam ?? 1) - dt) > 0) return; this.roam = 3 + Math.random() * 3; const l = [...this.actors.values()].filter(a => a.on && !a.lead && !a.walk && !a.hold && !a.out2 && !a.cart && a.act === 'work' && !a.who.svc && a.who.kind !== 'robot' && a.who.id !== 'ceo' && a.seat === a.who.seat && this.lead?.a !== a); if (l.length < 4 || [...this.actors.values()].filter(a => a.out2).length > 6) return;
    const a = l[Math.floor(Math.random() * l.length)], used = new Set([...this.actors.values()].flatMap(q => [q.seat, q.walk?.seat])), free = ['ver0', 'ver1', 'ver2', 'ver3', 'rail0', 'rail1', 'cafe1', 'cafe4', 'cafe6', 'cafe9', 'cafe13', 'sofa0', 'sofa1', 'sofa3'].filter(k => seats[k] && !used.has(k)), to = free[Math.floor(Math.random() * free.length)]; if (!to) return;
    a.out2 = true; a.go(to, () => this.later(a, 14 + Math.random() * 26, () => { if (!this.staged) { a.out2 = false; return; } a.go(a.who.seat, () => { a.out2 = false; }); }));
  }
  // Put everyone where they should be at once (page load, new day).
  settle(sim) {
    this.leadEnd(true); this.drilling = null; this.kiosk = null; this.world.lot.first = true; this.facT = 0;
    for (const [id, a] of [...this.actors]) if (a.who.guest) this.leave(id);
    this.sim = sim; this.buildDevices(); this.min = sim.min; this.orders = []; this.lunch = {}; for (const d of this.dirt) this.scene.remove(d.m); this.dirt = []; this.nextDirt = sim.min + .7; this.nextVisit = 12; this.teaDone = sim.min > this.org.open + 460; this.endTalks(); this.greet = null; for (const a of this.actors.values()) { a.hold = false; a.shake = 0; } for (const c of Object.values(this.cups)) c.until = 0; this.queueTea(true);
    for (const s of [...sim.staff, this.boss]) { const a = this.actors.get(s.id), act = s.id === 'ceo' ? this.bossAct(sim.min) : sim.act[s.id] || 'off'; if (!a) continue; a.act = act; a.job = null; a.look = null; a.eating = false; a.visit = null; a.busy = 0; a.wait = 0; a.coming = a.after = null; a.goal = null; a.carry(0); if (act === 'off') { a.hide(); if (s.kind === 'robot') a.place(s.dock); } else { a.place(this.target(s, act)); a.eating = act === 'break'; const t0 = s.id === 'ceo' ? this.org.open + 2 : sim.day.att[s.id]?.in; if (s.kind === 'human' && !s.svc && sim.min - t0 > 14 && sim.min - t0 < 90) this.serve(s.seat); } }
    if (this.staged) this.stage(true);
  }
  cup(seat) { const s = seats[seat]; if (!s?.cup) return null; if (!this.cups[seat]) { const c = cupMesh(); c.position.set(s.cup[0], (s.f || 0) * FH + .755, s.cup[1]); c.visible = false; this.scene.add(c); this.cups[seat] = c; } return this.cups[seat]; }
  seat(name) { return seats[name]; }
  serve(seat) { const c = this.cup(seat); if (c) { c.until = this.min + 75; } }
  // Walk to the card reader, hold the card to it, then carry on.
  punch(a, way, then) { a.go({ x: PUNCH.x + (a.o % .3), z: PUNCH.z }, () => { a.face(PUNCH.rx, PUNCH.z); a.tap = 1.3; this.later(a, 1.2, () => { this.sim.punch(a.who.id, way); then(); }); }); }
  arrive(s, a) { a.coming = true; a.job = null; a.street(a.o % 1 > .5 ? 1 : -1); this.punch(a, 'in', () => { a.coming = false; a.act = this.sim.act[s.id] || 'work'; if (a.act === 'off') a.act = 'work'; a.go(this.target(s, a.act), () => { if (!s.svc && a.act === 'work') this.orders.push(s.id); if (a.act === 'break') a.eating = true; }); }); }
  exit(a) { const side = a.o % 1 > .5 ? 1 : -1; a.go({ x: side < 0 ? -9 : 45, z: 29.8 }, () => { if (a.act === 'off') a.hide(); }); }
  // Evacuation drill: everybody walks out to the assembly point and goes back to where they belong when it ends.
  evac(dt) {
    const F = this.sim.fac, d = F.drill, on = d && !d.end && this.drilling !== d; if (on) {
      this.drilling = d; this.endTalks(); this.bye(); let n = 0; for (const a of this.actors.values()) { if (!a.on || a.coming || a.lead || a.who.kind === 'robot' || a.act === 'off') continue; const k = n++, p = { x: 26.6 + k % 10 * .82, z: 29.1 + Math.floor(k / 10) * .85, exact: 1, f: 0 }; a.hold = false; a.job = null; a.wait = 0; a.then = null; a.eating = false; a.coming = false; a.carry(0); a.visit = 5; const id = a.who.id; a.go(p, () => { if (a.visit !== 5) return; a.pose = 'stand'; a.face(p.x, 20); F.arrived(id); }); } d.list = d.list.filter(i => this.actors.get(i)?.visit === 5); }
    if (!this.drilling) return false; if (!this.drilling.end) { this.drilling.t += dt; const D = this.drilling, l = D.list.filter(i => D.in[i] != null || this.actors.get(i)?.visit === 5); if (l.length < D.list.length) D.list = l; return true; }
    this.drilling = null; for (const a of this.actors.values()) if (a.visit === 5) { a.visit = null; a.look = null; if (a.who.guest) { a.visit = 3; a.step = null; } else a.go(this.target(a.who, a.act), a.act === 'break' ? () => { a.eating = true; } : null); } this.queueTea(true); return true;
  }
  move(s, act, was) {
    if (this.staged) return;
    if (this.actors.get(s.id)?.lead || this.actors.get(s.id)?.visit === 7) { this.actors.get(s.id).act = act; return; } if (act !== 'off' && this.actors.get(s.id)?.visit === 5) { this.actors.get(s.id).act = act; return; }
    const a = this.actors.get(s.id); if (!a) return; if (a.coming) return; if (this.greet?.a === a) this.bye(); a.act = act; a.eating = false; a.visit = null; a.look = null;
    if (s.svc && a.job && act !== 'off') { a.after = () => a.go(this.target(s, a.act)); return; } a.job = null; a.wait = 0; a.carry(0);
    if (act === 'off') { if (s.kind === 'robot') a.go(s.dock); else if (s.id === 'ceo') this.exit(a); else this.punch(a, 'out', () => this.exit(a)); return; }
    if (was === 'off' && s.kind === 'human' && !a.on) { if (s.id !== 'ceo') return this.arrive(s, a); a.street(1); a.go(this.target(s, act), () => { if (a.act === 'work') this.orders.push('ceo'); }); return; }
    a.go(this.target(s, act), act === 'break' ? () => { a.eating = true; } : null);
  }
  later(a, sec, fn) { a.wait = sec; a.then = fn; }

  // Tea ordered from a room comes before the usual round. Orders that were not carried out yet are taken up again after a reload.
  queueTea(all) { const l = this.sim.tea.waiting.filter(q => all || q.s === 'wait').map(q => ({ who: q.who, oid: q.oid })); this.orders = [...l, ...this.orders.filter(q => typeof q === 'string')]; }
  // Where somebody can be handed a cup: the place they sit at now, or their own desk.
  spot(a) { const n = a.seat && !a.walk && seats[a.seat]?.ax != null ? a.seat : a.who.seat; return seats[n] ? n : null; }
  handTea(a, q, next, again) {
    const t = this.actors.get(q.who), n = t && this.spot(t), s = seats[n], out = !t || !t.on || t.act === 'off' || !s; if (out) { this.sim.tea.mark(q.oid, q.who, 'no'); return next(); }
    a.go({ x: s.ax, z: s.az, f: s.f }, () => { if (this.spot(t) !== n && t.on && !again) return this.handTea(a, q, next, true); a.face(...(s.cup || [s.x, s.z])); this.later(a, 1.3, () => { a.carry(Math.max(0, a.load - 1)); this.serve(n); if (!t.walk) t.hail = isSitting(t.pose) ? 0 : 1; this.sim.tea.mark(q.oid, q.who, 'ok', a.id || a.who.id); this.sim.count('served'); this.later(a, .7, next); }); });
  }
  /* service: tea and breakfast on a tray, four at a time */
  servers(dt) {
    for (const { id } of this.sim.staff.filter(s => s.svc === 'serve')) {
      const a = this.actors.get(id); if (!a || a.lead || a.visit || a.wait > 0) continue;
      if (a.act !== 'work' || a.job || a.walk || !this.orders.length) continue;
      a.job = this.orders.splice(0, 4); for (const q of a.job) if (q.oid) this.sim.tea.mark(q.oid, q.who, 'way'); const home = a.who.seat, next = () => {
        const who = a.job?.shift(); a.to = who?.who || who || null; if (!who) { a.job = null; a.carry(0); a.look = null; if (a.after) { const f = a.after; a.after = null; f(); } else a.go(home); return; }
        if (who.oid) return this.handTea(a, who, next); const t = this.actors.get(who), s = t && seats[t.who.seat], c = t && this.cup(t.who.seat); if (!c || t.act === 'off') return next();
        a.go({ x: s.ax, z: s.az, f: s.f }, () => { a.face(s.cup[0], s.cup[1]); this.later(a, 1.3, () => { a.carry(Math.max(0, a.load - 1)); this.serve(t.who.seat); this.sim.count('served'); this.later(a, .7, next); }); }); };
      a.go(home, () => this.later(a, 2.2, () => { a.carry(a.job?.length || 0); next(); }));
    }
  }
  // While a meeting is on, the big screen in the meeting room shows what the note taker writes.
  noteScreen(dt) {
    if ((this.noteT = (this.noteT || 0) - dt) > 0) return; this.noteT = .8; const s = this.sim, m = s.meets.find(q => q[3].room === 'meet' && this.min >= q[0] && this.min < q[1])?.[3], b = this.lang?.() === 'bn'; for (const p of s.staff) if (p.svc === 'note') { const a = this.actors.get(p.id); if (a) a.writing = a.act === 'meet'; }
    const T = this.mood?.notes; if (T ? !T.length : !m || this.mood) { if (this.noteM) this.noteM.visible = false; this.noteK = null; return; }
    if (!this.noteM) { const c = document.createElement('canvas'); c.width = 1360; c.height = 710; const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; this.noteM = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 1.42), new THREE.MeshBasicMaterial({ map: x, toneMapped: false })); this.noteM.userData.noAO = true; this.scene.add(this.noteM); } { const q = this.black?.find(([k]) => k === 'show:meet-screen')?.[1]; if (q) { q.parent.updateWorldMatrix(true, false); q.getWorldPosition(this.noteM.position); this.noteM.rotation.copy(q.rotation); this.noteM.position.z += Math.cos(q.rotation.y) * (this.model === 'exec' ? .16 : .04); } else { const [x, z] = put('meet', 28.1, .1); this.noteM.position.set(x, 1.9, z); } }
    this.noteM.visible = true; const l = T || s.notes.live(m.id), k = (T ? T.map(q => q.en).join() : m.id + l.length) + b; if (this.noteK === k) return; this.noteK = k; const c = this.noteM.material.map.image, x = c.getContext('2d'), F = '"Anek Latin",Arial,sans-serif'; x.fillStyle = '#10212f'; x.fillRect(0, 0, 1360, 710); x.fillStyle = '#17324a'; x.fillRect(0, 0, 1360, 104); x.fillStyle = '#ff5a4f'; x.beginPath(); x.arc(58, 52, 13, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = `700 46px ${F}`; x.fillText(T ? this.mood.title : s.notes.title(m, b), 90, 54, 860); x.font = `600 34px ${F}`; x.fillStyle = '#9fd0ff'; x.textAlign = 'right'; x.fillText(b ? 'নোটা নোট নিচ্ছে' : 'Nota is taking notes', 1320, 54); x.textAlign = 'left';
    const rows = []; for (const q of l) { const who = q.w === 'note' ? '' : T ? q.w : s.notes.name(q.w); x.font = `500 33px ${F}`; let line = '', first = true; for (const w of (b ? q.bn : q.en).split(' ')) { if (x.measureText(line + ' ' + w).width > (first && who ? 900 : 900) && line) { rows.push([first ? who : '', line]); first = false; line = w; } else line = line ? line + ' ' + w : w; } rows.push([first ? who : '', line]); } rows.slice(-11).forEach(([w, t], i) => { const y = 146 + i * 51; x.font = `700 33px ${F}`; x.fillStyle = '#7fe0d0'; x.fillText(w, 44, y, 330); x.font = `500 33px ${F}`; x.fillStyle = '#eaf2f8'; x.fillText(t, 400, y, 920); }); this.noteM.material.map.needsUpdate = true;
  }
  /* cleaning: the vacuums go wherever the floor gets dirty */
  spill(x, z, f = 0) { const n = 26, sh = new THREE.Shape(), r0 = .2 + Math.random() * .16; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = r0 * (.75 + .3 * Math.sin(a * 3 + x * 9) * Math.cos(a * 2 + z * 5)); i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(q, 0); } const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), this.dirtMat); m.rotation.x = -Math.PI / 2; m.position.set(x, f * FH + .022, z); m.receiveShadow = true; m.userData.noAO = true; this.scene.add(m); this.dirt.push({ m, f }); }
  cleaning(dt) {
    const o = this.org, m = this.min, c = m > o.hours.lunch + 40 && m < o.hours.lunch + 120; if (!this.sim.closed && m > o.open - 12 && m < o.close + 38 && m > this.nextDirt && this.dirt.length < 5) { this.nextDirt = m + (c ? 2 : 6) + Math.random() * 5; const f = !c && Math.random() < .4 ? Math.floor(Math.random() * o.floors.length) : 0; for (let k = 0; k < 60; k++) { const x = c ? 11.8 + Math.random() * 6 : 2 + Math.random() * 32, z = c ? 5.6 + Math.random() * 6 : 2 + Math.random() * 20; if (isFree(x, z, f)) { this.spill(x, z, f); break; } } }
    for (const s of this.sim.staff) if (s.svc === 'clean') { const a = this.actors.get(s.id); if (a) this.sweep(a, s, dt); }
  }
  sweep(a, s, dt) {
    if (a.lead || a.visit) return;
    if (a.busy > 0) { a.busy -= dt; a.group.rotation.y += dt * 2.6; const d = a.goal; if (d) d.m.scale.setScalar(Math.max(.01, Math.min(1, a.busy / 3))); if (a.busy <= 0) { this.scene.remove(d.m); d.m.geometry.dispose(); this.dirt = this.dirt.filter(q => q !== d); a.goal = null; a.job = null; this.sim.count('cleaned'); } return; }
    if (a.goal && !this.dirt.includes(a.goal)) { a.goal = null; a.job = null; } if (a.act !== 'work' || a.job) return; const home = s.dock || s.seat, taken = new Set([...this.actors.values()].map(q => q.goal)), d = this.sim.dev.get('vac:' + s.id, 'auto') === 'dock' ? null : this.dirt.filter(q => !taken.has(q)).sort((p, q) => (q.f === a.floor) - (p.f === a.floor) || Math.hypot(p.m.position.x - a.pos.x, p.m.position.z - a.pos.z) - Math.hypot(q.m.position.x - a.pos.x, q.m.position.z - a.pos.z))[0];
    if (d) { a.job = d; a.goal = d; a.go({ x: d.m.position.x, z: d.m.position.z, exact: 1, f: d.f }, () => { a.busy = 3.4; }); } else if (!a.walk && a.seat !== home) a.go(home);
  }
  // During the sample day: the vacuum drives to the room and the tea is brought. Only the picture, nothing is counted.
  sampleClean(id) { const l = this.sim.staff.filter(s => s.svc === 'clean').map(s => this.actors.get(s.id)).filter(a => a?.on && !a.job); l.forEach(a => { const p = this.standIn(id), q = this.standIn(id); if (!p) return; a.job = {}; const spin = fn => { a.busy = 1; this.later(a, 3.4, () => { a.busy = 0; fn(); }); }; a.go(p, () => spin(() => a.go(q, () => spin(() => { a.job = null; a.go(a.who.dock || a.who.seat); })))); }); return l.length > 0; }
  sampleTea(ids) { const a = this.sim.staff.filter(s => s.svc === 'serve').map(s => this.actors.get(s.id)).find(a => a?.on && !a.job); if (!a) return null; const l = ids.slice(0, 4); a.job = l; const next = () => { const t = this.actors.get(l.shift()), n = t?.on && this.spot(t), s = seats[n]; if (!s) { if (l.length) return next(); a.job = null; a.carry(0); return a.go(a.who.seat); } a.go({ x: s.ax, z: s.az, f: s.f }, () => { a.face(...(s.cup || [s.x, s.z])); this.later(a, 1.3, () => { a.carry(Math.max(0, a.load - 1)); this.serve(n); if (!t.walk) t.hail = 1; this.later(a, .7, next); }); }); }; a.go(a.who.seat, () => this.later(a, 2, () => { a.carry(l.length); next(); })); return a.who.id; }
  // The owner sends the vacuums to a room: a few spots all over it. False when no vacuum can come now.
  vacuumRoom(id) {
    if (this.staged) return this.sampleClean(id);
    const o = ROOMS.find(r => r.id === id), f = o.f || 0, V = this.sim.staff.filter(s => s.svc === 'clean' && this.actors.get(s.id)?.act === 'work'); if (V.length && V.every(s => this.sim.dev.get('vac:' + s.id, 'auto') === 'dock')) this.sim.dev.set('vac:' + V[0].id, 'auto'); if (!this.sim.staff.some(s => s.svc === 'clean' && this.actors.get(s.id)?.act === 'work' && this.sim.dev.get('vac:' + s.id, 'auto') !== 'dock')) return false;
    let n = 0; for (let k = 0; k < 90 && n < 4; k++) { const x = o.r[0] + .8 + Math.random() * (o.r[2] - o.r[0] - 1.6), z = o.r[1] + .8 + Math.random() * (o.r[3] - o.r[1] - 1.6); if (isFree(x, z, f) && !this.dirt.some(d => d.ask === id && Math.hypot(d.m.position.x - x, d.m.position.z - z) < 1.2)) { this.spill(x, z, f); this.dirt[this.dirt.length - 1].ask = id; n++; } } return n > 0;
  }
  // People get up to chat or walk around exactly when the activity log says so: at a colleague's desk, in an open spot, or by the window.
  visits(dt) {
    if ((this.nextVisit -= dt) > 0) return; this.nextVisit = 1.2; const L = this.sim.life, seen = this.lifeSeen ||= new Map(), min = this.sim.min, free = a => a && a.on && a.act === 'work' && a.seat === a.who.seat && !a.walk && !a.hold && !a.visit && !(a.wait > 0) && a !== this.follow && a.who.id !== this.near && this.greet?.a !== a && !this.talks.some(g => g.l.includes(a));
    for (const a of this.actors.values()) if (a.slack && L.doing(a.who.id)?.k !== 'idle') { a.slack = false; if (a.seat === a.who.seat && !a.walk && a.pose === 'chair') a.pose = seats[a.seat]?.pose || a.pose; }
    for (const e of L.now) {
      const k = e.k + e.a + e.who[0]; if (seen.get(k) > 0 || e.z - min < .7) continue; const l = e.who.map(id => this.actors.get(id)); if (!l.every(free)) continue; seen.set(k, 1); if (seen.size > 400) seen.clear();
      if (e.k === 'idle') { const a = l[0]; if (a.pose === 'type') { a.slack = true; a.pose = 'chair'; } } else if (e.k === 'walk') this.wander(l[0], e.z); else if (hashed(k) && l.length === 2 && l[0].floor === l[1].floor) { const [a, b] = l, S = seats[b.who.seat]; a.visit = 1; a.go({ x: S.ax, z: S.az, f: S.f }, () => { if (!a.visit) return; if (b.act !== 'work' || !b.seat) return this.home2(a); a.pose = 'talk'; a.face(b.pos.x, b.pos.z); this.chat([a, b], pickOf(TALKS), e.z); }); } else this.gather(l, e.z);
    }
  }
  // People who are called walk to a room, wait there a little and go back to work. Gives those who can come.
  summon(ids, room) {
    const o = ROOMS.find(r => r.id === room), f = o.f || 0, [x0, z0, x1, z1] = o.r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, at = [], ok = []; for (const id of ids) { const a = this.actors.get(id); if (!a?.on || !(this.ready(id) || this.freeCart(id))) continue; let p = null; for (let k = 0; k < 160 && !p; k++) { const r = .8 + k * .025, w = Math.random() * 6.283, x = cx + Math.sin(w) * r, z = cz + Math.cos(w) * r; if (x > x0 + .5 && x < x1 - .5 && z > z0 + .5 && z < z1 - .5 && isFree(x, z, f) && !at.some(q => Math.hypot(q[0] - x, q[1] - z) < .75)) p = [x, z]; } if (!p) continue; at.push(p); ok.push(id); this.bye(); a.hold = false; a.eating = false; if (a.act === 'meet') a.backTo ||= a.seat; a.visit = 2; a.calledTo = room; a.slack = false; const v = a.visit; a.go({ x: p[0], z: p[1], exact: 1, f }, () => { if (a.visit !== v) return; a.pose = 'stand'; const c = this.actors.get('ceo'); room === 'ceo' && c?.on ? a.face(c.pos.x, c.pos.z) : a.face(cx, cz); this.later(a, 75, () => { if (a.visit === v) this.home2(a); }); }); } return ok;
  }
  // A walk through the corridor and to the window, until its time is over.
  wander(a, until) {
    a.visit = 1; const step = () => { if (!a.visit) return; if (this.sim.min >= until - .4 || a.act !== 'work') return this.home2(a); const f = a.floor; let p = null; for (let k = 0; k < 60 && !p; k++) { const x = f ? site.x0 + 2 + Math.random() * (site.x1 - site.x0 - 4) : (site.cut ? 10 : 10.5) + Math.random() * 17, z = f ? 3 + Math.random() * 17 : (site.cut ? 7 : 3) + Math.random() * 9.5; if (isFree(x, z, f) && Math.hypot(a.pos.x - x, a.pos.z - z) > 3) p = { x, z, exact: 1, f }; } if (!p) return this.home2(a); a.go(p, () => { if (a.visit) this.later(a, 3 + Math.random() * 6, step); }); }; step();
  }
  home2(a) { if (!a.visit) return; const b = a.backTo; a.visit = null; a.look = null; a.backTo = null; const n = this.staged && b ? b : a.act === 'meet' || a.act === 'break' ? this.target(a.who, a.act) : a.who.seat; a.go(n, () => { if (a.act === 'break') a.eating = true; }); }
  // A few people meet in a free spot and stand in a circle.
  gather(l, until) {
    const f = l[0].floor, n = l.length, R = n > 2 ? .68 : .55, a0 = Math.random() * 6; let c = null; for (let k = 0; k < 80 && !c; k++) { const x = f ? site.x0 + 2 + Math.random() * (site.x1 - site.x0 - 4) : (site.cut ? 10 : 10.5) + Math.random() * 17, z = f ? 3 + Math.random() * 17 : (site.cut ? 7 : 3) + Math.random() * 9.5; if (isFree(x, z, f) && l.every((_, i) => isFree(x + Math.sin(a0 + i / n * 6.283) * R, z + Math.cos(a0 + i / n * 6.283) * R, f)) && !doors.some(q => q.f === f && Math.hypot(q.x - x, q.z - z) < 1.8) && Math.hypot(LIFT.x - x, LIFT.front - z) > 1.8 && !this.talks.some(g => Math.hypot(g.l[0].pos.x - x, g.l[0].pos.z - z) < 2)) c = [x, z]; }
    if (!c) return l.forEach(a => this.wander(a, until)); let here = 0; l.forEach((a, i) => { a.visit = 1; a.go({ x: c[0] + Math.sin(a0 + i / n * 6.283) * R, z: c[1] + Math.cos(a0 + i / n * 6.283) * R, exact: 1, f }, () => { if (!a.visit) return; a.face(...c); if (++here === n) { const L = l.filter(q => q.visit); if (L.length === n) this.chat(l, pickOf(n > 2 ? GROUP : TALKS), until); else L.forEach(q => this.home2(q)); } else this.later(a, 45, () => { if (!this.talks.some(g => g.l.includes(a))) this.home2(a); }); }); });
  }
  // own: a talk about work. It pauses and goes on with its own lines, never with small talk.
  chat(l, lines, until, own) { const e = document.createElement('div'); e.className = 'tag bubble gossip'; this.layer.append(e); this.talks.push({ until, own, l, lines, i: -1, t: 0, w: l.map(a => a.visit), tag: { e, v: new THREE.Vector3(), pr: 4, vis: null } }); }
  /* visitors: reception, lounge, what they came for, goodbye */
  guests(dt) {
    if ((this.guestT = (this.guestT || 0) - dt) > 0) return; this.guestT = .4; const V = this.sim.visitors, on = new Set();
    for (const v of V.inside) {
      const st = V.step(v), q = V.of(v); on.add(v.id); let a = this.actors.get(v.id); if (!a) { a = this.join({ id: v.id, name: v.name, kind: 'human', look: this.looks[v.look] ? v.look : LOOKS[1], guest: true }); a.act = 'work'; a.visit = 3; a.tag.e.classList.add('guest'); a.dot.dataset.a = 'meet'; if (st === 'desk' && this.min - q.in < 1.6) a.street(a.o % 1 > .5 ? 1 : -1); else a.fresh = true; }
      if (a.step !== st) { a.step = st; this.guest(a, v, st); a.fresh = false; }
    }
    for (const [id, a] of [...this.actors]) if (a.who.guest && !on.has(id)) { if (!a.on) this.leave(id); else if (a.act !== 'off') { a.act = 'off'; a.hold = false; this.exit(a); } }
  }
  // Moves a visitor to the next place; after a reload they are put there at once.
  guest(a, v, st) {
    const taken = n => [...this.actors.values()].some(o => o !== a && o.on && (o.seat === n || o.walk?.seat === n)), pick = l => l.find(n => seats[n] && !taken(n)), to = (n, then) => { if (a.fresh) { if (typeof n === 'string') a.place(n); else { a.on = true; a.setFloor(0); a.pos.x = n.x; a.pos.z = n.z; a.seat = null; a.walk = null; a.pose = 'stand'; } then?.(); } else a.go(n, then); };
    const say = (o, lines) => { for (const g of this.talks) if (g.l.includes(o)) g.t = g.i = 1e9; if (o && a.on && a.step === st) this.chat([a, o], lines, st === 'meet' ? this.min + 200 : 0, true); }, V = this.sim.visitors, host = V.hostOf(v), H = V.hostName(host), h = this.actors.get(host);
    if (st === 'desk' || st === 'bye') {
      if (h?.visit === 4) { h.visit = 1; this.home2(h); } const d = ['recepB', 'recepA'].map(n => [...this.actors.values()].find(o => o.seat === n && !o.walk && o.act === 'work')).filter(Boolean), busy = o => this.talks.some(g => g.l.includes(o)), r = d.find(o => !busy(o)) || d[0], x = r ? r.pos.x : DOOR; let z = 17.1; while ([...this.actors.values()].some(o => o !== a && o.who.guest && o.on && Math.hypot(o.pos.x - x, o.pos.z - z) < .7) && z < 19.5) z += .8;
      const desk = () => { if (a.step === st) to({ x, z, exact: 1 }, () => { a.face(x, 15); if (r) say(r, st === 'desk' ? ARRIVE(v, H) : BYE(v)); }); };
      // everybody checks in at the kiosk first: code, photo or not, then the desk
      if (st === 'desk' && !a.fresh && !this.kiosk) return to({ ...KIOSK, exact: 1 }, () => { if (a.step !== st) return; a.face(25.4, 20.2); a.tap = 2; this.kiosk = { v, t: 0 }; this.later(a, 9, desk); }); return desk();
    }
    if (st === 'lounge') { if (!a.fresh) this.escort(a); const n = pick(['sofa0', 'sofa1', 'sofa2', 'sofa3', 'ver0', 'ver1', ...Array.from({ length: 16 }, (_, i) => 'cafe' + i)]); return n && to(n); }
    if (host === 'ceo') return to(pick(['visitA', 'sofa0', 'sofa1']) || { x: 15.4, z: 17.4, exact: 1 }, () => say(h, TALK[v.why] || TALK.meet));
    if (h && seats[h.who.seat]?.room === 'hr' && seats.hrV && !taken('hrV')) return to('hrV', () => say(h, TALK[v.why] || TALK.meet));
    if (!h?.on) return; const n = /^sofa/.test(a.seat || '') || a.fresh ? pick(['sofa1', 'sofa3', 'sofa2', 'sofa0'].filter(q => q !== a.seat)) : null; if (a.fresh && !a.seat) to(pick(['sofa0', 'sofa2']) || 'cafe0');
    if (n) { h.visit = 4; h.slack = false; h.go(n, () => { if (h.visit === 4) say(h, TALK[v.why] || TALK.meet); }); } else { const S = seats[h.who.seat]; to({ x: S.ax, z: S.az, f: S.f }, () => { a.face(h.pos.x, h.pos.z); say(h, TALK[v.why] || TALK.meet); }); }
  }
  endTalks() { for (const g of this.talks ||= []) g.tag.e.remove(); this.talks = []; }
  talking(dt) {
    for (const g of [...this.talks]) {
      const gone = g.l.some((a, i) => !a.on || a.visit !== g.w[i] || a.act !== 'work' || a.walk || a.hold); if (!gone && (g.t -= dt) > 0) continue; g.i++;
      if (!gone && g.own && g.i >= g.lines.length && this.sim.min < g.until) { g.i = -1; g.t = 14; g.tag.e.style.display = 'none'; for (const b of g.l) if (!isSitting(b.pose)) b.pose = 'stand'; continue; }
      if (!gone && !g.own && g.i >= g.lines.length && g.until && this.sim.min < g.until - .3) { g.i = 0; g.lines = pickOf(g.l.length > 2 ? GROUP : TALKS); }
      if (gone || g.i >= g.lines.length) { this.talks.splice(this.talks.indexOf(g), 1); g.tag.e.remove(); for (const a of g.l) { if (!a.walk && a.look != null && !a.visit && a.seat) a.look = null; if (!a.walk && a.seat && !a.visit && !isSitting(a.pose) && !a.who.guest) a.pose = seats[a.seat].pose; if (a.visit === 1 && !a.walk) { a.pose = 'stand'; this.home2(a); } } continue; }
      const [who, en, bn] = g.lines[g.i], a = g.l[who]; g.who = a; g.t = 2.6 + en.length * .045; a.say = g.t; a.heed = null; g.tag.e.style.display = ''; g.tag.e.textContent = this.lang?.() === 'bn' ? bn : en; g.tag.tw = 0; g.tag.th = g.tag.e.offsetHeight; for (const b of g.l) if (!isSitting(b.pose)) b.pose = b === a ? 'talk' : 'stand'; if (isSitting(a.pose)) { const o = g.l.find(q => q !== a); a.look = Math.atan2(o.pos.x - a.pos.x, o.pos.z - a.pos.z); const ry = seats[a.seat].ry, d = Math.atan2(Math.sin(a.look - ry), Math.cos(a.look - ry)); a.look = ry + Math.max(-.5, Math.min(.5, d)); }
    }
  }

  // Who is speaking right now in every meeting; the others look at that person. The speaker explains with the hands.
  speech(dt) {
    if ((this.sayT = (this.sayT || 0) - dt) > 0) return; this.sayT = .5; const by = new Map(), eye = a => (a.eyes ||= new THREE.Vector3()).set(a.pos.x, a.pos.y + (isSitting(a.pose) ? 1.2 : 1.62), a.pos.z);
    for (const a of this.actors.values()) { a.heed = null; if (a.on && a.act === 'meet' && a.seat && !a.walk && !a.cart) { const r = seats[a.seat]?.room; if (r) by.has(r) ? by.get(r).push(a) : by.set(r, [a]); } }
    for (const g of this.talks) if (g.who?.on) for (const a of g.l) if (a !== g.who && !a.walk) a.heed = eye(g.who);
    const T = this.turns ||= {}; for (const r in T) if (!by.has(r)) { T[r].a.point = null; delete T[r]; }
    for (const [r, all] of by) {
      const l = all.filter(a => a.who.svc !== 'note'); if (l.length < 2) continue; let q = T[r];
      if (!q || !l.includes(q.a) || (q.t -= .5) <= 0) { if (q) q.a.point = null; let a = null; const m = r === 'meet' && this.sim.meets.find(x => x[3].room === 'meet' && this.min >= x[0] && this.min < x[1])?.[3], w = m && this.sim.notes.live(m.id).at(-1)?.w; if (w && w !== q?.w) a = l.find(x => x.who.id === w); if (!a) { const o = l.filter(x => x !== q?.a), p = o.find(x => x.seat === 'present'); a = p && Math.random() < .45 ? p : o[Math.floor(Math.random() * o.length)]; } q = T[r] = { a, w, t: 5 + Math.random() * 6, all: 0 }; a.say = q.t + .4; if (a.seat === 'present') a.point = SCREEN; }
      if (q.a.point && (q.all += .5) % 6 > 2.5) q.a.point = null; else if (q.a.seat === 'present' && q.all % 6 <= 2.5) { q.a.point = SCREEN; } if (!q.a.point && q.a.seat === 'present') q.all += .5;
      for (const a of all) if (a !== q.a) a.heed = eye(q.a); else { const o = l.find(x => x !== a && Math.abs(x.pos.x - a.pos.x) + Math.abs(x.pos.z - a.pos.z) > 1.6); a.heed = o ? eye(o) : null; }
    }
  }
  /* the person you click raises a hand and says hi */
  // They stay where they are and turn to you; the label above the head is drawn by main.js.
  hi(id) {
    const a = this.actors.get(id), wk = this.walk.on; if (!a?.on || a.lead || a.ride || (wk && a.floor !== this.walk.f)) return false; this.bye(); this.watching = null; const g = this.greet = { a, t: 0, st: 'hi', look: a.look };
    if (!(a.cart && a.busy > 0)) a.hold = true; if (!a.cart) a.hail = 3.4;
    const C = this.cam.position, sit = isSitting(a.pose) && !a.walk, S = sit && seats[a.seat], ry = S ? S.ry : a.group.rotation.y, low = a.who.body === 'clean', y = a.pos.y + (low ? .35 : sit ? 1.15 : 1.45);
    if (wk) { this.walk.look(a.pos.x, y, a.pos.z); if (!sit && !a.cart) a.face(this.walk.x, this.walk.z); return true; }
    this.face(a); const to = Math.atan2(C.x - a.pos.x, C.z - a.pos.z); let f = ry; if (!sit && !a.cart) { f = to; a.look = to; } else { const d = Math.atan2(Math.sin(to - ry), Math.cos(to - ry)); f = ry + Math.max(-.6, Math.min(.6, d)); }
    this.calm(true); this.follow = null; this.to([a.pos.x + Math.sin(f) * 4.1, y + 1.5, a.pos.z + Math.cos(f) * 4.1], [a.pos.x, y + .25, a.pos.z]); return true;
  }
  // A face reader turns green when somebody it knows walks up to it.
  readFaces(dt) {
    const F = this.faces ||= {}; for (const q of readers) {
      if (q.f !== this.floor) continue; const on = this.sim?.dev.get('face:' + q.id, 'on') === 'on'; let who = null; if (on) for (const a of this.actors.values()) if (a.on && (a.walk || a.lead) && !a.ride && !a.who.guest && a.who.kind !== 'robot' && a.floor === q.f && Math.hypot(a.pos.x - q.x, a.pos.z - q.z) < 1.25) { who = a; break; }
      const k = 'face:' + q.id; if (who) { q.t = 1.4; if (!this.staged) F[k] = { id: who.who.id, name: who.who.name, at: Math.floor(this.sim.min), t: 1 }; } else if (q.t > 0 && (q.t -= dt) <= 0 && F[k]) F[k].t = 0; const ok = q.t > 0, state = !on ? 0 : ok ? 2 : 1; if (q.state !== state) { q.state = state; q.face.visible = on; q.face.material = faceOf(ok); q.led.material = ok ? M.ledG : M.lampW; q.led.visible = on; }
    }
  }
  greeting(dt) { const g = this.greet; if (!g) return; g.t += dt; if (!g.a.on) return this.bye(); if (g.st === 'hi' && g.t > 3.4) g.st = 'stay'; if (g.st === 'stay' && g.t > 9) this.rest(g); }
  // The person goes on with what they were doing; the label stays until it is closed.
  rest(g) { const a = g.a; if (g.st === 'over') return; g.st = 'over'; a.hold = false; a.hail = 0; if (!a.walk) a.look = a.visit ? g.look : null; }
  bye() { const g = this.greet; if (!g) return; this.greet = null; this.rest(g); }
  slide(dt) {
    const F = v => Math.min(1, dt * v), guards = this.sim ? this.sim.staff.filter(p => p.svc === 'guard').map(p => this.actors.get(p.id)).filter(a => a?.on && a.seat && !a.walk && !a.hold && /^gate/.test(a.seat)) : [];
    for (const q of doors) {
      if (q.f > this.floor) continue; const R = q.gate ? 2.9 : 1.6, X = q.gate ? DOOR : q.x; let near = !!this.mood?.open || this.sim?.dev.door(this.doorOf(q)?.id.slice(5)) === 'open' || !!this.star?.g && !this.star.sky && this.floor === q.f && Math.hypot(this.star.g.x - X, this.star.g.z - (q.gate ? D : q.z)) < 1.6 || this.walk.on && this.walk.f === q.f && Math.hypot(this.walk.x - X, this.walk.z - q.z) < R + .1; if (!near) for (const a of this.actors.values()) if (a.on && (a.walk || a.lead) && !a.ride && a.floor === q.f && Math.abs(a.pos.x - X) < (q.gate ? 1.5 : 1.6) && Math.abs(a.pos.z - q.z) < R) { near = true; break; }
      const k = q.k + ((near ? 1 : 0) - q.k) * F(q.gate ? 3.2 : 5);
      if (q.gate) {
        // the gate keeper on this side holds the leaf; alone, one of them does both
        const m = guards.find(a => (a.pos.x < DOOR) === (q.dir < 0)), th = k * 1.5, h = q.w / 2, hx = q.x + q.dir * h, L = q.w - .1; q.k = k; q.g.position.set(hx - q.dir * Math.cos(th) * h, 0, q.z + Math.sin(th) * h); q.g.rotation.y = q.dir * th;
        if (m) { if (near && !m.near) m.salute = 2.2; m.near = near; m.doorSide = q.dir < 0 ? 1 : -1; m.door = near || k > .08 ? (m.door3 ||= new THREE.Vector3()).set(hx - q.dir * Math.cos(th) * L, 1.02, q.z + Math.sin(th) * L + .05) : null; } continue;
      }
      if (Math.abs(k - q.k) < 1e-4) continue; q.k = k; const s = q.dir * q.w * .94 * k; q.along === 'x' ? q.g.position.x = q.x + s : q.g.position.z = q.z + s;
    }
    this.readFaces(dt); this.deskLife(dt);
    for (const a of this.actors.values()) if (a.who.svc === 'guard' && !guards.includes(a)) { a.door = null; a.near = false; }
  }
  life(dt) {
    const s = this.sim; if (!s) return; this.min = s.min; if (this.staged) return (this.speech(dt), this.noteScreen(dt), this.greeting(dt), this.stageLife(dt)); const boss = this.actors.get('ceo'), b = this.bossAct(s.min); if (boss.act !== b) this.move(boss.who, b, boss.act);
    const lead = .45; for (const p of s.staff) if (p.kind === 'human') { const a = this.actors.get(p.id), q = s.plans[p.id]; if (a && q && !q.absent && !q.punched && !a.on && s.min >= q.in - lead && s.min < q.out) this.arrive(p, a); }
    for (const a of this.actors.values()) if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) { const f = a.then; a.then = null; f?.(); } }
    for (let f = 0; f < lifts.length; f++) { const L = lifts[f]; if (!L) continue; let near = 0; for (const a of this.actors.values()) if (a.on && a.floor === f && !a.ride && Math.abs(a.pos.x - LIFT.x) < .7 && a.pos.z < 2.9 && a.walk) near = 1; L.k += (near - L.k) * Math.min(1, dt * 5); for (const d of L.l) d.position.x = LIFT.x + d.userData.s * (.27 + L.k * .46); }
    if (s.min > this.org.open + 450 && !this.teaDone) { this.teaDone = true; for (const p of s.staff) if (p.kind === 'human' && !p.svc && s.act[p.id] === 'work') this.orders.push(p.id); this.orders.push('ceo'); }
    if ((this.facT -= dt) <= 0) { this.facT = 2; this.world.lot.set(s.fac.parking()); this.paintFloors(); }
    if (this.evac(dt)) { this.greeting(dt); return; }
    this.servers(dt); this.dueNow(dt); this.noteScreen(dt); this.cleaning(dt); this.visits(dt); this.talking(dt); this.speech(dt); this.greeting(dt); this.guests(dt);
    for (const p of s.staff) if (p.svc === 'host') { const a = this.actors.get(p.id), to = this.target(p, 'work'); if (a?.act === 'work' && !a.hold && !a.lead && this.greet?.a !== a && (a.walk ? a.walk.seat : a.seat) !== to) a.go(to); }
    for (const k in this.plates) this.plates[k].visible = false; for (const a of this.actors.values()) if (a.eating && this.plates[a.seat]) this.plates[a.seat].visible = true;
  }

  /* camera */
  resize() { if (this.quiet) this.quiet = 1; const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(this.px); this.r.setSize(w, h, false); this.comp.setPixelRatio(this.px); this.comp.setSize(w, h); this.shift(); }
  shift(p) { if (p) this.goalPad = p; const q = this.pad; this.cam.aspect = this.w / this.h; this.cam.setViewOffset(this.w, this.h, (q.r - q.l) / 2, (q.b - q.t) / 2, this.w, this.h); this.cam.updateProjectionMatrix(); }
  home(now) { if (this.walk.on) return; this.calm(true); this.follow = null; this.watching = null; const w = Math.max(200, this.w - (this.goalPad?.r || 0) - (this.goalPad?.l || 0)), h = Math.max(200, this.h - (this.goalPad?.b || 0) - (this.goalPad?.t || 0)); const up = this.w <= 960 && h > w * 1.12 /* a phone held upright looks along the building */, k = up ? Math.min(w / (site.cut ? 33 : 30), h / ((site.x1 - site.x0) * .8 + 8)) : Math.min(w / (site.x1 - site.x0 + (site.cut ? 5 : 10)), h / 29), d = this.h / k / (2 * Math.tan(this.cam.fov * Math.PI / 360)); const dir = (up ? new THREE.Vector3(1, 1.5, .12) : site.cut ? new THREE.Vector3(.07, .84, .62) : new THREE.Vector3(-.13, .62, .95)).normalize(), t = new THREE.Vector3(site.cut ? (site.x0 + site.x1) / 2 : CX + (this.floor ? 0 : 1.4), this.floor * FH, site.cut ? CZ + 1.6 : CZ - 3.2) /* the street behind stays in the picture */; this.to(t.clone().addScaledVector(dir, Math.min(98, d)), t, now); }
  to(p, t, now) { p = Array.isArray(p) ? new THREE.Vector3(...p) : p; t = Array.isArray(t) ? new THREE.Vector3(...t) : t; if (now || this.still) { this.cam.position.copy(p); this.ctl.target.copy(t); this.fly = null; this.ctl.update(); } else this.fly = { p0: this.cam.position.clone(), t0: this.ctl.target.clone(), p, t, k: 0 }; }
  room(id, eye) { this.calm(true); if (this.walk.on) { this.stroll(false); this.onWalk?.(); } const o = ROOMS.find(r => r.id === id), [a, b, c, d] = o.r, y = (o.f || 0) * FH; this.follow = null; if ((o.f || 0) !== this.floor) { this.go(o.f || 0); this.onFloor?.(); } if (eye) { const q = this.devList.find(v => v.type === 'camera' && v.room === id), t = new THREE.Vector3((a + c) / 2, .7, (b + d) / 2), p = new THREE.Vector3(q.x, 2.9, q.z); this.to(p, t); } else this.to([o.cam[0], o.cam[1] + y, o.cam[2]], [(a + c) / 2, .6 + y, (b + d) / 2]); }
  face(a) { if (a.floor !== this.floor) { this.go(a.floor); this.onFloor?.(); } }
  chase(id) { const a = this.actors.get(id); if (!a || !a.on) return; this.calm(true); if (this.walk.on) { if (a.floor === this.walk.f) this.walk.look(a.pos.x, a.pos.y + (a.cart ? .7 : isSitting(a.pose) ? 1.15 : 1.45), a.pos.z); return; } this.face(a); this.follow = a; const t = a.pos.clone(); t.y += a.who.body === 'clean' ? .4 : 1.05; const f = a.group.rotation.y, away = new THREE.Vector3(Math.sin(f) * .45 + .5, 1, Math.cos(f) * .45 + .75).normalize(); this.to(t.clone().addScaledVector(away, a.av && !a.walk ? 4.6 : 7), t); }
  // Stand in front of somebody to talk.
  meet(id) { const a = this.actors.get(id); if (!a || !a.on) return; this.calm(true); if (this.walk.on) { a.hail = 2.4; return this.chase(id); } this.face(a); a.hail = 2.4; this.follow = a; const f = a.group.rotation.y + .42, sit = isSitting(a.pose) && !a.walk, y = a.pos.y + (a.who.body === 'clean' ? .35 : sit ? 1.12 : 1.4), far = a.cart ? 3 : 2.5; this.to([a.pos.x + Math.sin(f) * far, y + .42, a.pos.z + Math.cos(f) * far], [a.pos.x, y - .06, a.pos.z]); }
  // Look over the shoulder at the PC; the live screen is drawn by pc.js.
  desk(id, canvas) {
    const a = this.actors.get(id), m = seats[a?.who.seat]?.mon; if (!m) return this.chase(id); this.calm(true); const S = seats[a.who.seat], y = (S.f || 0) * FH; if (this.walk.on) return this.walk.look(m.x, y + m.y, m.z); if ((S.f || 0) !== this.floor) { this.go(S.f || 0); this.onFloor?.(); } this.follow = null;
    if (!this.live) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.live = new THREE.Mesh(new THREE.PlaneGeometry(.585, .335), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); this.live.userData.noAO = true; this.scene.add(this.live); }
    this.onDesk(this.live, a.who.seat); this.live.visible = true; this.watching = id; const b = new THREE.Vector3(Math.sin(m.ry - .5), .42, Math.cos(m.ry - .5)); this.to([m.x + b.x * 1.75, y + m.y + .78, m.z + b.z * 1.75], [m.x, y + m.y - .03, m.z]);
  }
  zoom(k) { if (this.cine || this.inside || this.tour) return; if (this.star) { this.star.far = Math.max(1.6, Math.min(16, this.star.far * k)); return; } if (this.lead) return this.leadZoom(k); if (this.walk.on) return this.lens(Math.max(26, Math.min(80, this.cam.fov * k))); const t = this.ctl.target; this.to(t.clone().add(this.cam.position.clone().sub(t).multiplyScalar(k).clampLength(this.plan ? 40 : 4.2, this.plan ? 260 : 98)), t.clone()); }

  /* light follows the office clock */
  get isNight() { return this.sky2 ? this.sky2 === 'night' : this.own === 'night'; }
  // Turns day into night and back. When the clock has that light anyway, the picture follows the clock again.
  get own() { const S = sunTimes(this.sim?.date || '2026-12-27'), m = this.staged ? 660 : this.sim?.min ?? 660; return m > S.rise && m < S.set ? 'day' : 'night'; }
  setSky(to) { this.sky2 = to === this.own ? '' : to; }

  light(min, dt, occupied) {
    const mood = this.mood; if (mood) min = mood.min; else if (this.staged) min = 660; // mood: the light of the story the tour tells, see stage.js
    clocks(this.sim?.date, min); if (this.sky2 === 'day' && !mood) min = 660; // day or night chosen by hand; empty: by the clock
    const S = sunTimes(this.sim?.date || '2026-12-27'), part = v => Math.min(1, Math.max(0, v)), day = this.sky2 === 'night' && !mood ? 0 : part((S.set + 22 - min) / 55) * part((min - S.rise + 28) / 55), k = this.day === undefined ? 1 : Math.min(1, dt * 2.5); this.day = (this.day ?? day) + (day - (this.day ?? day)) * k; const d = this.day, a = Math.max(-.35, Math.min(1.1, (min - 540) / 540)), all = this.staged || this.sim?.isOpen || occupied.size > 2;
    const w = this.wx, goal = this.wxGoal?.() || w; for (const n in w) w[n] += (goal[n] - w[n]) * Math.min(1, k * .6); const c = w.cloud, fy = this.floor * FH; this.sun.target.position.y = fy; this.sun.position.set(CX - 20 + a * 34, (11 + 15 * Math.sin(Math.PI * Math.min(.95, Math.max(.06, (min - S.rise) / (S.set - S.rise))))) + fy, CZ + 26 - a * 6); this.sun.intensity = (.35 + d * 4.4) * (1 - c * .55) * (1 - w.fog * .5); const low = 1 - Math.min(1, Math.min(min - S.rise, S.set - min) / 130); this.sun.color.setHSL(d < .3 ? .6 : .095 - Math.max(0, Math.min(1, low)) * .035, .4 + Math.max(0, Math.min(1, low)) * .45, .88 - Math.max(0, Math.min(1, low)) * .12); // low sun: longer shadows, warmer light
     const dull = Math.max(c * .8, w.fog); this.scene.environmentIntensity = .12 + d * (.3 + c * .1); this.hemi.intensity = .2 + d * (.5 + dull * .45); if (site.studio) this.scene.background.setRGB(.05 + d * .62, .056 + d * .634, .066 + d * .644, THREE.LinearSRGBColorSpace); else this.scene.background.setRGB(.012 + d * (.49 - dull * .03), .025 + d * (.65 - dull * .14), .05 + d * (.76 - dull * .2), THREE.LinearSRGBColorSpace); this.scene.fog.color.copy(this.scene.background); this.scene.fog.near = 90 - w.fog * 72 - w.rain * 20; this.scene.fog.far = 230 - w.fog * 130 - w.rain * 40; this.sky.show(!site.studio); this.sky.set(w, d, this.scene.background, this.cam.position, this.skyT = (this.skyT || 0) + Math.min(dt, .1)); if (this.plan) { this.scene.fog.near = 400; this.scene.fog.far = 900; } const f = this.scene.userData.foliage; if (f) f.emissiveIntensity = .04 + d * .24; for (const m of this.scene.userData.town || []) m.emissiveIntensity = (1 - d) * .95;
    if (this.sim?.dev.alarm || mood?.alarm) { const p = .5 + .5 * Math.sin((this.redT = (this.redT || 0) + Math.min(dt, .1)) * 6); this.hemi.color.setRGB(1, 1 - p * .75, 1 - p * .8); this.hemi.intensity += .5 + p * .7; } else this.hemi.color.set(0xf3f8ff);
    dimScreens(this.screenK = (this.screenK ?? 1) + ((mood ? mood.screens : all || this.tour ? 1 : .05) - (this.screenK ?? 1)) * k); this.roof.position.y = (this.walk.on ? this.org.floors.length * FH : fy + FH) - .33;
    const eyes = this.walk.on || this.lead || this.tour || this.star; // somebody looks round inside: the lamps come on for them
    for (const o of ROOMS) { const L = lamps[o.id], see = eyes && (o.f || 0) === this.floor; if (!L) continue; const on = (mood ? mood.lit.has(o.id) : this.sim?.dev.lit(o.id)) && !this.cut.has(o.id); L.on = on; if (mood) { L.level += ((on ? 1 : mood.low) - L.level) * k; continue; } const dark = 1 - d; L.level += ((on ? 1 : this.cut.has(o.id) ? .4 * dark : this.sim?.dev.get('light:' + o.id, 'auto') === 'off' ? .55 * dark : Math.max(see ? .85 : all && this.sky2 !== 'night' ? .5 : .24, .85 * dark)) - L.level) * k; } // after dark the picture stays easy to read, also in empty rooms; what counts as switched on is dev.lit
    this.hall = (this.hall ?? 0) + ((mood ? mood.hall : all || eyes ? 1 : Math.max(.3, .85 * (1 - d))) - (this.hall ?? 0)) * k; this.field.levels(lamps, this.hall); const sky = d * (1 - c * .45) * (1 - w.fog * .3), alarm = this.sim?.dev.alarm || mood?.alarm ? this.hemi.color : null;
    const T = look.tone, inn = this.indoor ? 1 : 0; this.comp.rich = T ? T.rich : 0; this.r.toneMappingExposure = T ? T.expo * (LIGHT.fOn.value ? 1 : .66) : 1;
    if (T) { LIGHT.fDay.value = sky * T.day; LIGHT.fLamp.value = T.lamp[1] + (T.lamp[0] - T.lamp[1]) * d + inn * T.inside * (.3 + .7 * d); LIGHT.fOpen.value = inn ? 0 : T.open * (.35 + sky * .65); } // a look with its own balance: lamps and daylight make up for each other, so that no hour is washed out
    else { LIGHT.fDay.value = sky * 4; LIGHT.fLamp.value = (1.2 - d * (inn ? .25 : .62)) * (1 + (1 - d) * (look.night || 0)); LIGHT.fOpen.value = inn ? 0 : .1 + sky * .34; } LIGHT.fSky.value.setRGB(.82 + (1 - d) * -.3, .9 - (1 - d) * .25, 1); LIGHT.fEnv.value = 1.1 / Math.max(.05, this.scene.environmentIntensity); if (alarm) LIGHT.fSky.value.multiply(alarm);
  }
  // A display that is switched off goes black.
  covers() {
    if (!this.sim) return; if (!this.black) { const m = new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: .25 }), back = outer.find(o => !o.f && o.n.z < -.5) || null, hung = site.cut && cuts.find(c => !c.f && c.full); this.black = [['show:board', 2.92, 1.27, 4.7, 1.425, 5.944], ['show:charts', 1.94, 1.04, 32.4, 1.5, 7.144], ['show:meet-screen', 2.72, 1.42, 28.1, 1.9, .092, back], ['show:library', 1.44, .84, 33.8, 2.1, .066, back], ['show:people', 1.96, 1.1, 14.4, 1.92, .06, back], ['show:ops', 2.31, 1.3, 3.72, 1.7, .06, back], ['show:touch', .72, 1.3, 26.1, .906, 18.1, null, 'top'], ['show:brand', 1.91, 1.08, 29.41, 1.555, 17, null, 'west']].map(([id, w, h, x, y, z, o, way]) => { [x, z] = put({ board: 'dev', charts: 'fin', 'meet-screen': 'meet', library: 'lib', people: 'hr', ops: 'it', brand: 'lounge' }[id.slice(5)] || '', x, z); if (hung) { if (id !== 'show:touch' && id !== 'show:brand') o = hung; z += { 'show:people': .05, 'show:library': .04, 'show:ops': .05 }[id] || 0; } else if (o && z > 1) o = null; if (way === 'west' && mirrored('lounge')) { way = 'east'; } const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.userData.noAO = true; if (way === 'top') q.rotation.x = -Math.PI / 2; if (way === 'west') q.rotation.y = -Math.PI / 2; if (way === 'east') q.rotation.y = Math.PI / 2; if (id === 'show:meet-screen' && site.rooms.meet?.[3] < 0) q.rotation.y = Math.PI; q.position.set(x, y, z); (o ? o.g : this.scene).add(q); if (o) q.position.sub(o.g.position); return [id, q]; }); }
    if ((this.coverT = (this.coverT || 0) + 1) % 30 !== 1 && !this.still) return; for (const [id, q] of this.black) { const d = this.devList?.find(v => v.id === id); q.visible = !!d && !this.staged && !this.sim.dev.shows(d); }
  }
  lampOf(id) { return lamps[id]; }
  roomOf(a) { return roomAt(a.pos.x, a.pos.z, a.floor)?.id; }
  occupied() { const s = new Set(); for (const a of this.actors.values()) if (a.on && !a.who.quiet && !(a.seat || '').startsWith('dock')) { const o = roomAt(a.pos.x, a.pos.z, a.floor); if (o) s.add(o.id); } return s; }
  // guests: visitors are counted too; without it only the staff.
  inRoom(id, guests) { return [...this.actors.values()].filter(a => a.on && !a.who.quiet && (guests || !a.who.guest) && roomAt(a.pos.x, a.pos.z, a.floor)?.id === id).map(a => a.who.id); }

  /* labels: project, then hide the ones that would overlap */
  tags() {
    const list = [], v = new THREE.Vector3(), W = this.w, H = this.h, far = this.cam.position.distanceTo(this.ctl.target), wk = this.walk.on, C = this.cam.position, eye = this.indoor || wk;
    for (const a of this.actors.values()) if (a.tag) { a.tag.on = !this.mood && a.group.visible && a.floor === this.floor && (this.labels || a === this.sel || a === this.star?.a) && !this.cine && !(this.tour && !eye) && (!eye || a !== this.lead?.a && a.pos.distanceTo(C) < 8.5 && this.clear(C.x, C.z, a.pos.x, a.pos.z, a.floor) > .93); a.tag.v.copy(a.pos).setY(a.pos.y + (a.who.body === 'clean' ? .75 : a.cart ? 1.6 : isSitting(a.pose) && !a.walk ? 1.6 : 2.02)); if (a.tag.st !== (a === this.star?.a)) { a.tag.st = a === this.star?.a; a.tag.e.classList.toggle('star', a.tag.st); a.tag.tw = 0; } a.tag.pr = a.tag.st ? 99 : a === this.sel ? 9 : a.walk ? 3 : 1; list.push(a.tag); }
    for (const t of this.roomTags) { const e = wk ? Math.hypot(t.v.x - C.x, t.v.z - C.z) : 0; t.on = this.labels && !this.cine && !this.mood?.plain && (eye ? false : far > 9) && (t.o.f || 0) === this.floor; t.v.y = (t.o.f || 0) * FH + (wk ? 2.3 : 3); list.push(t); } if (this.extraTags) list.push(...this.extraTags);
    list.push(...this.devTags);
    if (this.bubble) { const a = this.actors.get(this.bubble.id); this.bubble.on = !!a?.group.visible; if (a) { this.bubble.v.copy(a.pos); this.bubble.v.y += (isSitting(a.pose) && !a.walk ? 1.6 : 2.05) + (a.who.body === 'clean' ? -1.3 : 0); if (a.tag) a.tag.on = false; } list.push(this.bubble); }
    for (const g of this.talks) if (g.who) { const a = g.who, q = g.tag; q.on = a.group.visible && a.floor === this.floor && this.cam.position.distanceTo(a.pos) < (eye ? 9 : 34) && (!eye || this.clear(C.x, C.z, a.pos.x, a.pos.z, a.floor) > .93); q.v.copy(a.pos).setY(a.pos.y + (isSitting(a.pose) ? 1.62 : 2.05)); if (q.on && a.tag) a.tag.on = false; list.push(q); }
    if (this.card) { const a = this.actors.get(this.card.id), c = this.card; c.on = !!a?.group.visible && a.floor === this.floor; if (a) { c.v.copy(a.pos).setY(a.pos.y + (a.who.body === 'clean' ? .62 : a.cart ? 1.5 : isSitting(a.pose) && !a.walk ? 1.52 : 1.93)); if (a.tag && c.on) a.tag.on = false; } list.push(c); }
    list.sort((a, b) => b.pr - a.pr); const used = [];
    for (const t of list) { let show = t.on, x, y; if (show) { v.copy(t.v).project(this.cam); x = (v.x + 1) / 2 * W; y = (1 - v.y) / 2 * H; const p = this.pad; if (t.keep && v.z < 1) { const w = (t.tw ||= t.e.offsetWidth) / 2; const top = p.t + (t.th ||= t.e.offsetHeight) + 4; if (y < top - 14) { x += x + w * 2 + 90 < W - p.r ? w + (wk ? 95 : 20) : -w - (wk ? 95 : 20); } x = Math.max(p.l + w + 8, Math.min(W - p.r - w - 8, x)); y = Math.max(top, Math.min(H - p.b - 8, y)); } show = v.z < 1 && x > p.l + 10 && x < W - p.r - 10 && y > p.t + 8 && y < H - p.b - 4; } if (show) { t.tw ||= t.e.offsetWidth || 90; const w = t.tw / 2 + 2, q = [x - w, y - (t.th || 25), x + w, y + 1]; if (used.some(u => q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1])) show = false; else used.push(q); } if (show) t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; if (t.vis !== show) { t.vis = show; t.e.style.visibility = show ? 'visible' : 'hidden'; } }
  }

  frame(dt, t, pace, min) {
    for (const a of this.actors.values()) { a.update(dt * pace, t); } if (!this.near) this.near = new Near(this.r); this.near.tick(dt, this.cam.position, this.actors.values(), this.quality === 'low' || this.px < 1 ? 0 : lite || innerWidth < 760 ? 1 : 4);
    for (const a of this.walkers) { a.pos.x += a.dir * a.speed * dt; if (Math.abs(a.pos.x - CX) > 58) a.pos.x = CX - a.dir * 57; a.group.rotation.y = a.dir * Math.PI / 2; a.play('walk'); a.av.mixer.update(dt); } this.world.update(dt, t); if (this.lead) this.leadStep(dt); if (pace) this.life(dt * pace); this.slide(dt || .016);
    const f = this.fly, wk = this.walk; if (wk.on) wk.update(dt); else if (this.cine) this.cineStep(dt); else if (this.tour) ; else if (this.star) this.starStep(dt); else if (f) { f.k = Math.min(1, f.k + dt / (f.T || 1.5)); const E = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, e = E(f.k); this.cam.position.lerpVectors(f.p0, f.p, f.rise ? E(Math.max(0, f.k - .3) / .7) : e); if (f.rise) this.cam.position.y = f.p0.y + (f.p.y - f.p0.y) * (1 - (1 - f.k) ** 3); this.ctl.target.lerpVectors(f.t0, f.t, e); if (f.k >= 1) this.fly = null; }
    else if (this.lead) this.leadCam(dt); else if (this.follow) { const g = this.follow.pos, q = this.ctl.target; if (this.follow.floor !== this.floor) { this.follow = null; this.ctl.update(); } const k = Math.min(1, dt * 5), dx = (g.x - q.x) * k, dz = (g.z - q.z) * k; q.x += dx; q.z += dz; this.cam.position.x += dx; this.cam.position.z += dz; }
    if (this.goalPad) { let ch = 0; for (const n of ['l', 'r', 't', 'b']) { const e = this.goalPad[n] - this.pad[n]; if (Math.abs(e) > .5) { this.pad[n] += this.still ? e : e * Math.min(1, dt * 7); ch = 1; } } if (ch) this.shift(); }
    for (const k in this.cups) { const c = this.cups[k]; c.visible = c.until > this.min && (seats[k]?.f || 0) <= this.floor && !this.layers.empty; } for (const d of this.dirt) d.m.visible = d.f <= this.floor;
    for (const a of this.actors.values()) a.group.visible = (this.layers.people || !!a.lead) && a.on && !a.ride && a.floor <= this.floor && !(wk.on && Math.hypot(a.pos.x - wk.x, a.pos.z - wk.z) < .36) && !(this.tour?.who && a !== this.tour.who && Math.hypot(a.pos.x - this.cam.position.x, a.pos.z - this.cam.position.z) < .8) && !(this.star?.in && a.floor === this.floor && Math.hypot(a.pos.x - this.cam.position.x, a.pos.z - this.cam.position.z) < .34); if (this.live) this.live.visible = !!this.watching && this.floor === (seats[this.actors.get(this.watching)?.who.seat]?.f || 0);
    if (wk.on) { const out = !wk.f && wk.z > 23; if (out !== this.outs) { this.outs = out; this.tops(); (this.upper || []).forEach((g, i) => g.visible = out || i + 1 <= this.floor); } } else if (this.cine || this.lead || this.tour) this.cam.lookAt(this.ctl.target); else this.ctl.update(); this.cam.updateMatrixWorld();
    const low = !!site.cut && !this.indoor && !this.layers.walls; for (const c of cuts) c.g.visible = c.full !== (low && c.f === this.floor); for (const o of outer) { const face = !this.indoor && !this.layers.walls && (o.f || 0) === this.floor && o.n.dot(this.cam.position.clone().sub(o.p)) > 0; o.s += ((face ? 0 : 1) - o.s) * (this.still || this.snap ? 1 : Math.min(1, dt * 6)); o.g.scale.y = Math.max(.001, o.s); o.g.visible = o.s > .02; }
    this.light(min, this.still || this.snap ? 9 : dt, this.occ = this.occupied()); this.deviceTick(t); this.covers(); this.onFrame?.(dt, t); this.tags(); this.r.shadowMap.needsUpdate = this.still || this.snap || (this.tick = (this.tick || 0) + 1) % 2 === 0; this.snap = false;
    // Behind the dashboard the picture stands still, so that the computer has its hands free for scrolling.
    if (!this.quiet || this.quiet++ < 4) this.comp.render(dt);
  }
  // Step quality down when the device cannot keep up.
  lighter() { if (this.quality !== 'auto') return true; if (this.px > 1.25) this.px = 1.25; else if (this.px > 1) this.px = 1; else if (this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; return true; } else if (this.ao.enabled) { this.ao.enabled = this.comp.glow.enabled = false; return true; } else if (this.px > .8) this.px = .8; else return false; this.resize(); return true; }
  // The stored light and the ceiling of the floor on view.
  relight() { const f = this.floor, key = this.lightKey(); if (this.ceilKey !== key) { this.ceilKey = key; for (const k in this.ceils) { this.scene.remove(this.ceils[k]); this.ceils[k].traverse(o => o.geometry?.dispose()); delete this.ceils[k]; } } this.field.show(this.scene, f, key, lampsOf(f)).then(() => { clearTimeout(this.prepT); this.prepT = setTimeout(() => { for (let i = 0; i <= (this.upper || []).length; i++) if (i !== this.floor) this.field.prep(this.scene, i, key, lampsOf(i)); }, 400); }); this.shell(); }
  // Before the first picture: pictures loaded, light worked out, everything the rooms need sent to the graphics card, so that the first walk inside does not stop.
  async warm(tell = () => { }) {
    const wait = ms => new Promise(r => setTimeout(r, ms)); let here = 0; const all = ready.length; for (const p of ready) p.then(() => tell(.45 + .25 * ++here / all)); await Promise.race([Promise.all(ready), wait(8000)]); tell(.72); for (let i = 0; i < 90 && !this.field.done.has(0); i++) await wait(100); tell(.84); await wait(30); const seen = []; this.inside = true; this.shell(); this.scene.traverse(o => { if (o.isMesh || o.isSprite || o.isPoints || o.isLineSegments) { for (const m of [o.material].flat()) for (const k in m) if (m[k]?.isTexture && m[k].image) try { this.r.initTexture(m[k]); } catch { } if (o.frustumCulled) { seen.push(o); o.frustumCulled = false; } } });
    tell(.92); try { await Promise.race([this.r.compileAsync(this.scene, this.cam), wait(6000)]); this.r.shadowMap.needsUpdate = true; this.comp.render(.001); } catch { } for (const o of seen) o.frustumCulled = true; this.inside = false; this.shell();
  }
}
Object.assign(View.prototype, CAMERA, PERFORM, STAR, LATER);
