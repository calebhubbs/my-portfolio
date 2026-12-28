// The game: what the body does, and when a hand lets go of the ball. Everything the ball does after that uses physics.mjs.
import * as THREE from 'three';
import { HX, RIM_Y, FT_X } from './court.js';
import {
  shotPose,
  followPose,
  moodPose,
  lerpPose,
  mirror,
  onBall,
  base,
  H15,
  warpY,
  unwarpY,
} from './player.js';
import { sample, travel, dur, hands, gaze, layPose, dunkPose, DUNKS, LAY, ss, clamp } from './anim.js';
import { cycle, sequences, pace as handlePace, stroke, handlePose, moveNames } from './handles.js';
import * as PH from './physics.mjs';
import { sweet as SWEET, fill as METER, windowFor, actionFor } from '../shot.mjs';

const R = PH.R,
  G = PH.G,
  S = -1,
  V3 = THREE.Vector3,
  rimC = new V3(S * HX, RIM_Y, 0),
  PI = Math.PI; // the left basket, the one closest to your seat
const LEFTY = true,
  HX_ = LEFTY ? -1 : 1,
  hand = (P) => (LEFTY ? mirror(P) : P);
const JUMP = {
  jump: { s: 0.24, up: 0.56, r: 0.76, down: 1.1, e: 1.62 },
  free: { s: 0.42, up: 0.8, r: 0.93, down: 1.02, e: 1.7 },
}; // gather, takeoff, release, landing and end of each captured shot, in seconds
const AIR = 0.927; // the capture is scaled up to his size, so in the air it plays a touch slow: that makes gravity exactly 1 g
const BODY = 98; // kg, the average in the pro data the legs are based on
const LX = 15.2,
  LZ = 8.3; // how far off the floor he can chase a loose ball: past the baseline and both sidelines
const ACC = 17,
  BRAKE = 17,
  CUT = 23,
  JOG = 4.8,
  RUN = 7.5; // m/s2 and m/s. About twice what a real pro can push: arcade legs
const gauss = (s) => {
  let u = 0;
  while (!u) u = Math.random();
  return s * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * Math.random());
};

export function makeGame({ player, hoop, Sound, onScore, onEnd, onShot, cheer, fx = () => {} }) {
  const { root, ball, apply } = player,
    meshes = [ball],
    balls = [PH.makeBall()];
  const g = {
    mode: 'free',
    sprint: false,
    turbo: false,
    fuel: 1,
    act: 'shoot',
    live: false,
    state: 'ready',
    t: 0,
    meter: 0,
    made: 0,
    shot: 0,
    streak: 0,
    best: 0,
    bestRun: 0,
    last: null,
    note: '',
    green: 0.05,
    move: { x: 0, z: 0 },
    hold: false,
    over: false,
    dist: 4.2,
    balls,
    slow: 1,
  };
  try {
    g.best = +localStorage.getItem('ft-best') || 0;
    g.bestRun = +localStorage.getItem('run-best') || 0;
  } catch {}
  let pose = hand(shotPose(0)),
    mood = null,
    q = 0,
    tb = 0,
    err = 0,
    side = 1,
    stride = 0,
    drive = null,
    mv = null,
    idle = 0,
    shot = null,
    wait = 0;
  const V = { x: 0, z: 0 },
    A = { x: 0, z: 0 },
    tmp = new V3(),
    lo = new V3();
  let sqv = 0,
    sqT = 0,
    moveN = 0,
    bag = [],
    cele = 0;
  const nod = { p: 0, y: 0, r: 0, vp: 0, vy: 0, vr: 0 },
    squash = (k) => {
      sqv += k * 0.42;
    };
  let yawV = 0;
  const speed = () => Math.hypot(V.x, V.z);
  const line = () => {
    root.pos.set(S * (FT_X - 0.16), 0, 0);
    root.yaw = (S * PI) / 2;
    V.x = V.z = A.x = A.z = 0;
  };
  line();
  const toWorld = (a, o = new V3()) => root.to(a, o);
  const toLocal = (w, o = lo) => root.from(w, o);
  const face = () => Math.atan2(rimC.x - root.pos.x, rimC.z - root.pos.z),
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const canon = (b, flip = side) => {
    toLocal(tmp.set(b.x, b.y, b.z));
    return [lo.x * HX_ * flip, lo.y, lo.z];
  }; // a ball in his own right-handed space
  const uncanon = (a, flip = side) => toWorld([a[0] * HX_ * flip, a[1], a[2]]);
  const snapshot = () => ({
    mode: g.mode,
    made: g.made,
    shot: g.shot,
    streak: g.streak,
    best: g.mode === 'line' ? g.best : g.bestRun,
    note: g.note,
    big: g.big,
    fire: g.fire,
  });
  const greenFor = () => windowFor(g.dist, g.fire, g.mode === 'line') / METER;
  const clip = () => (g.mode === 'line' ? 'free' : 'jump'),
    B = () => balls[0];

  // ---------------------------------------------------------------- the ball in and out of the hand
  const dr = {
    air: false,
    t: 0,
    tc: 0.16,
    y0: 0,
    v2: 0,
    v0: 4,
    T: 0.4,
    a: [-0.34, 0.8, 0.24],
    hc: 0.8,
    look: null,
    low: false,
  };
  // A damped grip applies bounded acceleration to the ball, then the wrist
  // solver reaches for its actual center. Release preserves the current position.
  function hold(b, p, dt, stiffness = 70) {
    const freq = clamp(stiffness * 1.85, 45, 165);
    const n = Math.ceil(dt * 1000),
      h = dt / n;
    b.held = true;
    for (let i = 0; i < n; i++) {
      for (const axis of ['x', 'y', 'z']) {
        const key = 'v' + axis;
        const accel = (p[axis] - b[axis]) * freq * freq - 2 * freq * b[key];
        b[key] += clamp(accel, -360, 360) * h;
        b[axis] += b[key] * h;
      }
      b.y = Math.max(R, b.y);
    }
    const drag = Math.exp(-10 * dt);
    b.wx *= drag;
    b.wy *= drag;
    b.wz *= drag;
    b.above = b.in = false;
    b.rest = 0;
  }
  const cadence = (v) => {
    const len = (v < 3 ? 1.5 + v * 0.28 : 2.34 + (v - 3) * 0.27) * 0.74;
    return [len, v / len];
  };
  const spot = (v) => [
    -0.42,
    unwarpY((dr.low ? 0.45 : 0.66 + ss(1, 5, v) * 0.06) / root.scale),
    0.35 + ss(0.5, RUN, v) * 0.16,
  ];
  function meet(b, soft) {
    // the ball rises into the palm; decide how long to ride it and how hard to push it back
    const v = speed(),
      T = dr.low ? 0.3 : clamp(1 / Math.max(0.1, cadence(v)[1]), 0.37, 0.47);
    dr.air = false;
    dr.t = 0;
    dr.tc = soft ? 0.18 : dr.low ? 0.07 : T * 0.43;
    dr.v2 = clamp(b.vy, -1, 2.7);
    dr.y0 = b.y;
    dr.a = canon(b);
    dr.T = T - dr.tc;
    dr.hc = warpY(spot(v)[1]) * root.scale;
    dr.soft = soft;
    b.held = true;
  }
  // he knows where he is about to be, so he runs his own legs forward in his head and pushes the ball there
  let wish = [0, 0, 1];
  const ahead = (T) => {
    const sv = [V.x, V.z, A.x, A.z],
      n = 10,
      p = [root.pos.x, root.pos.z];
    for (let i = 0; i < n; i++) {
      run(T / n, ...wish);
      p[0] = clamp(p[0] + (V.x * T) / n, -LX, -0.6);
      p[1] = clamp(p[1] + (V.z * T) / n, -LZ, LZ);
    }
    const o = [...p, V.x, V.z];
    [V.x, V.z, A.x, A.z] = sv;
    return o;
  };
  function push(b, oz, width) {
    const Tf = dr.T,
      [px, pz, fx, fz] = ahead(Tf),
      vf = Math.hypot(fx, fz),
      at = spot(vf),
      yaw =
        root.yaw + clamp(wrap((vf > 0.9 ? Math.atan2(fx, fz) : face()) - root.yaw), -9 * Tf, 9 * Tf) * 0.95,
      lx = (width === undefined ? at[0] : -width) * HX_ * side * root.scale,
      lz = (oz ?? at[2]) * root.scale,
      tx = px + lx * Math.cos(yaw) + lz * Math.sin(yaw),
      tz = pz - lx * Math.sin(yaw) + lz * Math.cos(yaw);
    const o = PH.bounce(b.y, dr.hc, Tf, tx - b.x, tz - b.z);
    b.held = false;
    b.vx = o.vx;
    b.vy = o.vy;
    b.vz = o.vz;
    [b.wx, b.wy, b.wz] = o.w;
    b.touch = 0;
    b.age = 0;
    dr.air = true;
    dr.t = 0;
    dr.T = o.T;
    dr.r = canon(b);
    dr.oz = oz;
    squash(-0.35);
  }
  // Between palm contacts only the simulation moves the ball.
  function dribble(dt) {
    const b = B();
    dr.t += dt; // returns false if it got away from him
    if (dr.air) {
      const reach = Math.hypot(b.x - root.pos.x, b.z - root.pos.z);
      if ((b.vy > 0 && b.y >= dr.hc - 0.05) || (dr.t > dr.T * 0.6 && Math.abs(b.vy) < 0.5 && b.y > 0.45)) {
        if (reach < 1.28) meet(b);
        else if (b.vy < 0) {
          if (reach < 1.8) meet(b, true);
          else return false;
        }
      } else if (dr.t > dr.T + 0.5) {
        if (reach < 1.6) meet(b, true);
        else return false;
      }
    } else {
      const u = Math.min(1, dr.t / dr.tc),
        at = spot(speed());
      if (dr.soft) {
        const p = uncanon([
          dr.a[0] + (at[0] - dr.a[0]) * ss(0, 0.8, u),
          0,
          dr.a[2] + (at[2] - 0.08 - dr.a[2]) * ss(0, 0.8, u),
        ]);
        p.y = dr.y0 + (dr.hc - dr.y0) * ss(0, 0.9, u);
        hold(b, p, dt, 60);
        if (u >= 1) {
          dr.v0 = 0;
          push(b);
        }
      } else {
        // Absorb the ball on the rise, then push through it. Match the
        // vertical speed of the next free bounce at the end of contact.
        const endY = dr.hc - 0.095;
        const exit = PH.bounce(endY, dr.hc, dr.T, 0, 0).vy;
        const p = uncanon([
          dr.a[0] + (at[0] - dr.a[0]) * ss(0, 1, u),
          0,
          dr.a[2] + (at[2] - dr.a[2]) * ss(0, 1, u),
        ]);
        p.y = dr.y0 + (endY - dr.y0) * ss(0, 1, u) + u * (1 - u) * dr.tc * ((1 - u) * dr.v2 - u * exit);
        hold(b, p, dt, 85);
        if (u >= 1) push(b);
      }
    }
    return true;
  }
  // the dribbling hand: on the ball while it has it, otherwise following through and then going to meet it
  function palm(P) {
    const b = B(),
      c = canon(b),
      v = speed();
    let h;
    if (!dr.air) h = [c[0], c[1], c[2]];
    else {
      const at = spot(v),
        k = clamp(dr.t / dr.T, 0, 1),
        up = b.vy > 0 ? ss(0.35, 0.75, c[1]) : 0;
      const y0 = dr.r?.[1] ?? 0.7,
        y = y0 - 0.07 * Math.sin(Math.min(1, k * 2.4) * PI) + (at[1] - y0) * ss(0.3, 1, k);
      h = [at[0], y, at[2]].map((x, i) => x + ((i === 1 ? Math.max(x, c[1]) : c[i]) - x) * up);
    }
    const w = ss(1.5, 5.5, v);
    const u = clamp(dr.t / (dr.air ? dr.T : dr.tc), 0, 1);
    const push = dr.air ? 1 - ss(0.02, 0.65, u) : ss(0.35, 1, u);
    // Allow the fingers to follow the bounce while the upper arm stays near
    // the ribs. The hand opens again before contact on the way up.
    P.ball = c;
    P.hR = onBall(
      h,
      [-0.13, 1, -0.08 - 0.13 * w + 0.29 * push],
      [0.08, -0.3 * push, 1],
      [-0.48, -0.28, -0.9],
    );
  }
  // take a ball out of the air or off the floor
  function grab() {
    const b = B();
    side = canon(b, 1)[0] < 0 ? 1 : g.live && g.mode === 'free' ? -1 : 1;
    dr.low = false;
    meet(b, true);
    if (shot && shot.b === b) {
      if (shot.ok === null) settle(false);
      shot = null;
    }
    b.touch = 0;
    g.chasing = false;
    g.state = 'ready';
    g.t = 0;
    mood = null;
    drive = null;
    wait = 0;
  }
  // Only free throws get an automatic return pass.
  function back() {
    const b = B(),
      p = [b.x, Math.max(R, b.y), b.z],
      d = Math.hypot(root.pos.x - p[0], root.pos.z - p[2]),
      T = clamp(d / 5.6, 0.55, 1.05),
      to = [root.pos.x + Math.sin(root.yaw) * 0.34, 1.22, root.pos.z + Math.cos(root.yaw) * 0.34],
      w = [0, 0, 0],
      v = PH.toss(p, to, T, w);
    Object.assign(b, {
      vx: v[0],
      vy: v[1],
      vz: v[2],
      wx: v[2] * 2,
      wy: 0,
      wz: -v[0] * 2,
      pass: true,
      eta: T,
      age: 0,
      rest: 0,
    });
    wait = -T - 0.4;
  }
  // off the floor the ball slows on the apron and stops at the padding under the basket, the front row or the half court line, always somewhere he can reach
  function corral(b, dt) {
    if (!b.live || b.held || b.pass) return;
    const low = b.y < R + 0.02,
      out = b.x < -14.33 || Math.abs(b.z) > 7.62;
    if (low) {
      const v = Math.hypot(b.vx, b.vz),
        k = v > 1e-3 ? Math.max(0, 1 - ((out ? 2.6 : 0.75) * dt) / v) : 0;
      b.vx *= k;
      b.vz *= k;
      b.wx *= k;
      b.wz *= k;
    }
    const x0 = Math.abs(b.z) < 0.62 && b.y < 1.9 ? -15.26 : -15.85;
    if (b.x < x0) {
      b.x = x0;
      if (b.vx < 0) b.vx *= -0.45;
    }
    if (Math.abs(b.z) > 8.72) {
      b.z = Math.sign(b.z) * 8.72;
      if (b.vz * b.z > 0) b.vz *= -0.45;
    }
    if (b.x > -2.2 && b.vx > 0) b.vx *= Math.exp(-dt * 4.5);
    if (b.x > -0.25) {
      b.x = -0.25;
      b.vx = Math.min(0, b.vx);
    }
  }

  // ---------------------------------------------------------------- shots
  function launch() {
    const b = B(),
      p = [b.x, b.y, b.z],
      D = Math.hypot(rimC.x - b.x, b.z),
      th = g.mode === 'line' ? 52 : clamp(56 - (D - 2.8) * 1.1, 48, 62),
      a = Math.abs(err),
      w = g.green,
      ok = a <= w;
    // Vary the push and direction even at the sweet spot. Express green
    // scatter in metres at the rim so long shots stay controllable.
    const strain = 1 + speed() * 0.28 + (1 - g.fuel) * 0.7,
      line = g.mode === 'line',
      spin = line ? 3 : 2.6;
    let aim, sp, an, az;
    if (ok) {
      const timing = err / w,
        spread = Math.min(1.25, strain) * (1 + 0.12 * Math.abs(timing)),
        range = line ? 0.043 : 0.078,
        depth = 0.006 + range * (0.27 * timing + Math.tanh(gauss(1.15)) * spread);
      an = ((th + gauss(0.24) * strain) * PI) / 180;
      aim = PH.aim(p, an, depth, spin);
      sp = aim.sp;
      az = Math.atan2(0.055 * Math.tanh(gauss(0.75)) * spread, D);
    } else {
      const excess = a - w,
        k = Math.sign(err) * (0.005 + Math.min(0.15, excess * 0.19 + excess ** 2 * 1.6)),
        s = (1 + ss(6.7, 12.5, D) * 1.3) * strain;
      aim = PH.aim(p, (th * PI) / 180, 0.03, spin);
      sp = aim.sp * (1 + k) + gauss(0.086) * s;
      an = ((th + gauss(1.3) * s) * PI) / 180;
      az = (gauss(0.9) * s * PI) / 180;
    }
    const c = Math.cos(az),
      n = Math.sin(az),
      ux = aim.ux * c - aim.uz * n,
      uz = aim.uz * c + aim.ux * n;
    b.held = false;
    b.vx = ux * sp * Math.cos(an);
    b.vz = uz * sp * Math.cos(an);
    b.vy = sp * Math.sin(an);
    [b.wx, b.wy, b.wz] = aim.w;
    go(b);
    g.state = 'fly';
    g.t = 0;
    squash(2.2);
    fx('shot', { b });
    const h = heave();
    if (h) {
      const x = rimC.x - root.pos.x,
        z = -root.pos.z,
        l = Math.hypot(x, z);
      V.x += (x / l) * 1.15 * h;
      V.z += (z / l) * 1.15 * h;
    }
  }
  function go(b) {
    b.touch = 0;
    b.age = 0;
    b.above = b.in = false;
    b.glass = b.iron = 0;
    shot = {
      b,
      t: 0,
      ok: null,
      pts:
        g.mode === 'line' ? 1 : !drive && (g.from > 7.24 || (g.from > 6.6 && Math.abs(g.fz) > 6.66)) ? 3 : 2,
      kind: drive?.kind || 'shot',
      style: drive?.style,
    };
    g.last = null;
    g.shot++;
    onShot?.();
  }
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function settle(ok) {
    if (!shot || shot.ok !== null) return;
    shot.ok = ok;
    const { b, pts, kind, style } = shot;
    g.last = ok;
    const was = g.fire;
    if (ok) {
      g.baskets++;
      g.made += pts;
      g.streak++;
      g.fire = g.live && g.streak >= 3;
      if (g.fire) {
        g.fuel = 1;
        g.exhausted = false;
      }
      const n = g.streak,
        dunk = kind === 'dunk';
      mood = dunk
        ? pick(['flex', 'roar', 'flex', 'point'])
        : n >= 3
          ? pick(['shrug', 'flex', 'point'])
          : pts === 3
            ? pick(['shrug', 'point'])
            : 'make';
      cele = dunk || n >= 3 || pts === 3 ? 1.9 : 0;
      const deep = pts === 3 && g.from > 9.4;
      g.big = dunk || deep || (g.fire && !was);
      g.note =
        g.fire && !was && !deep
          ? 'He can\u2019t miss'
          : dunk
            ? DUNKS[style].say
            : n >= 5 && n % 2
              ? `${n} straight. Somebody guard him.`
              : kind === 'layup'
                ? b.glass
                  ? 'Kissed off the glass'
                  : 'Easy two'
                : pts === 3 && g.from > 11.6
                  ? 'From half court'
                  : pts === 3 && g.from > 8.3
                    ? `From ${Math.round(g.from * 3.281)} feet`
                    : pts === 3
                      ? !b.touch
                        ? 'Three. Nothing but net.'
                        : 'Three'
                      : !b.touch
                        ? 'Nothing but net'
                        : b.glass && !b.iron
                          ? 'Banked it in'
                          : b.iron > 3
                            ? 'Rolled in'
                            : g.mode === 'line'
                              ? 'Good'
                              : n === 2
                                ? 'Two straight. One more.'
                                : `Good for ${pts}`;
      const loud = g.live ? (g.fire || dunk || deep ? 1 : 0.75) : 0.3;
      cheer(g.live ? loud : 0.42);
      fx('score', {
        b,
        dunk,
        fire: g.fire,
        lit: g.fire && !was,
        say: dunk ? DUNKS[style].say : '',
      });
    } else {
      g.streak = 0;
      g.fire = false;
      g.big = false;
      mood = 'miss';
      cele = 0;
      g.note =
        kind !== 'shot'
          ? 'Off the mark'
          : err < -g.green
            ? 'Short. Hold it a little longer.'
            : err > g.green
              ? 'Long. Let go a little sooner.'
              : 'In and out';
      if (g.live) if (was) fx('out');
    }
    if (g.streak > g.bestRun && g.live) g.bestRun = g.streak;
    if (g.live) {
      save();
      onScore(snapshot(), ok);
    }
    wait = 0;
  }
  const save = () => {
    try {
      localStorage.setItem('ft-best', g.best);
      localStorage.setItem('run-best', g.bestRun);
    } catch {}
  };
  PH.listen((k, v, b) => {
    const near = b === B() && dr.air && (g.state === 'ready' || g.state === 'cross');
    if (k === 'floor') Sound.bounce(Math.min(1, v / 6.5) * (near ? (g.live ? 0.62 : 0.22) : 0.8));
    else if (k === 'rim') {
      b.iron = (b.iron || 0) + 1;
      Sound.rim(Math.min(1, v / 4.5));
    } else if (k === 'glass') {
      b.glass = 1;
      Sound.glass(Math.min(1, v / 5));
    } else if (v > 0.8) Sound.foot(Math.min(1, v / 5));
  });

  // what the shoot button does right now
  function action() {
    if (!g.live || g.mode !== 'free' || !hasBall()) return 'shoot';
    const v = speed();
    const to = (rimC.x - root.pos.x) * V.x - root.pos.z * V.z;
    const driving = v > 1.6 && to > 0.35 * g.dist * v;
    return actionFor(g.dist, driving, g.sprint && !g.exhausted);
  }
  const hasBall = () => g.state === 'ready' || g.state === 'cross' || g.state === 'gather';
  // Leave the floor from here and finish at the rim. The legs carry his speed into the last two steps, then he is a projectile.
  function attack(kind) {
    const a = new V3(root.pos.x - rimC.x, 0, root.pos.z);
    a.x = Math.max(a.x, 0.3);
    a.normalize();
    const dunk = kind === 'dunk',
      to = new V3(rimC.x + a.x * (dunk ? 0.52 : 0.74), 0, a.z * (dunk ? 0.52 : 0.8)),
      dir = to.clone().sub(root.pos),
      D = dir.length();
    dir.divideScalar(D || 1);
    const v0 = Math.max(0, V.x * dir.x + V.z * dir.z);
    let style = '';
    if (dunk) {
      const big = D > 2.4 && v0 > 2.5,
        o =
          D < 1.5
            ? ['two', 'one', 'pump']
            : D > 4.0 && v0 > 4
              ? ['walk', 'spin', 'flip', 'mill', 'legs']
              : big
                ? ['mill', 'spin', 'legs', 'pump', 'one', 'flip']
                : ['one', 'two', 'pump', 'spin', 'mill'],
        pool = o.filter((x) => !bag.includes(x));
      style = g.style || (pool.length ? pool : o)[Math.floor(Math.random() * (pool.length || o.length))];
      bag.push(style);
      if (bag.length > 3) bag.shift();
    }
    // a dunk sails past the height it needs and comes down on the rim; each style has its own takeoff speed
    const K = DUNKS[style],
      top = RIM_Y + 0.17 - 0.96 * root.scale,
      h0 = warpY(sample('layup', LAY.up).hip[1]) * root.scale,
      rise = K ? K.up * (g.fire ? 1.3 : 1) : 0,
      tUp = K ? Math.sqrt((2 * (top - h0 + rise)) / G) : 0,
      tAir = dunk ? tUp + Math.sqrt((2 * rise) / G) : (LAY.rel - LAY.up) / AIR;
    let va = clamp(v0 * 0.9, dunk ? 1.0 : 1.5, dunk ? (K.far ? 6.6 : 5.4) : 4.6);
    if (va * tAir > D * 0.9) va = (D * 0.9) / tAir;
    const tk = to.clone().addScaledVector(dir, -va * tAir),
      Dg = tk.distanceTo(root.pos),
      Tg = clamp(Dg / Math.max(3.0, ((v0 + va) / 2) * 1.15), 0.2, 0.9),
      need = Dg / root.scale,
      up = travel('layup', LAY.up);
    let t0 = 0.66;
    while (t0 > LAY.start && up - travel('layup', t0) < need * 0.9) t0 -= 0.02;
    squash(-1.2);
    drive = {
      kind,
      style,
      K,
      vy: K ? G * tUp : 0,
      from: root.pos.clone(),
      tk,
      to,
      a,
      dir,
      v0,
      va,
      tAir,
      top,
      h0,
      Tg,
      t0,
      t: t0,
      rate: (LAY.up - t0) / Tg,
      u: 0,
      f: 0,
      got: !dr.air,
      gt: 0,
      done: false,
      yaw: Math.atan2(dir.x, dir.z),
      short: D < 0.7,
    };
    g.last = null;
    g.state = kind;
    g.t = 0;
    g.hold = kind === 'dunk' && g.hold;
    mood = null;
    g.from = g.dist;
    g.fz = root.pos.z;
  }
  g.cross = (requested) => {
    if (g.mode !== 'free' || g.state !== 'ready') return;
    const m = Math.hypot(g.move.x, g.move.z);
    const x = m > 0.2 ? g.move.x / m : 0,
      z = m > 0.2 ? g.move.z / m : 0;
    const to = ((rimC.x - root.pos.x) * x - root.pos.z * z) / Math.max(0.001, g.dist);
    const kind = cycle.includes(requested)
      ? requested
      : to < -0.45
        ? 'back'
        : g.sprint && !g.exhausted
          ? 'spin'
          : cycle[moveN++ % cycle.length];
    g.moveKind = kind;
    g.moveName = moveNames[kind];
    mv = { kind, x, z, k: 0, stage: 0, beat: 0, t: 0 };
    g.state = 'cross';
    g.t = 0;
    Sound.squeak(0.8);
    squash(-1.4);
    fx('cut');
  };

  function crossover(dt, M, b) {
    const beats = sequences[M.kind],
      beat = beats[M.beat];
    const startSide = side;
    if (M.stage === 0) {
      if (dr.air && !dribble(dt)) {
        g.state = 'loose';
        g.t = wait = 0;
        return legs(dt, false);
      }
      if (dr.air) {
        const p = legs(dt, true);
        palm(p);
        return side < 0 ? mirror(p) : p;
      }
      dr.low = true;
      meet(b);
      dr.tc = beat.contact;
      dr.T = beat.flight;
      dr.hc = beat.height;
      M.stage = 1;
    }
    let caught = false;
    dr.t += dt;
    if (M.stage === 1) {
      const u = Math.min(1, dr.t / dr.tc);
      M.k = u * 0.46;
      const { x, depth, y } = stroke(M, beat, dr, u);
      const p = uncanon([x, 0, depth]);
      p.y = y;
      hold(b, p, dt, 90);
      if (u >= 1) {
        M.stage = 2;
        // Lead the receiving hand through the change of speed after the fake.
        const exitSpeed = handlePace(M) * (g.turbo ? RUN : JOG);
        if (M.kind !== 'back') wish = [M.x * exitSpeed, M.z * exitSpeed, wish[2]];
        if (!beat.same) side = -side;
        push(b, beat.receive, beat.width);
        side = startSide;
        Sound.squeak(0.55);
      }
    } else {
      M.k = 0.46 + 0.54 * Math.min(1, dr.t / dr.T);
      if ((b.vy > 0 && b.y >= dr.hc - 0.05) || (dr.t > dr.T * 0.62 && Math.abs(b.vy) < 0.45) || dr.t > 0.48) {
        caught = true;
      }
    }
    const p = handlePose(M, beat, canon(b, startSide));
    if (caught) {
      if (!beat.same) side = -side;
      if (++M.beat === beats.length) {
        dr.low = false;
        g.state = 'ready';
        g.t = 0;
      } else {
        M.stage = 0;
        squash(-0.72);
      }
      meet(b);
    }
    return startSide < 0 ? mirror(p) : p;
  }
  function load() {
    fx('load');
    g.last = null;
    g.state = 'load';
    g.t = 0;
    g.meter = 0.09 / METER;
    q = 0;
    tb = JUMP[clip()].s;
    g.fz = root.pos.z;
    if (speed() > 2) Sound.squeak(0.7);
  }

  // Browser events can both arrive before the first draw. Advance the capture
  // through the recorded load duration even when release is already queued.
  let pressedAt = null,
    released = null;
  g.press = (time = performance.now()) => {
    if (g.over) return;
    if (g.state === 'loose' || g.state === 'fly' || g.state === 'land') {
      if (g.mode === 'free') g.chasing = true;
      return;
    }
    if (!hasBall() || pressedAt !== null || g.state === 'gather') return;
    const a = action();
    g.hold = true;
    if (a !== 'shoot') return attack(a);
    pressedAt = time;
    released = null;
    g.state = 'gather';
    g.t = 0;
    g.meter = 0;
    g.from = g.dist;
    g.green = greenFor();
    g.err = 0;
  };
  function returnToDribble(b) {
    g.hold = false;
    pressedAt = released = null;
    g.state = 'ready';
    g.t = 0;
    side = 1;
    dr.low = false;
    meet(b, true);
  }
  function commitRelease() {
    g.meter = released;
    g.err = err = released - SWEET;
    g.state = 'rel';
    pressedAt = released = null;
  }
  g.release = (time = performance.now()) => {
    g.hold = false;
    if (pressedAt === null) return;
    released = clamp((time - pressedAt) / (METER * 1000), 0, 1);
    if (released < 0.16) {
      g.state = 'fake';
      g.t = 0;
      pressedAt = released = null;
      return;
    }
    if (g.state === 'load' && g.meter >= released) commitRelease();
  };
  g.cancel = () => {
    g.hold = g.chasing = false;
    if (pressedAt !== null) returnToDribble(B());
  };
  g.charge = (time) =>
    released ?? (pressedAt === null ? g.meter : clamp((time - pressedAt) / (METER * 1000), 0, 1));
  g.reset = (mode) => {
    PH.reset();
    player.resetArms();
    cut = null;
    pace = stride = 0;
    pressedAt = released = null;
    g.exhausted = g.chasing = g.sprint = g.turbo = false;
    g.move.x = g.move.z = 0;
    g.freeze = 0;
    g.baskets = 0;
    g.act = 'shoot';
    g.meter = 0;
    g.loose = 0;
    fl = null;
    moveN = 0;
    g.mode = mode || g.mode;
    g.made = g.shot = g.streak = 0;
    g.over = false;
    g.last = null;
    g.hold = false;
    g.note = g.mode === 'line' ? 'Ten shots. Let go in the green.' : 'Hit turbo and attack the rim.';
    line();
    root.pos.y = 0;
    root.spin = root.flip = root.sq = sqv = sqT = 0;
    g.fire = g.big = false;
    g.hero = 0;
    cele = 0;
    bag = [];
    PH.rim.load = 0;
    drive = mv = shot = null;
    side = 1;
    g.fuel = 1;
    g.state = 'ready';
    g.t = 0;
    mood = null;
    wait = 0;
    const b = B();
    Object.assign(b, PH.makeBall(), { pass: false, iron: 0, glass: 0 });
    const p = uncanon(spot(0));
    b.x = p.x;
    b.y = p.y;
    b.z = p.z;
    dr.low = false;
    meet(b, true);
    onScore(snapshot(), null);
  };
  g.take = (mode = 'free') => {
    g.live = true;
    g.reset(mode);
    g.dist = Math.hypot(root.pos.x - rimC.x, root.pos.z);
    if (mode === 'free') g.put(S * 7.6, 1.2);
  };

  g.snapshot = snapshot;
  g.ballInHand = () => B().held;

  // ---------------------------------------------------------------- legs: he can only push the floor so hard
  const brake = (d) => Math.sqrt(15 * Math.max(0, d)); // the fastest he can be going and still pull up at the line
  function run(dt, wx, wz, boost = 1) {
    const xl = Math.abs(root.pos.z) < 1 ? 14.7 : LX;
    wx = clamp(wx, -brake(root.pos.x + xl), brake(-0.6 - root.pos.x));
    wz = clamp(wz, -brake(root.pos.z + LZ), brake(LZ - root.pos.z));
    const v = speed();
    let ax = (wx - V.x) / 0.055,
      az = (wz - V.z) / 0.055;
    const w = Math.hypot(wx, wz),
      ux = v > 0.3 ? V.x / v : w > 0.1 ? wx / w : 0,
      uz = v > 0.3 ? V.z / v : w > 0.1 ? wz / w : 0;
    let f = ax * ux + az * uz,
      sx = ax - f * ux,
      sz = az - f * uz;
    const l = Math.hypot(sx, sz),
      top = RUN * 1.14,
      push = ACC * boost * clamp((top - v) / (top - 2.6), 0, 1);
    f = clamp(f, -BRAKE * boost, push);
    const lim = CUT * boost;
    if (l > lim) {
      sx *= lim / l;
      sz *= lim / l;
    }
    ax = f * ux + sx;
    az = f * uz + sz;
    V.x += ax * dt;
    V.z += az * dt;
    const k = 1 - Math.exp(-dt * 16);
    A.x += (ax - A.x) * k;
    A.z += (az - A.z) * k;
  }
  function glide(dt) {
    root.pos.x += V.x * dt;
    root.pos.z += V.z * dt;
    if (root.pos.x < -LX || root.pos.x > -0.6) {
      root.pos.x = clamp(root.pos.x, -LX, -0.6);
      V.x = 0;
    }
    if (Math.abs(root.pos.z) > LZ) {
      root.pos.z = clamp(root.pos.z, -LZ, LZ);
      V.z = 0;
    }
    if (root.pos.x < -14.7 && Math.abs(root.pos.z) < 0.98) {
      if (root.pos.x > -14.8) {
        root.pos.x = -14.7;
        V.x = Math.max(0, V.x);
      } else {
        root.pos.z = (root.pos.z < 0 ? -1 : 1) * 0.98;
        V.z = 0;
      }
    }
  } // the padding round the stand is solid

  let cut = null;
  function anticipateCut(dt, vx, vz) {
    if (cut) {
      cut.time += dt;
      if (cut.time > 0.34) cut = null;
      return;
    }
    const v = speed(),
      goal = Math.hypot(vx, vz);
    if (v < 2.7 || goal < 2.5) return;
    const dot = (V.x * vx + V.z * vz) / (v * goal);
    if (dot > 0.62) return;
    // The outside foot brakes before the torso rotates toward the exit.
    const lateral = vx * Math.cos(root.yaw) - vz * Math.sin(root.yaw);
    cut = {
      time: 0,
      sign: Math.abs(lateral) > 0.3 ? Math.sign(lateral) : stride < 0.5 ? 1 : -1,
      intensity: clamp((1 - dot) * 0.9, 0.36, 1),
      yaw: Math.atan2(vx, vz),
    };
    Sound.squeak(0.7);
  }
  function loadCut(P) {
    const { time, sign, intensity, yaw } = cut;
    const load = ss(0, 0.07, time) * (1 - ss(0.105, 0.236, time)) * intensity;
    const foot = sign > 0 ? 'fR' : 'fL';
    const f = P[foot];
    const contact = ss(0, 0.055, time) * (1 - ss(0.108, 0.179, time));
    P[foot] = [
      f[0] + (-sign * 0.3 - f[0]) * contact,
      f[1] + (0.095 - f[1]) * contact,
      f[2] + (0.135 - f[2]) * contact,
      f[3] * (1 - contact) - sign * 0.15 * contact,
      f[4] * (1 - contact),
    ];
    P.hip[1] -= 0.105 * load;
    P.hipR[0] += 0.13 * load;
    P.chest[1] += clamp(wrap(yaw - root.yaw), -0.38, 0.38) * load;
    P.chest[2] -= sign * 0.11 * load;
  }
  function turn(y, dt, k, max = 10) {
    const d = wrap(y - root.yaw),
      s = clamp(d * (1 - Math.exp(-dt * k)), -max * dt, max * dt);
    root.yaw += s;
    yawV += (s / Math.max(dt, 1e-3) - yawV) * (1 - Math.exp(-dt * 12));
  }
  // walk, jog and sprint share one stride clock; without the ball both arms swing
  // where the dribble is in its beat: +1 with the ball up in his hand, -1 with it on the floor. The whole body rides it.
  const beat = () => Math.cos(((dr.air ? dr.tc + dr.t : dr.t) / (dr.tc + dr.T) - 0.1) * PI * 2);
  const still = (has) => {
    const P = base(),
      k = has ? beat() : 0,
      br = Math.sin(idle * 2.1),
      sway = Math.sin(idle * 1.3);
    P.hip = [0.04 + sway * 0.025, (has ? 0.765 : 0.85) + k * 0.03 + br * 0.006, -0.1];
    P.hipR = [(has ? 0.44 : 0.26) - k * 0.035, has ? 0.26 : 0.06, -sway * 0.03];
    P.spine = [0.17 - k * 0.03, has ? -0.02 : 0, sway * 0.02];
    P.chest = [0.06 - k * 0.02 + br * 0.012, has ? -0.05 * k : 0, has ? 0.05 * k : 0];
    P.fL = [0.33, 0.095, 0.3, 0.26, 0];
    P.fR = [-0.31, 0.095, -0.27, -0.42, 0.1];
    P.hL = H15([
      0.56,
      has ? 0.93 + k * 0.02 : 0.8,
      has ? 0.3 : 0.2,
      0.22,
      -0.35,
      0.9,
      -0.75,
      -0.55,
      0.15,
      0.8,
      0.05,
      -0.6,
    ]);
    P.hR = has
      ? P.hL.map((x, i) => (i % 3 ? x : -x))
      : H15([-0.54, 0.79, 0.2, -0.22, -0.4, 0.88, 0.75, -0.55, 0.15, -0.8, 0.05, -0.6]);
    P.curl = [has ? 0.28 : 0.42, has ? 0.28 : 0.42];
    return P;
  };
  // Keep the contralateral swing in the walk/run capture. Bring the free
  // forearm up to shield the dribble without replacing its stride timing.
  function runningArm(h, sign, hip, guard, w) {
    const local = sign * h[0];
    const reach = clamp(h[2] - hip[2], -0.19, 0.43);
    const height = clamp(h[1] - hip[1], 0.01, 0.43);
    return [
      sign * clamp(local, 0.26, 0.43),
      hip[1] + height + 0.08 * w + guard * 0.07,
      hip[2] + reach * (1 - 0.34 * guard) + 0.115 * guard,
      -sign * 0.15,
      clamp((height - 0.2) * 2, -0.5, 0.48),
      1,
      -sign,
      -0.22,
      0.04,
      sign * 0.38,
      -0.18,
      -1,
      0,
      0,
      0,
    ];
  }
  let pace = 0; // the speed his body thinks it is going: it follows the real one, but never drops to nothing in a single frame
  function legs(dt, has) {
    const v = (pace = Math.max(speed(), pace - dt * 16)),
      [len, cad] = cadence(v),
      so = stride,
      w1 = ss(0.2, 1.2, v),
      w2 = ss(1.5, 3.4, v);
    idle += dt;
    stride = (stride + dt * cad) % 1;
    if (w1 > 0.5 && Math.floor(so * 2) !== Math.floor(stride * 2)) Sound.foot(0.25 + w2 * 0.4);
    let P = still(has);
    if (w1 < 0.001) return P;
    const s = side > 0 ? stride : stride + 0.5;
    let W = sample('walk', s * dur('walk'), true);
    if (w2 > 0.001) {
      const Q = sample('run', (s + 0.21) * dur('run'), true),
        z = Math.min(1.06, len / (3.22 * root.scale));
      for (const f of ['fL', 'fR']) Q[f][2] *= z;
      W = w2 > 0.999 ? Q : lerpPose(W, Q, w2);
    }
    P = w1 > 0.999 ? W : lerpPose(P, W, w1);
    P = {
      ...P,
      hip: [P.hip[0], P.hip[1] - 0.05 * w2, P.hip[2]],
      hipR: [P.hipR[0] + w2 * 0.04 + ss(5, RUN, v) * 0.07, P.hipR[1] * 0.96, P.hipR[2] * 0.9],
      chest: [P.chest[0], P.chest[1], P.chest[2]],
      spine: [P.spine[0], P.spine[1], P.spine[2]],
    };
    for (const q of ['fL', 'fR']) {
      P[q] = [...P[q]];
      P[q][1] = 0.095 + (P[q][1] - 0.095) * (1 + 0.3 * w2);
    }
    for (const [key, sign] of [
      ['hL', 1],
      ['hR', -1],
    ]) {
      if (has && sign < 0) continue;
      const swing = runningArm(W[key], sign, W.hip, has ? 1 : 0, w2);
      P[key] = lerpPose({ [key]: P[key] }, { [key]: swing }, w1)[key];
    }
    P.curl = [0.42 + 0.36 * w2, 0.42 + (has ? 0.05 : 0.36) * w2];
    return P;
  }

  const heave = () => (g.mode === 'line' ? 0 : ss(7.4, 12, g.from || 0));
  function shootingBase(P, C) {
    if (g.mode === 'line') return;
    // Keep the takeoff and landing aligned. A small lead-foot sweep follows
    // the hip turn without kicking the trailing leg behind the player.
    const phase = ss(C.up - 0.12, C.r, tb) * (1 - ss(C.r, C.down + 0.09, tb));
    P.hipR[1] *= 0.62;
    P.chest[1] *= 0.75;
    for (const [key, sign] of [
      ['fR', 1],
      ['fL', -1],
    ]) {
      const foot = P[key];
      foot[0] = foot[0] * 0.6 - 0.075 * sign;
      foot[2] = foot[2] * 0.54 + (0.085 + 0.052 * sign) * phase;
      foot[4] = foot[4] * 0.6 + 0.22 * phase;
    }
  }
  const has0 = () => g.state === 'ready' && speed() < 5;
  g.step = (dt) => {
    if (dt <= 0) return;
    if (g.freeze > 0) {
      g.freeze -= dt;
      dt *= 0.06;
    }
    g.t += dt;
    g.dist = Math.hypot(root.pos.x - rimC.x, root.pos.z);
    if (!['gather', 'load', 'rel', 'fly'].includes(g.state)) g.green = greenFor();
    const b = B();
    let mx = g.move.x,
      mz = g.move.z;
    if (g.mode === 'free' && g.state === 'loose' && wait > 2 && !mx && !mz) g.chasing = true;
    if (g.chasing && g.state === 'loose') {
      const dx = b.x - root.pos.x,
        dz = b.z - root.pos.z,
        d = Math.max(0.25, Math.hypot(dx, dz));
      mx = dx / d;
      mz = dz / d;
      if (root.pos.x < -14.35 && Math.abs(root.pos.z) > 0.96 && Math.sign(dz) !== Math.sign(root.pos.z))
        mx = 1;
    }
    const pushd = Math.hypot(mx, mz),
      going = g.live && g.mode === 'free' && pushd > 0.12;
    let target,
      snap = 18,
      planted = true,
      lean = 1;
    if (g.fire) {
      g.exhausted = false;
      g.fuel = 1;
    }
    g.turbo = g.sprint && !g.exhausted && (going || g.state === 'dunk');
    if (!g.fire) {
      g.fuel = clamp(g.fuel + dt * (g.turbo && going ? -1 / 5.5 : 1 / 3.5), 0, 1);
      if (g.fuel < 1e-9) g.exhausted = true;
      if (g.fuel >= 1 - 1e-9) g.exhausted = false;
    }
    g.act = hasBall() ? action() : g.state === 'loose' ? 'call' : g.act;
    const top = (g.turbo ? RUN : JOG) * Math.min(1, pushd),
      vx = going ? (mx / pushd) * top : 0,
      vz = going ? (mz / pushd) * top : 0;

    if (g.state === 'ready' || g.state === 'loose') {
      const has = g.state === 'ready';
      anticipateCut(dt, vx, vz);
      wish = [vx, vz, 1];
      run(dt, vx, vz);
      glide(dt);
      const v = speed();
      const party = !has && cele > 0 && !going && mood && mood !== 'miss';
      if (cut) turn(cut.yaw, dt, 11, 4 + 7 * ss(0.06, 0.19, cut.time));
      else if (v > 0.9) turn(Math.atan2(V.x, V.z), dt, 13, 11);
      else {
        const o = party
          ? 0
          : has || !shot
            ? face()
            : Math.atan2(balls[0].x - root.pos.x, balls[0].z - root.pos.z);
        turn(o, dt, party ? 12 : 11, 14);
      }
      let P = legs(dt, has);
      if (has) {
        if (!dribble(dt)) {
          g.state = 'loose';
          g.t = 0;
          wait = 0;
        }
        palm(P);
        if (!dr.air && dr.soft && b.y < 0.75) {
          const k = ss(0.75, 0.15, b.y);
          P.hip = [P.hip[0], P.hip[1] - 0.22 * k, P.hip[2] - 0.1 * k];
          P.spine = [P.spine[0] + 0.35 * k, P.spine[1], 0];
          P.hipR = [P.hipR[0] + 0.35 * k, P.hipR[1], P.hipR[2]];
        }
        if (side < 0) P = mirror(P);
      } else {
        chase(dt, going, P);
        if (mood && !going && v < 0.8 && (cele > 0 || (g.t < 1.4 && !wait0())))
          P = lerpPose(P, moodPose(mood, g.t), ss(0.04, 0.22, g.t));
        if (side < 0 && v > 0.3) P = mirror(P);
      }
      target = P;
      snap = Math.min(58, 22 + g.t * 160);
    } else if (g.state === 'fake') {
      // Stay planted and sell the first part of the shot, then pull the ball down.
      run(dt, 0, 0, 1.35);
      glide(dt);
      turn(face(), dt, 14);
      const u = Math.min(1, g.t / 0.36);
      const lift = Math.sin(PI * u);
      const C = JUMP[clip()];
      target = hands(sample(clip(), C.s + lift * (C.up - C.s) * 0.92), shotPose(lift * 0.66));
      side = 1;
      hold(b, uncanon(target.ball), dt, 55);
      snap = 40;
      if (u === 1) returnToDribble(b);
    } else if (g.state === 'gather') {
      // two feet down, ball up into both hands
      run(dt, 0, 0, 1.35);
      glide(dt);
      turn(face(), dt, 14, 13);
      const k = Math.min(1, g.t / 0.09),
        S0 = shotPose(0),
        J0 = sample(clip(), JUMP[clip()].s),
        H = hands(J0, S0);
      hold(b, uncanon(H.ball, 1), dt, 26 + 60 * k);
      side = 1;
      const c = canon(b, 1);
      H.hR = onBall(c, [-0.8, -0.1, -0.55], [0.1, 0.35, 0.9], [-0.7, -0.6, -0.5]);
      H.hL = onBall(c, [0.92, -0.12, -0.25], [-0.1, 0.4, 0.9], [0.7, -0.6, -0.4]);
      target = H;
      snap = 22 + g.t * 200;
      if (k >= 1) {
        load();
      }
    } else if (g.state === 'cross') {
      const M = mv;
      M.t += dt;
      const boost = M.t < 0.34 ? 1.3 : 1;
      let P;
      const moveSpeed =
        M.kind === 'back'
          ? M.t < 0.26
            ? 6.4
            : 0
          : M.kind === 'spin'
            ? 5.4
            : handlePace(M) * (g.turbo ? RUN : JOG);
      wish = [M.x * moveSpeed, M.z * moveSpeed, M.kind === 'back' ? 1.6 : boost];
      run(dt, ...wish);
      glide(dt);
      if (M.kind === 'back' || !(M.x || M.z)) turn(face(), dt, 14);
      else turn(Math.atan2(M.x, M.z), dt, 11);
      if (M.kind === 'spin') {
        if (M.stage === 0) {
          dribble(dt);
          if (!dr.air) {
            M.stage = 1;
            M.k = 0;
          }
          P = legs(dt, true);
          palm(P);
        } else {
          M.k = Math.min(1, M.k + dt / 0.46);
          P = sample('spin', 0.04 + M.k * 0.9);
          const w = P.hR,
            near = [
              w[0] + w[6] * 0.13 + w[3] * 0.07,
              Math.max(0.5, w[1] + w[7] * 0.13 + w[4] * 0.07),
              w[2] + w[8] * 0.13 + w[5] * 0.07,
            ],
            cx = ss(0.46, 0.72, M.k),
            to = [0.34, 0.84, 0.28];
          const at = near.map((x, i) => x + (to[i] - x) * cx);
          hold(b, uncanon(at), dt, 60);
          const c = canon(b);
          if (cx > 0.35) {
            const L = onBall(
              [-c[0], c[1], c[2]],
              [0.05, 1, -0.12],
              [-0.05, -0.1, 1],
              [-0.75, -0.2, -0.8],
            ).map((x, i) => (i % 3 ? x : -x));
            P.hL = P.hL.map((x, i) => x + (L[i] - x) * ss(0.35, 0.8, cx));
          }
          if (M.k >= 1) {
            side = -side;
            const y = pose.hipR[1];
            pose = { ...pose, hipR: [pose.hipR[0], y - PI * 2 * Math.round(y / (PI * 2)), pose.hipR[2]] };
            g.state = 'ready';
            g.t = 0;
            dr.low = false;
            meet(b);
          }
        }
      } else {
        target = crossover(dt, M, b);
        // A moving crossover still needs a recovery step. Keep the CMU
        // weight shift but let the running stride carry the player ahead.
        if (M.stage !== 0 && speed() > 1.6) {
          const gait = legs(dt, true);
          const step = side < 0 ? mirror(gait) : gait;
          const k = ss(1.6, 4.8, speed()) * 0.88;
          const feet = lerpPose({ fL: target.fL, fR: target.fR }, step, k);
          Object.assign(target, feet);
          target.hip[1] += (step.hip[1] - target.hip[1]) * k * 0.68;
        }
      }
      if (!target) {
        if (side < 0) P = mirror(P);
        target = P;
      }
      snap = Math.min(54, 20 + M.t * 120);
      if (M.t > 1.65 && g.state === 'cross') {
        g.state = 'loose';
        g.t = wait = 0;
        dr.low = false;
        b.held = false;
      }
    } else if (g.state === 'layup' || g.state === 'dunk') {
      target = finishAt(dt);
      snap = 18 + g.t * 200;
    } else if (g.state === 'land') {
      tb += dt * AIR;
      run(dt, vx * 0.5, vz * 0.5);
      glide(dt);
      target = sample('layup', tb);
      {
        const c = Math.sin(clamp(g.t / 0.34, 0, 1) * PI);
        target.hip = [target.hip[0], target.hip[1] - 0.2 * c, target.hip[2] - 0.05 * c];
        target.hipR = [target.hipR[0] + 0.3 * c, target.hipR[1], target.hipR[2]];
        target.fL = [0.3, 0.095, 0.14, 0.3, 0];
        target.fR = [-0.3, 0.095, -0.06, -0.3, 0];
        const S = still(false),
          k = ss(0, 0.16, g.t);
        target = lerpPose(target, { ...target, hL: S.hL, hR: S.hR }, k);
      }
      if (cele > 0 && !going) turn(0, dt, 9, 9);
      snap = 26;
      if (g.t > (going ? 0.16 : 0.34)) {
        drive = null;
        g.state = 'loose';
        g.t = going ? 9 : 0;
      }
    } else if (g.state === 'load' || g.state === 'rel') {
      const C = JUMP[clip()],
        air = tb > C.up;
      turn(face(), dt, 14);
      if (!air) run(dt, 0, 0, 1.3);
      glide(dt);
      planted = !air;
      lean = air ? 0 : 1;
      if (g.state === 'rel' || g.meter < 1)
        tb +=
          dt * (air ? AIR : (C.up - C.s) / Math.max(0.08, METER * SWEET - 0.09 + 0.033 - (C.r - C.up) / AIR));
      const Q = sample(clip(), tb);
      if (g.state === 'load') {
        g.meter = Math.min(1, g.meter + dt / METER);
        q = Math.min(0.895, 0.05 + g.meter * 1.1);
        target = hands(Q, shotPose(q));
        {
          const e = heave() * Math.sin(clamp(g.meter / 0.62, 0, 1) * PI);
          target.hip = [target.hip[0], target.hip[1] - 0.1 * e, target.hip[2] - 0.05 * e];
          target.hipR = [target.hipR[0] + 0.14 * e, target.hipR[1], target.hipR[2]];
        }
        snap = 14 + g.t * 220;
        if (released !== null && g.meter >= released) commitRelease();
      } else {
        q += dt / 0.3;
        target = hands(Q, shotPose(Math.min(1, q)));
        snap = 60;
      }
      shootingBase(target, C);
      pose = blend(pose, hand(target), 1 - Math.exp(-dt * snap));
      hold(b, toWorld(pose.ball || hand(target).ball, tmp), dt, 90);
      if (g.state === 'rel' && q >= 1) launch();
    } else if (g.state === 'fly') {
      const C = JUMP[clip()],
        air = tb > C.up && tb < C.down;
      if (!air) {
        run(dt, tb > C.down && going ? vx * 0.4 : 0, tb > C.down && going ? vz * 0.4 : 0);
      }
      if (tb < C.down && tb + dt * AIR >= C.down) {
        Sound.foot(0.7);
        squash(-1.8);
        fx('land', { k: 0.5 });
      }
      tb += dt * AIR;
      glide(dt);
      planted = !air;
      lean = air ? 0 : 1;
      const Q = sample(clip(), Math.min(tb, C.e));
      target = hands(Q, followPose(g.t));
      snap = g.t < 0.24 ? 52 : 20;
      shootingBase(target, C);
      if (tb > C.down - 0.02) {
        const d = ss(C.down - 0.02, C.down + 0.16, tb),
          S = still(false),
          c = Math.sin(clamp((tb - C.down) / 0.2, 0, 1) * PI);
        target = lerpPose(target, S, d * 0.85);
        target.hip = [target.hip[0], target.hip[1] - 0.1 * c, target.hip[2]];
      }
      if (tb > C.down + (going ? 0.02 : 0.17) && g.t > 0.3) {
        g.state = 'loose';
        g.t = 0;
      }
    }

    // ---- the world moves on its own
    if (g.live && g.mode === 'free') corral(b, dt);
    PH.step(balls, dt, (o) => {
      if (shot && o === shot.b) {
        if (!o.touch && shot.ok === null) Sound.swish(0.55);
        settle(true);
      }
    });
    if (shot && shot.ok === null) {
      shot.t += dt;
      const o = shot.b;
      if (!o.held && ((o.y < 1.5 && o.vy < 0) || shot.t > 4.5 || o.rest > 0.3)) settle(false);
    }
    if (g.state === 'loose' && shot?.ok !== null) wait += dt;
    g.loose = g.state === 'loose' && shot?.ok !== null ? wait : 0;

    // eyes: the rim when he's still or shooting, up the floor when he's moving, the ball when it's in the air
    target = hand(target);
    if (cut && (g.state === 'ready' || g.state === 'loose')) loadCut(target);
    else cut = null;
    const st = g.state,
      v = speed(),
      party = (st === 'loose' || st === 'land') && cele > 0 && !going;
    cele =
      party || st === 'fly' || st === 'dunk' || st === 'layup'
        ? Math.max(0, cele - (st === 'loose' ? dt : 0))
        : 0;
    if (lean) {
      const c = Math.cos(root.yaw),
        n = Math.sin(root.yaw),
        fwd = A.x * n + A.z * c,
        lat = A.x * c - A.z * n,
        f = clamp(Math.atan(fwd / G) * 0.23, -0.1, 0.24) * lean,
        l = clamp(Math.atan(lat / G) * 0.25, -0.26, 0.26) * lean;
      target.hipR = [target.hipR[0] + f, target.hipR[1], target.hipR[2] - l];
      target.hip = [
        target.hip[0] + Math.sin(l) * 0.46,
        target.hip[1] - (1 - Math.cos(Math.hypot(f, l))) * 0.5,
        target.hip[2] + Math.sin(f) * 0.46,
      ];
    }
    {
      // he looks at the rim or up the floor, but always cheats his face a third of the way to the camera, like anyone on television
      const watch = !hasBall() && st !== 'load' && st !== 'rel' && !(drive && !drive.done),
        w = watch ? b : rimC,
        dx = w.x - root.pos.x,
        dz = w.z - root.pos.z,
        far = Math.hypot(dx, dz),
        y = root.yaw + root.spin,
        yw = clamp(wrap(Math.atan2(dx, dz) - y), -1.1, 1.1),
        cy = clamp(wrap(-y), -1.2, 1.2),
        sp = st === 'cross' && mv?.kind === 'spin' && mv.stage,
        mvg = st === 'ready' ? ss(1, 4, v) : 0,
        k = g.live ? (drive && drive.air ? 0.25 : 0.36) : 0.1,
        pitch = clamp(-Math.atan2(w.y - 1.9, Math.max(far, 1.2)) * 0.45, -0.3, 0.34) * (1 - 0.8 * mvg) - 0.03;
      if (!party && !(mood === 'miss' && st === 'loose' && g.t < 1.4 && !going))
        gaze(
          target,
          sp ? yw * ss(0.3, 0.6, mv.k) : yw * (1 - 0.55 * mvg) * (1 - k) + cy * k,
          root.flip ? 0.3 : pitch,
          st === 'cross' && !sp ? 0.8 : 0.92,
        );
    }
    {
      // a big head has weight: it lags behind the body and settles
      const h = Math.min(dt, 0.033),
        c = Math.cos(root.yaw),
        n = Math.sin(root.yaw),
        fwd = A.x * n + A.z * c,
        lat = A.x * c - A.z * n,
        vy = (root.pos.y - (nod.py ?? 0)) / Math.max(dt, 1e-3);
      nod.py = root.pos.y;
      const drop = clamp(vy * 0.055, -0.3, 0.3);
      for (const [q, w, to] of [
        ['p', 'vp', clamp(-fwd * 0.009, -0.16, 0.16) + drop - (has0() ? beat() * 0.035 : 0)],
        ['r', 'vr', clamp(lat * 0.01, -0.18, 0.18)],
        ['y', 'vy', clamp(-yawV * 0.028, -0.3, 0.3)],
      ]) {
        nod[w] += ((to - nod[q]) * 260 - nod[w] * 17) * h;
        nod[q] += nod[w] * h;
      }
      target.head = [
        target.head[0] + nod.p * 0.35,
        target.head[1] + nod.y * 0.5,
        (target.head[2] || 0) + nod.r * 0.4,
      ];
    }
    {
      const h = Math.min(dt, 0.033);
      sqT =
        st === 'load'
          ? -0.02
          : st === 'rel'
            ? 0.03
            : drive && drive.air && st === 'dunk' && drive.f < 0.5
              ? 0.025
              : 0;
      sqv += ((sqT - root.sq) * 620 - sqv * 24) * h;
      root.sq = clamp(root.sq + sqv * h, -0.075, 0.06);
    }
    {
      const to = !g.live || g.mode !== 'free' ? 0 : party && (st === 'loose' || st === 'land') ? 0.72 : 0;
      g.hero = (g.hero || 0) + (to - (g.hero || 0)) * (1 - Math.exp(-dt * (to ? 3.4 : 6)));
    }
    if (st !== 'load' && st !== 'rel') pose = blend(pose, target, 1 - Math.exp(-dt * snap));
    arc(dt, tb, st === 'load' || st === 'rel' || st === 'fly' ? JUMP[clip()] : null);
    plant(dt, planted && !(drive && drive.air));
    // Retarget hand offsets to the inertial ball before solving elbows and wrists.
    if (b.held) {
      const local = toLocal(tmp.set(b.x, b.y, b.z));
      for (const key of ['hL', 'hR']) {
        const h = shown[key];
        const offset = Math.hypot(...h.slice(12, 15));
        if (!offset) continue;
        // A fading hand target is not a second grip. Blend into contact
        // gradually instead of snapping both wrists to the ball.
        const weight = ss(0.08, 0.185, offset);
        shown[key] = h.map((x, i) =>
          i < 3 ? x + ([local.x, local.y, local.z][i] + h[i + 12] - x) * weight : x,
        );
      }
    }
    apply(shown, dt);
    balls.forEach((o, i) => {
      const m = meshes[i];
      m.visible = o.live && o.y > -1;
      m.position.set(o.x, o.y, o.z);
      m.quaternion.set(...o.q);
    });
    hoop.net.sync();
    hoop.flex(PH.rim.th);
  };

  // ---------------------------------------------------------------- without the ball
  const wait0 = () => wait > 0.9;
  function chase(dt, going, P) {
    let got = -1;
    if (g.mode === 'line' && g.shot >= 10 && shot?.ok !== null) {
      if (!g.over && wait > 0.7) {
        g.over = true;
        g.best = Math.max(g.best, g.made);
        save();
        onEnd(snapshot());
      }
      return;
    }
    if (cele > 0 && !going && g.live) return;
    for (let i = 0; i < balls.length; i++) {
      const o = balls[i];
      if (!o.live || o.held || o.age < 0.45) continue;
      if (shot && shot.b === o && shot.ok === null && o.y > 1.4 && (o.vy > 0 || o.touch === 0)) continue;
      const dx = o.x - root.pos.x,
        dz = o.z - root.pos.z,
        d = Math.hypot(dx, dz),
        cut = o.y > 2.35 ? 0 : o.pass ? 1.0 : g.live ? 0.82 : 0;
      if (d < cut && (going || o.pass || d < 0.7)) {
        got = i;
        break;
      }
      if (d < 1.5 && o.y < 2.5 && (o.pass || going)) {
        const c = canon(o, 1),
          k = ss(1.5, 0.8, d) * 0.9;
        P.hR = P.hR.map(
          (x, j) => x + (onBall(c, [-0.8, 0.1, -0.5], [0.1, 0.5, 0.8], [-0.7, -0.6, -0.4])[j] - x) * k,
        );
        P.hL = P.hL.map(
          (x, j) => x + (onBall(c, [0.8, 0.1, -0.5], [-0.1, 0.5, 0.8], [0.7, -0.6, -0.4])[j] - x) * k,
        );
      }
    }
    if (got >= 0) {
      balls[got].pass = false;
      return grab();
    }
    if (g.over || (shot && shot.ok === null)) return;
    const b = B();
    if ((g.live && (g.mode === 'free' || g.shot >= 10)) || (b.pass && b.age < b.eta + 1)) return;
    if ((b.y < R + 0.06 && b.vy > 0.2 && wait > 0.1) || wait > 1.6) back();
  }

  // ---------------------------------------------------------------- at the rim
  function finishAt(dt) {
    const D = drive,
      dunk = D.kind === 'dunk',
      b = B();
    let P;
    D.air = D.u >= 1;
    if (!D.got) {
      D.gt += dt;
      if ((b.vy > 0 && b.y > 0.4) || !dr.air || D.gt > 0.34) {
        D.got = true;
        D.gt = 0;
      }
    } else D.gt += dt;
    if (D.u < 1) {
      // the last two steps
      D.u = Math.min(1, D.u + dt / D.Tg);
      const u = D.u,
        T = D.Tg,
        L = D.tk.distanceTo(D.from),
        a = D.v0 * T,
        c = D.va * T,
        x = (u ** 3 - 2 * u * u + u) * a + (3 * u * u - 2 * u ** 3) * L + (u ** 3 - u * u) * c,
        nx = D.from.x + D.dir.x * x,
        nz = D.from.z + D.dir.z * x;
      V.x = (nx - root.pos.x) / dt;
      V.z = (nz - root.pos.z) / dt;
      root.pos.set(nx, 0, nz);
      const t1 = D.t;
      D.t = Math.min(LAY.up, D.t + dt * D.rate);
      for (const f of [0.36, 0.72, 0.92]) if (t1 < f && D.t >= f) Sound.foot(0.7);
      turn(!D.short && u < 0.6 ? D.yaw : rimYaw(D), dt, 14, 12);
      P = layPose(D.t);
      if (dunk) P = lerpPose(P, dunkPose(D.style, D.t, 0, [0, 1.1, 0.5], 0), ss(LAY.short, LAY.up, D.t));
      if (u >= 1) {
        V.x = D.dir.x * D.va;
        V.z = D.dir.z * D.va;
        D.y = 0;
        D.clock = 0;
        cheer(dunk ? 0.6 : 0.2);
        squash(dunk ? 3.4 : 2.4);
        fx('up', { dunk });
        Sound.squeak(0.5);
      }
    } else if (!dunk) {
      D.t += dt * AIR;
      const air = D.t < LAY.land;
      if (!air) run(dt, 0, 0);
      if (air && D.t + dt * AIR >= LAY.land) {
        Sound.foot(0.8);
        squash(-1.9);
        root.spin = 0;
        fx('land', { k: 0.6 });
      }
      glide(dt);
      turn(rimYaw(D), dt, 12);
      P = layPose(D.t);
      D.air = air;
      if (air) {
        const t = (D.t - LAY.up) / AIR;
        const flight = (LAY.land - LAY.up) / AIR;
        root.pos.y = 0.5 * G * t * (flight - t);
      } else root.pos.y = 0;
      if (!D.done && D.t >= LAY.rel) {
        D.done = true;
        pose = blend(pose, hand(P), 0.8);
        const p = [b.x, b.y, b.z],
          bank = Math.abs(D.a.z) > 0.42 && D.a.x > 0.12,
          w = [D.a.z * 7, 0, -D.a.x * 7],
          v = PH.finish(p, bank ? 0.66 : 0.56, bank, w),
          k = 0.05 * (1 + (1 - g.fuel));
        b.held = false;
        b.vx = v[0] + gauss(k);
        b.vy = v[1] + gauss(k);
        b.vz = v[2] + gauss(k);
        b.wx = w[0];
        b.wy = 0;
        b.wz = w[2];
        go(b);
      }
      if (D.t >= LAY.end - 0.26) {
        g.state = 'loose';
        g.t = 0;
        drive = null;
      }
    } else {
      // off the floor he is a projectile until his hand meets the rim
      if (D.f < 1) {
        const K = D.K;
        D.clock += dt;
        const c = Math.min(D.clock, D.tAir),
          k = (D.f = Math.min(1, D.clock / D.tAir));
        D.hip = D.h0 + D.vy * c - 0.5 * G * c * c;
        glide(dt);
        D.t = LAY.up + k * 0.34;
        turn(rimYaw(D), dt, 12);
        root.spin = K.spin ? HX_ * PI * 2 * ss(0.06, 0.8, k) : 0;
        root.flip = K.flip ? PI * 2 * ss(0.1, 0.8, k) : 0;
        const lh = sample('layup', D.t).hip[1];
        root.pos.y = Math.max(0, D.hip - warpY(lh) * root.scale);
        root.hip = lh;
        const c1 = Math.cos(root.yaw),
          n1 = Math.sin(root.yaw),
          rx = rimC.x - root.pos.x,
          rz = -root.pos.z,
          r = { x: (rx * c1 - rz * n1) / root.scale, z: (rx * n1 + rz * c1) / root.scale };
        P = dunkPose(
          D.style,
          D.t,
          D.f,
          [
            clamp(r.x * HX_, -0.34, 0.22),
            unwarpY((RIM_Y + 0.17 - root.pos.y) / root.scale) - lh,
            clamp(r.z, 0.3, 0.6),
          ],
          0,
        );
        if (D.f >= 1) {
          // throw it down
          pose = blend(pose, hand(P), 0.85);
          const dx = rimC.x - b.x,
            dy = RIM_Y - 0.1 - b.y,
            dz = -b.z,
            l = Math.max(0.001, Math.hypot(dx, dy, dz)),
            s = 5.6;
          b.held = false;
          b.vx = (dx / l) * s * 0.4;
          b.vy = Math.min(-4.8, (dy / l) * s);
          b.vz = (dz / l) * s * 0.4;
          b.wx = b.wy = b.wz = 0;
          go(b);
          D.done = true;
          Sound.rim(1);
          Sound.slam();
          g.jolt = g.fire ? 1.9 : 1.4;
          g.punch = 1;
          g.freeze = 0.085;
          hoop.shake(g.fire ? 1.6 : 1.2);
          squash(-2.4);
          root.spin = root.flip = 0;
          fx('slam', { fire: g.fire, style: D.style });
          const e = Math.atan2(root.pos.z, root.pos.x - rimC.x);
          D.px = rimC.x + Math.cos(e) * 0.2365;
          D.pz = Math.sin(e) * 0.2365;
          D.ex = -Math.cos(e);
          D.ez = -Math.sin(e);
          D.L = Math.max(0.8, RIM_Y - D.hip + 0.02);
          const off = (root.pos.x - D.px) * D.ex + (root.pos.z - D.pz) * D.ez;
          D.th = Math.asin(clamp(off / D.L, -0.6, 0.3));
          D.w = (Math.max(1.6, Math.min(2.6, D.va * 0.8)) * Math.cos(D.th)) / D.L;
          D.hang = 0;
        }
      } else if (!D.off) {
        // hanging: a 98 kg pendulum on a breakaway rim
        D.hang += dt;
        D.w += ((-G / D.L) * Math.sin(D.th) - 0.9 * D.w) * dt;
        D.th += D.w * dt;
        if (D.th > 0.16) {
          D.th = 0.16;
          D.w *= -0.55;
        }
        const N = BODY * (G * Math.cos(D.th) + D.L * D.w * D.w);
        PH.rim.load = N * ss(0, 0.06, D.hang);
        const drop = PH.rim.th * Math.max(0.1, D.px - PH.HOOP.hinge),
          py = RIM_Y - drop,
          r = D.L * Math.sin(D.th);
        D.hip = py + 0.02 - D.L * Math.cos(D.th);
        const x = D.px + D.ex * r,
          z = D.pz + D.ez * r;
        V.x = (x - root.pos.x) / dt;
        V.z = (z - root.pos.z) / dt;
        root.pos.x = x;
        root.pos.z = z;
        turn(Math.atan2(D.ex, D.ez), dt, 12);
        const lh = sample('layup', LAY.up + 0.34).hip[1];
        root.pos.y = Math.max(0, D.hip - warpY(lh) * root.scale);
        P = dunkPose(D.style, LAY.up + 0.34, 1, [0, 1.2, 0.3], ss(0, 0.16, D.hang));
        {
          const kick = Math.sin(Math.min(1, D.hang / 0.42) * PI) * 0.55;
          P.hipR = [P.hipR[0] - kick, P.hipR[1], P.hipR[2]];
          for (const q of ['fL', 'fR']) {
            P[q] = [...P[q]];
            P[q][1] += kick * 0.42;
            P[q][2] += kick * 0.85;
          }
        }
        P.hipR = [P.hipR[0] * 0.7 - D.th * 0.75, P.hipR[1] * (1 - ss(0, 0.2, D.hang)), 0];
        const h = toLocal(tmp.set(D.px, py, D.pz)),
          hx = h.x * HX_,
          grip = (o, s) => [hx + o, h.y + 0.015, h.z - 0.075, 0, 0.05, 1, 0, -1, 0.05, 0.7 * s, 0.1, 0.3];
        {
          const two = D.K.arm === 'two' || D.K.arm === 'flip';
          P.hR = grip(two ? -0.13 : 0, -1);
          if (two) P.hL = grip(0.13, 1);
        }
        if ((D.hang > 0.3 && D.w < 0.25 && !g.hold) || D.hang > (g.hold ? 1.7 : 0.58)) {
          D.off = true;
          PH.rim.load = 0;
          Sound.rim(0.5);
          hoop.shake(0.35);
          D.vy = D.L * D.w * Math.sin(D.th);
          V.x = D.ex * D.L * D.w * Math.cos(D.th);
          V.z = D.ez * D.L * D.w * Math.cos(D.th);
          D.t = 1.3;
          D.fall = 0;
          D.hg = { ...P };
        }
      } else {
        D.fall += dt;
        D.vy -= G * dt;
        D.hip += D.vy * dt;
        glide(dt);
        turn(rimYaw(D), dt, 4);
        const tDrop = 0.42;
        D.t = Math.min(LAY.land, 1.3 + (D.fall / tDrop) * 0.32);
        const L = sample('layup', D.t),
          lh = warpY(L.hip[1]) * root.scale;
        P = lerpPose(D.hg, L, ss(0.02, 0.3, D.fall));
        root.pos.y = Math.max(0, D.hip - warpY(P.hip[1]) * root.scale);
        if (D.hip <= lh + 0.01) {
          root.pos.y = 0;
          Sound.foot(1);
          squash(-3.2);
          g.jolt = Math.max(g.jolt || 0, 0.45);
          fx('land', { k: 1.2 });
          g.state = 'land';
          g.t = 0;
          tb = LAY.land;
          drive.air = false;
        }
      }
      D.air = g.state === 'dunk';
    }
    if (g.state === D.kind && !D.done) {
      if (D.got) {
        const p = uncanon(P.ball, 1);
        if (D.u < 1) p.y = Math.max(p.y, 0.3);
        hold(b, p, dt, 18 + D.gt * 420);
        if (D.gt < 0.16) {
          const c = canon(b, 1),
            H = onBall(c, [-0.35, 0.8, -0.4], [0, 0.1, 1], [-0.7, -0.4, -0.5]);
          P.hR = P.hR.map((x, i) => H[i] + (x - H[i]) * ss(0.05, 0.16, D.gt));
        }
      } else {
        const c = canon(b, 1),
          H = onBall([c[0], Math.max(0.45, c[1]), c[2]], [0, 1, -0.1], [0, -0.1, 1], [-0.7, -0.2, -0.8]);
        P.hR = P.hR.map((x, i) => x + (H[i] - x) * 0.85);
      }
      side = 1;
    }
    return P;
  }
  const rimYaw = (D) => Math.atan2(rimC.x - D.a.x * 0.3 - root.pos.x, rimC.z - D.a.z * 0.3 - root.pos.z);

  // once both feet leave the floor on a jumper, his hips follow a thrown object's path, whatever the blend is doing
  let fl = null;
  function arc(dt, t, C) {
    if (!C || t <= C.up || t >= C.down) {
      if (fl) {
        fl = null;
        root.pos.y = 0;
      }
      return;
    }
    const T = (C.down - C.up) / AIR,
      s = root.scale;
    if (!fl) fl = { y0: warpY(pose.hip[1]) * s, t: 0, y1: warpY(sample(clip(), C.down).hip[1]) * s };
    fl.t = Math.min(T, fl.t + dt);
    const y = fl.y0 + ((fl.y1 - fl.y0) * fl.t) / T + 0.5 * G * fl.t * (T - fl.t);
    root.pos.y = Math.max(0, y - warpY(pose.hip[1]) * s);
  }

  // ---------------------------------------------------------------- shoes grip: a foot that is down stays where it landed until it lifts
  const feet = { fL: null, fR: null };
  let shown = pose;
  function plant(dt, ok) {
    shown = { ...pose };
    for (const k of ['fL', 'fR']) {
      const f = pose[k],
        w = toWorld([f[0], 0, f[2]], new V3()),
        down = ok && f[1] < 0.118 && Math.abs(f[4]) < 0.42;
      let L = feet[k];
      if (down) {
        if (!L) L = feet[k] = { x: w.x, z: w.z, yaw: root.yaw + f[3], w: 0 };
        L.w = Math.min(1, L.w + dt / 0.05);
        const d = Math.hypot(w.x - L.x, w.z - L.z);
        if (d > 0.3) {
          const e = 1 - 0.3 / d;
          L.x += (w.x - L.x) * e;
          L.z += (w.z - L.z) * e;
        }
        if (d < 0.02 || speed() < 0.15) {
          const e = 1 - Math.exp(-dt * 5);
          L.x += (w.x - L.x) * e;
          L.z += (w.z - L.z) * e;
        }
      } else if (L) {
        L.w -= dt / 0.07;
        if (L.w <= 0) feet[k] = L = null;
      }
      if (L) {
        const l = toLocal(tmp.set(L.x + (w.x - L.x) * (1 - L.w), root.pos.y, L.z + (w.z - L.z) * (1 - L.w)));
        shown[k] = [...f];
        shown[k][0] = l.x;
        shown[k][2] = l.z;
        if (down) shown[k][3] = f[3] + wrap(L.yaw - root.yaw - f[3]) * L.w * 0.8;
      }
    }
  }
  g.put = (x, z) => {
    root.spin = root.flip = root.sq = sqv = 0;
    root.pos.y = 0;
    cele = 0;
    root.pos.set(x, 0, z);
    V.x = V.z = A.x = A.z = 0;
    root.yaw = face();
    feet.fL = feet.fR = null;
    const p = uncanon(spot(0)),
      b = B();
    Object.assign(b, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, live: true });
    shot = drive = mv = null;
    mood = null;
    dr.low = false;
    g.state = 'ready';
    g.t = 0;
    g.dist = Math.hypot(x - rimC.x, z);
    meet(b, true);
  };
  g.feet = feet;
  g.vel = V;
  g.acc = A;
  g.dr = dr;
  function blend(a, b, t) {
    const o = lerpPose(b, b, 0);
    for (const k in b)
      if (a[k]) {
        const p = lerpPose({ [k]: a[k] }, { [k]: b[k] }, t);
        o[k] = p[k];
      }
    if (!o.ball && a.ball) o.ball = a.ball;
    return o;
  }
  g.pose = (p) => {
    pose = p;
    apply(p);
  };
  g.drive = () => drive;
  return g;
}
