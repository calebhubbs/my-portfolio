// Everyone who isn't No. 23. One body each for men and women, posed from motion capture.
// The crowd is baked once: every pose of every clip goes into a texture, and each fan plays it back on the graphics card at his own pace.
import * as THREE from 'three';
import { U, LIGHT, REFLECT, b64, lin } from './light.js';
import MESH from './people-mesh.js';
import CLIPS from './mocap-people.js';

const V3 = THREE.Vector3,
  M4 = THREE.Matrix4,
  Q4 = THREE.Quaternion,
  v = (x, y, z) => new V3(x, y, z);
export const RIG = [
    'hips',
    'spine',
    'chest',
    'neck',
    'head',
    ...['L', 'R'].flatMap((s) => ['arm', 'fore', 'twist', 'hand', 'thigh', 'shin', 'foot'].map((p) => p + s)),
  ],
  BI = Object.fromEntries(RIG.map((n, i) => [n, i]));
const KEYS = [
    ['hip', 3],
    ['hipR', 3],
    ['spine', 3],
    ['chest', 3],
    ['head', 3],
    ['fL', 8],
    ['fR', 8],
    ['hL', 12],
    ['hR', 12],
  ],
  DATA = {};
for (const k in CLIPS) DATA[k] = { ...CLIPS[k], a: b64(CLIPS[k].a, Int16Array) };
export function sample(name, t, loop) {
  const C = DATA[name],
    W = C.a.length / C.n,
    f = ((loop ? ((t % C.d) + C.d) % C.d : Math.max(0, Math.min(C.d, t))) / C.d) * (C.n - 1),
    i = Math.min(C.n - 2, Math.floor(f)),
    u = f - i,
    P = {};
  let o = 0;
  for (const [k, n] of KEYS) {
    P[k] = [];
    for (let j = 0; j < n; j++, o++) P[k].push((C.a[i * W + o] * (1 - u) + C.a[(i + 1) * W + o] * u) / 4000);
  }
  return P;
}
export const clipInfo = (n) => {
  const C = DATA[n],
    W = C.a.length / C.n;
  return { d: C.d, adv: C.a[C.n * W - 1] / 4000 };
};
export const mixPose = (a, b, k) => {
  const o = {};
  for (const n in a) o[n] = a[n].map((x, i) => x + ((b[n]?.[i] ?? x) - x) * k);
  return o;
};
export const mirrorPose = (P) => {
  const f = (a) => a.map((x, i) => (i % 3 ? x : -x)),
    ft = (a) => [-a[0], a[1], a[2], -a[3], a[4], -(a[5] ?? 0), a[6] ?? 0, a[7] ?? 1],
    r = (a) => [a[0], -a[1], -a[2]];
  return {
    hip: [-P.hip[0], P.hip[1], P.hip[2]],
    hipR: r(P.hipR),
    spine: r(P.spine),
    chest: r(P.chest),
    head: r(P.head),
    fL: ft(P.fR),
    fR: ft(P.fL),
    hL: f(P.hR),
    hR: f(P.hL),
  };
};

// ---------------------------------------------------------------- skeleton. Poses are written for a 1.85 m frame; other bodies are scaled to it first.
const JN = {};
for (const s of ['M', 'F']) {
  const J = MESH['J' + s],
    k = 1.0138 / J.thighL[1];
  JN[s] = { k, J: Object.fromEntries(Object.entries(J).map(([n, a]) => [n, v(...a).multiplyScalar(k)])) };
}
const frame = (d, h, o = new Q4()) => {
  const y = d.clone().normalize(),
    x = h.clone().addScaledVector(y, -h.dot(y)).normalize(),
    z = new V3().crossVectors(x, y);
  return o.setFromRotationMatrix(new M4().makeBasis(x, y, z));
};
export function skeleton(sex = 'M') {
  const { J, k: K } = JN[sex],
    L = (a, b) => J[a].distanceTo(J[b]),
    LEN = {
      ua: L('armL', 'foreL'),
      fa: L('foreL', 'handL'),
      th: L('thighL', 'shinL'),
      sh: L('shinL', 'footL'),
    },
    DY = J.thighL.y - 0.97,
    FY = J.footL.y - 0.095,
    rest = {},
    mats = RIG.map(() => new M4()),
    T = new M4(),
    one = v(1, 1, 1);
  for (const n of ['L', 'R']) {
    const du = J['fore' + n].clone().sub(J['arm' + n]),
      df = J['hand' + n].clone().sub(J['fore' + n]),
      hz = new V3().crossVectors(du, df);
    rest['arm' + n] = frame(du, hz).invert();
    rest['fore' + n] = frame(df, hz).invert();
    rest['hand' + n] = frame(J['tip' + n].clone().sub(J['hand' + n]), J['palm' + n]).invert();
    const dt = J['shin' + n].clone().sub(J['thigh' + n]),
      ds = J['foot' + n].clone().sub(J['shin' + n]);
    rest['thigh' + n] = frame(dt, new V3().crossVectors(dt, v(0, 0, -1))).invert();
    rest['shin' + n] = frame(ds, new V3().crossVectors(ds, v(0, 0, -1))).invert();
  }
  const set = (n, p, q) => {
    const m = mats[BI[n]],
      a = J[n];
    m.compose(p, q, one);
    m.multiply(T.makeTranslation(-a.x, -a.y, -a.z));
  };
  const ik = (a, t, l1, l2, pole) => {
    const d = t.clone().sub(a);
    let D = d.length();
    d.normalize();
    D = Math.min(Math.max(D, Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.004);
    const c = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D),
      s = Math.sqrt(Math.max(0, 1 - c * c)),
      p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    return {
      mid: a
        .clone()
        .addScaledVector(d, l1 * c)
        .addScaledVector(p, l1 * s),
      end: a.clone().addScaledVector(d, D),
      hinge: p.cross(d),
    };
  };
  const E = (a) => new Q4().setFromEuler(new THREE.Euler(a[0], a[1], a[2], 'YXZ')),
    tw = (q, ax, k) => {
      const d = q.x * ax.x + q.y * ax.y + q.z * ax.z;
      let a = 2 * Math.atan2(d, q.w);
      a = Math.atan2(Math.sin(a), Math.cos(a));
      return new Q4().setFromAxisAngle(ax, a * k);
    };
  return {
    J,
    K,
    mats,
    solve(P, root) {
      const hp = v(P.hip[0], P.hip[1] + DY, P.hip[2]),
        qh = E(P.hipR),
        qs = qh.clone().multiply(E(P.spine)),
        qc = qs.clone().multiply(E(P.chest)),
        qn = qc.clone().multiply(E([P.head[0] * 0.4, P.head[1] * 0.4, 0])),
        qd = qc.clone().multiply(E(P.head)),
        off = (a, b, q, f) => J[b].clone().sub(J[a]).applyQuaternion(q).add(f);
      const sp = off('hips', 'spine', qh, hp),
        ch = off('spine', 'chest', qs, sp),
        nk = off('chest', 'neck', qc, ch),
        hd = off('neck', 'head', qn, nk);
      set('hips', hp, qh);
      set('spine', sp, qs);
      set('chest', ch, qc);
      set('neck', nk, qn);
      set('head', hd, qd);
      for (const n of ['L', 'R']) {
        const s = n === 'L' ? 1 : -1,
          h = P['h' + n],
          lift = Math.max(0, Math.min(1, (h[1] - P.hip[1] - 0.42) / 0.7)),
          sh = J['arm' + n]
            .clone()
            .add(v(-s * 0.03 * lift, 0.055 * lift, 0.012 * lift))
            .sub(J.chest)
            .applyQuaternion(qc)
            .add(ch),
          r = ik(sh, v(h[0], h[1], h[2]), LEN.ua, LEN.fa, v(h[9], h[10], h[11])),
          du = r.mid.clone().sub(sh),
          df = r.end.clone().sub(r.mid),
          ax = df.clone().normalize();
        set('arm' + n, sh, frame(du, r.hinge).multiply(rest['arm' + n]));
        const qf = frame(df, r.hinge).multiply(rest['fore' + n]),
          qH = frame(v(h[3], h[4], h[5]), v(h[6], h[7], h[8])).multiply(rest['hand' + n]),
          rel = qH.clone().multiply(qf.clone().invert());
        set('fore' + n, r.mid, tw(rel, ax, 0.22).multiply(qf));
        set('twist' + n, off('fore' + n, 'twist' + n, qf, r.mid), tw(rel, ax, 0.68).multiply(qf));
        set('hand' + n, r.end, qH);
        const f = P['f' + n],
          hj = off('hips', 'thigh' + n, qh, hp),
          k = ik(
            hj,
            v(f[0], f[1] + FY, f[2]),
            LEN.th,
            LEN.sh,
            f.length > 5 ? v(f[5], f[6], f[7]) : v(Math.sin(f[3]) * 0.6 + s * 0.12, 0, 1),
          ),
          dt = k.mid.clone().sub(hj),
          ds = k.end.clone().sub(k.mid);
        set('thigh' + n, hj, frame(dt, k.hinge.clone()).multiply(rest['thigh' + n]));
        set('shin' + n, k.mid, frame(ds, k.hinge.clone()).multiply(rest['shin' + n]));
        set('foot' + n, k.end, E([f[4], f[3], 0]));
      }
      if (root) for (const m of mats) m.premultiply(root);
      return mats;
    },
  };
}
const geo = {};
function data(src, sex) {
  if (geo[src]) return geo[src];
  const s = MESH[src],
    k = JN[sex].k / 16000,
    p = b64(s.p, Int16Array),
    P = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) P[i] = p[i] * k;
  const nr = b64(s.nr, Int8Array),
    N = new Float32Array(nr.length);
  for (let i = 0; i < N.length; i++) N[i] = nr[i] / 127;
  const kk = b64(s.k, Uint8Array),
    K = new Float32Array(s.n * 2);
  for (let i = 0; i < s.n; i++) {
    K[i * 2] = kk[i * 2];
    K[i * 2 + 1] = kk[i * 2 + 1] / 255;
  }
  const si = Float32Array.from(b64(s.si, Uint8Array)),
    sw = Float32Array.from(b64(s.sw, Uint8Array), (x) => x / 255);
  return (geo[src] = { n: s.n, P, N, K, si, sw, t: b64(s.t, Uint16Array) });
}

// ---------------------------------------------------------------- one person you can walk past, or be
export function makePerson(
  scene,
  {
    src = 'hiM',
    sex = 'M',
    tee = '#607182',
    skin = [0.42, 0.24, 0.16],
    hair = [0.03, 0.018, 0.012],
    pants = '#394253',
    shoe = '#d9cbb6',
    sleeves = false,
    height = 1.78,
    z0 = 99,
  } = {},
) {
  const D = data(src, sex),
    S = skeleton(sex),
    g = new THREE.BufferGeometry(),
    at = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n));
  at('position', D.P, 3);
  at('normal', D.N, 3);
  at('aK', D.K, 2);
  at('aSI', D.si, 4);
  at('aSW', D.sw, 4);
  g.setIndex(new THREE.BufferAttribute(D.t, 1));
  const uB = { value: S.mats },
    c = (x) => ({ value: new THREE.Color(...(typeof x === 'string' ? lin(x) : x)) }),
    cols = { tee: c(tee), skin: c(skin), hair: c(hair), pants: c(pants), shoe: c(shoe) };
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        ...U,
        uB,
        cT: cols.tee,
        cS: cols.skin,
        cH: cols.hair,
        cP: cols.pants,
        cF: cols.shoe,
        uSl: { value: sleeves ? 1 : 0 },
        uZ: { value: z0 },
        uCut: {
          value: new THREE.Vector4(
            S.J.thighL.y + 0.098,
            S.J.armL.x,
            S.J.armL.y,
            S.J.foreL.distanceTo(S.J.armL),
          ),
        },
        uArm: { value: S.J.foreL.clone().sub(S.J.armL).normalize() },
        uAz: { value: S.J.armL.z },
        uNk: { value: new THREE.Vector2(S.J.neck.y, S.J.neck.z) },
      },
      vertexShader: `uniform mat4 uB[${RIG.length}]; uniform vec3 cT, cS, cH, cP, cF; uniform float uSl; attribute vec2 aK; attribute vec4 aSI, aSW; varying vec3 vP, vN, vC, vO; varying float vA, vK; void main(){ ivec4 i = ivec4(aSI + .5); mat4 m = uB[i.x] * aSW.x + uB[i.y] * aSW.y + uB[i.z] * aSW.z + uB[i.w] * aSW.w; vec4 w = m * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(m) * normal); vO = position; float k = aK.x; vA = aK.y; vK = k;
      vC = k < .5 ? cT : k < 1.5 ? cS : k < 2.5 ? cP : k < 3.5 ? cH : k < 4.5 ? cF : k < 5.5 ? vec3(.06, .045, .04) : k < 6.5 ? cS * vec3(.78, .5, .46) : k < 7.5 ? cS : mix(cS, cT, uSl); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader:
        LIGHT +
        `uniform float uZ, uSl, uAz; uniform vec4 uCut; uniform vec3 uArm; uniform vec2 uNk; varying vec3 vP, vN, vC, vO; varying float vA, vK; void main(){ if (vK < .5) { vec3 q = vec3(abs(vO.x), vO.yz); float along = dot(q - vec3(uCut.y, uCut.z, uAz), uArm) / uCut.w; if (q.x < uCut.y && vO.y < uCut.x + .004 * sin(vO.x * 40.)) discard; if (q.x < .11 && vO.y > uNk.x + .004 - .045 * smoothstep(-.01, .07, vO.z - uNk.y) + q.x * .20) discard; if (uSl < .5 && q.x > uCut.y && along > .54) discard; } vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.) N = -N; vec3 a = vC; if (vK > 1.6 && vK < 2.4) a *= .86 + .14 * sin(vO.y * 900. + vO.x * 1400.); a *= .92 + .16 * noise2(vO.xy * 38. + vO.z * 21.);
      float rough = vK > .9 && vK < 1.1 || vK > 6.6 && vK < 7.4 ? .16 : .05; vec3 c = shade(vP, N, V, a, rough, vA); float hall = smoothstep(uZ - .6, uZ + 1.6, vP.z); c += a * vA * hall * (vec3(.62, .56, .52) * (N.y * .42 + .58) + vec3(0.0758, 0.0988, 0.1285) * max(-N.y, 0.)); gl_FragColor = vec4(haze(c, vP, cameraPosition), 1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.layers.enable(REFLECT);
  scene.add(m);
  const root = { pos: v(0, 0, 0), yaw: 0, s: height / 1.85, m: new M4() },
    q = new Q4(),
    sv = v(1, 1, 1),
    up = v(0, 1, 0);
  return {
    mesh: m,
    root,
    S,
    cols,
    pose(P) {
      root.m.compose(root.pos, q.setFromAxisAngle(up, root.yaw), sv.setScalar(root.s));
      S.solve(P, root.m);
    },
    bone(n, p, o = v(0, 0, 0)) {
      return o.copy(p || S.J[n]).applyMatrix4(S.mats[BI[n]]);
    },
  };
}

// ---------------------------------------------------------------- what a fan can do in his seat
const TAU = Math.PI * 2,
  seatP = (n) => sample(n, 0.3),
  two = (P, x, y, z, f, n, e) => {
    P.hR = [-x, y, z, -f[0], f[1], f[2], -n[0], n[1], n[2], -e[0], e[1], e[2]];
    P.hL = [x, y, z, ...f, ...n, ...e];
    return P;
  };
const stand = (P, y = 0.94) => {
  P.fL = [0.19, 0.095, 0.36, 0.16, 0, 0.25, 0, 1];
  P.fR = [-0.19, 0.095, 0.33, -0.16, 0, -0.25, 0, 1];
  P.hip = [0, y, 0.3];
  P.hipR = [0, 0, 0];
  P.spine = [0.04, 0, 0];
  P.chest = [0.02, 0, 0];
  P.head = [-0.06, 0, 0];
  return P;
};
const clapAt = (P, u, h) => {
  const k = 0.5 + 0.5 * Math.cos(u * TAU),
    w = 0.035 + 0.115 * (1 - k);
  return two(
    P,
    w,
    h + 0.02 * k,
    0.62 + (P.hip[1] > 0.8 ? 0 : -0.2),
    [-0.1, 0.72, 0.68],
    [-0.95, 0, -0.1],
    [0.9, -0.6, -0.2],
  );
};
const ACT = {
  idleA: { n: 20, d: 3.8, f: (u) => sample('idleA', u * 3.8, true) },
  idleB: { n: 20, d: 3.7, f: (u) => sample('idleC', u * 3.7, true) },
  clap: {
    n: 8,
    d: 0.4,
    f: (u) => {
      const P = seatP('idleA');
      P.spine[0] += 0.1;
      P.head = [-0.12, 0, 0];
      P.hip[1] += 0.012 * Math.cos(u * TAU);
      return clapAt(P, u, 0.96);
    },
  },
  rise: {
    n: 12,
    d: 1,
    f: (u) => {
      const r = sample('rise', 0.12 + u * 0.72),
        a = seatP('idleA'),
        k = u * u * (3 - 2 * u),
        P = stand({}, 0.5 + 0.44 * Math.pow(k, 1.15));
      P.hip[2] = 0.3 * Math.pow(k, 0.8) + 0.1 * Math.sin(u * Math.PI);
      P.hipR = r.hipR.map((x, i) => (i ? x * 0.4 : x * (1 - k * 0.8) + 0.32 * Math.sin(u * Math.PI)));
      P.spine = r.spine.map((x) => x * (1 - k));
      P.chest = r.chest.map((x) => x * (1 - k));
      P.head = [-0.1 - 0.25 * Math.sin(u * Math.PI), 0, 0];
      const h = cheerArms({ ...P }, 0);
      P.hL = a.hL.map((x, i) => x + (h.hL[i] - x) * Math.pow(k, 1.3));
      P.hR = a.hR.map((x, i) => x + (h.hR[i] - x) * Math.pow(k, 1.3));
      return P;
    },
  },
  cheer: {
    n: 16,
    d: 0.86,
    f: (u) => {
      const j = Math.max(0, Math.sin(u * TAU)),
        P = stand({}, 0.9 + 0.13 * j - 0.07 * Math.max(0, -Math.sin(u * TAU)));
      for (const f of ['fL', 'fR']) {
        P[f][1] += 0.09 * j;
        P[f][4] = 0.5 * j;
      }
      P.head = [-0.18, 0.06 * Math.sin(u * TAU), 0];
      return cheerArms(P, u);
    },
  },
  clapUp: {
    n: 8,
    d: 0.4,
    f: (u) => {
      const P = stand({}, 0.935 + 0.008 * Math.cos(u * TAU));
      return clapAt(P, u, 1.27);
    },
  },
  pump: {
    n: 14,
    d: 0.74,
    f: (u) => {
      const s = Math.sin(u * TAU),
        P = stand({}, 0.91 + 0.03 * s);
      P.chest = [0.04, 0.16 * s, 0];
      P.head = [-0.12, -0.05 * s, 0];
      P.hR = [-0.3, 1.62 + 0.36 * s, 0.42 + 0.08 * s, 0.1, 0.9, -0.2, 0.9, 0, 0.2, -0.9, -0.5, 0.1];
      P.hL = [0.36, 1.16, 0.36, -0.3, 0.5, 0.7, -0.7, -0.4, 0, 0.8, -0.5, -0.5];
      return P;
    },
  },
};
function cheerArms(P, u) {
  const s = Math.sin(u * TAU),
    y = P.hip[1] + 1.06;
  return Object.assign(P, {
    hL: [0.34 + 0.05 * s, y + 0.06 * s, 0.38, 0.1, 1, 0.1, -0.3, 0, 1, 0.9, -0.2, 0.1],
    hR: [-0.34 + 0.05 * s, y + 0.02 - 0.06 * s, 0.38, -0.1, 1, 0.1, 0.3, 0, 1, -0.9, -0.2, 0.1],
  });
}
const ORDER = Object.keys(ACT),
  ROWS = {};
{
  let r = 0;
  for (const k of ORDER) {
    ROWS[k] = r;
    r += ACT[k].n;
  }
  ROWS.total = r;
}
const F1 = (x) => Number(x).toFixed(3),
  LOOPER = (k) =>
    `act(${F1(ROWS[k])}, ${F1(ACT[k].n)}, uTime * ${F1(1 / ACT[k].d)} * (.86 + .28 * iSeed.y) + iSeed.x * 17., P, N)`;
const PLAY = /* glsl */ `uniform highp sampler2D tP, tN; uniform float uTime, uCheer, uWave; attribute vec2 aK; attribute vec4 iPos; attribute vec3 iTee, iSkin, iHair, iPants; attribute vec2 iSeed; varying vec3 vP, vN, vC; varying float vAo;
void act(float s, float n, float t, out vec3 P, out vec3 N){ float f = fract(t) * n, i = floor(f), j = mod(i + 1., n), u = f - i; int x = gl_VertexID; P = mix(texelFetch(tP, ivec2(x, int(s + i)), 0).xyz, texelFetch(tP, ivec2(x, int(s + j)), 0).xyz, u); N = mix(texelFetch(tN, ivec2(x, int(s + i)), 0).xyz, texelFetch(tN, ivec2(x, int(s + j)), 0).xyz, u) * 2. - 1.; }
void hold(float s, float n, float k, out vec3 P, out vec3 N){ float f = clamp(k, 0., 1.) * (n - 1.), i = min(floor(f), n - 2.), u = f - i; int x = gl_VertexID; P = mix(texelFetch(tP, ivec2(x, int(s + i)), 0).xyz, texelFetch(tP, ivec2(x, int(s + i + 1.)), 0).xyz, u); N = mix(texelFetch(tN, ivec2(x, int(s + i)), 0).xyz, texelFetch(tN, ivec2(x, int(s + i + 1.)), 0).xyz, u) * 2. - 1.; }
void main(){
  // everyone reacts in his own time; some never get out of the chair
  float late = iSeed.x * .5, mood = smoothstep(late, late + .34, uCheer); float behind = uWave * step(iPos.x, -17.) * step(abs(iPos.z), 9.) * step(.35, iSeed.y); mood = max(mood, behind);
  float rise = smoothstep(.34, .92, mood) * step(.24, fract(iSeed.y * 7.3)), cl = smoothstep(.06, .26, mood) * step(.10, fract(iSeed.y * 3.1)); vec3 P, N, P2, N2;
  if (rise < .999) { if (iSeed.y < .5) ${LOOPER('idleA')}; else ${LOOPER('idleB')}; if (cl > .001) { ${LOOPER('clap').replace('P, N)', 'P2, N2)')}; P = mix(P, P2, cl); N = mix(N, N2, cl); } }
  if (rise > .001) { hold(${F1(ROWS.rise)}, ${F1(ACT.rise.n)}, rise, P2, N2); float a = smoothstep(0., .12, rise); P = mix(P, P2, a); N = mix(N, N2, a);
    if (rise > .86) { float k = fract(iSeed.y * 5.7 + floor(uTime * .16 + iSeed.x * 3.) * .37); if (k < .42) ${LOOPER('cheer').replace('P, N)', 'P2, N2)')}; else if (k < .74) ${LOOPER('clapUp').replace('P, N)', 'P2, N2)')}; else ${LOOPER('pump').replace('P, N)', 'P2, N2)')}; float b = smoothstep(.86, .999, rise); P = mix(P, P2, b); N = mix(N, N2, b); } }
  float s = .90 + iSeed.x * .12, cy = cos(iPos.w), sy = sin(iPos.w); P *= s; vec3 w = vec3(cy * P.x + sy * P.z, P.y, -sy * P.x + cy * P.z) + iPos.xyz; vN = normalize(vec3(cy * N.x + sy * N.z, N.y, -sy * N.x + cy * N.z)); vP = w; vAo = aK.y; float k = aK.x, sl = step(.72, fract(iSeed.x * 9.7));
  vC = k < .5 ? iTee : k < 1.5 ? iSkin : k < 2.5 ? iPants : k < 3.5 ? iHair : k < 4.5 ? mix(vec3(.42), vec3(.05), step(.45, iSeed.x)) : k < 5.5 ? vec3(.06, .045, .04) : k < 6.5 ? iSkin * vec3(.78, .50, .46) : k < 7.5 ? iSkin : mix(iSkin, iTee, sl);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const baked = {};
function bake(lod, sex, head) {
  const id = lod + sex + head;
  if (baked[id]) return baked[id];
  const D = data(lod + sex, sex),
    S = skeleton(sex),
    n = D.n,
    H = ROWS.total,
    P = new Uint16Array(n * H * 4),
    N = new Uint8Array(n * H * 4),
    hf = THREE.DataUtils.toHalfFloat,
    one = hf(1),
    J = S.J,
    hs = new M4()
      .makeTranslation(J.head.x, J.neck.y + 0.05, J.head.z)
      .multiply(new M4().makeScale(head, head, head))
      .multiply(new M4().makeTranslation(-J.head.x, -J.neck.y - 0.05, -J.head.z));
  let r = 0;
  const kh = sex === 'F' ? 0.955 : 1;
  for (const k of ORDER)
    for (let f = 0; f < ACT[k].n; f++, r++) {
      const A = ACT[k],
        m = S.solve(A.f(k === 'rise' ? f / (A.n - 1) : f / A.n));
      m[BI.head].multiply(hs);
      const E = m.map((x) => x.elements);
      for (let i = 0; i < n; i++) {
        let x = 0,
          y = 0,
          z = 0,
          a = 0,
          b = 0,
          c = 0;
        const px = D.P[i * 3],
          py = D.P[i * 3 + 1],
          pz = D.P[i * 3 + 2],
          nx = D.N[i * 3],
          ny = D.N[i * 3 + 1],
          nz = D.N[i * 3 + 2];
        for (let j = 0; j < 4; j++) {
          const w = D.sw[i * 4 + j];
          if (!w) continue;
          const e = E[D.si[i * 4 + j]];
          x += w * (e[0] * px + e[4] * py + e[8] * pz + e[12]);
          y += w * (e[1] * px + e[5] * py + e[9] * pz + e[13]);
          z += w * (e[2] * px + e[6] * py + e[10] * pz + e[14]);
          a += w * (e[0] * nx + e[4] * ny + e[8] * nz);
          b += w * (e[1] * nx + e[5] * ny + e[9] * nz);
          c += w * (e[2] * nx + e[6] * ny + e[10] * nz);
        }
        const o = (r * n + i) * 4,
          l = 1 / (Math.hypot(a, b, c) || 1);
        P[o] = hf(x * kh);
        P[o + 1] = hf(y * kh);
        P[o + 2] = hf(z * kh);
        P[o + 3] = one;
        N[o] = (a * l * 0.5 + 0.5) * 255;
        N[o + 1] = (b * l * 0.5 + 0.5) * 255;
        N[o + 2] = (c * l * 0.5 + 0.5) * 255;
        N[o + 3] = 255;
      }
    }
  const tex = (d, t) => {
    const x = new THREE.DataTexture(d, n, H, THREE.RGBAFormat, t);
    x.minFilter = x.magFilter = THREE.NearestFilter;
    x.generateMipmaps = false;
    x.needsUpdate = true;
    return x;
  };
  const un = {
    ...U,
    tP: { value: tex(P, THREE.HalfFloatType) },
    tN: { value: tex(N, THREE.UnsignedByteType) },
  };
  return (baked[id] = {
    D,
    mat: new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: un,
      vertexShader: PLAY,
      fragmentShader:
        LIGHT +
        'varying vec3 vP, vN, vC; varying float vAo; void main(){ vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < -.2) N = -N; gl_FragColor = vec4(haze(shade(vP, N, V, vC * .56, .06, vAo), vP, cameraPosition), 1.); }',
    }),
  });
}
export function fans(lod, sex, head = 1.15) {
  const { D, mat } = bake(lod, sex, head),
    g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(D.P, 3));
  g.setAttribute('aK', new THREE.BufferAttribute(D.K, 2));
  g.setIndex(new THREE.BufferAttribute(D.t, 1));
  return { g, mat };
}

export const standing = () => stand({});
// ---------------------------------------------------------------- walking in: you, and the people going the same way
export const EYE = (() => {
  const D = data('hiM', 'M'),
    c = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < D.n; i++)
    if (D.K[i * 2] === 5) {
      for (let j = 0; j < 3; j++) c[j] += D.P[i * 3 + j];
      n++;
    }
  return v(0, c[1] / n, c[2] / n + 0.012);
})();
const shift = (P, y, z) => {
  const o = {};
  for (const k in P) {
    o[k] = [...P[k]];
    if (k === 'hip' || k[0] === 'f' || k === 'hL' || k === 'hR') {
      o[k][1] += y;
      o[k][2] += z;
    }
  }
  return o;
};
const st_ = (() => {
  const w = sample('walkC', 0.33, true),
    P = { ...w };
  P.hip = [0, 0.955, 0];
  P.hipR = [0, 0, 0];
  P.spine = [0.03, 0, 0];
  P.chest = [0, 0, 0];
  P.head = [-0.02, 0, 0];
  P.fL = [0.12, 0.095, 0, 0.12, 0, 0.15, 0, 1];
  P.fR = [-0.12, 0.095, 0.02, -0.12, 0, -0.15, 0, 1];
  P.hL = [0.27, 0.84, 0.05, -0.05, -0.95, 0.25, -0.9, 0, -0.2, 0.3, 0, -1];
  P.hR = [-0.27, 0.84, 0.05, 0.05, -0.95, 0.25, 0.9, 0, -0.2, -0.3, 0, -1];
  return P;
})();
export const stood = () => structuredClone(st_);
// one foot per stair: u counts stairs taken, last is the one he stops on
export function descend(p, u, last, X, zr, yr, { first = 1 } = {}) {
  const j = Math.min(Math.floor(u), last),
    f = Math.min(1, Math.max(0, u - j)),
    e = f * f * (3 - 2 * f),
    s = p.root.s,
    right = (j + first) % 2 === 1,
    st = (i) => Math.max(0, Math.min(last, i)),
    lerp = (a, b, k) => a + (b - a) * k,
    sw = Math.sin(f * Math.PI),
    A = st(j - 1),
    B = st(j + 1),
    C = st(j),
    moving = A !== B ? 1 : 0;
  const swing = [
      lerp(zr(A), zr(B), e),
      lerp(yr(A), yr(B), f < 0.35 ? 0 : ((f - 0.35) / 0.65) * (2 - (f - 0.35) / 0.65)) + sw * 0.1 * moving,
    ],
    plant = [zr(C), yr(C)],
    z = lerp(lerp(zr(A), zr(C), 0.72), lerp(zr(C), zr(B), 0.72), e),
    lo = lerp(lerp(yr(A), yr(C), 0.85), lerp(yr(C), yr(B), 0.85), Math.pow(f, 1.6));
  p.root.pos.set(X, lo, z);
  p.root.yaw = Math.PI;
  const P = stood(),
    arm = Math.sin((j + f) * Math.PI) * 0.1;
  const loc = (q, x, tip) => [
    x,
    (q[1] - lo) / s + 0.095,
    (z - q[0]) / s,
    x > 0 ? 0.1 : -0.1,
    tip,
    x > 0 ? 0.12 : -0.12,
    0,
    1,
  ];
  const a = loc(
      swing,
      right ? -0.11 : 0.11,
      moving * (0.3 * Math.sin(Math.min(1, f * 1.6) * Math.PI) - 0.05),
    ),
    b = loc(plant, right ? 0.11 : -0.11, 0.1 * f * moving);
  P[right ? 'fR' : 'fL'] = a;
  P[right ? 'fL' : 'fR'] = b;
  P.hip = [(right ? 0.02 : -0.02) * sw, 0.925 - 0.02 * sw, -0.02];
  P.hipR = [0.05, 0, (right ? -1 : 1) * 0.03 * sw];
  P.spine = [0.05, 0, 0];
  P.head = [0.1, 0, 0];
  P.hL[0] += 0.06;
  P.hR[0] -= 0.06;
  P.hL[2] += arm;
  P.hR[2] -= arm;
  return P;
}
export { shift };
