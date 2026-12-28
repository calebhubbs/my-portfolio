// The building: seating bowl, seats, crowd, suites, LED ribbons, roof, and the tunnel you walk in through.
import * as THREE from 'three';
import { U, LIGHT, Builder, solidMat, lin, b64 } from './light.js';
import MESH from './meshes.js';
import { fans } from './people.js';

const A0 = 18.6,
  B0 = 11.9,
  R0 = 5.2; // first row half extents and corner radius
const SX = A0 - R0,
  SZ = B0 - R0; // straight half lengths, the same for every row
export const DEPTH = 0.86,
  LOW = 20,
  UP = 12,
  UP_OFF = 16.4,
  UP_Y = 13.2,
  UP_DEPTH = 0.82,
  UP_RISE = 0.54;
export const rowY = (k) => {
  let y = 0.5;
  for (let i = 0; i < k; i++) y += 0.26 + 0.012 * i;
  return y;
};
export const rowZ = (k) => B0 + k * DEPTH;
export const SEAT = { row: 13, x: -7.1 };
export const TUN = { x: -4.5, w: 1.5, row: 16 }; // the vomitory cut into the near side
const AISLES_X = [-SX, -4.5, 4.5, SX],
  AISLES_Z = [-SZ, 0, SZ];

// Position and inward normal on the ring at offset o. side 0 near(+z) 1 right(+x) 2 far 3 left; t is metres along, or corner angle.
function ringStations() {
  const s = [],
    C = 9;
  const line = (side, list) => list.forEach((v) => s.push({ side, v }));
  const corner = (cx, cz, a0) => {
    for (let i = 1; i < C; i++) s.push({ corner: [cx, cz], a: a0 + ((i / C) * Math.PI) / 2 });
  };
  line(0, [-SX, -6, -3, 0, 4.5, SX]);
  corner(SX, SZ, Math.PI / 2);
  line(1, [SZ, 0, -SZ]);
  corner(SX, -SZ, 0);
  line(2, [SX, 4.5, -4.5, -SX]);
  corner(-SX, -SZ, -Math.PI / 2);
  line(3, [-SZ, 0, SZ]);
  corner(-SX, SZ, -Math.PI);
  return s;
}
function at(st, o) {
  if (st.corner) {
    // near-right corner sweeps from +z round to +x, and so on clockwise
    const [cx, cz] = st.corner,
      a = st.a;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    return [cx + dx * (R0 + o), cz + dz * (R0 + o)];
  }
  const { side, v } = st;
  return side === 0 ? [v, B0 + o] : side === 1 ? [A0 + o, v] : side === 2 ? [v, -B0 - o] : [-A0 - o, v];
}

const ST = (() => {
  // fix corner directions so the ring is continuous
  const s = ringStations();
  for (const q of s)
    if (q.corner) {
      const [cx, cz] = q.corner;
      if (cx > 0 && cz > 0)
        q.a = Math.PI / 2 - (q.a - Math.PI / 2); // +z to +x
      else if (cx > 0 && cz < 0)
        q.a = -q.a; // +x to -z
      else if (cx < 0 && cz < 0)
        q.a = -Math.PI / 2 - (q.a + Math.PI / 2); // -z to -x
      else q.a = Math.PI - (q.a + Math.PI); // -x to +z
    }
  return s;
})();
const cut = (i, k) =>
  ST[i].side === 0 && ST[(i + 1) % ST.length].side === 0 && ST[i].v === -6 && k >= TUN.row;

function strip(b, o1, y1, o2, y2, col, ao1, ao2, gloss, skip) {
  for (let i = 0; i < ST.length; i++) {
    if (skip && skip(i)) continue;
    const j = (i + 1) % ST.length,
      p = at(ST[i], o1),
      q = at(ST[j], o1),
      r = at(ST[j], o2),
      s = at(ST[i], o2);
    b.quad(
      [p[0], y1, p[1]],
      [q[0], y1, q[1]],
      [r[0], y2, r[1]],
      [s[0], y2, s[1]],
      col,
      [ao1, ao1, ao2, ao2],
      gloss,
    );
  }
}

// every seat in the building
function seatList() {
  const out = [];
  const sp = 0.555;
  const push = (x, z, y, nx, nz, sec, row, deck) =>
    out.push({ x, y, z, yaw: Math.atan2(nx, nz), sec, row, deck });
  const deck = (rows, off, depth, yf, dk) => {
    for (let k = 0; k < rows; k++) {
      const o = off + k * depth + 0.42,
        y = yf(k);
      const straight = (list, f, base) => {
        for (let s = 0; s < list.length - 1; s++) {
          const a = list[s] + 0.62,
            c = list[s + 1] - 0.62,
            n = Math.floor((c - a) / sp),
            g = (c - a - n * sp) / 2;
          for (let i = 0; i <= n; i++) f(a + g + i * sp, base + s);
        }
      };
      straight(
        AISLES_X,
        (v, s) => {
          if (dk === 0 && k >= TUN.row && Math.abs(v - TUN.x) < TUN.w + 0.3) return;
          push(v, B0 + o, y, 0, -1, s, k, dk);
        },
        0,
      );
      straight(AISLES_X, (v, s) => push(v, -B0 - o, y, 0, 1, s, k, dk), 8);
      straight(AISLES_Z, (v, s) => push(A0 + o, v, y, -1, 0, s, k, dk), 4);
      straight(AISLES_Z, (v, s) => push(-A0 - o, v, y, 1, 0, s, k, dk), 12);
      [
        [SX, SZ, 0],
        [SX, -SZ, 1],
        [-SX, -SZ, 2],
        [-SX, SZ, 3],
      ].forEach(([cx, cz, q]) => {
        const r = R0 + o,
          a0 = [0, -Math.PI / 2, -Math.PI, Math.PI / 2][q];
        for (let h = 0; h < 2; h++) {
          const span = Math.PI / 4,
            pad = 0.62 / r,
            n = Math.floor(((span - 2 * pad) * r) / sp),
            g = (span - 2 * pad - (n * sp) / r) / 2;
          for (let i = 0; i <= n; i++) {
            const a = a0 + h * span + pad + g + (i * sp) / r;
            push(
              cx + Math.cos(a) * r,
              cz + Math.sin(a) * r,
              y,
              -Math.cos(a),
              -Math.sin(a),
              16 + q * 2 + h,
              k,
              dk,
            );
          }
        }
      });
    }
  };
  deck(LOW, 0, DEPTH, rowY, 0);
  deck(UP, UP_OFF, UP_DEPTH, (k) => UP_Y + k * UP_RISE, 1);
  return out;
}

const TONES = ['#f0c8a8', '#e2ae88', '#c98f66', '#a56d47', '#7a4a2e', '#55321f'].map(lin),
  HAIRS = [
    '#2a2e35',
    '#252930',
    '#343b49',
    '#2d323e',
    '#3a271c',
    '#4a3122',
    '#6a4a2e',
    '#94703f',
    '#808897',
    '#c2c5cd',
  ].map(lin);
const TEE_A = lin('#67788a'),
  TEE_B = lin('#e8ded0'),
  MISC = [
    '#383c46',
    '#9fa4ae',
    '#d6d0c7',
    '#535f76',
    '#c8a889',
    '#8792aa',
    '#27292e',
    '#575a60',
    '#5d6b57',
    '#434854',
    '#a1a9b7',
    '#34373d',
  ].map(lin),
  PANTS = ['#323949', '#464e5e', '#2a2d32', '#5a606d', '#777d88'].map(lin);
const rnd = (() => {
  let s = 1234567;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
})();
const pick = (a) => a[(rnd() * a.length) | 0];

function fanGeo(src) {
  const g = new THREE.InstancedBufferGeometry(),
    p = b64(src.p, Int16Array),
    n = b64(src.nr, Int8Array),
    k = b64(src.k, Uint8Array);
  const P = new Float32Array(src.n * 3),
    N = new Float32Array(src.n * 3),
    K = new Float32Array(src.n * 3);
  for (let i = 0; i < src.n; i++) {
    for (let j = 0; j < 3; j++) {
      P[i * 3 + j] = p[i * 3 + j] / 16000;
      N[i * 3 + j] = n[i * 3 + j] / 127;
    }
    K[i * 3] = k[i * 4];
    K[i * 3 + 1] = k[i * 4 + 1];
    K[i * 3 + 2] = k[i * 4 + 2] / 255;
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('aKind', new THREE.BufferAttribute(K, 3));
  g.setIndex(new THREE.BufferAttribute(b64(src.t, Uint16Array), 1));
  return g;
}

const FAN_VERT = /* glsl */ `
attribute vec3 aKind; attribute vec4 iPos; attribute vec3 iTee, iSkin, iHair, iPants; attribute vec2 iSeed;
uniform float uCheer, uWave, uSweep; uniform vec4 uSh; varying vec3 vP, vN, vC; varying float vAo;
void main(){
  float cy = cos(iPos.w), sy = sin(iPos.w); vec3 p = position, n = normal; float arm = aKind.y;
  // each fan reacts a little late, and some are just calmer people
  float mood = smoothstep(iSeed.x * .55, iSeed.x * .55 + .3, uCheer) * step(.12, iSeed.y);
  float behind = uWave * step(iPos.x, -17.) * step(abs(iPos.z), 9.) * step(.35, iSeed.y);
  float up = max(mood, behind);
  float bob = sin(uTime * (7. + iSeed.x * 3.) + iSeed.x * 40.);
  float show = step(.5, up);
  if (arm > .5 && arm < 1.5) p = mix(p, vec3(sign(p.x) * uSh.x * .8, uSh.y - .08, uSh.z), show);
  if (arm > 1.5) { p = mix(vec3(sign(p.x) * uSh.x * .8, uSh.y - .08, uSh.z), p, show); p.x += bob * .09 * max(p.y - uSh.y, 0.); p.z += sin(uTime * 6. + iSeed.y * 30.) * .10 * max(p.y - uSh.y, 0.); }
  float stand = mood * (.26 + .07 * abs(bob));
  p.y += stand * smoothstep(.2, .5, p.y); p.z += stand * .5 * smoothstep(.2, .5, p.y) * step(p.z, .3);
  p.x += sin(uTime * .5 + iSeed.x * 60.) * .018 * max(p.y - .5, 0.);
  float turn = (iSeed.y - .5) * .5 * smoothstep(uSh.w - .01, uSh.w + .07, p.y) * step(arm, .5); float ct = cos(turn), st = sin(turn);
  p.xz = mat2(ct, -st, st, ct) * p.xz; n.xz = mat2(ct, -st, st, ct) * n.xz;
  { float hd = step(arm, .5) * smoothstep(uSh.w - .015, uSh.w + .03, p.y), g = 1. + uClear * .46; vec3 c = vec3(0., uSh.w, uSh.z); p = mix(p, c + (p - c) * vec3(g, g * .96, g), hd); } // in play everyone gets the big-head treatment
  p *= .94 + iSeed.x * .1;
  vec3 w = vec3(cy * p.x + sy * p.z, p.y, -sy * p.x + cy * p.z) + iPos.xyz; vN = vec3(cy * n.x + sy * n.z, n.y, -sy * n.x + cy * n.z);
  vP = w; vAo = aKind.z; float k = aKind.x;
  vC = k < .5 ? iTee : k < 1.5 ? iSkin : k < 2.5 ? iPants : k < 3.5 ? iHair : k < 4.5 ? mix(vec3(.42), vec3(.05), step(.45, iSeed.x)) : k < 5.5 ? vec3(.06, .045, .04) : iSkin * vec3(.78, .50, .46);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
// far crowd is lit per vertex, close crowd per pixel
const FAR_LIGHT = /* glsl */ `
  float ao = vAo * mix(.40, 1., smoothstep(.45, 1.15, p.y)); vec3 C = iPos.xyz + vec3(0., .9, 0.), N = normalize(vN);
  vec3 l = normalize(vec3(clamp(C.x, -9.5, 9.5), 0., clamp(C.z, -4., 4.)) - C), s = vec3(0., 12., 0.) - C; float d2 = dot(s, s) + 20.; s *= inversesqrt(d2);
  vec3 e = MAPLE * iLum * uKey * (dot(N, l) * .62 + .38) + KEYC * keyMask(C) * uKey * (N.y * .55 + .5) * 1.5 + uScreen * max(dot(N, s) * .7 + .3, 0.) * 34. / d2 * (.35 + .65 * (1. - abs(s.y))) + (N.y * .35 + .65) * (uHouse * vec3(0.1540, 0.1720, 0.2117) + uClear * vec3(.150, .150, .172)) + uFlash * .5;
  vCol = haze(vC * e * ao * (1. + uClear * .45), vP, cameraPosition); }`;
const fanMat = (near, j) =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uSh: { value: new THREE.Vector4(j.sh[0], j.sh[1], j.sh[2], j.neck[1]) } },
    vertexShader: near
      ? 'uniform float uTime, uClear;\n' + FAN_VERT
      : LIGHT +
        'attribute float iLum;\n' +
        FAN_VERT.replace(
          'varying vec3 vP, vN, vC; varying float vAo;',
          'vec3 vP, vN, vC; float vAo; varying vec3 vCol;',
        ).replace(/\}$/, FAR_LIGHT),
    fragmentShader: near
      ? LIGHT +
        'varying vec3 vP, vN, vC; varying float vAo; void main(){ vec3 V = normalize(cameraPosition - vP); gl_FragColor = vec4(haze(shade(vP, normalize(vN), V, vC * .56, .06, vAo), vP, cameraPosition), 1.); }'
      : 'varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol * vec3(.38,.42,.51), 1.); }',
  });

// court bounce arriving at a point, worked out once per fan instead of once per vertex
function lum(x, y, z) {
  let s = 0;
  for (let i = -1; i <= 1; i++)
    for (const j of [-1, 1]) {
      const a = i * 9.5 - x,
        b = -y,
        c = j * 3.8 - z,
        d2 = a * a + b * b + c * c + 3;
      s += (Math.max(-b / Math.sqrt(d2), 0) * 23.2) / d2;
    }
  return s * 1.15;
}
function crowd(list, src, near, j, live) {
  const vat = live && fans(...live),
    g = vat ? vat.g : fanGeo(src),
    n = list.length,
    F = (k) => new Float32Array(n * k),
    P = F(4),
    T = F(3),
    S = F(3),
    H = F(3),
    L = F(3),
    D = F(2),
    Q = F(1);
  const box = new THREE.Box3();
  list.forEach((s, i) => {
    P.set([s.x, s.y, s.z, s.yaw], i * 4);
    box.expandByPoint(new THREE.Vector3(s.x, s.y, s.z));
    const main = s.sec % 2 ? TEE_A : TEE_B,
      tee = rnd() < 0.7 ? main : pick(MISC),
      v = 0.7 + rnd() * 0.42;
    T.set(
      tee.map((c) => c * v),
      i * 3,
    );
    S.set(pick(TONES), i * 3);
    H.set(rnd() < 0.07 && j === MESH.jM ? (rnd() < 0.6 ? TEE_A : pick(MISC)) : pick(HAIRS), i * 3);
    L.set(pick(PANTS), i * 3);
    D.set([rnd(), rnd()], i * 2);
    Q[i] = lum(s.x, s.y + 0.9, s.z);
  });
  const at = (k, a, z) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, z));
  at('iPos', P, 4);
  at('iTee', T, 3);
  at('iSkin', S, 3);
  at('iHair', H, 3);
  at('iPants', L, 3);
  at('iSeed', D, 2);
  at('iLum', Q, 1);
  g.instanceCount = n;
  box.expandByScalar(1.6);
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return new THREE.Mesh(g, vat ? vat.mat : fanMat(near, j));
}

function seatGeo(lo) {
  // folding arena seat: curved back, cushion, armrests
  const b = new Builder(),
    shell = lin('#252d3d'),
    pad = lin('#4e5c6b'),
    steel = lin('#393d44'),
    N = lo ? 2 : 5;
  const pt = (u, y, d) => {
    const x = (u - 0.5) * 0.47,
      bow = (1 - Math.pow((u - 0.5) * 2, 2)) * 0.045;
    return [x, y, -0.2 - (y - 0.42) * 0.22 - bow * 1 + d];
  };
  for (let i = 0; i < N; i++)
    for (let j = lo ? 2 : 0; j < 3; j++) {
      const u0 = i / N,
        u1 = (i + 1) / N,
        y0 = lo ? 0.4 : 0.4 + j * 0.165,
        y1 = lo ? 0.895 : y0 + 0.165;
      const f = (u, y) => pt(u, y - (y > 0.88 ? Math.pow(Math.abs(u - 0.5) * 2, 4) * 0.05 : 0), 0),
        k = (u, y) => {
          const q = f(u, y);
          q[2] -= 0.035;
          return q;
        };
      b.quad(f(u0, y0), f(u1, y0), f(u1, y1), f(u0, y1), pad, 0.8, 0.12);
      b.quad(k(u1, y0), k(u0, y0), k(u0, y1), k(u1, y1), shell, 0.95, 0.45);
      if (j === 2) b.quad(f(u0, y1), f(u1, y1), k(u1, y1), k(u0, y1), pad, 1, 0.3);
    }
  for (const s of [0, 1])
    b.quad(
      ...(s
        ? [pt(1, 0.4, 0), pt(1, 0.4, -0.035), pt(1, 0.86, -0.035), pt(1, 0.86, 0)]
        : [pt(0, 0.4, -0.035), pt(0, 0.4, 0), pt(0, 0.86, 0), pt(0, 0.86, -0.035)]),
      shell,
      1,
      0.3,
    );
  b.box(0, 0.44, 0.02, 0.45, 0.07, 0.42, pad, 0.1, null, 0.8);
  if (lo) return b.mesh().geometry;
  b.box(0.262, 0.5, -0.06, 0.05, 0.3, 0.36, steel, 0.3);
  b.box(0.262, 0.665, -0.04, 0.062, 0.035, 0.4, lin('#2a2d32'), 0.4);
  b.box(0.262, 0.2, -0.1, 0.05, 0.4, 0.1, steel, 0.3);
  b.box(0.262, 0.6, -0.335, 0.085, 0.09, 0.09, lin('#2a2d32'), 0.3); // cup holder
  b.box(0, 0.885, -0.335, 0.055, 0.032, 0.012, lin('#ede2d1'), 0.5); // seat number plate
  return b.mesh().geometry;
}
const seatMat = () =>
  new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 color; attribute float aAo, aGloss; attribute vec4 iPos; varying vec3 vP, vN, vC; varying float vAo, vG;
  void main(){ float c = cos(iPos.w), s = sin(iPos.w); vec3 p = position, n = normal; vP = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z) + iPos.xyz; vN = vec3(c*n.x + s*n.z, n.y, -s*n.x + c*n.z); vC = color; vAo = aAo * mix(.45, 1., smoothstep(.1, .8, p.y)); vG = aGloss;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader:
      LIGHT +
      'varying vec3 vP, vN, vC; varying float vAo, vG; void main(){ gl_FragColor = vec4(haze(shade(vP, normalize(vN), normalize(cameraPosition - vP), vC, vG, vAo), vP, cameraPosition), 1.); }',
  });
function seats(list, lo) {
  const src = seatGeo(lo),
    g = new THREE.InstancedBufferGeometry();
  for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
  const P = new Float32Array(list.length * 4),
    box = new THREE.Box3();
  list.forEach((s, i) => {
    P.set([s.x, s.y, s.z, s.yaw], i * 4);
    box.expandByPoint(new THREE.Vector3(s.x, s.y, s.z));
  });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(P, 4));
  g.instanceCount = list.length;
  box.expandByScalar(1);
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  return new THREE.Mesh(g, seatMat());
}

export function buildBowl(scene, { mobile, software }) {
  const conc = lin('#6b768c'),
    dark = lin('#424b5f'),
    steel = lin('#363e4f'),
    wall = lin('#363e4f'),
    b = new Builder();
  // ---- tiers
  for (let k = 0; k < LOW; k++) {
    const o = k * DEPTH,
      y = rowY(k),
      y0 = k ? rowY(k - 1) : 0,
      sk = (i) => cut(i, k);
    strip(b, o, y0, o, y, dark, 0.35, 0.75, 0.1, sk);
    strip(b, o, y, o + DEPTH, y, conc, 0.8, 0.3, 0.15, sk);
  }
  for (let k = 0; k < UP; k++) {
    const o = UP_OFF + k * UP_DEPTH,
      y = UP_Y + k * UP_RISE,
      y0 = k ? y - UP_RISE : UP_Y - 0.1;
    strip(b, o, y0, o, y, dark, 0.35, 0.75, 0.1);
    strip(b, o, y, o + UP_DEPTH, y, conc, 0.8, 0.3, 0.15);
  }
  const top = LOW * DEPTH,
    yT = rowY(LOW - 1),
    upTop = UP_OFF + UP * UP_DEPTH,
    yU = UP_Y + UP * UP_RISE;
  strip(b, top, yT, top, 9.0, wall, 0.4, 0.8, 0.1, (i) => cut(i, 99));
  strip(b, UP_OFF - 0.5, 11.9, top + 0.3, 11.8, wall, 0.6, 0.2, 0.1); // soffit under the upper deck
  strip(b, upTop, yU - 0.5, upTop, 31, lin('#282f3f'), 0.5, 0.9, 0.05);
  // rail on the upper deck, glass-front wall on row one
  strip(b, UP_OFF - 0.06, 13.95, UP_OFF + 0.02, 13.95, steel, 1, 1, 0.6);
  strip(b, UP_OFF - 0.06, 13.89, UP_OFF - 0.06, 13.95, steel, 1, 1, 0.6);
  // floor out to the first row
  const f = [
    [-A0 - 0.1, -B0 - 0.1],
    [A0 + 0.1, B0 + 0.1],
  ];
  b.quad(
    [f[0][0], -0.02, f[1][1]],
    [f[1][0], -0.02, f[1][1]],
    [f[1][0], -0.02, f[0][1]],
    [f[0][0], -0.02, f[0][1]],
    lin('#343c4c'),
    1,
    0.45,
  );
  // ---- aisle steps with their little lights
  const lampP = [],
    stairs = (x, z, nx, nz, rows, off, dep, yf) => {
      for (let k = 0; k < rows; k++) {
        if (nz === -1 && Math.abs(x - TUN.x) < 0.1 && off === 0 && k >= TUN.row) continue;
        const o = off + k * dep,
          y = yf(k),
          h = k ? y - yf(k - 1) : 0.3,
          cx = x - nx * (o + 0.16),
          cz = z - nz * (o + 0.16);
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(nx, nz));
        b.box(
          x - nx * (o - 0.18),
          y - h * 0.75,
          z - nz * (o - 0.18),
          1.12,
          h * 0.5,
          0.4,
          lin('#7d879b'),
          0.15,
          q,
          0.8,
        );
        b.box(cx, y + 0.004, cz, 1.12, 0.012, 0.05, lin('#d6ddeb'), 0.2, q);
        const t = [nz, -nx];
        for (const s of [-1, 1]) lampP.push(cx + t[0] * 0.5 * s, y - 0.02, cz + t[1] * 0.5 * s);
      }
    };
  const decks = [
    [LOW, 0, DEPTH, rowY],
    [UP, UP_OFF, UP_DEPTH, (k) => UP_Y + k * UP_RISE],
  ];
  for (const d of decks) {
    for (const x of AISLES_X) {
      stairs(x, B0, 0, -1, ...d);
      stairs(x, -B0, 0, 1, ...d);
    }
    for (const z of AISLES_Z) {
      stairs(A0, z, -1, 0, ...d);
      stairs(-A0, z, 1, 0, ...d);
    }
    for (const [cx, cz, a] of [
      [SX, SZ, 0.25],
      [SX, -SZ, -0.25],
      [-SX, -SZ, -0.75],
      [-SX, SZ, 0.75],
    ]) {
      const c = Math.cos(a * Math.PI),
        s = Math.sin(a * Math.PI);
      stairs(cx + c * R0, cz + s * R0, -c, -s, ...d);
    }
  }
  // ---- roof steel
  const st = lin('#424b5f');
  const Y = 27.5;
  for (let x = -40; x <= 40; x += 8) {
    b.beam([x, Y, -36], [x, Y, 36], 0.28, st);
    b.beam([x, Y + 2.2, -36], [x, Y + 2.2, 36], 0.24, st);
    for (let z = -36; z < 36; z += 4)
      b.beam(
        [x, Y, z],
        [x, Y + 2.2, z + (((z + 36) / 4) % 2 ? 4 : 0) - (((z + 36) / 4) % 2 ? 0 : -4) * 0],
        0.12,
        st,
      );
  }
  for (let z = -32; z <= 32; z += 8) b.beam([-42, Y + 2.2, z], [42, Y + 2.2, z], 0.2, st);
  b.quad([-46, 31, -40], [46, 31, -40], [46, 31, 40], [-46, 31, 40], lin('#212733'), 1, 0);
  // catwalk ring and its rigs
  const CX = 17,
    CZ = 12.5,
    CY = 25.2;
  for (const s of [-1, 1]) {
    b.beam([-CX, CY, s * CZ], [CX, CY, s * CZ], 0.5, st);
    b.beam([s * CX, CY, -CZ], [s * CX, CY, CZ], 0.5, st);
    b.beam([-CX, CY + 1.1, s * CZ], [CX, CY + 1.1, s * CZ], 0.06, st);
  }
  // ---- walk-in tunnel
  const ty = rowY(TUN.row),
    z0 = rowZ(TUN.row),
    z1 = z0 + 17,
    h = 3,
    wA = lin('#9299a8'),
    red = lin('#607182'),
    cream = lin('#f2e9db');
  const L = TUN.x - TUN.w,
    R = TUN.x + TUN.w;
  b.quad(
    [L, ty, z1],
    [R, ty, z1],
    [R, ty, z0 - 0.0],
    [L, ty, z0 - 0.0],
    lin('#788295'),
    [0.5, 0.5, 1, 1],
    0.55,
  );
  b.quad([L, ty + h, z0], [R, ty + h, z0], [R, ty + h, z1], [L, ty + h, z1], lin('#555f73'), 0.8, 0.05);
  for (const [x, s] of [
    [L, 1],
    [R, -1],
  ]) {
    const w = (y0, y1, c, g) =>
      s > 0
        ? b.quad(
            [x, ty + y0, z1],
            [x, ty + y0, z0],
            [x, ty + y1, z0],
            [x, ty + y1, z1],
            c,
            [0.6, 0.95, 0.95, 0.7],
            g,
          )
        : b.quad(
            [x, ty + y0, z0],
            [x, ty + y0, z1],
            [x, ty + y1, z1],
            [x, ty + y1, z0],
            c,
            [0.95, 0.6, 0.7, 0.95],
            g,
          );
    w(0, 0.16, lin('#343c4c'), 0.3);
    w(0.16, 1.0, red, 0.3);
    w(1.0, 1.08, cream, 0.3);
    w(1.08, h, wA, 0.2);
    b.box(x + s * -0.12, ty + h / 2, z0 + 0.1, 0.3, h, 0.3, wA, 0.2);
  }
  b.box(TUN.x, ty + h + 0.15, z0 + 0.1, TUN.w * 2 + 0.5, 0.34, 0.3, wA, 0.2);
  b.quad([R, ty, z1], [L, ty, z1], [L, ty + h, z1], [R, ty + h, z1], lin('#373f4f'), 0.6);
  for (let i = 0; i < 5; i++)
    b.box(TUN.x, ty + h - 0.1, z0 + 2 + i * 3.2, 0.1, 0.1, 1.5, lin('#2c323f'), 0.2);
  scene.add(b.mesh(solidMat()));

  // tunnel ceiling lights and aisle lamps
  const glow = (geo, col, k) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `void main(){ gl_FragColor = vec4(vec3(${col}) * ${k.toFixed(2)}, 1.); }`,
      }),
    );
    return m;
  };
  const tl = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const m = glow(new THREE.PlaneGeometry(0.16, 1.4).rotateX(Math.PI / 2), '1.,.9,.76', 3.4);
    m.position.set(TUN.x, ty + h - 0.16, z0 + 2 + i * 3.2);
    tl.add(m);
  }
  scene.add(tl);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lampP), 3));
  const lamps = new THREE.Points(
    lg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPx: { value: 1 } },
      vertexShader:
        'uniform float uPx; varying float v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * 70. / -m.z, 1.2, 9.); v = clamp(40. / -m.z, .25, 1.); }',
      fragmentShader:
        'varying float v; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1., .74, .46) * smoothstep(.5, .1, d) * v * .55, 1.); }',
    }),
  );
  scene.add(lamps);

  // ---- suites between the decks
  const suite = [];
  const so = top + 0.02;
  for (let i = 0; i < ST.length; i++) {
    const j = (i + 1) % ST.length,
      p = at(ST[i], so),
      q = at(ST[j], so);
    suite.push([p, q]);
  }
  {
    const P = [],
      UV = [];
    let d = 0;
    for (const [p, q] of suite) {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const Q = [
        [p, 9, d],
        [q, 9, d + l],
        [q, 11.85, d + l],
        [p, 9, d],
        [q, 11.85, d + l],
        [p, 11.85, d],
      ];
      for (const [v, y, u] of Q) {
        P.push(v[0], y, v[1]);
        UV.push(u, (y - 9) / 2.85);
      }
      d += l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    scene.add(
      new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          uniforms: U,
          side: THREE.DoubleSide,
          vertexShader:
            'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
          fragmentShader:
            LIGHT +
            `varying vec2 vU; varying vec3 vP; void main(){ float id = floor(vU.x / 3.4); vec2 q = vec2(fract(vU.x / 3.4), vU.y); float on = step(.22, hash1(id + 3.)); vec3 warm = mix(vec3(1., .62, .32), vec3(1., .78, .55), hash1(id));
        vec3 c = warm * on * (.10 + .34 * smoothstep(0., 1., q.y)) * (.7 + .5 * hash1(id * 7.)); float lampx = smoothstep(.09, .0, abs(fract(q.x * 3.) - .5) * .33) * smoothstep(.12, .0, abs(q.y - .86)); c += warm * lampx * on * 1.6;
        for (int i = 0; i < 4; i++) { float x = .15 + .22 * float(i) + .06 * hash1(id * 3. + float(i)); float hd = .40 + .1 * hash1(id + float(i) * 9.); float d = min(length((q - vec2(x, hd)) * vec2(3.4, 2.85)) - .13, max(abs(q.x - x) * 3.4 - .26, (q.y - hd + .05) * 2.85)); c *= mix(.12, 1., smoothstep(-.02, .03, d + step(hash1(id * 5. + float(i)), .35))); }
        float fr = step(.965, q.x) + step(q.x, .02) + step(.95, q.y) + step(q.y, .2); c = mix(c, vec3(0.0460, 0.0564, 0.0814), min(fr, 1.)); c += vec3(0.0328, 0.0394, 0.0549); gl_FragColor = vec4(haze(c * 1.1, vP, cameraPosition), 1.); }`,
        }),
      ),
    );
  }

  // ---- people and seats
  const all = seatList(),
    mine = all
      .filter((s) => s.sec === 0 && s.deck === 0 && s.row === SEAT.row)
      .sort((a, b) => Math.abs(a.x - SEAT.x) - Math.abs(b.x - SEAT.x))[0];
  SEAT.x = mine.x;
  SEAT.z = mine.z;
  SEAT.y = mine.y;
  const near = [],
    mids = [],
    groups = [[], [], [], [], [], [], [], []],
    empty = [],
    close = [];
  for (const s of all) {
    const nearSide = s.sec < 3 && s.deck === 0;
    const dx = s.x - SEAT.x,
      dr = SEAT.row - s.row;
    const isClose = nearSide && dr >= -1 && dr <= 5 && Math.abs(dx) < 7,
      hero = !s.deck && s.row < 4 && s.x < -15 && Math.abs(s.z) < 10,
      midR = mobile ? 3 : 7,
      side =
        (!s.deck && !nearSide && s.row < midR && (s.x < -8 || (s.z < 0 && s.x < 9))) ||
        (!s.deck && s.z < 0 && s.row < (mobile ? 6 : 11) && s.x > -13.5 && s.x < 3);
    // leave a clear view straight down to the court, and your own row half empty
    const view =
      nearSide &&
      (s === mine ||
        (dr === 0 && Math.abs(dx) < 1.4) ||
        (dr === 0 && s.x > SEAT.x) ||
        (dr === 1 && Math.abs(dx - 0.3) < 1.0) ||
        (dr === 2 && Math.abs(dx - 0.6) < 0.7) ||
        (s.row >= SEAT.row && Math.abs(s.x - TUN.x) < 2.6));
    const occ = view ? 0 : s.deck ? (mobile ? 0.62 : 0.86) : isClose ? 0.82 : mobile ? 0.84 : 0.94;
    if (rnd() < occ) {
      if (isClose || (hero && !mobile) || (hero && s.row < 1)) near.push(s);
      else if (side) mids.push(s);
      else {
        const q =
          s.z > 0
            ? Math.abs(s.x) < SX + 3
              ? 0
              : s.x > 0
                ? 1
                : 3
            : Math.abs(s.x) < SX + 3
              ? 2
              : s.x > 0
                ? 1
                : 3;
        groups[q + (s.deck ? 4 : 0)].push(s);
      }
      if (isClose) close.push(s);
    } else if (isClose) close.push(s);
    else empty.push(s);
  }
  // courtside rows on the floor
  const floor = [];
  for (let i = 0; i < 26; i++) {
    const x = -13.2 + i * 0.62 + (i > 12 ? 10.6 : 0);
    if (x < 13.6) floor.push({ x, y: 0, z: 10.2, yaw: Math.PI, sec: 1, row: 0, deck: 0 });
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = 3.2 + i * 0.62;
      floor.push(
        { x: s * 17.3, y: 0, z, yaw: (-s * Math.PI) / 2, sec: 2, row: 0, deck: 0 },
        { x: s * 17.3, y: 0, z: -z, yaw: (-s * Math.PI) / 2, sec: 2, row: 0, deck: 0 },
      );
    }
  (mobile ? mids : near).push(...floor.filter((s) => s.x < 4));
  groups[0].push(...floor.filter((s) => s.x >= 4));
  empty.push(...floor);
  // CPU rasterizers use instanced fans with vertex animation throughout the
  // bowl. Skip baking thousands of texture frames for the closest rows.
  const split = (g, lod, close, live) => {
    if (software) {
      live = null;
      close = false;
      lod = lod === 'Hi' || lod === 'Mid' ? 'Lo' : 'Far';
    }
    const k = [[], []];
    g.forEach((s) => k[rnd() < 0.56 ? 0 : 1].push(s));
    return ['M', 'F']
      .map((x, i) =>
        k[i].length
          ? crowd(k[i], MESH['fan' + lod + x], close, MESH['j' + x], live && [live[0], x, live[1]])
          : null,
      )
      .filter(Boolean);
  };
  // seat blocks about nine metres wide, so whatever is off screen costs nothing
  const blocks = (l) => {
    const o = {};
    for (const s of l) (o[`${Math.floor(s.x / 9)},${Math.floor(s.z / 9)}`] ||= []).push(s);
    return Object.values(o);
  };
  groups.forEach((g, i) => {
    const lo = i > 3 ? [] : g.filter((s) => !mobile || (i === 3 && s.row < 9)),
      far = i > 3 ? g : g.filter((s) => mobile && !(i === 3 && s.row < 9));
    for (const [l, k] of [
      [lo, 'Lo'],
      [far, 'Far'],
    ])
      for (const b of blocks(l)) split(b, k, false).forEach((m) => scene.add(m));
  });
  for (const b of blocks(mids)) split(b, 'Mid', false, ['mid', 1.32]).forEach((m) => scene.add(m));
  buildBowl.count = { near: near.length, mid: mids.length, rest: groups.map((g) => g.length) };
  for (const b of blocks(near))
    split(b, 'Hi', true, [mobile ? 'mid' : 'hi', 1.12]).forEach((m) => scene.add(m));
  scene.add(seats(close));
  for (const b of blocks(empty)) scene.add(seats(b, true));

  // phones and camera flashes in the dark seats
  {
    const n = 420,
      P = new Float32Array(n * 3),
      S = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const s = all[(rnd() * all.length) | 0];
      P.set([s.x, s.y + 1.05, s.z], i * 3);
      S[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
    scene.add(
      new THREE.Points(
        g,
        new THREE.ShaderMaterial({
          uniforms: { ...U, uPx: lamps.material.uniforms.uPx },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader:
            'attribute float aS; uniform float uTime, uCheer, uPx; varying float v; void main(){ vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float t = fract(uTime * (.05 + aS * .06) + aS * 91.); float fl = smoothstep(.012, 0., abs(t - .5)) * 1.6; v = mix(fl, .55 + fl, step(aS, .10 + uCheer * .55)); gl_PointSize = clamp(uPx * 110. / -m.z, 1.5, 9.) * (1. + fl); }',
          fragmentShader:
            'varying float v; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.86, .92, 1.) * smoothstep(.5, .0, d) * v * .9, 1.); }',
        }),
      ),
    );
  }

  return { lamps, all, catwalk: { CX, CZ, CY }, tunnel: { y: ty, z0, z1, L, R, h } };
}
