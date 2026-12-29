// The picture after drawing: soft contact shade from depth at half size, a little glow, film colours. One pass over the scene, not two.
import * as THREE from 'three';

const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; const scene = new THREE.Scene(); scene.add(quad);
const VS = 'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;\n' + fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const val = v => ({ value: v }), half = (n = false) => new THREE.WebGLRenderTarget(4, 4, { type: n ? THREE.UnsignedByteType : THREE.HalfFloatType, depthBuffer: false });
export class Post {
  constructor(r, s, c, samples = 4) {
    this.r = r; this.s = s; this.c = c; this.px = 1; this.w = this.h = 4; this.ao = { enabled: true, n: 12 }; this.glow = { enabled: true }; this.make(samples); this.a0 = half(true); this.a1 = half(true); this.b = [0, 1, 2, 3].map(() => half()); this.k = [0, 1, 2].map(() => half());
    this.mA = mat(`uniform highp sampler2D d; uniform mat4 P, Q; uniform vec2 s; uniform float R;
      vec3 at(vec2 q) { vec4 v = Q * vec4(vec3(q, texture2D(d, q).r) * 2. - 1., 1.); return v.xyz / v.w; }
      void main() { float z = texture2D(d, u).r; if (z > .99999) { gl_FragColor = vec4(1., 0., 0., 1.); return; } vec3 p = at(u); vec3 l = p - at(u - vec2(s.x, 0.)), r = at(u + vec2(s.x, 0.)) - p, b = p - at(u - vec2(0., s.y)), t = at(u + vec2(0., s.y)) - p; vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(b.z) < abs(t.z) ? b : t));
        float o = 0., a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, k = min(R * P[1][1] / -p.z * .5, .22); vec2 asp = vec2(P[0][0] / P[1][1], 1.);
        for (int i = 0; i < N; i++) { float f = (float(i) + .5) / float(N), a = a0 + float(i) * 2.399963; vec3 v = at(u + vec2(cos(a), sin(a)) * asp * k * f) - p; float q = dot(v, v), e = max(0., 1. - q / (R * R)); o += e * max(0., dot(v, n) - .012 - .0016 * -p.z) / (q + .003) * sqrt(q + .003); }
        gl_FragColor = vec4(clamp(1. - o * 2.6 / float(N), 0., 1.), clamp(-p.z / 120., 0., 1.), fract(clamp(-p.z / 120., 0., 1.) * 255.), 1.); }`, { d: val(null), P: val(null), Q: val(null), s: val(new THREE.Vector2()), R: val(.55) }); this.mA.defines = { N: 12 };
    this.mB = mat(`uniform sampler2D t; uniform vec2 s; float z(vec4 q) { return q.g + q.b / 255.; } void main() { vec4 c = texture2D(t, u); float o = c.r * .2, w = .2, d = z(c); for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec4 q = texture2D(t, u + s * float(i)); float k = .2 * exp(-float(i * i) * .09) * max(0., 1. - abs(z(q) - d) / (d * .03 + .0004)); o += q.r * k; w += k; } gl_FragColor = vec4(o / w, c.gba); }`, { t: val(null), s: val(new THREE.Vector2()) });
    this.mD = mat(`uniform sampler2D t; uniform vec2 s; uniform float c; void main() { vec3 a = vec3(0.); for (int i = 0; i < 4; i++) { vec3 q = min(texture2D(t, u + s * vec2(float(i & 1) * 2. - 1., float(i >> 1) * 2. - 1.)).rgb, vec3(6.)); a += c > 0. ? q * smoothstep(c, c + .9, max(q.r, max(q.g, q.b))) : q; } gl_FragColor = vec4(a * .25, 1.); }`, { t: val(null), s: val(new THREE.Vector2()), c: val(0) });
    this.mU = mat(`uniform sampler2D t, o; uniform vec2 s; void main() { vec3 a = texture2D(t, u).rgb * 4.; a += (texture2D(t, u + vec2(s.x, 0.)) + texture2D(t, u - vec2(s.x, 0.)) + texture2D(t, u + vec2(0., s.y)) + texture2D(t, u - vec2(0., s.y))).rgb * 2.; a += (texture2D(t, u + s) + texture2D(t, u - s) + texture2D(t, u + vec2(s.x, -s.y)) + texture2D(t, u + vec2(-s.x, s.y))).rgb; gl_FragColor = vec4(texture2D(o, u).rgb + a / 16. * .8, 1.); }`, { t: val(null), o: val(null), s: val(new THREE.Vector2()) });
    this.mO = mat(`uniform sampler2D t, a, g; uniform float kA, kG, e, v, kH, zH, kC; uniform sampler2D h; uniform vec2 s;
      vec3 aces(vec3 c) { c *= e / .6; c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.); }
      void main() { vec3 c = texture2D(t, u).rgb; if (kA > 0.) { float o = texture2D(a, u).r; c *= mix(vec3(1.), mix(vec3(o) + vec3(.055, .025, 0.) * (1. - o), vec3(1.), smoothstep(1.2, 3., max(c.r, max(c.g, c.b)))), kA); } if (kG > 0.) c += texture2D(g, u).rgb * kG;
        c = aces(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.07 - kC * .12); if (kC > 0.) { vec3 g = sqrt(clamp(c, 0., 1.)); g = mix(g, g * g * (3. - 2. * g), kC); c = g * g; } vec2 q = u - .5; c *= 1. - v * smoothstep(.18, .85, dot(q, q) * 1.9); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; gl_FragColor = vec4(kH > 0. ? mix(c, texture2D(h, .5 + (u - .5) * (1. - zH)).rgb, kH) : c, 1.); }`, { h: val(null), kH: val(0), zH: val(0), kC: val(0), t: val(null), a: val(null), g: val(null), kA: val(1), kG: val(.1), e: val(1), v: val(.2), s: val(new THREE.Vector2()) });
  }
  make(samples) { this.rt?.dispose(); this.samples = samples; const d = new THREE.DepthTexture(this.w, this.h, THREE.UnsignedIntType); this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples, depthTexture: d }); }
  setPixelRatio(p) { this.px = p; }
  setSize(w, h) { const W = this.w = Math.max(2, Math.floor(w * this.px)), H = this.h = Math.max(2, Math.floor(h * this.px)), q = n => [Math.max(1, W >> n), Math.max(1, H >> n)]; this.rt.setSize(W, H); this.a0.setSize(...q(1)); this.a1.setSize(...q(1)); this.b.forEach((t, i) => t.setSize(...q(i + 1))); this.k.forEach((t, i) => t.setSize(...q(i + 1))); }
  // Keeps the last picture, so that the next one can come up through it. mix: how much of it still shows.
  hold() {
    this.seen ||= [half(true), half(true)]; const o = this.mO.uniforms; if (!o.t.value) return; const [a, b] = this.seen; b.setSize(this.w, this.h); this.pass(this.mO, b); this.seen = [b, a]; o.h.value = b.texture; o.kH.value = 1; o.zH.value = 0; this.r.setRenderTarget(null);
  }
  set mix(v) { this.mO.uniforms.kH.value = v; }
  // The kept picture goes on moving forward: 0 is as it was, .05 is a twentieth nearer.
  set push(v) { this.mO.uniforms.zH.value = v; }
  get mix() { return this.mO.uniforms.kH.value; }
  pass(m, to) { quad.material = m; this.r.setRenderTarget(to); this.r.render(scene, cam); }
  render() {
    const r = this.r, sh = r.shadowMap.needsUpdate, o = this.mO.uniforms; r.setRenderTarget(this.rt); r.render(this.s, this.c); const calls = { ...r.info.render }; this.stat = calls; void sh;
    if (this.ao.enabled) { const a = this.mA; if (a.defines.N !== this.ao.n) { a.defines.N = this.ao.n; a.needsUpdate = true; } a.uniforms.d.value = this.rt.depthTexture; a.uniforms.P.value = this.c.projectionMatrix; a.uniforms.Q.value = this.c.projectionMatrixInverse; a.uniforms.s.value.set(1 / this.w, 1 / this.h); this.pass(a, this.a0); const b = this.mB.uniforms; b.t.value = this.a0.texture; b.s.value.set(1 / this.a0.width, 0); this.pass(this.mB, this.a1); b.t.value = this.a1.texture; b.s.value.set(0, 1 / this.a0.height); this.pass(this.mB, this.a0); }
    if (this.glow.enabled) { const d = this.mD.uniforms; let src = this.rt; for (let i = 0; i < 4; i++) { d.t.value = src.texture; d.s.value.set(.5 / src.width, .5 / src.height); d.c.value = i ? 0 : 1; this.pass(this.mD, this.b[i]); src = this.b[i]; } const q = this.mU.uniforms; for (let i = 2; i >= 0; i--) { q.t.value = src.texture; q.o.value = this.b[i].texture; q.s.value.set(1 / src.width, 1 / src.height); this.pass(this.mU, this.k[i]); src = this.k[i]; } o.g.value = this.k[0].texture; }
    o.t.value = this.rt.texture; o.a.value = this.a0.texture; o.kA.value = this.ao.enabled ? 1 : 0; o.kG.value = this.glow.enabled ? .09 : 0; o.e.value = r.toneMappingExposure; o.kC.value = this.rich || 0; this.pass(this.mO, null);
  }
}
