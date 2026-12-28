// One lighting model shared by everything in the building.
// Theatre lighting: the catwalk rigs hit the court, the maple throws warm light back up into the stands,
// the jumbotron adds its own colour, and the rest of the house falls into dark navy.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uHouse: { value: 0.5 },
  uKey: { value: 1 },
  uCheer: { value: 0 },
  uWave: { value: 0 },
  uScreen: { value: new THREE.Color(0.32, 0.8, 0.66) },
  uFlash: { value: 0 },
  uSweep: { value: 0 },
  uClear: { value: 0 }, // uClear: 0 is the moody seat view, 1 is the bright broadcast picture used in play
};

// phones get a leaner version of the same light
export const LITE = matchMedia('(pointer: coarse)').matches;
export const LIGHT =
  (LITE ? '#define LITE\n' : '') +
  /* glsl */ `
uniform float uTime, uHouse, uKey, uFlash, uClear; uniform vec3 uScreen;
const vec3 KEYC = vec3(1.0, .955, .89);
const vec3 MAPLE = vec3(.96, .76, .54);
const vec3 HAZE = vec3(0.0358, 0.0454, 0.0691);
float hash1(float n){ return fract(sin(n) * 43758.5453); }
float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash2(i), hash2(i+vec2(1,0)), f.x), mix(hash2(i+vec2(0,1)), hash2(i+vec2(1,1)), f.x), f.y); }
float keyMask(vec3 P){ vec2 d = max(abs(P.xz) - vec2(14.9, 8.4), 0.); float o = dot(d, d); return exp(-o * .06) * .985 + .015 * exp(-o * .004); }
vec3 bounceLight(vec3 P, vec3 N){
  vec3 s = vec3(0.);
  #ifdef LITE
  for (int i = -1; i <= 1; i++) { vec3 l = vec3(float(i) * 9.5, 0., clamp(P.z, -4., 4.)) - P; float d2 = dot(l, l) + 5.; l *= inversesqrt(d2); s += max(dot(N, l) * .72 + .28, 0.) * max(-l.y, 0.) * 46.4 / d2; }
  return s * MAPLE * uKey * 1.15;
  #endif
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j += 2) {
    vec3 l = vec3(float(i) * 9.5, 0., float(j) * 3.8) - P; float d2 = dot(l, l) + 3.; l *= inversesqrt(d2);
    s += max(dot(N, l) * .72 + .28, 0.) * max(-l.y, 0.) * 23.2 / d2;
  }
  return s * MAPLE * uKey * 1.15;
}
vec3 screenLight(vec3 P, vec3 N){
  vec3 l = vec3(0., 12., 0.) - P; float d2 = dot(l, l) + 20.; l *= inversesqrt(d2);
  return uScreen * max(dot(N, l) * .7 + .3, 0.) * 34. / d2 * (.35 + .65 * (1. - abs(l.y)));
}
vec3 shade(vec3 P, vec3 N, vec3 V, vec3 alb, float gloss, float ao){
  float k = keyMask(P) * uKey; vec3 dif = vec3(0.); float sp = 0.; float rg = mix(.78, .14, sqrt(gloss)), a2 = rg * rg * rg * rg;
  for (int i = 0; i < 4; i++) {
    vec3 L = normalize(vec3(i < 2 ? .42 : -.42, .84, (i == 0 || i == 2) ? .50 : -.50));
    float wt = i == 0 ? .92 : i == 1 ? .34 : i == 2 ? .30 : .56; float nl = max(dot(N, L), 0.); dif += nl * wt * KEYC;
    vec3 Hv = normalize(L + V); float nh = max(dot(N, Hv), 0.), dn = nh * nh * (a2 - 1.) + 1.; sp += a2 / (3.1416 * dn * dn) * nl * wt * (.04 + .96 * pow(1. - max(dot(Hv, V), 0.), 5.));
  }
  vec3 c = alb * (dif * k + (bounceLight(P, N) + screenLight(P, N) + (N.y * .35 + .65) * (uHouse * vec3(0.1540, 0.1720, 0.2117) + uClear * vec3(.150, .150, .172))) * ao + uFlash * .5);
  float fr = pow(1. - max(dot(N, V), 0.), 4.);
  c += KEYC * min(sp, 6.) * k * 1.5
  #ifdef LITE
  + MAPLE * .02 * uKey * fr * ao;
  #else
  + (bounceLight(P, reflect(-V, N)) * .5 + screenLight(P, reflect(-V, N)) * .5) * (gloss * .35 + fr * .5) * ao;
  #endif
  return c;
}
vec3 haze(vec3 c, vec3 P, vec3 cam){
  float d = distance(P, cam) * (1. - uClear * .9); float f = 1. - exp(-d * .0062);
  vec3 h = HAZE * (uHouse * .55 + .45) + MAPLE * .024 * uKey * exp(-max(P.y - 2., 0.) * .09);
  return mix(c, h, f);
}`;

const VERT = /* glsl */ `
attribute vec3 color; attribute float aAo; attribute float aGloss;
varying vec3 vP, vN, vC; varying float vAo, vG;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; vAo = aAo; vG = aGloss;
  gl_Position = projectionMatrix * viewMatrix * w; }`;

// Solid, lit, vertex-coloured. Used for concrete, steel, padding, housings.
export function solidMat(extra = '') {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: U,
    vertexShader: VERT,
    fragmentShader:
      LIGHT +
      /* glsl */ `
    varying vec3 vP, vN, vC; varying float vAo, vG;
    void main(){ vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.); vec3 V = normalize(cameraPosition - vP); vec3 alb = vC;
      float n = noise2(vP.xz * 2.3 + vP.y) * .5 + noise2(vP.xz * 9. + vP.y * 7.) * .3; alb *= .88 + n * .26;
      ${extra}
      vec3 c = shade(vP, N, V, alb, vG, vAo);
      if (vP.z > 25.5 && abs(vP.x + 4.5) < 1.9 && vP.y > 6.0 && vP.y < 9.5) { // strip lights in the walk-in tunnel
        for (int i = 0; i < 5; i++) { vec3 l = vec3(-4.5, 8.75, 27.66 + float(i) * 3.2) - vP; float d2 = dot(l, l); l *= inversesqrt(d2); float s = pow(max(dot(N, normalize(l + V)), 0.), 40.) * vG; c += (alb * max(dot(N, l) * .85 + .15, 0.) + s * .5) * vec3(1., .88, .72) * 1.45 / (.5 + d2 * .75); }
        if (N.y > .9 && vP.y < 6.3) { vec3 rf = reflect(-V, N); rf.xz += (noise2(vP.xz * 14.) - .5) * .05; vec3 hp = vP + rf * (8.94 - vP.y) / max(rf.y, .05); float m = 0.; for (int i = 0; i < 5; i++) { vec2 q = abs(hp.xz - vec2(-4.5, 27.66 + float(i) * 3.2)) - vec2(.08, .7); float bl = .05 + (8.94 - vP.y) * .05; m += smoothstep(bl, -bl, q.x) * smoothstep(bl * 3., -bl, q.y); } float f = .06 + .94 * pow(1. - max(V.y, 0.), 4.); c += vec3(1., .9, .76) * m * f * 2.4 * (.55 + .45 * noise2(vP.xz * vec2(1.3, .7)));
          float jt = min(abs(fract(vP.z / 2.4) - .5), .5); c *= .75 + .25 * smoothstep(.0, .006, abs(jt - .5) * 1.) * 1.; } }
      gl_FragColor = vec4(haze(c, vP, cameraPosition), 1.); }`,
  });
}

// Collects boxes and quads into one mesh.
export class Builder {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.a = [];
    this.g = [];
  }
  quad(a, b, c, d, col, ao = 1, gloss = 0.1) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((v) => v / l);
    const A = Array.isArray(ao) ? ao : [ao, ao, ao, ao];
    for (const [v, i] of [
      [a, 0],
      [b, 1],
      [c, 2],
      [a, 0],
      [c, 2],
      [d, 3],
    ]) {
      this.p.push(...v);
      this.n.push(...n);
      this.c.push(...col);
      this.a.push(A[i]);
      this.g.push(gloss);
    }
    return this;
  }
  // box at centre, size, optional quaternion
  box(cx, cy, cz, sx, sy, sz, col, gloss = 0.15, q = null, ao = 1) {
    const x = sx / 2,
      y = sy / 2,
      z = sz / 2,
      C = [
        [-x, -y, -z],
        [x, -y, -z],
        [x, y, -z],
        [-x, y, -z],
        [-x, -y, z],
        [x, -y, z],
        [x, y, z],
        [-x, y, z],
      ].map((v) => {
        const w = new THREE.Vector3(...v);
        if (q) w.applyQuaternion(q);
        return [w.x + cx, w.y + cy, w.z + cz];
      });
    for (const f of [
      [4, 5, 6, 7],
      [1, 0, 3, 2],
      [5, 1, 2, 6],
      [0, 4, 7, 3],
      [7, 6, 2, 3],
      [0, 1, 5, 4],
    ])
      this.quad(C[f[0]], C[f[1]], C[f[2]], C[f[3]], col, ao, gloss);
    return this;
  }
  beam(a, b, w, col, gloss = 0.3) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A),
      l = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()),
      m = A.add(B).multiplyScalar(0.5);
    return this.box(m.x, m.y, m.z, w, w, l, col, gloss, q);
  }
  geo(geom, col, gloss = 0.2, ao = 1) {
    // append any three geometry, already placed
    const g = geom.index ? geom.toNonIndexed() : geom,
      P = g.attributes.position.array,
      N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]);
      this.n.push(N[i], N[i + 1], N[i + 2]);
      this.c.push(...col);
      this.a.push(ao);
      this.g.push(gloss);
    }
    return this;
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(),
      f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3));
    g.setAttribute('normal', f(this.n, 3));
    g.setAttribute('color', f(this.c, 3));
    g.setAttribute('aAo', f(this.a, 1));
    g.setAttribute('aGloss', f(this.g, 1));
    this.p = this.n = this.c = this.a = this.g = null;
    return new THREE.Mesh(g, mat);
  }
}

export const lin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
export const REFLECT = 1; // layer mirrored in the hardwood
export const b64 = (s, T) => {
  const r = atob(s),
    u = new Uint8Array(r.length);
  for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i);
  return new T(u.buffer);
};
