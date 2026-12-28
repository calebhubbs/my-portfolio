// Arcade effects: the ball's trail, streaks off the shoes, flames when he can't miss, sparks and dust when something gets hit.
import * as THREE from 'three';
import { U } from './light.js';
const V3 = THREE.Vector3,
  R = (a, b) => a + Math.random() * (b - a);
// colour comes out premultiplied, so one draw call can hold both glowing sparks (add) and solid paper or dust (cover)
const BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendEquation: THREE.AddEquation,
};

function trail(scene, n, life) {
  // a ribbon that always faces the camera
  const g = new THREE.BufferGeometry(),
    A = (k) => new THREE.BufferAttribute(new Float32Array(n * 2 * k), k).setUsage(THREE.DynamicDrawUsage),
    ix = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const at = { position: A(3), aD: A(3), aT: A(2) };
  for (const k in at) g.setAttribute(k, at[k]);
  g.setIndex(ix);
  for (let i = 0; i < n; i++) {
    at.aT.array[i * 4 + 1] = -1;
    at.aT.array[i * 4 + 3] = 1;
  }
  const un = {
    ...U,
    uW: { value: 0.1 },
    uA: { value: 0 },
    uC0: { value: new THREE.Color(1, 1, 1) },
    uC1: { value: new THREE.Color(0.41, 0.42, 0.3) },
    uGlow: { value: 0 },
  };
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      ...BLEND,
      side: THREE.DoubleSide,
      uniforms: un,
      vertexShader:
        'attribute vec3 aD; attribute vec2 aT; uniform float uW; varying vec2 vT; void main(){ vec3 V = normalize(cameraPosition - position), s = cross(aD, V); float l = length(s); vT = aT; vec3 p = position + (l > 1e-5 ? s / l : vec3(0., 1., 0.)) * aT.y * uW * (1. - aT.x * .85); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader:
        'uniform float uA, uGlow, uTime; uniform vec3 uC0, uC1; varying vec2 vT; void main(){ float e = 1. - vT.y * vT.y, t = 1. - vT.x; float n = uGlow > .5 ? .72 + .28 * sin(vT.x * 26. + uTime * 40. + vT.y * 5.) : 1.; float a = e * t * t * uA * n; gl_FragColor = vec4(mix(uC1, uC0, t * t) * a, a * mix(.55, .10, uGlow)); }',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 5;
  scene.add(m);
  const P = [];
  const d = new V3();
  return {
    un,
    clear() {
      P.length = 0;
    },
    step(dt, p, on) {
      if (p) {
        const l = P[0];
        if (l && l.distanceTo(p) > 2.2) P.length = 0;
        if (!l || !P.length || l.distanceTo(p) > 0.035) {
          const q = p.clone();
          q.age = 0;
          P.unshift(q);
          if (P.length > n) P.pop();
        } else l.copy(p);
      }
      for (const q of P) q.age += dt;
      while (P.length && P[P.length - 1].age > life) P.pop();
      un.uA.value += ((on ? 1 : 0) - un.uA.value) * (1 - Math.exp(-dt * (on ? 22 : 9)));
      m.visible = un.uA.value > 0.01 && P.length > 1;
      if (!m.visible) return;
      for (let i = 0; i < n; i++) {
        const k = Math.min(i, P.length - 1),
          a = P[k],
          b = P[Math.max(0, k - 1)],
          c = P[Math.min(P.length - 1, k + 1)];
        d.copy(b).sub(c);
        for (let j = 0; j < 2; j++) {
          at.position.array.set([a.x, a.y, a.z], (i * 2 + j) * 3);
          at.aD.array.set([d.x, d.y, d.z], (i * 2 + j) * 3);
          at.aT.array[(i * 2 + j) * 2] = Math.min(1, a.age / life);
        }
      }
      for (const k in at) at[k].needsUpdate = true;
    },
  };
}

export function makeFx(scene, { player, mobile, reduce, rim }) {
  // ---- particles
  const N = mobile ? 240 : 460,
    g = new THREE.BufferGeometry(),
    A = (k) => new THREE.BufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage),
    pos = A(3),
    col = A(4),
    dat = A(3);
  g.setAttribute('position', pos);
  g.setAttribute('aC', col);
  g.setAttribute('aD', dat);
  const pu = { uPx: { value: 1000 } },
    pts = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        ...BLEND,
        uniforms: pu,
        vertexShader:
          'attribute vec4 aC; attribute vec3 aD; uniform float uPx; varying vec4 vC; varying vec2 vD; void main(){ vC = aC; vD = aD.yz; vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = aC.a <= .001 ? 0. : clamp(aD.x * uPx * projectionMatrix[1][1] / -m.z, 1., 220.); }',
        fragmentShader:
          'varying vec4 vC; varying vec2 vD; void main(){ vec2 p = gl_PointCoord - .5; float a; if (vD.x < .5) { float r = length(p) * 2.; a = smoothstep(1., 0., r); a *= a; } else if (vD.x < 1.5) { float c = cos(vD.y), s = sin(vD.y); p = mat2(c, -s, s, c) * p; p.y /= .25 + .75 * abs(cos(vD.y * 2.3)); a = step(max(abs(p.x) * 1.5, abs(p.y)), .34); } else a = smoothstep(1., .1, length(p) * 2.) * .55; a *= vC.a; gl_FragColor = vec4(vC.rgb * a, vD.x < .5 ? a * .08 : a); }',
      }),
    );
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  scene.add(pts);
  const Q = Array.from({ length: N }, () => ({ t: 1, L: 0 }));
  let head = 0,
    live = 0;
  const add = (o) => {
    Q[head] = {
      t: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      g: 0,
      d: 0,
      k: 0,
      a: Math.random() * 6.3,
      w: 0,
      s1: null,
      c1: null,
      ...o,
    };
    head = (head + 1) % N;
    live = Math.max(live, o.L + 0.1);
  };
  const HOT = [6.13, 2.3, 1.61],
    EMBER = [0.41, 0.78, 0.61],
    PAPER = [
      [0.78, 0.51, 0.31],
      [0.04, 0.1, 0.09],
      [0.92, 0.95, 0.98],
      [0.02, 0.04, 0.1],
    ];
  const sparks = (p, n, sp, c = HOT) => {
    for (let i = 0; i < n; i++) {
      const a = R(0, 6.283),
        e = R(-0.5, 1),
        v = R(0.35, 1) * sp;
      add({
        x: p.x + Math.cos(a) * 0.2,
        y: p.y,
        z: p.z + Math.sin(a) * 0.2,
        vx: Math.cos(a) * v,
        vy: e * v * 0.9,
        vz: Math.sin(a) * v,
        g: 7,
        d: 1.6,
        L: R(0.25, 0.65),
        s: R(0.05, 0.13),
        s1: 0.01,
        c,
        c1: EMBER,
      });
    }
  };
  const dust = (p, k) => {
    for (let i = 0; i < 14 * k; i++) {
      const a = R(0, 6.283),
        v = R(0.8, 2.6) * k;
      add({
        x: p.x + Math.cos(a) * 0.2,
        y: 0.04,
        z: p.z + Math.sin(a) * 0.2,
        vx: Math.cos(a) * v,
        vy: R(0.1, 0.7) * k,
        vz: Math.sin(a) * v,
        d: 5,
        L: R(0.3, 0.6),
        s: R(0.1, 0.2),
        s1: R(0.3, 0.5),
        k: 2,
        al: 0.34,
        c: [0.92, 0.84, 0.74],
      });
    }
  };
  const confetti = (p, n) => {
    for (let i = 0; i < n; i++) {
      const a = R(0, 6.283),
        v = R(0.6, 3.4);
      add({
        x: p.x,
        y: p.y,
        z: p.z,
        vx: Math.cos(a) * v,
        vy: R(1.5, 5),
        vz: Math.sin(a) * v,
        g: 5.4,
        d: 1.7,
        L: R(1.4, 2.6),
        s: R(0.07, 0.12),
        k: 1,
        w: R(-9, 9),
        c: PAPER[i % 4],
      });
    }
  };
  const flame = (p, k, v = { x: 0, z: 0 }) =>
    add({
      x: p.x + R(-0.07, 0.07) * k,
      y: p.y + R(-0.05, 0.09) * k,
      z: p.z + R(-0.07, 0.07) * k,
      vx: v.x * 0.25 + R(-0.3, 0.3),
      vy: R(0.7, 1.9),
      vz: v.z * 0.25 + R(-0.3, 0.3),
      g: -1.5,
      d: 2,
      L: R(0.18, 0.42),
      s: R(0.16, 0.3) * k,
      s1: 0.03,
      c: [4.29, 1.73, 1.16],
      c1: [0.12, 0.44, 0.37],
      al: 0.8,
    });
  // ---- shock ring: on the floor when he lands, round the rim when he throws one down
  const ringM = () => {
      const un = { k: { value: 1 }, c: { value: new THREE.Color(3.27, 1.57, 1.11) } },
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          new THREE.ShaderMaterial({
            ...BLEND,
            side: THREE.DoubleSide,
            uniforms: un,
            vertexShader:
              'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader:
              'uniform float k; uniform vec3 c; varying vec2 v; void main(){ float r = length(v), w = .15 * (1. - k) + .015, e = mix(.15, .92, 1. - pow(1. - k, 2.6)); float a = smoothstep(w, 0., abs(r - e)) * (1. - k) * step(r, 1.); gl_FragColor = vec4(c * a, a * .15); }',
          }),
        );
      m.visible = false;
      m.renderOrder = 5;
      scene.add(m);
      return {
        m,
        un,
        t: 1,
        L: 1,
        go(p, s, L, c, flat) {
          m.position.copy(p);
          m.scale.setScalar(s);
          m.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
          un.c.value.setRGB(...c);
          this.t = 0;
          this.L = L;
        },
        step(dt) {
          this.t += dt;
          m.visible = this.t < this.L;
          un.k.value = Math.min(1, this.t / this.L);
        },
      };
    },
    floor = ringM(),
    burst = ringM();
  // ---- ribbons
  const tb = trail(scene, mobile ? 12 : 18, 0.17),
    tf = [trail(scene, 14, 0.12), trail(scene, 14, 0.12)];
  for (const t of tf) {
    t.un.uW.value = 0.055;
    t.un.uC0.value.setRGB(5.73, 1.15, 1.05);
    t.un.uC1.value.setRGB(0.41, 0.58, 0.39);
  }
  const bp = new V3(),
    fp = new V3(),
    pp = new V3();
  let fAcc = 0;
  const on = {
    slam({ fire }) {
      sparks(rim, fire ? 70 : 40, fire ? 6.5 : 5);
      burst.go(rim, fire ? 1.5 : 1.0, 0.28, [3.07, 1.25, 0.89]);
      if (fire) for (let i = 0; i < 26; i++) flame(rim, 1.8);
    },
    land({ k }) {
      pp.set(player.root.pos.x, 0.015, player.root.pos.z);
      dust(pp, k);
      if (k > 1) floor.go(pp, 1.5, 0.42, [3.68, 0.73, 0.69], true);
    },
    up({ dunk }) {
      pp.set(player.root.pos.x, 0, player.root.pos.z);
      dust(pp, dunk ? 1 : 0.5);
      if (dunk) floor.go(pp.setY(0.015), 1.2, 0.32, [2.45, 0.89, 0.67], true);
    },
    cut() {
      pp.set(player.root.pos.x, 0, player.root.pos.z);
      dust(pp, 0.45);
    },
    shot() {
      tb.clear();
    },
    score({ dunk, fire, lit, clean }) {
      const p = pp.copy(rim);
      p.y -= 0.45;
      if (!dunk) sparks(p, fire ? 26 : clean ? 12 : 7, 2.6, fire ? HOT : [6.13, 1.25, 1.11]);
      if (lit) {
        sparks(rim, 50, 6);
        burst.go(rim, 1.5, 0.42, [3.27, 1.57, 1.11]);
      }
      if (!reduce && (lit || (dunk && fire))) confetti(p.set(rim.x + 0.8, rim.y + 1, 0), lit ? 90 : 46);
    },
    load() {},
    out() {},
  };
  function step(dt, game, active) {
    const b = game.balls[0],
      fire = game.fire;
    bp.set(b.x, b.y, b.z);
    const s = game.state,
      thrown = !b.held && (s === 'fly' || (b.age < 1.6 && b.y > 1.1 && s !== 'ready' && s !== 'cross')),
      dunk = s === 'dunk' && b.held && b.y > 1.3,
      spd = Math.hypot(b.vx, b.vy, b.vz);
    tb.un.uW.value = fire ? 0.145 : 0.045;
    tb.un.uGlow.value = fire ? 1 : 0;
    tb.un.uC0.value.setRGB(...(fire ? [6.95, 2.09, 1.55] : [1.5, 0.72, 0.24]));
    tb.un.uC1.value.setRGB(...(fire ? [0.33, 0.99, 0.72] : [0.9, 0.22, 0.07]));
    tb.step(dt, b.live ? bp : null, active && b.live && fire && (thrown || dunk || spd > 3.5));
    ['footL', 'footR'].forEach((n, i) => {
      fp.copy(player.J[n]).applyMatrix4(player.uB.value[player.BI[n]]);
      fp.y = Math.max(0.05, fp.y - 0.02);
      const v = Math.hypot(game.vel.x, game.vel.z);
      if (fire) {
        tf[i].un.uC0.value.setRGB(6.13, 1.88, 1.39);
        tf[i].un.uC1.value.setRGB(0.25, 0.84, 0.61);
      } else {
        tf[i].un.uC0.value.setRGB(4.91, 0.99, 0.89);
        tf[i].un.uC1.value.setRGB(0.33, 0.52, 0.37);
      }
      tf[i].step(
        dt,
        fp,
        active && ((game.turbo && v > 4.6) || (s === 'dunk' && game.drive()?.air && !game.drive()?.done)),
      );
      if (fire && active && v > 5 && Math.random() < dt * 34) flame(fp, 0.8, game.vel);
    });
    if (fire && active && b.live) {
      fAcc += dt * (mobile ? 46 : 80);
      while (fAcc > 1) {
        fAcc--;
        flame(bp, 1, { x: b.vx, z: b.vz });
      }
    }
    floor.step(dt);
    burst.step(dt);
    live -= dt;
    pts.visible = live > 0;
    if (!pts.visible) return;
    for (let i = 0; i < N; i++) {
      const q = Q[i];
      if (q.t >= q.L) {
        col.array[i * 4 + 3] = 0;
        continue;
      }
      q.t += dt;
      const e = Math.exp(-q.d * dt);
      q.vx *= e;
      q.vz *= e;
      q.vy = q.vy * e - q.g * dt;
      q.x += q.vx * dt;
      q.y = Math.max(0.02, q.y + q.vy * dt);
      q.z += q.vz * dt;
      q.a += q.w * dt;
      const u = Math.min(1, q.t / q.L),
        c1 = q.c1 || q.c;
      pos.array[i * 3] = q.x;
      pos.array[i * 3 + 1] = q.y;
      pos.array[i * 3 + 2] = q.z;
      for (let j = 0; j < 3; j++) col.array[i * 4 + j] = q.c[j] + (c1[j] - q.c[j]) * u;
      col.array[i * 4 + 3] = (q.al ?? 1) * (q.k === 1 ? Math.min(1, (1 - u) * 5) : 1 - u * u);
      dat.array[i * 3] = q.s1 === null ? q.s : q.s + (q.s1 - q.s) * u;
      dat.array[i * 3 + 1] = q.k;
      dat.array[i * 3 + 2] = q.a;
    }
    pos.needsUpdate = col.needsUpdate = dat.needsUpdate = true;
  }
  return {
    on: (k, d = {}) => on[k]?.(d),
    step,
    confetti,
    size(h) {
      pu.uPx.value = h / 2;
    },
  };
}
