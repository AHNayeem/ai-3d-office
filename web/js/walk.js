// Walking through the office yourself, seen from eye height. Keys or the on-screen pad to walk, drag to look, click the floor to go there.
import * as THREE from 'three';
import { open, findPath, FH, DOOR, LIFT } from './plan.js';

const EYE = 1.62, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export class Walk {
  constructor(view) {
    this.v = view; this.on = false; this.f = 0; this.x = this.z = this.yaw = this.pitch = 0; this.keys = new Set(); this.stick = [0, 0]; this.path = null; this.goal = null; this.vel = [0, 0]; this.bob = 0;
    const c = view.canvas; let at = null; c.addEventListener('pointerdown', e => { if (this.on) { at = [e.clientX, e.clientY, e.pointerId]; try { c.setPointerCapture(e.pointerId); } catch { } } });
    c.addEventListener('pointermove', e => { if (!this.on || !at || at[2] !== e.pointerId) return; const k = .0042, dx = e.clientX - at[0], dy = e.clientY - at[1]; if (Math.abs(dx) + Math.abs(dy) < 1) return; this.goal = null; this.yaw += dx * k; this.pitch = Math.max(-1.1, Math.min(1, this.pitch + dy * k)); at[0] = e.clientX; at[1] = e.clientY; });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => at = null);
  }
  // Begin outside the main entrance, or in front of the lift on an upper floor.
  start(f = 0) { this.on = true; f ? this.lift(f) : Object.assign(this, { f: 0, x: DOOR, z: 27.6, yaw: 0, pitch: -.02 }); this.path = this.goal = null; this.vel = [0, 0]; this.keys.clear(); this.apply(); }
  stop() { this.on = false; this.keys.clear(); this.stick = [0, 0]; this.path = this.goal = null; }
  lift(f) { Object.assign(this, { f, x: LIFT.x, z: LIFT.front + .1, yaw: Math.PI, pitch: -.04 }); this.path = this.goal = null; }
  // Turn to look at a point in the room.
  look(x, y, z) { const d = Math.hypot(x - this.x, z - this.z); this.goal = [Math.atan2(this.x - x, this.z - z), Math.max(-1, Math.min(1, Math.atan2(y - this.f * FH - EYE, d)))]; }
  to(x, z) { this.path = findPath(this.x, this.z, x, z, this.f); this.goal = null; }
  ok(x, z) {
    if (!open(x, z, this.f)) return false;
    for (const a of this.v.actors.values()) if (a.on && !a.ride && a.floor === this.f) { const d = Math.hypot(a.pos.x - x, a.pos.z - z); if (d < .5 && d < Math.hypot(a.pos.x - this.x, a.pos.z - this.z)) return false; }
    return true;
  }
  update(dt) {
    const K = this.keys, on = (...l) => l.some(k => K.has(k)) ? 1 : 0; let fw = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - this.stick[1], sd = on('KeyD') - on('KeyA'), tn = on('ArrowLeft', 'KeyQ') - on('ArrowRight', 'KeyE') - this.stick[0]; const fast = on('ShiftLeft', 'ShiftRight') ? 3.4 : 1.9;
    if (tn) { this.yaw += tn * 1.7 * dt; this.goal = null; } if (fw || sd) this.path = null; let vx = 0, vz = 0;
    if (this.path) {
      let q = this.path[0]; while (q && Math.hypot(q.x - this.x, q.z - this.z) < .16) { this.path.shift(); q = this.path[0]; } if (!q) this.path = null;
      else { const a = Math.atan2(this.x - q.x, this.z - q.z), d = Math.hypot(q.x - this.x, q.z - this.z); this.yaw = turnTo(this.yaw, a, Math.min(1, dt * 3.2)); this.pitch += (-.06 - this.pitch) * Math.min(1, dt * 2); vx = (q.x - this.x) / d * 1.9; vz = (q.z - this.z) / d * 1.9; }
    } else if (fw || sd) { const n = Math.max(1, Math.hypot(fw, sd)), s = Math.sin(this.yaw), c = Math.cos(this.yaw); vx = (-s * fw + c * sd) / n * fast; vz = (-c * fw - s * sd) / n * fast; }
    if (this.goal) { const k = Math.min(1, dt * 5); this.yaw = turnTo(this.yaw, this.goal[0], k); this.pitch += (this.goal[1] - this.pitch) * k; }
    const e = this.path ? 1 : Math.min(1, dt * 9); this.vel[0] += (vx - this.vel[0]) * e; this.vel[1] += (vz - this.vel[1]) * e;
    const mx = this.vel[0] * dt, mz = this.vel[1] * dt, ox = this.x, oz = this.z, n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / .1)); for (let i = 0; i < n; i++) { const x = this.x + mx / n, z = this.z + mz / n; if (this.path) { this.x = x; this.z = z; continue; } if (this.ok(x, this.z)) this.x = x; if (this.ok(this.x, z)) this.z = z; } // a found path is already clear
    const went = Math.hypot(this.x - ox, this.z - oz); this.bob += went * 4.4;
    this.apply();
  }
  apply() { const c = this.v.cam, y = this.f * FH + EYE + Math.sin(this.bob) * .012; c.position.set(this.x, y, this.z); c.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); this.v.ctl.target.set(this.x - Math.sin(this.yaw), y, this.z - Math.cos(this.yaw)); }
}
