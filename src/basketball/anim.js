// Plays back the captured motion and lays the ball-handling on top of it.
import CLIPS, { KEYS } from './mocap.js';
import { b64 } from './light.js';
import { onBall, H15 } from './player.js';
const W = KEYS.reduce((a, k) => a + k[1], 1),
  C = {};
for (const n in CLIPS) C[n] = { n: CLIPS[n].n, d: CLIPS[n].d, a: b64(CLIPS[n].a, Int16Array) };
export const dur = (n) => C[n].d,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ss = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
const at = (c, f, j) => {
  const i = Math.min(c.n - 2, Math.floor(f)),
    k = f - i,
    g = (q) => c.a[clamp(q, 0, c.n - 1) * W + j],
    a = g(i - 1),
    b = g(i),
    d = g(i + 1),
    e = g(i + 2);
  return (b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)))) / 4000;
};
export function sample(name, t, loop) {
  const c = C[name],
    u = loop ? t / c.d - Math.floor(t / c.d) : clamp(t / c.d, 0, 1),
    f = u * (c.n - 1),
    P = {};
  let j = 0;
  for (const [k, n] of KEYS) {
    const v = (P[k] = new Array(n));
    for (let q = 0; q < n; q++) v[q] = at(c, f, j++);
  }
  P.hL = H15(P.hL);
  P.hR = H15(P.hR);
  return P;
}
export const travel = (name, t) => {
  const c = C[name];
  return at(c, clamp(t / c.d, 0, 1) * (c.n - 1), W - 1);
};
// carry authored hands (and the ball in them) along with the captured body
export function hands(body, A, which = 'LR', k = 1) {
  const o = { ...body },
    dy = body.hip[1] - A.hip[1],
    dz = body.hip[2] - A.hip[2];
  for (const s of which) {
    const q = 'h' + s,
      h = [...A[q]];
    h[1] += dy;
    h[2] += dz;
    o[q] = k >= 1 ? h : body[q].map((x, i) => x + (h[i] - x) * k);
  }
  if (A.ball) o.ball = [A.ball[0], A.ball[1] + dy, A.ball[2] + dz];
  return o;
}
// keep the eyes level and on something, however the trunk moves
export function gaze(P, yaw, pitch, k = 1) {
  const x = P.hipR[0] + P.spine[0] + P.chest[0],
    y = P.hipR[1] + P.spine[1] + P.chest[1],
    z = P.hipR[2] + P.spine[2] + P.chest[2],
    w = Math.atan2(Math.sin(yaw - y), Math.cos(yaw - y));
  P.head = [clamp(pitch - x, -0.85, 0.7), clamp(w, -1.15, 1.15), -z * 0.7].map(
    (v, i) => P.head[i] + (v - P.head[i]) * k,
  );
  return P;
}
// piecewise path through keys [t, ...values], eased
export function path(K, t) {
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i],
    b = K[i + 1],
    u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1),
    k = u * u * (3 - 2 * u) * 0.7 + u * 0.3;
  return a.slice(1).map((x, j) => x + (b[j + 1] - x) * k);
}

// ---- layup: gather in two steps, up off one foot with the knee, finish off the fingertips
export const LAY = { start: 0.1, short: 0.74, up: 0.94, rel: 1.26, land: 1.62, end: 2.02 };
const LB = [
    [0.1, -0.36, 0.0, 0.4],
    [0.42, -0.26, 0.12, 0.46],
    [0.74, -0.12, 0.24, 0.46],
    [0.94, -0.22, 0.5, 0.46],
    [1.1, -0.38, 0.94, 0.36],
    [1.26, -0.3, 1.32, 0.46],
  ],
  LU = [
    [0.1, -0.2, 0.9, -0.3],
    [0.42, -0.8, 0.25, -0.45],
    [0.94, -0.55, -0.45, -0.6],
    [1.1, -0.15, -0.85, -0.4],
    [1.26, 0, -0.95, -0.2],
  ],
  LF = [
    [0.1, 0.1, 0.1, 1],
    [0.74, 0.1, 0.4, 0.9],
    [1.1, 0, 0.5, 0.8],
    [1.26, 0, 0.8, 0.6],
  ];
export function layPose(t) {
  const P = sample('layup', t),
    h = P.hip[1],
    k = ss(0.88, 1.02, t) * (1 - ss(1.4, 1.6, t));
  drive(P, k);
  const u = Math.min(t, LAY.rel),
    b = path(LB, u),
    ball = [b[0], h + b[1], b[2] + P.hip[2]];
  const R = onBall(ball, path(LU, u), path(LF, u), [-0.55 + 0.3 * k, -0.55, -0.4 + 0.9 * k]),
    off = ss(LAY.rel + 0.06, LAY.rel + 0.34, t);
  P.hR = P.hR.map((x, i) => R[i] + (x - R[i]) * off);
  const L = onBall(ball, [0.9, -0.25, -0.2], [-0.1, 0.45, 0.9], [0.75, -0.6, -0.2]),
    on = ss(0.3, 0.48, t) * (1 - ss(1.0, 1.16, t));
  P.hL = P.hL.map((x, i) => x + (L[i] - x) * on);
  P.ball = ball;
  return P;
}
// right knee up, left leg long: the shape of a one-foot takeoff
function drive(P, k, tuck = 0) {
  if (k <= 0) return;
  const h = P.hip[1],
    m = (a, b) => a.map((x, i) => x + (b[i] - x) * k);
  P.fR = m(P.fR, [-0.13, h - 0.43, 0.16, 0.05, 0.35, -0.12, 0.25, 1]);
  P.fL = m(P.fL, [0.13, h - 0.8 + tuck * 0.22, -0.16 - tuck * 0.16, 0.1, 0.95, 0.12, 0, 1]);
}

// ---- dunks. f runs 0 at takeoff to 1 at the rim; rim is where the ball has to end up, measured above the hip.
// Each style specifies the extra height above the finish point, in metres.
export const DUNKS = {
  one: { up: 0.16, arm: 'one', legs: 'drive', say: 'Hammered it' },
  two: { up: 0.14, arm: 'two', legs: 'kick', say: 'Two hands, no mercy' },
  mill: { up: 0.46, arm: 'mill', legs: 'kick', say: 'Windmill' },
  spin: { up: 0.56, arm: 'one', legs: 'tuck', spin: 1, say: 'Three sixty' },
  legs: { up: 0.66, arm: 'legs', legs: 'under', say: 'Between the legs' },
  pump: { up: 0.62, arm: 'pump', legs: 'kick', say: 'Double pump' },
  walk: { up: 0.3, arm: 'one', legs: 'walk', far: 1, say: 'From the free throw line' },
  flip: { up: 1.25, arm: 'flip', legs: 'ball', flip: 1, say: 'Front flip' },
};
const DK = {
  one: [
    [0, -0.12, 0.36, 0.44],
    [0.3, -0.46, 0.84, 0.34],
    [0.6, -0.48, 1.12, -0.12],
    [0.8, -0.42, 1.34, 0.02],
  ],
  two: [
    [0, 0, 0.32, 0.46],
    [0.32, 0, 0.86, 0.52],
    [0.62, 0, 1.3, 0.36],
    [0.82, 0, 1.44, 0.28],
  ],
  mill: [
    [0, -0.16, 0.22, 0.44],
    [0.2, -0.5, -0.1, 0.3],
    [0.4, -0.58, -0.02, -0.42],
    [0.6, -0.54, 0.78, -0.56],
    [0.8, -0.44, 1.34, -0.12],
  ],
  pump: [
    [0, -0.12, 0.36, 0.44],
    [0.26, -0.42, 1.24, 0.36],
    [0.46, -0.26, 0.26, 0.46],
    [0.64, -0.46, 0.4, 0.2],
    [0.82, -0.42, 1.34, 0.02],
  ],
  legs: [
    [0, 0.22, 0.3, 0.44],
    [0.22, 0.42, 0.1, 0.36],
    [0.4, 0.2, -0.34, 0.34],
    [0.54, -0.4, -0.26, 0.26],
    [0.7, -0.56, 0.62, -0.08],
    [0.84, -0.44, 1.34, 0.04],
  ],
  flip: [
    [0, 0, 0.34, 0.46],
    [0.18, 0, 0.22, 0.44],
    [0.7, 0, 0.4, 0.46],
    [0.86, 0, 1.4, 0.32],
  ],
};
const LG = {
  // feet relative to the hip: [left x y z pitch, right x y z pitch, knee direction z]
  kick: (f) => [
    [0.15, -0.46, -0.42, 1.0],
    [-0.15, -0.5, -0.36, 1.0],
  ],
  tuck: (f) => [
    [0.16, -0.44, -0.04, 0.7],
    [-0.16, -0.42, 0.04, 0.7],
  ],
  ball: (f) => [
    [0.14, -0.36, 0.12, 0.5],
    [-0.14, -0.36, 0.12, 0.5],
  ],
  under: (f) => {
    const k = ss(0.1, 0.34, f) * (1 - ss(0.6, 0.82, f));
    return [
      [0.15, -0.8 + 0.16 * k, -0.16, 0.9],
      [-0.15, -0.62 + 0.3 * k, 0.1 + 0.34 * k, 0.4],
    ];
  },
  walk: (f) => {
    const s = Math.sin(f * 11.5);
    return [
      [0.13, -0.7 + 0.14 * Math.abs(s), 0.4 * s, 0.6],
      [-0.13, -0.62 + 0.1 * Math.abs(s), -0.44 * s, 0.7],
    ];
  },
};
export function dunkPose(style, t, f, rim, hang) {
  const D = DUNKS[style],
    P = sample('layup', t),
    up = ss(0, 0.25, f),
    h = P.hip[1],
    two = D.arm === 'two' || D.arm === 'flip',
    sl = ss(0.8, 1, f),
    cock = ss(0.25, 0.66, f) * (1 - sl);
  if (D.legs === 'drive') drive(P, up, 0.55 + 0.45 * ss(0.3, 0.8, f));
  else {
    const L = LG[D.legs](f),
      k = up;
    [
      ['fL', L[0], 0.12],
      ['fR', L[1], -0.12],
    ].forEach(([n, q, x]) => {
      const z = [q[0], h + q[1], q[2], x > 0 ? 0.1 : -0.1, q[3], x, 0.1, 1];
      P[n] = P[n].length < 8 ? [...P[n], x, 0, 1] : P[n];
      P[n] = P[n].map((v, i) => v + (z[i] - v) * k);
    });
  }
  const w = D.flip ? 0.55 * up * (1 - ss(0.66, 0.84, f)) : 0;
  P.hipR = [P.hipR[0] - 0.3 * cock + 0.42 * sl + w, P.hipR[1] * (1 - up), P.hipR[2] * (1 - up)];
  P.spine = [P.spine[0] - 0.16 * cock + 0.16 * sl + w * 0.6, P.spine[1] * (1 - up * 0.6), P.spine[2]];
  P.chest = [
    P.chest[0] - 0.1 * cock,
    P.chest[1] * (1 - up) + (two ? 0 : -0.34 * cock + 0.3 * sl),
    P.chest[2],
  ];
  if (hang > 0) {
    const m = (a, b) => a.map((x, i) => x + ((b[i] ?? x) - x) * hang);
    P.hipR = m(P.hipR, [-0.3, 0, 0]);
    P.spine = m(P.spine, [0.1, 0, 0]);
    P.fL = m(P.fL, [0.17, h - 0.66, 0.3, 0.1, 0.9, 0.15, 0, 1]);
    P.fR = m(P.fR, [-0.17, h - 0.58, 0.34, -0.05, 0.9, -0.15, 0, 1]);
  }
  const K = [...DK[D.arm], [1, rim[0], rim[1], rim[2]]],
    b = path(K, Math.min(1, f)),
    ball = [b[0], h + b[1], b[2] + P.hip[2]];
  const U = two
      ? [-0.72, -0.1 + 0.6 * sl, -0.55]
      : D.arm === 'legs'
        ? path(
            [
              [0, 0.7, 0.2, -0.6],
              [0.4, 0.2, -0.95, 0.1],
              [0.54, -0.9, -0.2, 0.2],
              [0.72, -0.3, 0.3, -0.9],
              [0.84, -0.12, -0.35, -0.93],
              [1, 0, 0.68, -0.72],
            ],
            f,
          )
        : path(
            [
              [0, -0.6, 0.1, -0.7],
              [0.24, -0.5, 0.6, -0.6],
              [0.62, -0.12, -0.35, -0.93],
              [1, 0, 0.68, -0.72],
            ],
            f,
          ),
    F = two
      ? [0.2, 0.75, 0.5]
      : path(
          [
            [0, 0.1, 0.4, 0.9],
            [0.62, 0, 0.85, -0.4],
            [1, 0, 0.45, 0.9],
          ],
          f,
        );
  const free = (s) => H15([s * 0.6, h + 0.56, 0.16, s * 0.5, 0.3, 0.8, 0, -0.8, 0.4, s * 0.8, -0.2, -0.5]),
    mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  if (two) {
    P.hR = onBall(ball, U, F, [-0.7, 0.1, 0.1 + 0.5 * sl]);
    P.hL = onBall(ball, [0.72, U[1], -0.55], [-0.2, 0.75, 0.5], [0.7, 0.1, 0.1 + 0.5 * sl]);
  } else if (D.arm === 'legs') {
    const R = onBall(ball, [-Math.abs(U[0]) - 0.1, U[1], U[2]], F, [-0.8, 0.1, 0.1 + 0.5 * sl]),
      L = onBall(ball, [0.8, -0.4, -0.2], [-0.2, -0.2, 0.9], [0.8, 0.1, -0.3]),
      k = ss(0.4, 0.54, f);
    P.hR = mix(free(-1), R, k);
    P.hL = mix(L, free(1), ss(0.42, 0.58, f));
  } else {
    P.hR = onBall(ball, U, F, [-0.8, 0.1, 0.1 + 0.5 * sl]);
    P.hL = mix(
      onBall(ball, [0.9, -0.1, -0.2], [-0.1, 0.4, 0.9], [0.75, -0.6, -0.2]),
      free(1),
      ss(0.02, 0.24, f),
    );
  }
  P.ball = ball;
  return P;
}
