// The player: a skinned figure posed by inverse kinematics, plus the ball.
import * as THREE from 'three';
import { NAVY, MINT, TEAL, WHITE, WRAP, ribbons, mark } from './palette.js';
import { U, LIGHT, REFLECT, b64 } from './light.js';
import MESH from './meshes.js';

const M = MESH.player,
  V3 = THREE.Vector3,
  Q4 = THREE.Quaternion,
  RIG = M.rig,
  BI = {};
RIG.forEach((b, i) => (BI[b] = i));
const J = {};
for (const k in M.joints) J[k] = new V3(...M.joints[k]);
const v = (x, y, z) => new V3(x, y, z),
  f1 = (x) => x.toFixed(5);
export const SCALE = 0.96; // a compact body under a big head
// caricature: which bones grow, about which point, and by how much (across, along, deep)
// The head is stored life-size so its paint lines up, and grown here. Everything else is already in proportion.
const HK = M.hs,
  TOON = { head: [HK * 0.985, HK, HK * 0.97], neck: [1.2, 1, 1.2] };
// Poses are written for a six-foot-odd human. He is a figurine, so every target is squeezed into his proportions on the way in, and back out again on the way to the ball.
const KN = [
    [0, 0],
    [0.095, J.footL.y],
    [0.97, J.thighL.y],
    [1.49, J.armL.y],
    [2.29, J.armL.y + 0.74],
  ],
  lerpK = (y, a, b) => {
    let i = 0;
    while (i < KN.length - 2 && y > KN[i + 1][a]) i++;
    const p = KN[i],
      q = KN[i + 1];
    return p[b] + ((q[b] - p[b]) * (y - p[a])) / (q[a] - p[a]);
  };
export const warpY = (y) => lerpK(y, 0, 1),
  unwarpY = (y) => lerpK(y, 1, 0);
const wide = (y) => 0.84 + 0.16 * Math.max(0, Math.min(1, (y - 0.2) / 0.6));

// ---- the uniform, drawn flat: x runs round the body in metres from the breastbone, y is height. One canvas covers jersey and shorts.
const ARC = [M.arc[0] * 0.4, 0.16, 0.122],
  AK = ARC[2] / ARC[1],
  PER = Math.PI * (ARC[1] + ARC[2]),
  KY0 = 0.47,
  KY1 = 1.62,
  WH = 1.1288;
function decal() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  mark(g, 128, 128, 78, '#fff');
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
// Caleb's three jerseys. The field, the wide current, the thin current, and the piping.
export const KITS = [
  { name: 'dusk', field: NAVY, wide: MINT, thin: TEAL, pipe: WHITE },
  { name: 'sand', field: WHITE, wide: TEAL, thin: MINT, pipe: NAVY },
  { name: 'slate', field: TEAL, wide: WHITE, thin: MINT, pipe: WHITE },
];
function kit(mobile, K) {
  const W = mobile ? 1024 : 2048,
    H = Math.round((W * (KY1 - KY0)) / PER),
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'),
    S = W / PER,
    X = (x) => (x / PER + 0.5) * W,
    Y = (y) => (KY1 - y) * S;
  g.fillStyle = K.field;
  g.fillRect(0, 0, W, H);
  const cols = { dark: null, mint: K.wide, teal: K.thin };
  // front: the stream splits round the middle of the chest, cut at the side seams like the pattern piece. The back stays plain.
  g.save();
  g.beginPath();
  g.rect(X(-PER / 4), 0, W / 2, Y(1.1));
  g.clip();
  g.translate(X(0), Y(1.305));
  g.scale(S * 0.0066, S * 0.006);
  ribbons(g, WRAP, cols);
  g.restore();
  // shorts: the same currents run down the outside of each leg
  for (const m of [-1, 1])
    for (const o of [-PER, 0, PER]) {
      const band = (a, w, col) => {
        g.fillStyle = col;
        g.beginPath();
        const n = 40,
          f = (i, e) => {
            const u = i / n,
              y = 1.1 - u * 0.66,
              x =
                (m * PER) / 4 +
                m *
                  (Math.sin(u * 3.0 - 0.5) * 0.04 +
                    a * (1 - 0.3 * u) +
                    e * w * (0.55 + 0.75 * Math.sin(u * 2.7 + 0.2))) +
                o;
            return [X(x), Y(y)];
          };
        for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](...f(i, -1));
        for (let i = n; i >= 0; i--) g.lineTo(...f(i, 1));
        g.fill();
      };
      band(-0.064, 0.0045, K.thin);
      band(-0.03, 0.0125, K.wide);
      band(0.012, 0.008, K.wide);
      band(0.046, 0.004, K.thin);
    }
  // a mesh weave you only see up close
  g.globalAlpha = 0.05;
  g.strokeStyle = K.field === MINT ? NAVY : WHITE;
  g.lineWidth = S * 0.0016;
  for (let y = KY0; y < KY1; y += 0.012) {
    g.beginPath();
    g.moveTo(0, Y(y));
    g.lineTo(W, Y(y));
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
// his headshot, relit flat and tinted, plus masks for skin, hair and eyes
function faceMaps() {
  const mk = (px, sp) => {
    const c = document.createElement('canvas');
    c.width = 460;
    c.height = 540;
    const g = c.getContext('2d');
    g.fillStyle = px;
    g.fillRect(0, 0, 460, 540);
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    if (sp) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { g, t };
  };
  const col = mk('#e0b096', 1),
    msk = mk('#000');
  const im = new Image(),
    ready = new Promise((r) => {
      im.onload = () => {
        col.g.drawImage(im, 0, 0, 460, 540, 0, 0, 460, 540);
        msk.g.drawImage(im, 460, 0, 460, 540, 0, 0, 460, 540);
        col.t.needsUpdate = msk.t.needsUpdate = true;
        r();
      };
      im.onerror = () => r();
    });
  im.src = '/images/figure-face.webp';
  return {
    col: col.t,
    msk: msk.t,
    ready,
    cancel() {
      im.onload = im.onerror = null;
      im.removeAttribute('src');
    },
  };
}

const SKIN = `uniform mat4 uB[${RIG.length}]; attribute vec4 aSI, aSW; mat4 sk(){ ivec4 i = ivec4(aSI + .5); return uB[i.x] * aSW.x + uB[i.y] * aSW.y + uB[i.z] * aSW.z + uB[i.w] * aSW.w; }\n`;
// self shadow from the main rig: a depth map that follows the player around
const SHADOW = /* glsl */ `uniform sampler2D uSM; uniform mat4 uSMm;
float selfShadow(vec3 P, vec3 N){ vec4 q = uSMm * vec4(P + N * .012, 1.); vec3 s = q.xyz * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) return 1.; float r = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.28, o = 0.;
  for (int i = 0; i < 9; i++) { float a = r + float(i) * 2.4; o += step(s.z - .0016, texture2D(uSM, s.xy + vec2(cos(a), sin(a)) * .0046 * sqrt((float(i) + .5) / 9.)).r); } return o / 9.; }
// light that separates warm flesh from fabric: soft red bleed at the shadow edge, two highlight lobes
float SHK = 1.;
vec3 body(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float ao, vec3 wrap, float spec, float sheen){
  float k = keyMask(P) * uKey, sh = mix(1., selfShadow(P, N), SHK); vec3 dif = vec3(0.); float sp = 0.;
  for (int i = 0; i < 4; i++) { vec3 L = normalize(vec3(i < 2 ? .42 : -.42, .84, (i == 0 || i == 2) ? .50 : -.50)); float wt = i == 0 ? 1.02 : i == 1 ? .30 : i == 2 ? .26 : .50; float nl = dot(N, L); vec3 w = max((vec3(nl) + wrap) / (1. + wrap) / (1. + wrap), 0.); vec3 s = i == 0 ? mix(vec3(1.), pow(vec3(sh), 1. / (1. + wrap * 2.2)), smoothstep(-.05, .40, nl)) : vec3(1.); dif += w * wt * s;
    vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.), hv = max(dot(H, V), 0.); for (int j = 0; j < 2; j++) { float a = j == 0 ? rough * rough : rough * rough * .30; a *= a; float d = nh * nh * (a - 1.) + 1.; sp += a / (3.1416 * d * d) * max(nl, 0.) * wt * (j == 0 ? .7 : .3) * (.035 + .965 * pow(1. - hv, 5.)) * (i == 0 ? sh : 1.); } }
  float nv = max(dot(N, V), 0.), fz = pow(1. - nv, 3.); vec3 amb = (bounceLight(P, N) * 1.1 + screenLight(P, N) + (N.y * .35 + .65) * (uHouse * vec3(0.1540, 0.1720, 0.2117) + uClear * vec3(.150, .150, .172))) * ao;
  return .88 * (alb * (dif * KEYC * k * mix(ao, 1., .35) + amb + uFlash * .5) + KEYC * min(sp, 3.) * spec * k * ao + (alb * .6 + .1) * fz * sheen * (k * .8 + .1) * ao * (N.y * .4 + .6));
}\n`;

export function makePlayer(scene, { mobile } = {}) {
  const pos = (s, k = 16000) => {
      const p = b64(s, Int16Array),
        P = new Float32Array(p.length);
      for (let i = 0; i < p.length; i++) P[i] = p[i] / k;
      return new THREE.BufferAttribute(P, 3);
    },
    nor = (s) =>
      new THREE.BufferAttribute(
        Float32Array.from(b64(s, Int8Array), (x) => x / 127),
        3,
      );
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', pos(M.p));
  g.setAttribute('normal', nor(M.nr));
  const c = b64(M.c, Uint8Array),
    C = new Float32Array(M.n * 3),
    K = new Float32Array(M.n),
    col = new THREE.Color();
  for (let i = 0; i < M.n; i++) {
    col.setRGB(c[i * 4] / 255, c[i * 4 + 1] / 255, c[i * 4 + 2] / 255, THREE.SRGBColorSpace);
    C.set([col.r, col.g, col.b], i * 3);
    K[i] = c[i * 4 + 3];
  }
  g.setAttribute('aC', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aK', new THREE.BufferAttribute(K, 1));
  g.setAttribute('aO', new THREE.BufferAttribute(b64(M.o, Uint8Array), 2, true));
  g.setAttribute('aSI', new THREE.BufferAttribute(Float32Array.from(b64(M.si, Uint8Array)), 4));
  g.setAttribute('aSW', new THREE.BufferAttribute(b64(M.sw, Uint8Array), 4, true));
  g.setIndex(new THREE.BufferAttribute(b64(M.t, Uint16Array), 1));
  const uB = { value: RIG.map(() => new THREE.Matrix4()) },
    smT = new THREE.WebGLRenderTarget(1024, 1024, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
  smT.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType);
  const smU = { uSM: { value: smT.depthTexture }, uSMm: { value: new THREE.Matrix4() } };
  const H = M.head,
    FM = M.face;
  const HL = `uniform sampler2D tF, tM; const vec3 HC = vec3(${H.c.map(f1).join(', ')}); const float HS = ${f1(H.top / 0.134)};
    vec3 hs(vec3 p){ vec3 q = p - HC; return vec3(q.x / HS, q.y / HS + .011, q.z / HS + .074); }
    float line(vec3 q){ float side = mix(-.026, -.078, smoothstep(.006, -.085, q.z)); float k = smoothstep(.030, .062, q.z); return mix(side, .0600 - .020 * smoothstep(.050, .090, abs(q.x)), k * k * (3. - 2. * k)); }
    vec2 fuv(vec3 p){ return vec2(dot(vec3(p.xy, 1.), vec3(${FM[0].map(f1).join(', ')})) - 400., dot(vec3(p.xy, 1.), vec3(${FM[1].map(f1).join(', ')})) - 150.) / vec2(460., 540.); }
    const vec3 BC = vec3(${M.band.c.map(f1).join(', ')}), BU = vec3(${M.band.up.map(f1).join(', ')}); const float BH = ${f1(M.band.h)};
    float hairD(vec3 q, vec3 p, vec3 n){ return smoothstep(-.030, .010, q.y - line(q)); }\n`;
  const FT = faceMaps(),
    fU = { tF: { value: FT.col }, tM: { value: FT.msk } };
  const uShoe = { value: 0 },
    uBlink = { value: 0.12 },
    uCl = { value: [v(0, 0, 0), v(0, 0, 0), v(0, 0, 0)] };
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      ...smU,
      ...fU,
      uB,
      uCl,
      uShoe,
      uBlink,
      tJ: { value: null },
      uField: { value: new THREE.Color() },
      uPipe: { value: new THREE.Color() },
      tD: { value: decal() },
    },
    vertexShader:
      SKIN +
      'attribute vec3 aC; attribute float aK; attribute vec2 aO; varying vec3 vP, vN, vC, vB, vBn; varying float vK; varying vec2 vO; varying vec3 vS; uniform vec3 uCl[3]; void main(){ mat4 m = sk(); vec4 w = m * vec4(position, 1.); if (aK > 1.5 && aK < 2.5) { float h = smoothstep(' +
      f1(M.waist - 0.1) +
      ', ' +
      f1(M.hem - 0.02) +
      ', position.y); w.xyz += mix(uCl[1], uCl[0], smoothstep(-.06, .06, position.x)) * h; } else if (aK < .5 && position.y < .70 && position.y > .36) { float h = smoothstep(' +
      f1(M.waist - 0.1) +
      ', ' +
      f1(M.hem - 0.02) +
      ', position.y) * smoothstep(.38, .50, position.y); w.xyz += mix(uCl[1], uCl[0], smoothstep(-.06, .06, position.x)) * h; } else if (aK > .5 && aK < 1.5) w.xyz += uCl[2] * smoothstep(' +
      f1(M.waist + 0.18) +
      ', ' +
      f1(M.waist - 0.1) +
      ', position.y); vP = w.xyz; vN = normalize(mat3(m) * normal); vC = aC; vS = mat3(m) * (position - vec3(' +
      [H.c[0], H.c[1] + 0.012, H.c[2] - 0.085].map(f1).join(', ') +
      ')); vK = aK; vO = aO; vB = position; vBn = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    side: THREE.DoubleSide,
    fragmentShader:
      LIGHT +
      SHADOW +
      HL +
      /* glsl */ `uniform sampler2D tJ, tD; uniform vec3 uField, uPipe; uniform float uShoe, uBlink; varying vec3 vP, vN, vC, vB, vBn, vS; varying float vK; varying vec2 vO;
    const vec3 WR = vec3(${[J.handL.x, J.handL.y, J.handL.z].map(f1).join(', ')}), SH = vec3(${[J.armL.x, J.armL.y, J.armL.z].map(f1).join(', ')});
    vec3 kitC(vec3 p, float px){ float t = atan(p.x / ${f1(ARC[1])}, (p.z - ${f1(ARC[0])}) / ${f1(ARC[2])}); float s = ${f1((1 + AK) / 2)} * t + ${f1((1 - AK) / 4)} * sin(2. * t); float u = s * ${f1(ARC[1] / PER)}, ky = p.y > ${f1(M.waist)} ? ${f1(WH)} + (p.y - ${f1(M.waist)}) * ${f1((1.49 - WH) / (M.sh - M.waist))} : ${f1(WH)} - (${f1(M.waist)} - p.y) * ${f1((WH - 0.6) / (M.waist - M.hem))}, v = (ky - ${f1(KY0)}) / ${f1(KY1 - KY0)}; float u2 = fract(u); vec2 gx = vec2(dFdx(u), dFdx(v)), gy = vec2(dFdy(u), dFdy(v)); if (abs(gx.x) > .3) gx.x = dFdx(u2); if (abs(gy.x) > .3) gy.x = dFdy(u2); return textureGrad(tJ, vec2(u + .5, v), gx, gy).rgb; }
    vec3 bump(vec3 N, float h, float k){ vec3 dx = dFdx(vP), dy = dFdy(vP), a = cross(dy, N), b = cross(N, dx); float det = dot(dx, a); return normalize(abs(det) * N - sign(det) * (dFdx(h) * a + dFdy(h) * b) * k); }
    void main(){ vec3 N = normalize(vN) * (gl_FrontFacing ? 1. : -1.), V = normalize(cameraPosition - vP), a = vC, c; float px = length(fwidth(vB)); float ao = vO.x;
      if (vK < .5) { // skin, smooth as vinyl
        float rough = .46, head = smoothstep(HC.y - .100, HC.y - .070, vB.y);
        if (vB.y > HC.y - .125) { vec3 h = hs(vB); vec2 u = fuv(vB); float fw = texture2D(tM, u).r * smoothstep(.10, .40, vBn.z) * step(HC.y - .13, vB.y); a = mix(a, texture2D(tF, u).rgb, fw); float e = h.y - line(h) + (noise2(vec2(atan(vBn.x, vBn.z) * 60., vB.y * 90.)) - .5) * .008, ear = vO.y, d = smoothstep(-.044, .020, e) * (1. - ear) * step(-.10, h.y); vec2 st = vec2(atan(h.x, h.z + .02) * 150. + vB.y * 160., vB.y * 210.); float gr = noise2(st) * .5 + noise2(st * 2.1) * .5; a = mix(a, vec3(.150, .076, .035) * (.70 + .60 * gr), d * (.90 + .10 * gr)); rough = mix(rough, .62, d); }
        // white shooting sleeve on his shooting arm
        vec3 W = vec3(sign(vB.x) * WR.x, WR.yz), Ad = normalize(vec3(sign(vB.x) * SH.x, SH.yz) - W); float s = dot(vB - W, Ad); bool arm = abs(vB.x) > .235 && vB.y < ${f1(M.sh + 0.06)} && vB.y > .60; bool cloth = false; float cut = .372;
        if (arm && vB.x > 0. && s > .020 && s < cut) { cloth = true; float hem = smoothstep(.024, .022, min(s - .020, cut - s)); a = vec3(.90, .89, .87) * (1. - hem * .03); a = mix(a, vec3(0.1179, 0.1637, 0.2243), smoothstep(.0045, .0035, abs(s - cut + .032))); }
        if (cloth) { float m = 900.; vec2 w = fract(vec2(vB.x + vB.z, vB.y) * m) - .5; a *= 1. - .12 * smoothstep(.2, .5, length(w)) * clamp(1. - px * m * .5, 0., 1.); c = body(vP, N, V, a * .80, .75, mix(ao, 1., .75), vec3(.18), .20, .30); }
        else { vec3 Ns = normalize(mix(N, normalize(vS), .42 * head)); SHK = 1. - .72 * head; c = body(vP, Ns, V, a * .86, rough, mix(ao, 1., .55 + .20 * head), vec3(.50, .32, .26), .42, .22); c += a * head * uKey * .10; SHK = 1.; } }
      else if (vK < 1.5) { // jersey
        a = kitC(vB, px); a = mix(a, uPipe, step(vO.y, .5)); if (vO.y < .5) a *= .82 + .18 * sin((vB.x + vB.y + vB.z) * 2600.) * clamp(1. - px * 900., 0., 1.);
        float m = 1400.; vec2 w = fract(vec2(vB.x + vB.z * .6, vB.y) * vec2(m * .5, m * .36)) - .5; float hole = smoothstep(.30, .12, length(w)) * clamp(1. - px * m * .5, 0., 1.); a *= 1. - hole * .45; N = bump(N, noise2(vB.xy * 21. + 7.) * .0010, 1.); if (!gl_FrontFacing) a = uField * .55; c = body(vP, N, V, a * .95, .74, ao, vec3(.08, .06, .06), .34, .30); }
      else if (vK < 2.5) { // shorts
        a = kitC(vB, px); float inn = smoothstep(.10, .05, abs(vB.x)) * smoothstep(.45, .75, -vBn.x * sign(vB.x)); a = mix(a, uField, inn); vec2 dq = (vB.xy - vec2(-.150, ${f1(M.hem + 0.072)})) / .100 + .5; if (vBn.z > .1 && max(abs(dq.x - .5), abs(dq.y - .5)) < .49) a = mix(a, uPipe, texture2D(tD, dq).r); a = mix(a, uPipe, step(vO.y, .5) * (1. - step(${f1(M.waist - 0.06)}, vB.y))); a = mix(a, uField * .8, smoothstep(${f1(M.waist - 0.036)}, ${f1(M.waist - 0.034)}, vB.y));
        float m = 1400.; vec2 w = fract(vec2(vB.x + vB.z * .6, vB.y) * vec2(m * .5, m * .36)) - .5; a *= 1. - smoothstep(.30, .12, length(w)) * clamp(1. - px * m * .5, 0., 1.) * .30; N = bump(N, noise2(vB.xy * 15.) * .0014, 1.); if (!gl_FrontFacing) a = uField * .6; c = body(vP, N, V, a * .95, .60, ao, vec3(.07, .05, .05), .42, .30); }
      else if (vK < 4.5) { // eyes, and the lid that comes down over them
        vec2 u = fuv(vB); a = texture2D(tF, u).rgb; float lid = (u.y * 540. - 205.) / 50.; vec3 rf = reflect(-V, N); SHK = .15; vec3 Ns = normalize(mix(N, normalize(vS), .6)); if (lid < uBlink) { a = mix(vec3(.853, .527, .381) * .80, vec3(.07, .03, .02), smoothstep(uBlink - .20, uBlink - .06, lid)); c = body(vP, Ns, V, a * .86, .5, .85, vec3(.5, .32, .26), .3, 0.); }
        else { c = body(vP, Ns, V, a * .86, .30, .92, vec3(.5), .5, 0.) + a * uKey * .12; c += smoothstep(.965, .985, dot(rf, normalize(vec3(.42, .84, .5)))) * .5 * uKey; } SHK = 1.; }
      else if (vK < 6.5) { // white knit: headband and wristband
        float t = vO.y > .5 ? dot(vB, vec3(420., 300., 260.)) : dot(vB - BC, BU) * 900.; float kn = sin(t) * clamp(1. - px * 420., 0., 1.); a = vec3(.90, .89, .87) * (.95 + .05 * kn); if (vO.y < .5 && vBn.z > .3) { vec2 dq = vec2(vB.x, dot(vB - BC, BU)) / .024 + vec2(.5, .52); if (max(abs(dq.x - .5), abs(dq.y - .5)) < .49) a = mix(a, vec3(0.0209, 0.0286, 0.0493), texture2D(tD, dq).r); } SHK = .5; c = body(vP, N, V, a * .80, .85, .95, vec3(.22), .12, .30); SHK = 1.; }
      else if (vK < 7.5) { float t = vO.y, cuff = step(t, .22), rib = sin(atan(vB.z - ${f1(J.shinL.z)}, abs(vB.x) - ${f1((J.shinL.x + J.footL.x) / 2)}) * mix(44., 60., cuff)) * .5 + .5; a = vec3(.90, .89, .87) * (.90 + .10 * mix(1., rib, clamp(1. - px * 260., 0., 1.))); c = body(vP, N, V, a * .80, .85, ao, vec3(.20), .12, .30); }
      else if (vK > 9.5) { // the haircut
        vec2 q = vC.rg; float g = noise2(vec2(q.x * 260., q.y * 34.)) * .6 + noise2(vec2(q.x * 560., q.y * 60.)) * .4, tip = vO.y; a = mix(vec3(.088, .042, .018), vec3(.345, .190, .088), clamp(tip * .85 + (g - .5) * .55, 0., 1.)); vec3 T = normalize(cross(N, normalize(vS + vec3(0., .001, 0.)))); SHK = .45; c = body(vP, N, V, a * .92, .52, .55 + .45 * tip, vec3(.30, .24, .20), .30, .25); SHK = 1.; }
      else if (vK > 8.5) { vec3 rf = reflect(-V, N); c = vec3(.5) + pow(max(dot(rf, normalize(vec3(.42, .84, .5))), 0.), 6.) * 3.2 + pow(max(dot(rf, normalize(vec3(-.42, .84, -.5))), 0.), 10.) * 3.; c *= uKey; }
      else { // his shoes: a low-cut pair of our own, in three colourways. The mark on the side is the forked tail of the scissortail on his shorts
        vec2 r0 = vec2(abs(vB.x) - ${f1(M.shoe[3])}, vB.z - ${f1(J.footL.z)}); vec3 l = vec3(${f1(Math.cos(M.shoe[0]))} * r0.x - ${f1(Math.sin(M.shoe[0]))} * r0.y, vB.y, ${f1(Math.sin(M.shoe[0]))} * r0.x + ${f1(Math.cos(M.shoe[0]))} * r0.y) / ${f1(M.shoe[4])}; float t = (l.z - ${f1(M.shoe[1])}) / ${f1(M.shoe[2])}, T = vC.r, aa = max(px * .75, .00035), ro = .55, sp = .5, sh = .14; float A = step(.5, uShoe) * step(uShoe, 1.5), B = step(1.5, uShoe);
        vec3 red = vec3(0.7681, 0.5089, 0.3094), blk = vec3(0.0235, 0.0319, 0.0540), wht = vec3(.89, .90, .905), ice = vec3(0.7681, 0.5089, 0.3094), cor = vec3(0.7681, 0.5089, 0.3094), mag = vec3(0.1179, 0.1637, 0.2243), nig = vec3(0.0235, 0.0319, 0.0540), crm = vec3(.89, .90, .905); float fine = clamp(1. - px * 900., 0., 1.);
        if (T < .05) { // midsole and outsole
          float lift = .005 * smoothstep(.10, .0, t) + .016 * smoothstep(.76, 1., t), y = l.y - lift, ol = smoothstep(aa, -aa, y - .0075 - .010 * smoothstep(.93, 1., t)); a = B > .5 ? crm : wht; float gv = smoothstep(.0016 + aa, .0004, abs(y - .021 - .020 * pow(max(.62 - t, 0.), 1.4))) * step(t, .60) * step(.02, t); a *= 1. - .34 * gv; float spk = step(.80, noise2(vec2(t * 260. + l.x * 300., l.y * 900.))) * fine; a = mix(a, A > .5 ? ice : B > .5 ? cor : red, spk * .55 * smoothstep(.40, .10, t)); vec3 oc = A > .5 ? ice : B > .5 ? nig : red; a = mix(a, oc, ol); a *= 1. - .30 * ol * step(.5, fract(t * 34.)) * step(y, .0045); ro = mix(.42, .30, ol); }
        else if (T < .27) { // upper: knit body, fading heel, moulded cup, eyestay, mark
          float kn = (sin((l.z + l.y) * 1500.) * sin((l.z - l.y) * 1500.)) * fine, cupL = t - .200 - 1.1 * clamp(.080 - l.y, -.05, .06), cup = smoothstep(aa * 3., -aa * 3., cupL) * smoothstep(aa, -aa, l.y - .104), top = smoothstep(.55, .80, vBn.y) * step(.42, t) * step(t, .76), lin = smoothstep(aa * 2., -aa * 2., .0095 - (l.y - (t < .34 ? mix(.137, .104, smoothstep(.05, .33, t)) : mix(.104, .150, smoothstep(.33, .50, t))))) * step(t, .52);
          vec3 b0 = mix(blk, red, smoothstep(.42, .02, t + (l.y - .06) * 1.2)), b1 = wht, b2 = mix(mix(cor, vec3(.62, 1., .86), smoothstep(.45, .10, t)), mag, smoothstep(.38, .78, t)); b2 = mix(b2, nig, smoothstep(.76, 1.02, t)); a = A > .5 ? b1 : B > .5 ? b2 : b0; a *= 1. + .16 * kn; vec2 dg = fract(vec2(l.z * 150., l.y * 150. + step(.5, fract(l.z * 75.)) * .5)) - .5; float toe = smoothstep(.70, .80, t); a *= 1. - .55 * toe * smoothstep(.24, .16, length(dg)) * fine;
          a = mix(a, A > .5 ? blk : B > .5 ? nig : blk, cup); ro = mix(.62, .22, cup); sp = mix(.40, 1.05, cup); a *= 1. - .55 * smoothstep(.0011 + aa, .0003, abs(cupL * .30)) * step(l.y, .104);
          a = mix(a, A > .5 ? vec3(.80, .80, .82) : B > .5 ? nig : vec3(0.0372, 0.0502, 0.0842), top * .9); a = mix(a, A > .5 ? blk : B > .5 ? crm : red, lin);
          vec2 dq = vec2(l.y - .0715 - (l.z - .014) * .16, l.z - .014) / .092 + .5; float fk = max(abs(dq.x - .5), abs(dq.y - .5)) < .49 ? smoothstep(.25, .75, texture2D(tD, dq).r) : 0.; fk *= 1. - smoothstep(.35, .60, vBn.y); a = mix(a, A > .5 ? blk : B > .5 ? crm : wht, fk); ro = mix(ro, .35, fk); a *= .62 + .38 * smoothstep(.024, .046, l.y - .010 * step(t, .3)); }
        else if (T < .46) { a = A > .5 ? wht : B > .5 ? mag : blk; float tg = step(abs(l.x - .001), .013) * step(abs(l.y - .137), .0065) * step(.0, vBn.z); a = mix(a, A > .5 ? blk : B > .5 ? crm : red, tg); a *= 1. + .10 * sin(l.y * 2600.) * fine; }
        else { a = A > .5 ? wht : B > .5 ? crm : wht; a *= .90 + .10 * sin((l.x + l.z) * 3800.) * fine; ro = .8; sp = .2; }
        c = body(vP, N, V, a * .88, ro, .95, vec3(.12), sp, sh); }
      gl_FragColor = vec4(haze(c, vP, cameraPosition), 1.); }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.layers.enable(REFLECT);
  scene.add(mesh);

  // ---- ball
  const ballMat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...smU, uHot: { value: 0 } },
    vertexShader:
      'varying vec3 vP, vN, vO; void main(){ vO = normalize(position); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader:
      LIGHT +
      /* glsl */ `uniform float uHot; varying vec3 vP, vN, vO; void main(){ vec3 o = normalize(vO); float w = .024; float fw = fwidth(o.x) + fwidth(o.y); float s = min(abs(o.x), abs(o.y)); float c1 = abs(length(vec2(o.y, o.x) - vec2(0., 1.12)) - .82), c2 = abs(length(vec2(o.y, o.x) - vec2(0., -1.12)) - .82); s = min(s, min(c1, c2)); float line = smoothstep(w + fw, w - fw * .3, s);
      vec3 N = normalize(vN), a = mix(vec3(.46, .125, .034) * (.86 + .28 * noise2(o.xy * 6. + o.z * 4.)), vec3(.014), line); vec2 pb = vec2(atan(o.z, o.x) * 34., o.y * 40.); float peb = length(fract(pb) - .5); float f = clamp(1. - fwidth(pb.y) * 1.2, 0., 1.); a *= 1. - .22 * f * smoothstep(.2, .45, peb) * (1. - line); vec3 kc = haze(shade(vP, N, normalize(cameraPosition - vP), a, .16, .5 + .5 * smoothstep(-1., .4, N.y)), vP, cameraPosition); float rimf = pow(1. - max(dot(N, normalize(cameraPosition - vP)), 0.), 1.6), fl = noise2(vec2(o.x * 5. + o.z * 3., o.y * 5. - uTime * 6.)); kc += uHot * (vec3(.10, 1.1, .70) * (.10 + fl * .34) + vec3(.9, 3., 2.) * rimf); gl_FragColor = vec4(kc, 1.); }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.119, 48, 30), ballMat);
  ball.layers.enable(REFLECT);
  scene.add(ball);

  // ---- shadow map pass
  const smS = new THREE.Scene(),
    smC = new THREE.OrthographicCamera(-1.45, 1.45, 1.45, -1.45, 0.1, 9),
    sg = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'aSI', 'aSW']) sg.setAttribute(k, g.attributes[k]);
  sg.setIndex(g.index);
  sg.instanceCount = 4;
  const dm = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { uB },
        vertexShader:
          SKIN + 'void main(){ gl_Position = projectionMatrix * viewMatrix * (sk() * vec4(position, 1.)); }',
        fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }',
      }),
    ),
    db = new THREE.Mesh(ball.geometry, new THREE.MeshBasicMaterial());
  dm.frustumCulled = db.frustumCulled = false;
  db.matrixAutoUpdate = false;
  smS.add(dm, db);
  const KEY = v(0.42, 0.84, 0.5).normalize(),
    at = v(0, 0, 0);
  function shadowPass(renderer) {
    at.set(root.pos.x, root.pos.y + 1.15, root.pos.z);
    smC.position.copy(at).addScaledVector(KEY, 4.5);
    smC.lookAt(at);
    smC.updateMatrixWorld();
    smU.uSMm.value.multiplyMatrices(smC.projectionMatrix, smC.matrixWorldInverse);
    db.matrix.copy(ball.matrixWorld);
    db.matrixWorld.copy(ball.matrixWorld);
    renderer.setRenderTarget(smT);
    renderer.clear();
    renderer.render(smS, smC);
  }

  // ---- skeleton solve
  const L = (a, b) => J[a].distanceTo(J[b]),
    LEN = {
      ua: L('armL', 'foreL'),
      fa: L('foreL', 'handL'),
      th: L('thighL', 'shinL'),
      sh: L('shinL', 'footL'),
    };
  const rest = {};
  const frame = (d, h, o = new Q4()) => {
    const y = d.clone().normalize(),
      x = h.clone().addScaledVector(y, -h.dot(y)).normalize(),
      z = new V3().crossVectors(x, y);
    return o.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  for (const n of ['L', 'R']) {
    const du = J['fore' + n].clone().sub(J['arm' + n]),
      df = J['hand' + n].clone().sub(J['fore' + n]),
      hz = new V3().crossVectors(du, df);
    rest['arm' + n] = frame(du, hz).invert();
    rest['fore' + n] = frame(df, hz).invert();
    rest['hand' + n] = frame(J['tip' + n].clone().sub(J['hand' + n]), J['palm' + n]).invert(); // hinge slot holds the palm normal for hands
    const dt = J['shin' + n].clone().sub(J['thigh' + n]),
      ds = J['foot' + n].clone().sub(J['shin' + n]);
    rest['thigh' + n] = frame(dt, new V3().crossVectors(dt, v(0, 0, -1))).invert();
    rest['shin' + n] = frame(ds, new V3().crossVectors(ds, v(0, 0, -1))).invert();
  }
  const tq = new Q4(),
    CURL = {};
  for (const n of ['L', 'R']) {
    const a = J['curl' + n].clone(),
      fd = J['tip' + n].clone().sub(J['hand' + n]);
    if (new V3().crossVectors(a, fd).dot(J['palm' + n]) < 0) a.negate();
    CURL[n] = a;
  } // knuckle line, turned so a positive angle closes the hand
  const root = {
      pos: v(0, 0, 0),
      yaw: 0,
      scale: SCALE,
      spin: 0,
      flip: 0,
      sq: 0,
      hip: 1,
      inv: new THREE.Matrix4(),
      m: new THREE.Matrix4(),
      update() {
        const e = Math.max(-0.22, Math.min(0.22, root.sq)),
          sx = SCALE * (1 - e * 0.5);
        qRoot.setFromAxisAngle(tv.set(0, 1, 0), root.yaw + root.spin);
        root.m.compose(root.pos, qRoot, tv.set(sx, SCALE * (1 + e), sx));
        if (root.flip) {
          root.m.multiply(T1.makeTranslation(0, warpY(root.hip) + 0.1, 0));
          root.m.multiply(T1.makeRotationX(root.flip));
          root.m.multiply(T1.makeTranslation(0, -warpY(root.hip) - 0.1, 0));
        }
        root.inv.copy(root.m).invert();
        return root;
      },
      to(a, o = new V3()) {
        const k = wide(a[1]);
        return o.set(a[0] * k, warpY(a[1]), a[2] * k).applyMatrix4(root.update().m);
      }, // his pose space to the court
      from(w, o = new V3()) {
        o.copy(w).applyMatrix4(root.update().inv);
        const y = unwarpY(o.y),
          k = wide(y);
        return o.set(o.x / k, y, o.z / k);
      },
    },
    tv = v(0, 0, 0),
    qRoot = new Q4(),
    T1 = new THREE.Matrix4(),
    one = v(1, 1, 1);
  const CHIN = v(...M.chin),
    NEXT = { arm: 'fore', fore: 'hand', twist: 'hand', hand: 'tip', thigh: 'shin', shin: 'foot' },
    KS = {};
  for (const n of RIG) {
    const b = n.replace(/[LR]$/, ''),
      k = TOON[b];
    if (!k) continue;
    const sd = n.slice(b.length),
      a = b === 'head' ? CHIN : b === 'foot' ? v(J[n].x, 0, J[n].z) : J[n],
      al = NEXT[b] ? J[NEXT[b] + sd].clone().sub(J[n]).normalize() : v(0, 1, 0),
      q = new Q4().setFromUnitVectors(v(0, 1, 0), al);
    KS[n] = new THREE.Matrix4()
      .makeTranslation(a.x, a.y, a.z)
      .multiply(new THREE.Matrix4().compose(v(0, 0, 0), q, v(...k)))
      .multiply(new THREE.Matrix4().makeRotationFromQuaternion(q.clone().invert()))
      .multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z));
  }
  const setBone = (name, pos, q) => {
    const m = uB.value[BI[name]],
      a = J[name];
    m.compose(pos, q, one);
    m.multiply(T1.makeTranslation(-a.x, -a.y, -a.z));
    if (KS[name]) m.multiply(KS[name]);
  };
  function ik(a, t, l1, l2, pole) {
    const d = t.clone().sub(a);
    let D = d.length();
    d.normalize();
    D = Math.min(Math.max(D, Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.004);
    const c = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D),
      s = Math.sqrt(Math.max(0, 1 - c * c));
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return {
      mid: a
        .clone()
        .addScaledVector(d, l1 * c)
        .addScaledVector(p, l1 * s),
      end: a.clone().addScaledVector(d, D),
      hinge: p.cross(d),
    };
  }
  const E = (a, o = 'YXZ') => new Q4().setFromEuler(new THREE.Euler(a[0], a[1], a[2], o));
  const twistOf = (q, axis, k) => {
    const d = q.x * axis.x + q.y * axis.y + q.z * axis.z;
    let a = 2 * Math.atan2(d, q.w);
    a = Math.atan2(Math.sin(a), Math.cos(a));
    return new Q4().setFromAxisAngle(axis, a * k);
  };
  // loose fabric trails the leg it hangs from: three damped springs, one per shorts leg and one for the jersey tail
  const CL = [0, 1, 2].map(() => ({ p: null, v: v(0, 0, 0) })),
    ca = v(0, 0, 0);
  function cloth(dt) {
    if (!dt) return;
    CL.forEach((c, i) => {
      if (i < 2)
        ca.copy(J[i ? 'shinR' : 'shinL'])
          .lerp(J[i ? 'thighR' : 'thighL'], 0.22)
          .applyMatrix4(uB.value[BI[i ? 'thighR' : 'thighL']]);
      else ca.copy(J.hips).applyMatrix4(uB.value[BI.hips]);
      if (!c.p || c.p.distanceTo(ca) > 0.6) {
        c.p = ca.clone();
        c.v.set(0, 0, 0);
      }
      const k = i < 2 ? 230 : 300,
        d = i < 2 ? 9 : 11,
        n = Math.max(1, Math.ceil(dt * 120)),
        h = dt / n;
      for (let q = 0; q < n; q++) {
        c.v.x += ((ca.x - c.p.x) * k - c.v.x * d) * h;
        c.v.y += ((ca.y - c.p.y) * k - c.v.y * d) * h;
        c.v.z += ((ca.z - c.p.z) * k - c.v.z * d) * h;
        c.p.addScaledVector(c.v, h);
      }
      const o = uCl.value[i].copy(c.p).sub(ca),
        l = o.length(),
        m = i < 2 ? 0.017 : 0.01;
      o.multiplyScalar(l > 1e-6 ? (m * Math.tanh((l * 0.55) / m)) / l : 0);
    });
  }
  let bk = 2;
  function lids(dt) {
    bk -= dt || 0;
    if (bk < -0.16) bk = 1.4 + Math.random() * 3.2;
    uBlink.value = bk < 0 ? 0.12 + 0.95 * Math.sin(Math.min(1, -bk / 0.16) * Math.PI) : 0.12;
  }
  function apply(P, dt) {
    lids(dt); // P: pose in the player's own space, facing +z, left is +x
    qRoot.setFromAxisAngle(v(0, 1, 0), 0);
    const D = (a) => v(...a);
    const hp = v(P.hip[0], warpY(P.hip[1]), P.hip[2]),
      qh = E(P.hipR),
      qs = qh.clone().multiply(E(P.spine)),
      qc = qs.clone().multiply(E(P.chest)),
      qn = qc.clone().multiply(E([P.head[0] * 0.4, P.head[1] * 0.4, 0])),
      qd = qc.clone().multiply(E(P.head));
    const off = (a, b, q, from) => J[b].clone().sub(J[a]).applyQuaternion(q).add(from);
    const sp = off('hips', 'spine', qh, hp),
      ch = off('spine', 'chest', qs, sp),
      nk = off('chest', 'neck', qc, ch),
      hd = off('neck', 'head', qn, nk);
    setBone('hips', hp, qh);
    setBone('spine', sp, qs);
    setBone('chest', ch, qc);
    setBone('neck', nk, qn);
    setBone('head', hd, qd);
    for (const n of ['L', 'R']) {
      const s = n === 'L' ? 1 : -1,
        h = P['h' + n],
        ox = h[12] || 0,
        oy = h[13] || 0,
        oz = h[14] || 0,
        kw = wide(h[1] - oy),
        w = v((h[0] - ox) * kw + ox, warpY(h[1] - oy) + oy, (h[2] - oz) * kw + oz),
        pole = D(h.slice(9, 12)),
        on = Math.min(1, Math.hypot(ox, oy, oz) / 0.1);
      const lift = Math.max(0, Math.min(1, (h[1] - 1.35) / 0.7));
      const sh = J['arm' + n]
        .clone()
        .add(v(-s * 0.03 * lift, 0.055 * lift, 0.012 * lift))
        .sub(J.chest)
        .applyQuaternion(qc)
        .add(ch);
      const r = ik(sh, w, LEN.ua, LEN.fa, pole),
        du = r.mid.clone().sub(sh),
        df = r.end.clone().sub(r.mid),
        ax = df.clone().normalize();
      setBone('arm' + n, sh, frame(du, r.hinge).multiply(rest['arm' + n]));
      const f = D(h.slice(3, 6)).normalize(),
        pn = D(h.slice(6, 9));
      const qf = frame(df, r.hinge).multiply(rest['fore' + n]),
        qH = frame(f, pn).multiply(rest['hand' + n]),
        rel = qH.clone().multiply(qf.clone().invert()); // spread the wrist turn along the forearm, like the radius over the ulna
      const q1 = twistOf(rel, ax, 0.22).multiply(qf),
        q2 = twistOf(rel, ax, 0.68).multiply(qf);
      setBone('fore' + n, r.mid, q1);
      setBone(
        'twist' + n,
        J['twist' + n]
          .clone()
          .sub(J['fore' + n])
          .applyQuaternion(qf)
          .add(r.mid),
        q2,
      );
      setBone('hand' + n, r.end, qH);
      {
        const cu = P.curl ? P.curl[n === 'L' ? 0 : 1] : 0.5,
          g1 = (0.12 + cu * 1.0) * (1 - on) + 0.2 * on,
          g2 = (0.18 + cu * 1.25) * (1 - on) + 0.34 * on,
          ax = CURL[n],
          qg = qH.clone().multiply(tq.setFromAxisAngle(ax, g1)),
          gp = J['grip' + n]
            .clone()
            .sub(J['hand' + n])
            .applyQuaternion(qH)
            .add(r.end),
          qt = qg.clone().multiply(tq.setFromAxisAngle(ax, g2)),
          tp = J['tips' + n]
            .clone()
            .sub(J['grip' + n])
            .applyQuaternion(qg)
            .add(gp);
        setBone('grip' + n, gp, qg);
        setBone('tips' + n, tp, qt);
      }
      const ft = P['f' + n],
        kf = wide(ft[1]),
        ank = v(ft[0] * kf, warpY(ft[1]), ft[2] * kf),
        hj = off('hips', 'thigh' + n, qh, hp),
        k = ik(
          hj,
          ank,
          LEN.th,
          LEN.sh,
          D(ft.length > 5 ? ft.slice(5, 8) : [Math.sin(ft[3]) * 0.6 + s * 0.12, 0, 1]),
        );
      const dt = k.mid.clone().sub(hj),
        ds = k.end.clone().sub(k.mid);
      setBone('thigh' + n, hj, frame(dt, k.hinge.clone()).multiply(rest['thigh' + n]));
      setBone('shin' + n, k.mid, frame(ds, k.hinge.clone()).multiply(rest['shin' + n]));
      setBone('foot' + n, k.end, E([ft[4], ft[3], 0]));
    }
    root.hip = P.hip[1];
    root.update();
    for (const m of uB.value) m.premultiply(root.m);
    cloth(dt);
  }
  const kits = [],
    wear = (i) => {
      const K = KITS[i],
        u = mat.uniforms;
      u.tJ.value = kits[i] ||= kit(mobile, K);
      u.uField.value.set(K.field);
      u.uPipe.value.set(K.pipe);
      wear.i = i;
    };
  wear(0); // each jersey is drawn the first time he puts it on
  return {
    BI,
    J,
    wear,
    shoe: uShoe,
    blink: uBlink,
    hot: ballMat.uniforms.uHot,
    ready: FT.ready,
    mesh,
    ball,
    dispose() {
      FT.cancel();
      smT.dispose();
      dm.material.dispose();
      kits.forEach((t) => t.dispose());
    },
    root,
    apply,
    shadowGeo: sg,
    uB,
    SKIN,
    shadowPass,
  };
}

// ---------------------------------------------------------------- poses
const nz = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((x) => x / l);
};
const GRIP = [0.158, 0.118]; // ball centre to palm, palm to wrist
export const H15 = (h) => (h.length < 15 ? [...h, ...Array(15 - h.length).fill(0)] : h);
export function onBall(b, u, f, pole) {
  u = nz(u);
  const d = f[0] * u[0] + f[1] * u[1] + f[2] * u[2];
  f = nz([f[0] - u[0] * d, f[1] - u[1] * d, f[2] - u[2] * d]);
  const o = u.map((x, i) => x * GRIP[0] - f[i] * GRIP[1]);
  return [...b.map((x, i) => x + o[i]), ...f, ...u.map((x) => -x), ...pole, ...o];
}
const FEET = { fL: [0.17, 0.095, -0.07, 0.12, 0], fR: [-0.15, 0.095, 0.05, -0.05, 0] };
export const base = () => ({
  hip: [0, 0.925, -0.03],
  hipR: [0.12, 0, 0],
  spine: [0.1, 0, 0],
  chest: [0.06, 0, 0],
  head: [-0.22, 0, 0],
  ...structuredClone(FEET),
});
const full = (k, a) =>
  k[0] === 'h' && k[1] !== 'i' && a
    ? H15(a)
    : k[0] === 'f' && a && a.length < 8
      ? [...a, Math.sin(a[3]) * 0.6 + (k === 'fL' ? 0.12 : -0.12), 0, 1]
      : a; // knees point where the toes do unless told otherwise
export const lerpPose = (a, b, t) => {
  const o = {};
  for (const k in a) {
    if (!a[k]) continue;
    const p = full(k, a[k]),
      q = full(k, b[k]);
    o[k] = q ? p.map((x, i) => x + ((q[i] ?? x) - x) * t) : p;
  }
  return o;
};

const SHOT = [
  [
    0,
    {
      y: 0.84,
      b: [-0.14, 1.06, 0.44],
      lean: [0.26, 0.18, 0.1, -0.22],
      ur: [-0.8, -0.1, -0.55],
      fr: [0.1, 0.35, 0.9],
      ul: [0.92, -0.12, -0.25],
      fl: [-0.1, 0.4, 0.9],
      pr: [-0.8, -0.5, -0.5],
      pl: [0.8, -0.5, -0.4],
    },
  ],
  [
    0.3,
    {
      y: 0.66,
      b: [-0.2, 0.8, 0.42],
      lean: [0.46, 0.26, 0.12, -0.44],
      ur: [-0.7, -0.35, -0.62],
      fr: [0.1, 0.3, 0.9],
      ul: [0.92, -0.1, -0.2],
      fl: [-0.1, 0.4, 0.9],
      pr: [-0.8, -0.6, -0.5],
      pl: [0.8, -0.5, -0.4],
    },
  ],
  [
    0.58,
    {
      y: 0.84,
      b: [-0.32, 1.36, 0.44],
      lean: [0.18, 0.12, 0.02, -0.26],
      ur: [-0.4, -0.62, -0.62],
      fr: [0, 0.6, 0.3],
      ul: [0.95, 0.0, 0.0],
      fl: [0, 0.85, 0.4],
      pr: [-0.7, -0.7, 0.1],
      pl: [0.8, -0.7, 0.1],
    },
  ],
  [
    0.84,
    {
      y: 0.95,
      b: [-0.41, 1.94, 0.32],
      lean: [-0.02, -0.06, -0.06, -0.1],
      ur: [-0.1, -0.6, -0.78],
      fr: [0, 0.72, -0.62],
      ul: [0.95, -0.05, 0.12],
      fl: [0, 0.9, 0.25],
      pr: [-0.45, -0.6, 0.6],
      pl: [0.75, -0.6, 0.45],
    },
  ],
  [
    1,
    {
      y: 1.05,
      b: [-0.3, 2.3, 0.44],
      lean: [-0.1, -0.08, -0.06, -0.08],
      ur: [-0.02, -0.52, -0.85],
      fr: [0, 0.85, -0.3],
      ul: [0.95, -0.12, -0.1],
      fl: [0, 0.95, 0.2],
      pr: [-0.3, -0.4, 0.8],
      pl: [0.7, -0.5, 0.5],
    },
  ],
];
export function shotPose(q) {
  let i = 0;
  while (i < SHOT.length - 2 && q > SHOT[i + 1][0]) i++;
  const [a, A] = SHOT[i],
    [b, B] = SHOT[i + 1];
  let t = Math.max(0, Math.min(1, (q - a) / (b - a)));
  t = t * t * (3 - 2 * t) * 0.6 + t * 0.4;
  const m = (k) =>
    Array.isArray(A[k]) ? A[k].map((x, j) => x + (B[k][j] - x) * t) : A[k] + (B[k] - A[k]) * t;
  const P = base(),
    l = m('lean'),
    ball = m('b');
  P.hip = [0, m('y'), -0.03 - 0.05 * Math.max(0, 0.925 - m('y')) * 4];
  P.hipR = [l[0], 0, 0];
  P.spine = [l[1], 0, 0];
  P.chest = [l[2], 0, 0];
  P.head = [l[3], 0, 0];
  const rise = Math.max(0, (q - 0.84) / 0.16);
  P.fL[1] += rise * 0.075;
  P.fR[1] += rise * 0.075;
  P.fL[4] = P.fR[4] = rise * 0.5;
  P.hR = onBall(ball, m('ur'), m('fr'), m('pr'));
  P.hL = onBall(ball, m('ul'), m('fl'), m('pl'));
  P.ball = ball;
  return P;
}
export function followPose(t) {
  const P = base(),
    s = Math.min(1, t / 0.13),
    d = Math.min(1, Math.max(0, (t - 0.05) / 0.25));
  P.hip = [0, 1.03 - 0.085 * d, 0];
  P.hipR = [0, 0, 0];
  P.spine = [0, 0, 0];
  P.chest = [-0.02, 0, 0];
  P.head = [-0.18, 0, 0];
  const k = 1 - d;
  P.fL[1] += 0.075 * k;
  P.fR[1] += 0.075 * k;
  P.fL[4] = P.fR[4] = 0.5 * k;
  const w = Math.sin(t * 34) * 0.16 * Math.exp(-t * 9);
  P.hR = [
    -0.27,
    2.15,
    0.4,
    0,
    0.55 - 1.45 * s + w,
    0.65 + 0.1 * s,
    0,
    -0.25 - 0.55 * s,
    -0.55,
    -0.3,
    -0.4,
    0.8,
  ];
  P.hL = [0.26 + 0.22 * d, 1.92 - 0.5 * d, 0.4, 0, 0.95, 0.3, -0.95, 0, -0.1, 0.8, -0.4, 0.4];
  P.curl = [0.18, 0.22];
  return P;
}
export function dribbleY(p) {
  const t = 0.92,
    r = 0.121;
  if (p < 0.15) return t + 0.05 - (p / 0.15) * 0.1;
  if (p < 0.49) {
    const s = (p - 0.15) / 0.34;
    return r + (t - 0.05 - r) * (1 - Math.pow(s, 1.45));
  }
  if (p < 0.85) {
    const s = (p - 0.49) / 0.36;
    return r + (t - 0.05 - r) * (1 - Math.pow(1 - s, 1.55));
  }
  return t - 0.05 + ((p - 0.85) / 0.15) * 0.1;
}
export function dribblePose(ph, run = 0, stride = 0) {
  const P = base(),
    y = dribbleY(ph),
    bx = -0.36,
    bz = 0.26 + run * 0.24,
    near = y > 0.8,
    hy = near ? y + 0.02 : 0.955;
  P.ball = [bx, y, bz];
  P.hip = [0, 0.905 + Math.sin(ph * Math.PI * 2) * 0.008, -0.02];
  P.hipR = [0.16 + run * 0.1, 0.1, 0];
  P.spine = [0.12 + run * 0.06, 0.04, 0];
  P.chest = [0.06, 0, 0];
  P.head = [-0.26 - run * 0.06, -0.12, 0];
  P.hR = onBall([bx + 0.01, hy, bz - 0.01], [0.05, 1, -0.12], [-0.05, -0.1, 1], [-0.75, -0.2, -0.8]);
  P.hL = [0.34, 1.06, 0.26, -0.1, -0.2, 0.95, -0.6, -0.7, 0, 0.6, -0.5, -0.8];
  if (run > 0.01) {
    const step = (u, s) => {
      u -= Math.floor(u);
      let z, yy, pt;
      if (u < 0.38) {
        const k = u / 0.38;
        z = 0.3 - 0.74 * k;
        yy = 0.095 + Math.max(0, k - 0.7) * 0.16;
        pt = Math.max(0, k - 0.6) * 1.4;
      } else {
        const k = (u - 0.38) / 0.62;
        z = -0.44 + 0.74 * (k * k * (3 - 2 * k));
        yy = 0.095 + Math.sin(Math.PI * Math.pow(k, 0.8)) * 0.36;
        pt = 0.9 * (1 - k) - 0.25 * k;
      }
      return [s * 0.1, yy, z * 1, 0, pt];
    };
    const a = step(stride, 1),
      b = step(stride + 0.5, -1),
      f = (x, y) => x.map((q, i) => q + (y[i] - q) * run);
    P.fL = f(P.fL, a);
    P.fR = f(P.fR, b);
    P.hip[1] = 0.925 - 0.02 * run + Math.abs(Math.sin(stride * Math.PI * 2)) * 0.045 * run;
    const sw = Math.sin(stride * Math.PI * 2);
    P.hL[1] += sw * 0.06 * run;
    P.hL[2] += (-0.12 + sw * 0.24) * run;
    P.hipR[1] = 0.1 * (1 - run) - sw * 0.12 * run;
    P.chest[1] = sw * 0.16 * run;
  }
  return P;
}
// swap left and right
export function mirror(P) {
  const o = structuredClone(P),
    hx = (h) => h.map((x, i) => (i % 3 === 0 ? -x : x)),
    f = (a) =>
      a.length > 5 ? [-a[0], a[1], a[2], -a[3], a[4], -a[5], a[6], a[7]] : [-a[0], a[1], a[2], -a[3], a[4]];
  o.hL = hx(P.hR);
  o.hR = hx(P.hL);
  o.fL = f(P.fR);
  o.fR = f(P.fL);
  if (P.curl) o.curl = [P.curl[1], P.curl[0]];
  for (const k of ['hipR', 'spine', 'chest', 'head']) o[k] = [P[k][0], -P[k][1], -P[k][2]];
  o.hip = [-P.hip[0], P.hip[1], P.hip[2]];
  if (P.ball) o.ball = [-P.ball[0], P.ball[1], P.ball[2]];
  return o;
}
// low, hard crossover from right to left; k runs 0 to 1
export function crossPose(k) {
  const P = base(),
    x = -0.42 + 0.84 * k,
    y = 0.121 + Math.pow(Math.abs(k * 2 - 1), 1.5) * 0.42,
    z = 0.34;
  P.ball = [x, y, z];
  const dip = Math.sin(k * Math.PI);
  P.hip = [-0.06 + 0.16 * k, 0.86 - dip * 0.1, -0.06];
  P.hipR = [0.3, 0.22 - 0.44 * k, 0];
  P.spine = [0.22, 0.1 - 0.2 * k, 0];
  P.chest = [0.1, 0, 0];
  P.head = [-0.48, -0.05, 0];
  P.fL[0] = 0.27;
  P.fR[0] = -0.27;
  const a = Math.min(1, k * 2.4),
    b = Math.max(0, (k - 0.45) / 0.55);
  P.hR = onBall(
    [-0.42 + a * 0.16, 0.6 - a * 0.02, 0.33],
    [-0.45, 0.8, -0.2],
    [0.2, -0.2, 1],
    [-0.8, -0.1, -0.7],
  );
  P.hL = onBall([0.42 - (1 - b) * 0.1, 0.62, 0.33], [0.35, 0.85, -0.2], [-0.2, -0.2, 1], [0.8, -0.1, -0.7]);
  return P;
}
export function moodPose(kind, t) {
  const P = base(),
    b = Math.abs(Math.sin(t * 6.5)),
    beat = Math.sin(t * 13),
    in_ = Math.min(1, t / 0.22),
    pop = 1 + 0.25 * Math.sin(Math.min(1, t / 0.3) * Math.PI);
  P.hip = [0, 0.94, 0];
  P.hipR = [0, 0, 0];
  P.spine = [0, 0, 0];
  P.chest = [0, 0, 0];
  P.head = [-0.02, 0, 0];
  P.fL = [0.24, 0.095, 0.04, 0.3, 0];
  P.fR = [-0.24, 0.095, 0.02, -0.3, 0];
  P.curl =
    kind === 'flex' || kind === 'roar'
      ? [1, 1]
      : kind === 'wave' || kind === 'shrug'
        ? [0.05, 0.05]
        : kind === 'point'
          ? [0.6, 0.35]
          : [0.4, 0.4];
  const two = (x, y, z, f, n, e) => {
    P.hR = [-x, y, z, -f[0], f[1], f[2], -n[0], n[1], n[2], -e[0], e[1], e[2]];
    P.hL = [x, y, z, ...f, ...n, ...e];
  };
  if (kind === 'flex') {
    two(0.5, 1.7 * pop - 0.02 * b, 0.1, [-0.55, 0.8, -0.1], [-0.6, -0.3, 0.7], [1, -0.55, -0.1]);
    P.hip[1] = 0.84 - 0.03 * b;
    P.spine = [-0.06, 0, 0];
    P.chest = [-0.12, 0, beat * 0.04];
    P.head = [0.06, beat * 0.06, 0];
  } else if (kind === 'shrug') {
    two(0.6, 1.24 + 0.06 * Math.sin(t * 5), 0.26, [0.7, 0.1, 0.7], [0, 1, 0.15], [0.6, -0.8, -0.4]);
    P.hip[1] = 0.92;
    P.chest = [-0.04, 0, 0];
    P.head = [0.02, Math.sin(t * 3) * 0.28, 0.2 * in_];
  } else if (kind === 'roar') {
    two(0.5, 0.98 - 0.03 * beat, 0.16, [-0.3, -0.3, 0.9], [-0.9, 0, -0.2], [0.9, 0.1, -0.5]);
    P.hip[1] = 0.8 + 0.02 * beat;
    P.hipR = [0.22, 0, 0];
    P.spine = [0.1, 0, 0];
    P.chest = [0.02, beat * 0.06, 0];
    P.head = [-0.4, beat * 0.05, 0];
    P.fL[0] = 0.34;
    P.fR[0] = -0.34;
  } else if (kind === 'point') {
    P.hR = [-0.4, 2.06 + 0.03 * b, 0.24, 0, 1, 0.15, 0.2, 0, 1, -0.8, -0.2, 0.1];
    P.hL = [0.36, 0.98, 0.12, -0.2, -0.85, 0.35, -0.9, 0, -0.1, 0.9, -0.1, -0.5];
    P.hip = [0.05, 0.93, 0];
    P.hipR = [0, 0, -0.06];
    P.head = [-0.2, 0.1, -0.06];
  } else if (kind === 'wave') {
    const q = Math.sin(t * 11);
    P.hR = [-0.52 + q * 0.06, 1.92, 0.16, q * 0.28, 1, 0.1, 0, 0, 1, -0.9, -0.5, 0];
    P.hL = [0.34, 0.96, 0.14, -0.2, -0.85, 0.35, -0.9, 0, -0.1, 0.9, -0.1, -0.5];
    P.hip = [0.04, 0.94 + 0.01 * q, 0];
    P.hipR = [0, 0, -0.05];
    P.head = [-0.02, 0, -0.08 + q * 0.02];
  } else {
    P.hR = [-0.3, 1.02, 0.04, 0.5, -0.7, 0.4, 0.9, 0, 0, -1, 0.1, -0.35];
    P.hL = [0.3, 1.02, 0.04, -0.5, -0.7, 0.4, -0.9, 0, 0, 1, 0.1, -0.35];
    P.head = [0.24, Math.sin(t * 5) * 0.24, 0];
    P.spine = [0.08, 0, 0];
  }
  return P;
}
