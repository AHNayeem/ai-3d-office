// Where the tour's camera stands. Every shot is a calm move of a few hand widths at the height of the eyes, close to people.
import * as THREE from 'three';
import { ROOMS, FH } from './plan.js';
import { site, put } from './layouts.js';
import { isSitting } from './people.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), mid = (a, b, k) => a + (b - a) * k;
export function shots(view, sim) {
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
  const dev = eye([8.6, 1.66, 12.4], [8.2, 1.62, 11.9], [4, 1.05, 7.4], [4, 1.05, 7.4], 62, 0, 'dev'), desk = room('recep') && eye([26.2, 1.6, 20.2], [25.7, 1.56, 19.8], [22.8, 1.25, 15], [23, 1.25, 15]);
  const up = view.org.floors.length > 1, S = {
    hello: [over([39, 17, 47], [35, 15.4, 45], [18.2, 0, 12.4]), eye([C ? 27.4 : 29.8, 1.62, C ? 20.6 : 21.7], [C ? 27 : 29.2, 1.6, C ? 20.2 : 21.3], [22.8, 1.25, 15.2], [22.9, 1.25, 15.2], 60), eye([17.9, 1.6, 17.9], [17.4, 1.58, 17.5], [14.5, 1.1, 13.2], [14.4, 1.1, 13.2], 60, 0, 'ceo')],
    door: [eye([25.4, 1.6, 28.6], [24.7, 1.58, 27.7], [23.2, 1.45, 23], [23.2, 1.45, 23], 50), eye([23.6, 1.6, 19.7], [23.3, 1.56, 20], [21.7, 1.2, 21.3], [21.7, 1.2, 21.3], 46), person(['s3', 's4', 'recep1', 'recep2'], { fov: 48 }, desk), person(['s3', 's4', 'recep1', 'recep2'], { fov: 48 }, desk)],
    visitor: [eye([24, 1.62, 22.4], [24.2, 1.58, 22], [25.6, 1.25, 20.1], [25.6, 1.25, 20.1], 48), person('hr', {}, () => wide('hr')), eye([28.9, 1.6, 21.6], [29.4, 1.56, 21.2], [33.4, .95, 17.2], [33.2, .95, 17.2], 60, 0, 'lounge')],
    teams: [dev, person('dev', {}, () => wide('dev')), person('work', { turn: 1.2 }, () => wide('work')), person('fin', {}, () => wide('fin')), person('hr', {}, () => wide('hr'))],
    tasks: [person('dev', { turn: 1.3 }, () => wide('dev')), dev, person('work', {}, () => wide('work'))],
    track: [over([39, 17, 47], [36, 16, 45.5], [18.2, 0, 12.4]), over([31, 12, 40], [29.4, 11.2, 38.6], [18.6, 0, 13.4], null, 36)],
    ceo: [eye([17.9, 1.6, 17.9], [17.5, 1.57, 17.4], [14.6, 1.1, 13], [14.6, 1.1, 13], 58, 0, 'ceo'), person(['ceo'], { dist: 1.7 }, () => wide('ceo')), person(['ceo'], { dist: 1.9, turn: 1.3 }, () => wide('ceo'))],
    meeting: [eye([30.8, 1.62, 4.15], [30.4, 1.58, 4], [26.4, 1.05, 1.1], [26.6, 1.05, 1.1], 60, 0, 'meet'), () => { const a = here('meet', q => q.say > 0) || here('meet'); return a ? near(a, { dist: 1.9, fov: 50 }) : wide('meet'); }],
    breaks: [C ? cafe : eye([17.2, 1.62, 9.6], [17.7, 1.58, 9], [20.6, 1.15, 2], [20.6, 1.15, 2], 58), () => wide('lib')],
    agents: [over([33, 13.5, 34], [31, 12.6, 33], [18.6, .4, 11.4], null, 36), () => ({ ...wide('work', 62), agents: 1 }), over([37, 6.4, 1.5], [35.6, 6, .6], [18.5, -.4, -9.4], null, 40), () => wide('it'), () => wide('it')],
    safety: [eye([C ? 19.6 : 20.4, 1.62, C ? 3.6 : 6.2], [C ? 19.8 : 20.6, 1.58, C ? 3.4 : 5.6], [21, 1.15, 1.2], null, 58, 0, C ? 'coffee' : ''), eye([23.3, 1.62, 15.9], [23.3, 1.58, 16.7], [23.2, 1.2, 23], null, 54), up ? eye([22.9, 1.6, 26.6], [22.5, 1.58, 26.3], [19.6, .8, 24.2], null, 60, 1) : eye([24.4, 1.6, 28], [24, 1.58, 27.6], [20.1, .8, 24.6], null, 56)],
    ask: [over([31, 12, 40], [29.4, 11.2, 38.6], [18.6, 0, 13.4], null, 36), person('work', { turn: 2.2, dist: 2.3, fov: 54 }, () => wide('work')), C ? cafe : eye([17.2, 1.62, 9.6], [17.7, 1.58, 9], [20.6, 1.15, 2], [20.6, 1.15, 2], 58)],
    bye: [over([31, 12, 40], [29.4, 11.2, 38.6], [18.6, 0, 13.4], null, 36), over([33, 13.6, 43], [40, 18, 49.5], [18.4, 0, 12.6], null, 34)],
  };
  return { S, wide, near };
}
// The camera's place at k (0 to 1) of a shot: it starts and ends softly but never quite stands still.
export function pose(s, k, cam, look) { const e = k * k * (3 - 2 * k) * .45 + k * .55, y = s.f * FH; cam.set(mid(s.p.x, s.q.x, e), mid(s.p.y, s.q.y, e) + y, mid(s.p.z, s.q.z, e)); look.set(mid(s.t.x, s.u.x, e), mid(s.t.y, s.u.y, e) + y, mid(s.t.z, s.u.z, e)); }
