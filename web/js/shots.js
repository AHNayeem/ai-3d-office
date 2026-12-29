// Where the tour's camera stands. Every shot is a calm move of a few hand widths at the height of the eyes, close to people.
import * as THREE from 'three';
import { ROOMS, FH, open } from './plan.js';
import { site, put } from './layouts.js';
import { isSitting } from './people.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), mid = (a, b, k) => a + (b - a) * k;
export function shots(view) {
  // [floor, from, to, look from, look to, lens, outside]
  const move = (f, p, q, t, u, fov, out) => ({ f, p: V(...p), q: V(...q), t: V(...t), u: V(...(u || t)), fov, out }), room = id => ROOMS.find(o => o.id === id);
  // Standing in a room, looking across it.
  const wide = (id, fov = 60) => { const o = room(id); if (!o) return null; const f = o.f || 0, [a, b, c, d] = o.r, [x, z] = view.walk.spot(o), cx = (a + c) / 2, cz = (b + d) / 2, l = Math.hypot(cx - x, cz - z) || 1, sx = (cz - z) / l * .3, sz = -(cx - x) / l * .3, g = [cx + (cx - x) * .25, 1.05, cz + (cz - z) * .25]; return move(f, [x - sx, 1.6, z - sz], [x + sx, 1.55, z + sz], g, g, fov); };
  // Close to one person. Goes round them until nothing stands in between.
  const near = (a, o = {}) => {
    const s = a.pos, y = s.y - a.floor * FH, sit = isSitting(a.pose) && !a.walk, h = y + (a.cart ? .95 : sit ? 1.14 : 1.42), face = a.group.rotation.y, dist = o.dist || (sit ? 1.75 : 1.9); let best = null, top = -9;
    for (const turn of [.85, -.85, 1.2, -1.2, .5, -.5, 1.6, -1.6, 2.2, -2.2]) { const z = face + turn, k = view.clear(s.x, s.z, s.x + Math.sin(z) * (dist + .3), s.z + Math.cos(z) * (dist + .3), a.floor); let v = k * 3 - Math.abs(Math.abs(turn) - (o.turn || .9)) * .5; for (const b of view.actors.values()) if (b !== a && b.on && b.floor === a.floor && Math.hypot(b.pos.x - s.x - Math.sin(z) * dist, b.pos.z - s.z - Math.cos(z) * dist) < .75) v -= 1.5; if (v > top) { top = v; best = [z, Math.max(.45, k - .1)]; } }
    const [z, k] = best, r = (dist + .3) * Math.min(1, k + .02), at = (e, m) => [s.x + Math.sin(e) * r * m, h + (sit ? .34 : .14), s.z + Math.cos(e) * r * m], g = [s.x + Math.sin(face) * (sit ? .2 : 0), h - (sit ? .1 : .12), s.z + Math.cos(face) * (sit ? .2 : 0)]; return move(a.floor, at(z - .08, 1), at(z + .08, .92), g, g, o.fov || 46);
  };
  const here = (ids, test) => { const l = [...view.actors.values()].filter(a => a.on && !a.ride && !a.coming && !a.cart && !a.who.quiet && (Array.isArray(ids) ? ids.includes(a.who.id) : view.inRoom(ids, true).includes(a.who.id)) && (!test || test(a))); return l.find(a => a.say > 0) || l.find(a => isSitting(a.pose) && !a.walk) || l.find(a => !a.walk) || l[0]; };
  const person = (ids, o, or) => () => { const a = here(ids, o?.test); return a ? near(a, o) : or(); };
  const at = (r, p) => { if (!p || !r) return p; const [x, z] = put(r, p[0], p[2]); return [x, p[1], z]; }, C = !!site.cut, eye = (p, q, t, u, fov = 56, f = 0, r = '') => () => move(f, at(r, p), at(r, q), at(r, t), at(r, u), fov), cafe = eye([28.9, 1.62, 20.1], [29.3, 1.58, 20], [35.8, 1.15, 18.6], [35.8, 1.15, 18.6], 62), over = (p, q, t, u, fov = 34, f = 0) => () => move(f, p, q, t, u, fov, true);
  // The camera stays where it is and turns with somebody who walks.
  const watch = (a, s) => { if (!s || !a) return s; const base = s.t.clone(), T = s.t.clone(); let at = 0; s.live = (cam, look) => { const now = performance.now(), dt = Math.min(.1, (now - at) / 1000); at = now; if (a.on && a.floor === s.f) base.set(a.pos.x, (a.cart ? .55 : 1.25), a.pos.z); T.lerp(base, Math.min(1, dt * 2.6)); look.set(T.x, T.y + s.f * FH, T.z); s.t.copy(T); s.u.copy(T); }; return s; };
  // Walks along behind somebody, exactly on the way they took, so nothing is ever in between.
  const trail = (a, back = 2.3, fov = 58) => {
    const f = a.floor, w = a.walk, n = w?.pts.find(q => Math.hypot(q.x - a.pos.x, q.z - a.pos.z) > .4), d = n ? Math.atan2(n.x - a.pos.x, n.z - a.pos.z) : a.group.rotation.y, free = Math.max(.3, view.clear(a.pos.x, a.pos.z, a.pos.x - Math.sin(d) * back, a.pos.z - Math.cos(d) * back, f) - .08) * back, way = [[a.pos.x - Math.sin(d) * free, a.pos.z - Math.cos(d) * free], [a.pos.x, a.pos.z]], p = V(way[0][0], 1.62, way[0][1]), t = V(a.pos.x + Math.sin(d) * 1.2, 1.3, a.pos.z + Math.cos(d) * 1.2), s = { f, p, q: p, t, u: t, fov, who: a }; let at = 0, near = back;
    s.live = (cam, look) => { const now = performance.now(), dt = Math.min(.1, (now - at) / 1000), e = way.at(-1), y = a.group.rotation.y; at = now; if (Math.hypot(a.pos.x - e[0], a.pos.z - e[1]) > .05) way.push([a.pos.x, a.pos.z]); const hid = view.clear(a.pos.x, a.pos.z, p.x, p.z, f) < .97; near = Math.max(.75, Math.min(back, near + (hid ? -2.4 : .5) * dt)); let left = near, i = way.length - 1; for (; i > 0; i--) { const l = Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]); if (l >= left) break; left -= l; } if (i > 0) { const [ax, az] = way[i], [bx, bz] = way[i - 1], k = left / (Math.hypot(ax - bx, az - bz) || 1), x = ax + (bx - ax) * k, z = az + (bz - az) * k, m = Math.min(1, dt * 5), nx = p.x + (x - p.x) * m, nz = p.z + (z - p.z) * m; if (!a.walk && Math.hypot(x - p.x, z - p.z) < .02) ; else if (open(nx, nz, f)) { p.x = nx; p.z = nz; } else { p.x = x; p.z = z; } } t.lerp(V(a.pos.x + (a.walk ? Math.sin(y) * 1.1 : 0), 1.28, a.pos.z + (a.walk ? Math.cos(y) * 1.1 : 0)), Math.min(1, dt * 4)); cam.set(p.x, p.y + f * FH, p.z); look.set(t.x, t.y + f * FH, t.z); }; return s;
  };
  // Over the shoulder at the screen of somebody's computer.
  const screen = (seat, m) => { const y = m.y, at = (w, d, h) => [m.x + Math.sin(m.ry + w) * d, y + h, m.z + Math.cos(m.ry + w) * d]; let w = -.62, top = 0; for (const q of [-.62, .62, -.9, .9]) { const [x, , z] = at(q, 1.7, 0), k = view.clear(seat.x, seat.z, x, z, seat.f || 0); if (k > top + .02) { top = k; w = q; } } const d = Math.min(1.55, 1.2 + top * .4); return move(seat.f || 0, at(w, d, .52), at(w * .8, d * .82, .4), [m.x, y - .02, m.z], [m.x, y - .02, m.z], 44); };
  return { move, wide, near, person, here, eye, over, cafe, watch, trail, screen, at, C, room };
}
// The camera's place at k (0 to 1) of a shot: it starts and ends softly but never quite stands still.
export function pose(s, k, cam, look) { const e = k * k * (3 - 2 * k) * .45 + k * .55, y = s.f * FH; cam.set(mid(s.p.x, s.q.x, e), mid(s.p.y, s.q.y, e) + y, mid(s.p.z, s.q.z, e)); look.set(mid(s.t.x, s.u.x, e), mid(s.t.y, s.u.y, e) + y, mid(s.t.z, s.u.z, e)); s.live?.(cam, look); }
