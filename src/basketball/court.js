// The hardwood, its reflections and shadows, the two hoops, the nets, and the scorer's table.
import * as THREE from 'three';
import { U, LIGHT, Builder, solidMat, lin, REFLECT } from './light.js';
import * as PH from './physics.mjs';
import { NAVY, WHITE, STREAM, ribbons } from './palette.js';

export const HX = 12.73,
  RIM_Y = 3.048,
  RIM_R = 0.2286,
  BOARD_X = 13.106,
  FT_X = 8.53;

function courtTexture(mobile) {
  const W = 34,
    H = 20.4,
    S = mobile ? 90 : 120,
    c = document.createElement('canvas');
  c.width = W * S;
  c.height = H * S;
  const g = c.getContext('2d');
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  g.scale(S, S);
  g.translate(W / 2, H / 2); // metres, origin at centre court; +y on canvas is +z in the arena
  g.fillStyle = '#c89c68';
  g.fillRect(-W / 2, -H / 2, W, H);
  const pw = 0.068;
  for (let y = -H / 2; y < H / 2; y += pw)
    for (let x = -W / 2 - r() * 1.6; x < W / 2; ) {
      const l = 0.8 + r() * 1.6,
        t = r();
      g.fillStyle = `hsl(${30 + t * 4} ${44 + r() * 14}% ${57 + r() * 13}%)`;
      g.fillRect(x, y, l - 0.004, pw - 0.0035);
      if (r() < 0.5) {
        g.fillStyle = `rgba(92,52,22,${0.03 + r() * 0.06})`;
        for (let k = 0; k < 3; k++) g.fillRect(x, y + r() * pw, l, 0.004);
      }
      x += l;
    }
  // Caleb's court: bare maple, a navy stream with mint and teal currents running corner to corner, navy keys and apron. The lines are drawn in the shader so they stay sharp.
  g.save();
  g.beginPath();
  g.rect(-14.325, -7.62, 28.65, 15.24);
  g.clip();
  ribbons(g, STREAM);
  g.restore();
  g.fillStyle = NAVY;
  for (const s of [-1, 1]) g.fillRect(s > 0 ? 8.53 : -14.325, -2.44, 5.795, 4.88);
  g.beginPath();
  g.rect(-W / 2, -H / 2, W, H);
  g.rect(-14.325, -7.62, 28.65, 15.24);
  g.fill('evenodd');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  return { t, W, H };
}

export function buildCourt(scene, { mobile, mirror, shadow }) {
  const { t, W, H } = courtTexture(mobile);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      map: { value: t },
      uMir: { value: mirror.texture },
      uMirM: { value: new THREE.Matrix4() },
      uSh: { value: shadow.texture },
      uShM: { value: new THREE.Vector4() },
    },
    vertexShader:
      'uniform mat4 uMirM; varying vec2 vU; varying vec3 vP; varying vec4 vM; void main(){ vU = uv; vP = (modelMatrix * vec4(position, 1.)).xyz; vM = uMirM * vec4(vP, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader:
      LIGHT +
      /* glsl */ `uniform sampler2D map, uMir, uSh; uniform vec4 uShM; varying vec2 vU; varying vec3 vP; varying vec4 vM;
    float ln(float d, float w, float aa){ return smoothstep(w + aa, w - aa, abs(d)); }
    float marks(vec2 p, float aa, float w){ float x = abs(p.x), z = abs(p.y), k = 0.; vec2 r = vec2(x - 12.73, z); if (x > 14.36 || z > 7.655) return 0.;
      k = max(k, ln(max(x - 14.325, z - 7.62), w, aa)); k = max(k, ln(x, w, aa) * step(1.83, length(p))); k = max(k, ln(max(8.53 - x, z - 2.44), w, aa)); float lr = length(r);
      k = max(k, x > 10.01 ? ln(z - 6.71, w, aa) : ln(lr - 7.24, w, aa)); k = max(k, x < 12.73 ? ln(lr - 1.22, w, aa) : x < 13.1 ? ln(z - 1.22, w, aa) : 0.);
      vec2 f = vec2(x - 8.53, z); float fr = ln(length(f) - 1.83, w, aa); k = max(k, f.x < 0. ? fr : fr * step(.5, fract(atan(f.y, f.x) * 2.55 + .25))); k = max(k, ln(length(p) - 1.83, w, aa)); k = max(k, ln(x - 5.79, w, aa) * step(6.71, z)); if (z > 2.44 && z < 2.44 + .20) { float d = 14.325 - x; for (int i = 0; i < 4; i++) { float q = i == 0 ? 2.13 : i == 1 ? 2.44 : i == 2 ? 3.35 : 4.27; k = max(k, ln(d - q, w, aa)); } } return k; }
    void main(){ vec3 V = normalize(cameraPosition - vP); vec3 alb = texture2D(map, vU).rgb; float fx = length(fwidth(vP.xz));
      { // boards up close: seams, end joints and grain that the big texture can't hold
        float pz = vP.z / .0571, row = floor(pz), off = hash2(vec2(row, 3.)) * 1.9, px = (vP.x + off) / 1.35, id = hash2(vec2(row, floor(px))); float n1 = clamp(1.2 - fx * 26., 0., 1.), n2 = clamp(1.2 - fx * 170., 0., 1.);
        float seam = smoothstep(.030, .0, min(fract(pz), 1. - fract(pz))) + smoothstep(.0016, .0, min(fract(px), 1. - fract(px))); float gr = noise2(vec2(vP.x * 5. + id * 40., vP.z * 230.)) * .6 + noise2(vec2(vP.x * 16. + id * 90., vP.z * 620.)) * .4; float ring = sin((vP.z * 90. + noise2(vec2(vP.x * 1.6 + id * 30., id * 9.)) * 7.)) * .5 + .5;
        float wood = smoothstep(.10, .26, alb.r - alb.b); alb *= 1. + (id - .5) * .13 * wood; alb *= 1. - seam * mix(.16, .34, wood) * n1; alb *= 1. + ((gr - .5) * .26 * n2 + (ring - .5) * .07 * n1) * (wood * .85 + .15); }
      float la = max(fx * .75, .0015); alb = mix(alb, vec3(0.0210, 0.0287, 0.0489), marks(vP.xz, la, .0254 + .011) * .85); alb = mix(alb, vec3(.86, .90, .93), marks(vP.xz, la, .0254) * .96);
      vec2 s = (vP.xz - uShM.xy) / uShM.zw * .5 + .5; float sh = 0.; vec2 px = vec2(.0016, .0026);
      if (s.x > .0 && s.x < 1. && s.y > .0 && s.y < 1.) { for (int i = 0; i < 8; i++) { float a = float(i) * 2.4; sh += dot(texture2D(uSh, s + vec2(cos(a), sin(a)) * px * sqrt(float(i) + .3)), vec4(.43, .16, .14, .27)); } sh /= 8.; }
      float edge = keyMask(vP); float pool = .86 + .14 * smoothstep(15., 3., length(vP.xz * vec2(.8, 1.3)));
      float scuff = .94 + .10 * noise2(vP.xz * vec2(.9, 1.7)) * noise2(vP.xz * 5.); vec3 c = alb * scuff * KEYC * uKey * edge * pool * 1.12 * (1. - sh * .74) + alb * (uHouse * .10 + uScreen * .05 + uFlash * .6);
      // lacquer: blurred mirror of the jumbotron, rigs and players, wobbling with the planks
      float plank = hash2(vec2(floor(vP.z / .068), floor(vP.x / 1.3))) - .5; vec2 m = vM.xy / vM.w; vec2 w = vec2(plank * .0035, plank * .010);
      vec3 r = vec3(0.); float tw = 0.; for (int i = 0; i < 9; i++) { float o = float(i) - 4.; float k = exp(-o * o * .10); r += min(texture2D(uMir, m + w + vec2(o * .0008 * mod(float(i), 3.), o * .0052)).rgb, vec3(5.)) * k; tw += k; } r /= tw;
      float fr = .045 + .955 * pow(1. - max(V.y, 0.), 4.2); c += r * (fr * 1.45 + .022) * (.8 + .4 * hash2(vec2(floor(vP.z / .068), floor(vP.x / 1.3))));
      gl_FragColor = vec4(haze(c, vP, cameraPosition), 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), mat);
  m.position.y = 0.002;
  scene.add(m);
  return { mesh: m, mat };
}

// ---------------------------------------------------------------- hoops
function netMesh(live) {
  // drawn straight from the simulated cords
  const seg = PH.net.seg,
    src = live ? PH.net.p : Float64Array.from(PH.net.p),
    V = seg.length * 4,
    g = new THREE.BufferGeometry(),
    a = new Float32Array(V * 3),
    b = new Float32Array(V * 3),
    s = new Float32Array(V),
    ix = [];
  g.setAttribute('position', new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aB', new THREE.BufferAttribute(b, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  seg.forEach((q, i) => {
    const v = i * 4;
    s.set([-1, 1, -1, 1], v);
    ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
  });
  g.setIndex(ix);
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.DoubleSide,
    vertexShader:
      'attribute vec3 aB; attribute float aS; varying float vS; varying vec3 vP; void main(){ vec3 A = (modelMatrix * vec4(position, 1.)).xyz, B = (modelMatrix * vec4(aB, 1.)).xyz; vec3 V = cameraPosition - A; vec3 x = normalize(cross(B - A, V)); float w = max(.0042, length(V) * .00055); A += x * aS * w * (gl_VertexID % 4 < 2 ? 1. : -1.); vS = aS; vP = A; gl_Position = projectionMatrix * viewMatrix * vec4(A, 1.); }',
    fragmentShader:
      LIGHT +
      'varying float vS; varying vec3 vP; void main(){ gl_FragColor = vec4(haze(vec3(.92, .89, .83) * (.62 + .42 * sqrt(max(1. - vS * vS, 0.))) * uKey * 1.05 + .02, vP, cameraPosition), 1.); }',
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  let was = 1;
  const write = () => {
    seg.forEach(([p, q], i) => {
      for (let v = 0; v < 4; v++) {
        const A = v < 2 ? p : q,
          B = v < 2 ? q : p;
        for (let k = 0; k < 3; k++) {
          a[(i * 4 + v) * 3 + k] = src[A * 3 + k];
          b[(i * 4 + v) * 3 + k] = src[B * 3 + k];
        }
      }
    });
    g.attributes.position.needsUpdate = g.attributes.aB.needsUpdate = true;
  };
  write();
  return {
    mesh,
    sync() {
      if (PH.net.busy <= 0 && was <= 0) return;
      was = PH.net.busy;
      write();
    },
  };
}

export function buildHoop(scene, s) {
  // s = +1 right basket, -1 left basket
  const G = new THREE.Group(),
    b = new Builder(),
    pad = lin(NAVY),
    steel = lin('#3c4350'),
    white = lin(WHITE),
    X = (v) => s * v;
  // base, arm, padding
  const rb = (cx, cy, cz, sx, sy, sz, col, gl) => b.box(X(cx), cy, cz, sx, sy, sz, col, gl);
  rb(16.6, 0.32, 0, 1.9, 0.56, 1.25, steel, 0.3);
  rb(15.52, 0.95, 0, 0.28, 1.75, 1.0, pad, 0.25);
  rb(16.5, 0.74, 0, 1.7, 0.3, 1.0, pad, 0.2);
  b.beam([X(16.5), 0.7, 0.22], [X(14.35), 3.42, 0.16], 0.17, steel, 0.4);
  b.beam([X(16.5), 0.7, -0.22], [X(14.35), 3.42, -0.16], 0.17, steel, 0.4);
  b.beam([X(14.35), 3.42, 0], [X(13.2), 3.42, 0], 0.2, steel, 0.4);
  b.beam([X(15.4), 2.05, 0], [X(13.6), 3.36, 0], 0.1, steel, 0.4);
  // glass frame, edge padding, target square
  const bx = BOARD_X + 0.02,
    w = 0.915,
    y0 = 2.896,
    y1 = 3.963;
  for (const z of [-w, w]) rb(bx, (y0 + y1) / 2, z, 0.05, y1 - y0 + 0.05, 0.05, white, 0.3);
  for (const y of [y0, y1]) rb(bx, y, 0, 0.05, 0.05, w * 2, white, 0.3);
  rb(bx, y0 - 0.03, 0, 0.09, 0.07, w * 2 + 0.1, pad, 0.2);
  for (const z of [-w - 0.03, w + 0.03]) rb(bx, y0 + 0.16, z, 0.09, 0.38, 0.06, pad, 0.2);
  for (const z of [-0.305, 0.305]) rb(bx - 0.012, 3.28, z, 0.02, 0.457, 0.05, white, 0.3);
  for (const y of [3.075, 3.51]) rb(bx - 0.012, y, 0, 0.02, 0.05, 0.66, white, 0.3);
  rb(13.038, RIM_Y - 0.01, 0, 0.136, 0.028, 0.2, lin('#d8481c'), 0.5);
  rb(13.076, RIM_Y - 0.065, 0, 0.06, 0.13, 0.2, lin('#d8481c'), 0.5);
  rb(12.98, RIM_Y - 0.005, 0.09, 0.1, 0.016, 0.02, lin('#d8481c'), 0.5);
  // shot clock box
  const solid = b.mesh(solidMat());
  solid.layers.enable(REFLECT);
  G.add(solid);
  const rim = new Builder()
    .geo(
      new THREE.TorusGeometry(PH.HOOP.r, PH.HOOP.rod, 10, 48).rotateX(Math.PI / 2).translate(X(HX), RIM_Y, 0),
      lin('#ff5a1f'),
      0.55,
    )
    .mesh(solidMat());
  rim.layers.enable(REFLECT);
  G.add(rim);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 2, y1 - y0)
      .rotateY((-s * Math.PI) / 2)
      .translate(X(BOARD_X + 0.012), (y0 + y1) / 2, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { ...U, uRed: { value: 0 } },
      vertexShader:
        'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
      fragmentShader:
        LIGHT +
        'uniform float uRed; varying vec2 vU; varying vec3 vP; void main(){ vec3 V = normalize(cameraPosition - vP); float fr = pow(1. - abs(V.x), 3.); vec2 e = min(vU, 1. - vU) * vec2(1.83, 1.07); float ed = smoothstep(.07, .02, min(e.x, e.y)); float streak = smoothstep(.10, .0, abs(vU.x + vU.y * .35 - .82)) * .05 + smoothstep(.03, .0, abs(vU.x + vU.y * .35 - .98)) * .05; vec3 c = vec3(.62, .70, .78) * (.05 + fr * .30 + streak) * uKey + vec3(1., .06, .04) * ed * uRed * 2.4; gl_FragColor = vec4(c, .10 + fr * .22 + ed * uRed); }',
    }),
  );
  G.add(glass);
  // functional shot clock
  const net = netMesh(s < 0);
  net.mesh.position.set(X(HX), RIM_Y, 0);
  G.add(net.mesh);
  scene.add(G);
  // the ring tips about its hinge; a dunk also leaves the whole stand swaying for a second
  const hx = s < 0 ? PH.HOOP.hinge : -PH.HOOP.hinge;
  let sway = 0,
    sv = 0;
  return {
    group: G,
    net,
    glass,
    solid,
    rim,
    flex(th) {
      rim.position.set(hx, RIM_Y, 0);
      rim.rotation.z = -s * -th;
      rim.position.x -= hx * Math.cos(th) - RIM_Y * Math.sin(rim.rotation.z);
      rim.position.y -= RIM_Y * Math.cos(th) + hx * Math.sin(rim.rotation.z);
    },
    shake(k) {
      sv += 0.16 * k;
    },
    tick(dt) {
      sv += (-sway * 330 - sv * 2.6) * dt;
      sway += sv * dt;
      G.rotation.z = Math.abs(sway) > 1e-5 ? sway * 0.35 : 0;
    },
  };
}
