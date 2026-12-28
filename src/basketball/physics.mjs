// Ball, rim, glass, net and floor. SI units, one-millisecond steps, no scripted outcomes: a shot goes in only if the ball fits.
// Where the numbers come from:
//   ball 29.5 in round, 22 oz; ring 18 in inside, 5/8 in rod          NBA equipment
//   1.8 m drop returns 1.035 to 1.085 m; glass returns at least 50%; ring soaks up 35 to 50%; 12 net loops; ring lets go at 82 to 105 kg   FIBA equipment 2026
//   thin shell, friction 1.0 on the ring                              Antali et al. 2021
//   drag coefficient 0.54                                             Okubo and Hubbard, via arXiv 1606.08145
export const G = 9.81,
  M = 0.624,
  R = 0.119,
  SHELL = 2 / 3;
export const HOOP = { x: -12.73, y: 3.048, r: 0.2286 + 0.0079, rod: 0.0079, board: 13.106, hinge: -13.05 };
const RHO = 1.2,
  AREA = Math.PI * R * R,
  CD = 0.54,
  BUOY = 0.985,
  E0 = 0.767,
  SPIN = 1 / (SHELL * M * R * R);
const DRAG = (0.5 * RHO * AREA * CD) / M,
  LIFT = (0.5 * RHO * AREA) / M;
export const makeBall = () => ({
  x: 0,
  y: 1,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  wx: 0,
  wy: 0,
  wz: 0,
  q: [0, 0, 0, 1],
  held: false,
  live: true,
  above: false,
  in: false,
  touch: 0,
  age: 0,
  rest: 0,
});

// ---- one contact: normal impulse with restitution, Coulomb friction that trades speed for spin, and a surface that may move and give
function contact(b, nx, ny, nz, depth, e, mu, invM = 0, sx = 0, sy = 0, sz = 0) {
  b.x += nx * depth;
  b.y += ny * depth;
  b.z += nz * depth;
  const ux = b.vx - sx,
    uy = b.vy - sy,
    uz = b.vz - sz,
    vn = ux * nx + uy * ny + uz * nz;
  contact.jn = 0;
  if (vn >= 0) return 0;
  const hard = -vn > 0.22,
    k = hard ? Math.max(0.3, e - 0.011 * Math.max(0, -vn - 5.9)) : 0,
    im = 1 / M + invM,
    jn = (-(1 + k) * vn) / im;
  contact.jn = jn;
  // velocity of the skin at the contact point: v + w x (-R n)
  const cx = ux - R * (b.wy * nz - b.wz * ny),
    cy = uy - R * (b.wz * nx - b.wx * nz),
    cz = uz - R * (b.wx * ny - b.wy * nx),
    tx = cx - vn * nx,
    ty = cy - vn * ny,
    tz = cz - vn * nz,
    t = Math.hypot(tx, ty, tz);
  let jt = 0;
  if (t > 1e-6) {
    jt = Math.min(mu * jn, (t * (hard ? 1.18 : 1)) / (im + R * R * SPIN));
    const fx = (-tx / t) * jt,
      fy = (-ty / t) * jt,
      fz = (-tz / t) * jt;
    b.vx += fx / M;
    b.vy += fy / M;
    b.vz += fz / M;
    b.wx -= R * (ny * fz - nz * fy) * SPIN;
    b.wy -= R * (nz * fx - nx * fz) * SPIN;
    b.wz -= R * (nx * fy - ny * fx) * SPIN;
  }
  b.vx += (jn * nx) / M;
  b.vy += (jn * ny) / M;
  b.vz += (jn * nz) / M;
  return hard ? -vn : 0;
}

// ---- the ring on its hinge: a breakaway rim with some spring in it
export const rim = { th: 0, v: 0, load: 0, I: 2.27, m0: 8.7, stir: 0 };
const RW = 2 * Math.PI * 7,
  RZ = 0.11;
function rimStep(h) {
  // load: newtons hanging off the front of the ring. Past about 92 kg the lock lets go and it tips
  const arm = 0.5,
    over = Math.max(0, rim.load - 92 * G),
    soft = rim.load > 92 * G ? 0.1 : 1,
    w = RW * Math.sqrt(soft);
  let a =
    -w * w * rim.th -
    2 * RZ * (rim.load ? 6 : 1) * w * rim.v +
    (over * arm * 0.55 + Math.min(rim.load, 92 * G) * arm * 0.1) / rim.I;
  rim.v += a * h;
  rim.th += rim.v * h;
  if (rim.th > 0.42) {
    rim.th = 0.42;
    rim.v = Math.min(0, rim.v);
  }
  if (rim.th < -0.03) {
    rim.th = -0.03;
    rim.v = Math.max(0, rim.v) * 0.3;
  }
}

// ---- things a ball can run into, as boxes [x0,y0,z0,x1,y1,z1,bounce,friction,name] and beams
const s = HOOP,
  boxes = [
    [-s.board - 0.05, 2.896, -0.915, -s.board, 3.963, 0.915, 0.74, 0.55, 'glass'],
    // A thin connection at the ring. The deep part of the hinge sits back
    // against the glass, clear of the path through the back of the net.
    [-s.board, s.y - 0.024, -0.1, s.x - 0.24, s.y + 0.004, 0.1, 0.6, 0.6, 'rim'],
    [-s.board, s.y - 0.13, -0.1, s.x - 0.316, s.y, 0.1, 0.6, 0.6, 'rim'],
    [-15.66, 0.075, -0.5, -15.38, 1.825, 0.5, 0.45, 0.7, 'pad'],
    [-17.55, 0.04, -0.63, -15.6, 0.89, 0.63, 0.45, 0.7, 'pad'],
  ];
const beams = [
  [-16.5, 0.7, 0.22, -14.35, 3.42, 0.16, 0.085],
  [-16.5, 0.7, -0.22, -14.35, 3.42, -0.16, 0.085],
  [-14.35, 3.42, 0, -13.2, 3.42, 0, 0.1],
];
const WALL = { x: 16.95, z0: -9.0, z1: 9.75 };

let hear = null;
export const listen = (f) => {
  hear = f;
};
function solids(b, h, quiet) {
  const say = (k, v) => {
    if (v > 0.3 && !quiet) hear?.(k, v, b);
  };
  if (b.y < 4.9 && b.x < -12.2) {
    // ring: nearest point on the rod, moved by however far the ring has tipped
    // Work in hinge coordinates so a tilted ring still has a circular opening.
    const cos = Math.cos(rim.th),
      sin = Math.sin(rim.th);
    const dx = (b.x - s.hinge) * cos - (b.y - s.y) * sin - (s.x - s.hinge);
    const radial = Math.hypot(dx, b.z);
    const d = s.x - s.hinge + (radial ? dx / radial : 1) * s.r;
    const ax = b.x - (s.hinge + d * cos),
      ay = b.y - (s.y - d * sin);
    const az = b.z - (radial ? b.z / radial : 0) * s.r;
    const l = Math.hypot(ax, ay, az),
      lim = R + s.rod;
    if (l < lim) {
      const nx = l ? ax / l : sin,
        ny = l ? ay / l : cos,
        nz = l ? az / l : 0;
      const lever = d * (nx * sin + ny * cos);
      const v = contact(
        b,
        nx,
        ny,
        nz,
        lim - l,
        E0,
        1,
        1 / rim.m0 + (lever * lever) / rim.I,
        -rim.v * d * sin,
        -rim.v * d * cos,
      );
      if (!quiet) rim.v += (contact.jn * lever) / rim.I;
      if (v) {
        b.touch++;
        say('rim', v);
      }
    }
    for (const q of boxes) {
      const cx = Math.min(q[3], Math.max(q[0], b.x)),
        cy = Math.min(q[4], Math.max(q[1], b.y)),
        cz = Math.min(q[5], Math.max(q[2], b.z));
      let ex = b.x - cx,
        ey = b.y - cy,
        ez = b.z - cz,
        L = Math.hypot(ex, ey, ez);
      if (L >= R) continue;
      if (L < 1e-5) {
        ex = 1;
        ey = ez = 0;
        L = 1;
        contact(b, 1, 0, 0, 0.02, 0.5, 0.5);
        continue;
      }
      const v = contact(b, ex / L, ey / L, ez / L, R - L, q[6], q[7]);
      if (v) {
        b.touch++;
        say(q[8], v);
      }
    }
    for (const q of beams) {
      const ux = q[3] - q[0],
        uy = q[4] - q[1],
        uz = q[5] - q[2],
        t = Math.min(
          1,
          Math.max(
            0,
            ((b.x - q[0]) * ux + (b.y - q[1]) * uy + (b.z - q[2]) * uz) / (ux * ux + uy * uy + uz * uz),
          ),
        ),
        ex = b.x - q[0] - ux * t,
        ey = b.y - q[1] - uy * t,
        ez = b.z - q[2] - uz * t,
        L = Math.hypot(ex, ey, ez) || 1;
      if (L < R + q[6]) {
        const v = contact(b, ex / L, ey / L, ez / L, R + q[6] - L, 0.45, 0.7);
        say('pad', v);
      }
    }
  }
  if (b.y < R) {
    const v = contact(b, 0, 1, 0, R - b.y, E0, 0.85);
    say('floor', v);
    if (!v) {
      const sp = Math.hypot(b.vx, b.vz);
      if (sp > 1e-4) {
        const k = Math.max(0, 1 - (0.16 * h) / sp);
        b.vx *= k;
        b.vz *= k;
        b.wx *= k;
        b.wz *= k;
      }
      b.wy *= 1 - h * 1.5;
    }
  }
  if (Math.abs(b.x) > WALL.x - R)
    say('pad', contact(b, -Math.sign(b.x), 0, 0, Math.abs(b.x) - WALL.x + R, 0.5, 0.6));
  if (b.z < WALL.z0 + R) say('pad', contact(b, 0, 0, 1, WALL.z0 + R - b.z, 0.5, 0.6));
  if (b.z > WALL.z1 - R) say('pad', contact(b, 0, 0, -1, b.z - WALL.z1 + R, 0.5, 0.6));
}
function fly(b, h) {
  // gravity less buoyancy, drag, and lift from spin
  const v = Math.hypot(b.vx, b.vy, b.vz),
    w = Math.hypot(b.wx, b.wy, b.wz);
  let ax = -DRAG * v * b.vx,
    ay = -G * BUOY - DRAG * v * b.vy,
    az = -DRAG * v * b.vz;
  if (w > 0.5 && v > 0.3) {
    const S = (R * w) / v,
      cl = S / (2 * S + 1),
      k = (LIFT * cl * v) / w;
    ax += k * (b.wy * b.vz - b.wz * b.vy);
    ay += k * (b.wz * b.vx - b.wx * b.vz);
    az += k * (b.wx * b.vy - b.wy * b.vx);
    const d = 1 - h * 0.06;
    b.wx *= d;
    b.wy *= d;
    b.wz *= d;
  }
  b.vx += ax * h;
  b.vy += ay * h;
  b.vz += az * h;
  b.x += b.vx * h;
  b.y += b.vy * h;
  b.z += b.vz * h;
}

// ---- 12 fixed loops, a semi-rigid neck and a tapered, open skirt.
// FIBA Basketball Equipment §1.3. The spring and damping coefficients are
// tuned for this mesh and its 1 ms step, not measured material properties.
const N = 12,
  radius = [0.2286, 0.169, 0.131, 0.102, 0.082, 0.076, 0.087],
  Q = radius.length - 1,
  widths = radius.map((r) => 2 * r * Math.sin(Math.PI / N)),
  NB = [],
  NL = [],
  SEG = [];
{
  const id = (i, j) => j * N + (((i % N) + N) % N);
  for (let j = 0; j <= Q; j++)
    for (let i = 0; i < N; i++) {
      const a = ((i + (j % 2) * 0.5) / N) * Math.PI * 2,
        k = j / Q,
        r = radius[j];
      NB.push(Math.cos(a) * r, -k * 0.43, Math.sin(a) * r);
    }
  for (let j = 0; j < Q; j++)
    for (let i = 0; i < N; i++) {
      const o = j % 2;
      SEG.push([id(i, j), id(i + (o ? 0 : -1), j + 1)], [id(i, j), id(i + (o ? 1 : 0), j + 1)]);
    }
  for (const [a, b] of SEG)
    NL.push(
      1.012 * Math.hypot(NB[a * 3] - NB[b * 3], NB[a * 3 + 1] - NB[b * 3 + 1], NB[a * 3 + 2] - NB[b * 3 + 2]),
    );
}
const NN = NB.length / 3,
  NM = 0.0036;
export const net = {
  p: Float64Array.from(NB),
  v: new Float64Array(NN * 3),
  f: new Float64Array(NN * 3),
  seg: SEG,
  busy: 1,
};
const KS = [0, 105, 20, 4, 1.1, 0.6, 0.46];
function netStep(balls, h) {
  const p = net.p,
    v = net.v,
    f = net.f;
  let near = false;
  for (const b of balls)
    if (!b.held || b.y > 2.4) if (Math.hypot(b.x - s.x, b.z) < 0.5 && b.y > 2.35 && b.y < 3.35) near = true;
  if (near) net.busy = 1.6;
  if (net.busy <= 0) return;
  net.busy -= h;
  f.fill(0);
  for (let i = 0; i < N; i++) {
    const n = i * 3;
    const d = s.x + NB[n] - s.hinge;
    p[n] = s.hinge - s.x + Math.cos(rim.th) * d;
    p[n + 1] = -Math.sin(rim.th) * d;
  }
  for (let n = N; n < NN; n++) {
    const r = Math.floor(n / N),
      k = KS[r],
      c = 0.031 + 0.1 / (r * r),
      i = n * 3,
      dy = -rim.th * (s.x + NB[i] - s.hinge);
    f[i] = -k * (p[i] - NB[i]) - c * v[i];
    f[i + 1] = -(k + 1.15) * (p[i + 1] - NB[i + 1] - dy) - c * v[i + 1];
    f[i + 2] = -k * (p[i + 2] - NB[i + 2]) - c * v[i + 2];
  }
  for (let q = 0; q < SEG.length; q++) {
    const a = SEG[q][0] * 3,
      b = SEG[q][1] * 3,
      dx = p[b] - p[a],
      dy = p[b + 1] - p[a + 1],
      dz = p[b + 2] - p[a + 2],
      l = Math.hypot(dx, dy, dz);
    if (l <= NL[q]) continue;
    const ux = dx / l,
      uy = dy / l,
      uz = dz / l,
      F =
        1120 * (l - NL[q]) +
        0.5 * ((v[b] - v[a]) * ux + (v[b + 1] - v[a + 1]) * uy + (v[b + 2] - v[a + 2]) * uz);
    if (F <= 0) continue;
    f[a] += F * ux;
    f[a + 1] += F * uy;
    f[a + 2] += F * uz;
    f[b] -= F * ux;
    f[b + 1] -= F * uy;
    f[b + 2] -= F * uz;
  }
  // A diamond knot transmits tension around the opening as it spreads.
  // Couple adjacent knots so the whole skirt follows a glancing impact.
  for (let n = N; n < NN; n++) {
    const a = n * 3,
      b = (n % N === N - 1 ? n - N + 1 : n + 1) * 3,
      dx = p[b] - p[a],
      dy = p[b + 1] - p[a + 1],
      dz = p[b + 2] - p[a + 2],
      length = Math.hypot(dx, dy, dz) || 1e-6,
      rest = widths[Math.floor(n / N)],
      rate = ((v[b] - v[a]) * dx + (v[b + 1] - v[a + 1]) * dy + (v[b + 2] - v[a + 2]) * dz) / length,
      pull = (55 * (length - rest) + 0.27 * rate) / length;
    f[a] += pull * dx;
    f[a + 1] += pull * dy;
    f[a + 2] += pull * dz;
    f[b] -= pull * dx;
    f[b + 1] -= pull * dy;
    f[b + 2] -= pull * dz;
  }
  if (near)
    for (const b of balls) {
      const bx = b.x - s.x,
        by = b.y - s.y,
        bz = b.z;
      if (Math.hypot(bx, bz) > 0.5 || by < -0.62 || by > 0.2) continue;
      let tx = 0,
        ty = 0,
        tz = 0,
        gx = 0,
        gy = 0,
        gz = 0;
      for (let n = N; n < NN; n++) {
        const i = n * 3,
          ex = p[i] - bx,
          ey = p[i + 1] - by,
          ez = p[i + 2] - bz,
          L = Math.hypot(ex, ey, ez),
          lim = R + 0.004;
        if (L >= lim || L < 1e-6) continue;
        const nx = ex / L,
          ny = ey / L,
          nz = ez / L;
        const fn = f[i] * nx + f[i + 1] * ny + f[i + 2] * nz;
        p[i] = bx + nx * lim;
        p[i + 1] = by + ny * lim;
        p[i + 2] = bz + nz * lim;
        let ux = v[i] - b.vx - R * (b.wy * nz - b.wz * ny),
          uy = v[i + 1] - b.vy - R * (b.wz * nx - b.wx * nz),
          uz = v[i + 2] - b.vz - R * (b.wx * ny - b.wy * nx);
        const un = ux * nx + uy * ny + uz * nz;
        if (un < 0) {
          v[i] -= un * nx;
          v[i + 1] -= un * ny;
          v[i + 2] -= un * nz;
          ux -= un * nx;
          uy -= un * ny;
          uz -= un * nz;
          const j = (-un * NM) / h;
          gx -= j * nx;
          gy -= j * ny;
          gz -= j * nz;
        }
        if (fn < 0) {
          gx += fn * nx;
          gy += fn * ny;
          gz += fn * nz;
          f[i] -= fn * nx;
          f[i + 1] -= fn * ny;
          f[i + 2] -= fn * nz;
          const t = Math.hypot(ux, uy, uz);
          if (t > 0.02) {
            const q = Math.min(0.24 * -fn, ((t * NM) / h) * 0.5) / t;
            f[i] -= ux * q;
            f[i + 1] -= uy * q;
            f[i + 2] -= uz * q;
            gx += ux * q;
            gy += uy * q;
            gz += uz * q;
            // Friction acts at the surface. Apply its moment to the ball.
            tx += R * q * (ny * uz - nz * uy);
            ty += R * q * (nz * ux - nx * uz);
            tz += R * q * (nx * uy - ny * ux);
          }
        }
      }
      if (!b.held) {
        b.vx += (gx / M) * h;
        b.vy += (gy / M) * h;
        b.vz += (gz / M) * h;
        b.wx += tx * SPIN * h;
        b.wy += ty * SPIN * h;
        b.wz += tz * SPIN * h;
      }
    }
  for (let n = N; n < NN; n++) {
    const i = n * 3;
    for (let k = 0; k < 3; k++) {
      v[i + k] += (f[i + k] / NM) * h;
      p[i + k] += v[i + k] * h;
    }
  }
}

let remainder = 0;
export function reset() {
  remainder = 0;
  rim.th = rim.v = rim.load = 0;
  net.p.set(NB);
  net.v.fill(0);
  net.f.fill(0);
  net.busy = 1;
}

function plane(b) {
  return (b.y - s.y) * Math.cos(rim.th) + (b.x - s.hinge) * Math.sin(rim.th);
}

// A downward crossing arms the basket. Count it once the trailing edge clears.
// Contact responses are independent of the score and the input timing.
function checkBasket(b, previous, onScore) {
  if (b.in) return;
  const height = plane(b);
  if (previous > 0 && height <= 0 && b.vy < 0) {
    const dx = (b.x - s.hinge) * Math.cos(rim.th) - (b.y - s.y) * Math.sin(rim.th) - (s.x - s.hinge);
    b.above = Math.hypot(dx, b.z) <= s.r - s.rod - R + 1e-6;
  }
  if (height > 0) b.above = false;
  if (b.above && height <= -R) {
    b.in = true;
    b.above = false;
    onScore?.(b);
  }
}

function rotate(b, h) {
  const w = Math.hypot(b.wx, b.wy, b.wz);
  if (w < 0.01) return;
  const a = (w * h) / 2,
    k = Math.sin(a) / w,
    x = b.wx * k,
    y = b.wy * k,
    z = b.wz * k,
    c = Math.cos(a);
  const [i, j, l, m] = b.q;
  b.q[0] = c * i + x * m + y * l - z * j;
  b.q[1] = c * j + y * m + z * i - x * l;
  b.q[2] = c * l + z * m + x * j - y * i;
  b.q[3] = c * m - x * i - y * j - z * l;
}

export function step(balls, dt, onScore) {
  const h = 0.001;
  remainder += dt * 1000;
  const n = Math.floor(remainder + 1e-9);
  remainder -= n;
  const b = balls[0];
  for (let k = 0; k < n; k++) {
    const previous = plane(b);
    rimStep(h);
    if (!b.held && b.rest <= 0.6) {
      fly(b, h);
      solids(b, h, false);
      checkBasket(b, previous, onScore);
      const still = b.y < R + 0.004 && Math.hypot(b.vx, b.vy, b.vz) < 0.05;
      b.rest = still ? b.rest + h : 0;
    }
    netStep(balls, h);
    rotate(b, h);
    b.age += h;
  }
}

// ---- aiming: run the same physics ahead of time and adjust until the ball arrives over the ring
const ghost = makeBall();
export function trace(p, v, w, end = s.y, tmax = 3) {
  Object.assign(ghost, {
    x: p[0],
    y: p[1],
    z: p[2],
    vx: v[0],
    vy: v[1],
    vz: v[2],
    wx: w[0],
    wy: w[1],
    wz: w[2],
    touch: 0,
  });
  const h = 1 / 1000;
  let t = 0,
    up = ghost.y > end;
  while (t < tmax) {
    const y = ghost.y;
    fly(ghost, h);
    solids(ghost, h, true);
    t += h;
    if (ghost.y > end) up = true;
    else if (up && ghost.vy < 0) {
      const k = (y - end) / (y - ghost.y || 1);
      return {
        x: ghost.x - ghost.vx * h * (1 - k),
        z: ghost.z - ghost.vz * h * (1 - k),
        vy: ghost.vy,
        vh: Math.hypot(ghost.vx, ghost.vz),
        t,
        touch: ghost.touch,
      };
    }
  }
  return null;
}
// speed for a clean shot at a given angle, aimed a little past the middle of the ring, with backspin
export function aim(p, angle, past = 0.035, hz = 2.6) {
  const dx = s.x - p[0],
    dz = -p[2],
    D = Math.hypot(dx, dz),
    ux = dx / D,
    uz = dz / D,
    c = Math.cos(angle),
    n = Math.sin(angle),
    W = 2 * Math.PI * hz,
    w = [uz * -W, 0, ux * W];
  const want = D + past;
  let sp = Math.sqrt((G * D * D) / (2 * c * c * Math.max(0.04, D * Math.tan(angle) - (s.y - p[1])))),
    lo = sp * 0.8,
    hi = sp * 1.5;
  const reach = (q) => {
    Object.assign(ghost, { x: 0, y: p[1], z: 0, vx: c * q, vy: n * q, vz: 0, wx: 0, wy: 0, wz: W });
    const h = 1 / 1000;
    let up = ghost.y > s.y;
    for (let t = 0; t < 3; t += h) {
      fly(ghost, h);
      if (ghost.y > s.y) up = true;
      else if (ghost.vy < 0) return up ? ghost.x - (ghost.vx * (ghost.y - s.y)) / ghost.vy : 0;
    }
    return 9;
  };
  for (let i = 0; i < 22; i++) {
    sp = (lo + hi) / 2;
    reach(sp) < want ? (lo = sp) : (hi = sp);
  }
  return { sp, ux, uz, w, D };
}
// a pass: arrive at a point after T seconds, air and all
export function toss(p, to, T, w = [0, 0, 0]) {
  let v = [(to[0] - p[0]) / T, (to[1] - p[1]) / T + 0.5 * G * T, (to[2] - p[2]) / T];
  for (let i = 0; i < 4; i++) {
    Object.assign(ghost, {
      x: p[0],
      y: p[1],
      z: p[2],
      vx: v[0],
      vy: v[1],
      vz: v[2],
      wx: w[0],
      wy: w[1],
      wz: w[2],
    });
    const n = Math.round(T * 500);
    for (let k = 0; k < n; k++) fly(ghost, T / n);
    v = [v[0] + (to[0] - ghost.x) / T, v[1] + (to[1] - ghost.y) / T, v[2] + (to[2] - ghost.z) / T];
  }
  return v;
}
// one dribble: push speed so the ball is back at height hc after T seconds, and the ground speed that carries it dx, dz on the way
export function bounce(y, hc, T, dx, dz) {
  const H = Math.max(0.05, y - R),
    U = Math.max(0.05, hc - R);
  const go = (v0) => {
    const v1 = Math.sqrt(v0 * v0 + 2 * G * H),
      td = (v1 - v0) / G,
      up = v1 * Math.max(0.3, E0 - 0.011 * Math.max(0, v1 - 5.9)) * 0.985,
      q = up * up - 2 * G * U;
    return q <= 0.02 ? null : { td, tu: (up - Math.sqrt(q)) / G };
  };
  let lo = 0.3,
    hi = 11;
  for (let i = 0; i < 20; i++) {
    const m = (lo + hi) / 2,
      f = go(m);
    !f || f.td + f.tu > T ? (lo = m) : (hi = m);
  }
  const f = go(hi) || { td: 0.15, tu: 0.2 },
    k = f.td + f.tu * 0.646;
  const ux = (dx / k) * 1.01,
    uz = (dz / k) * 1.01;
  return { vy: -hi, vx: ux, vz: uz, w: [(0.25 * uz) / R, 0, (-0.25 * ux) / R], T: f.td + f.tu, td: f.td };
}
// close range: any three-number velocity that brings the ball down through the middle in time T, off the glass if asked
export function finish(p, T, bank, w = [0, 0, 0]) {
  const f = -s.board + R,
    dx = bank ? f - p[0] + (f - s.x) / 0.74 : s.x - p[0];
  let v = [dx / T, (s.y - p[1] + 0.5 * G * T * T) / T, -p[2] / T];
  for (let it = 0; it < 7; it++) {
    const e = (u) => {
      const r = trace(p, u, w);
      return r ? [r.x - s.x, r.z, r.t - T] : [9, 9, 9];
    };
    const e0 = e(v);
    if (Math.abs(e0[0]) + Math.abs(e0[1]) < 0.004) break;
    const base = v;
    const J = [0, 1, 2].map((k) => {
      const u = [...base];
      u[k] += 0.02;
      return e(u).map((x, i) => (x - e0[i]) / 0.02);
    }); // Newton step on x, height time and z
    const A = [0, 1, 2].map((r) => [J[0][r], J[1][r], J[2][r], -e0[r]]);
    for (let i = 0; i < 3; i++) {
      let m = i;
      for (let r = i + 1; r < 3; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
      [A[i], A[m]] = [A[m], A[i]];
      if (Math.abs(A[i][i]) < 1e-9) return v;
      for (let r = 0; r < 3; r++)
        if (r !== i) {
          const q = A[r][i] / A[i][i];
          for (let c = i; c < 4; c++) A[r][c] -= q * A[i][c];
        }
    }
    v = v.map((x, i) => x + Math.max(-1.2, Math.min(1.2, A[i][3] / A[i][i])));
  }
  return v;
}
