// Frame pipeline: HDR scene -> contact shadows from depth -> depth of field -> bloom -> filmic tone curve, grain, vignette.
import * as THREE from 'three';
const VS =
  'varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export function makePost(renderer, samples, mobile) {
  const tri = new THREE.BufferGeometry();
  tri.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
  );
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    sc = new THREE.Scene(),
    quad = new THREE.Mesh(tri, null);
  quad.frustumCulled = false;
  sc.add(quad);
  const mk = (fs, un) =>
      new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: fs,
        uniforms: un,
        depthTest: false,
        depthWrite: false,
      }),
    v = (x) => ({ value: x });
  const opt = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  };
  const main = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: true, samples });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  main.depthTexture.minFilter = main.depthTexture.magFilter = THREE.NearestFilter;
  const N = 6,
    dn = [],
    up = [];
  for (let i = 0; i < N; i++) {
    dn.push(new THREE.WebGLRenderTarget(4, 4, opt));
    up.push(new THREE.WebGLRenderTarget(4, 4, opt));
  }
  const ao = [0, 1].map(
      () =>
        new THREE.WebGLRenderTarget(4, 4, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          depthBuffer: false,
        }),
    ),
    bl = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, opt));
  const DEPTH =
    'uniform sampler2D dt; uniform vec4 pr; float lz(vec2 p){ float z = texture2D(dt, p).r * 2. - 1.; return 2. * pr.x * pr.y / (pr.y + pr.x - z * (pr.y - pr.x)); } vec3 vp(vec2 p){ float z = lz(p); return vec3((p * 2. - 1.) * pr.zw * z, -z); }\n';
  const pr = v(new THREE.Vector4(0.08, 160, 1, 1)),
    dt = v(main.depthTexture);
  const S = mobile ? 7 : 12;
  const aom = mk(
    DEPTH +
      `uniform vec2 px; uniform float time; varying vec2 u; float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main(){ vec3 P = vp(u); if (P.z < -90.) { gl_FragColor = vec4(1.); return; } vec3 a = vp(u + vec2(px.x, 0.)) - P, a2 = P - vp(u - vec2(px.x, 0.)), b = vp(u + vec2(0., px.y)) - P, b2 = P - vp(u - vec2(0., px.y)); if (abs(a2.z) < abs(a.z)) a = a2; if (abs(b2.z) < abs(b.z)) b = b2; vec3 n = normalize(cross(a, b));
      float R = clamp(-P.z * .05, .16, .85), rs = clamp(R / (-P.z * pr.w) * .5, px.y * 3., .12), o = 0., r0 = h(gl_FragCoord.xy) * 6.2832;
      for (int i = 0; i < ${S}; i++) { float k = (float(i) + .5) / ${S}.; float t = r0 + float(i) * 2.39996; vec2 q = u + vec2(cos(t) * pr.w / pr.z, sin(t)) * rs * sqrt(k); vec3 d = vp(q) - P; float l = dot(d, d); o += max(dot(d, n) - .012 - .0016 * -P.z, 0.) / (l + .012) * smoothstep(R * R * 1.6, R * R * .2, l); }
      gl_FragColor = vec4(vec3(clamp(1. - o * R * 2.1 / ${S}. * 2.2, 0., 1.)), 1.); }`,
    { dt, pr, px: v(new THREE.Vector2()), time: v(0) },
  );
  const aob = mk(
    DEPTH +
      `uniform sampler2D t; uniform vec2 px; varying vec2 u; void main(){ float z = lz(u), s = 0., w = 0.; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 q = u + vec2(x, y) * px; float k = exp(-abs(lz(q) - z) * 7. / (1. + z * .12)); s += texture2D(t, q).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.); }`,
    { dt, pr, t: v(null), px: v(new THREE.Vector2()) },
  );
  // two gather passes give a round, lens-like blur; the circle of confusion rides in alpha
  const COC =
    'uniform vec3 dof; float coc(float z){ float c = z < dof.x ? (dof.x - z) / z * dof.y : (z - dof.x) / z * dof.z; return clamp(c, 0., 1.); }\n';
  const blm = mk(
    DEPTH +
      COC +
      `uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 u; void main(){ float z = lz(u), c0 = coc(z); vec3 s = vec3(0.); float w = 0.; float n0 = first > .5 ? 0. : .9; for (int i = 0; i < 13; i++) { float k = float(i), an = k * 2.39996 + n0, r = sqrt((k + .3) / 13.) * (first > .5 ? 1. : .62); vec2 q = u + vec2(cos(an), sin(an)) * r * px * c0; vec3 c = min(texture2D(t, q).rgb, vec3(9.)); float g = 1. + max(c.r, max(c.g, c.b)) * .5; s += c * g; w += g; } gl_FragColor = vec4(s / w, 1.); }`,
    { dt, pr, dof: v(new THREE.Vector3(20, 0, 0)), t: v(null), px: v(new THREE.Vector2()), first: v(1) },
  );
  const down = mk(
    `uniform sampler2D t; uniform vec2 p; uniform float first; varying vec2 u; vec3 s(vec2 o){ return min(texture2D(t, u + o * p).rgb, vec3(14.)); }
    void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1,-1)) + s(vec2(1,-1)) + s(vec2(-1,1)) + s(vec2(1,1))) * .125 + (s(vec2(-2,0)) + s(vec2(2,0)) + s(vec2(0,2)) + s(vec2(0,-2))) * .0625;
      if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.8, l) * .9 + .03; } gl_FragColor = vec4(c, 1.); }`,
    { t: v(null), p: v(new THREE.Vector2()), first: v(0) },
  );
  const upm = mk(
    `uniform sampler2D t, b; uniform vec2 p; varying vec2 u; void main(){ vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(t, u + vec2(x, y) * p).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * .92 + texture2D(b, u).rgb, 1.); }`,
    { t: v(null), b: v(null), p: v(new THREE.Vector2()) },
  );
  const fin = mk(
    DEPTH +
      COC +
      `uniform sampler2D t, b, ta, tb; uniform float time, expo, asp, fx, clean; varying vec2 u;
    float h(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    // AgX (Troy Sobotka), minimal fit: highlights roll off to white the way film does, colours stay believable
    vec3 agx(vec3 c){ const mat3 A = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
      const mat3 B = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
      c = clamp((log2(max(A * c, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
      float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(1.30)); l = dot(c, vec3(.2126, .7152, .0722)); c = l + (c - l) * 1.34; return pow(max(B * c, 0.), vec3(2.2)); }
    void main(){ vec2 d = u - .5; float r = dot(d * vec2(min(asp, 1.6) * .8, 1.), d * vec2(min(asp, 1.6) * .8, 1.)); vec2 ca = d * r * .0035 * (1. - clean);
      vec3 c = vec3(texture2D(t, u + ca).r, texture2D(t, u).g, texture2D(t, u - ca).b);
      if (fx > .5) { float k = smoothstep(.10, .55, coc(lz(u))); c = mix(c, texture2D(tb, u).rgb, k); float o = texture2D(ta, u).r; float lum = max(c.r, max(c.g, c.b)); c *= mix(1., mix(o, 1., .12), smoothstep(1.6, .5, lum)) ; }
      c += texture2D(b, u).rgb * .125 * (1. - clean * .80); c *= 1. - smoothstep(.12, .95, r) * .72 * (1. - clean * .62); c *= mix(vec3(1.), vec3(.955, 1., 1.085), clean); c *= expo;
      c = agx(c * 1.8); { float q = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(q), c, 1. + clean * .10), 0.); } float l = dot(c, vec3(.3, .59, .11)); c += vec3(.002, .005, .010) * (1. - l);
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (h(u * 911. + fract(time) * 7.) - .5) * .030 * (1. - clean * .9) * (1.15 - l); gl_FragColor = vec4(c, 1.); }`,
    {
      dt,
      pr,
      dof: blm.uniforms.dof,
      t: v(null),
      b: v(null),
      ta: v(ao[1].texture),
      tb: v(bl[1].texture),
      time: v(0),
      expo: v(1),
      asp: v(1.6),
      fx: v(1),
      clean: v(0),
    },
  );
  const pass = (m, rt) => {
    quad.material = m;
    renderer.setRenderTarget(rt);
    renderer.render(sc, cam);
  };
  return {
    dispose() {
      for (const item of [main, tri, fin, down, upm, aom, aob, blm, ...ao, ...bl, ...up, ...dn])
        item.dispose();
    },
    main,
    fin,
    dof: blm.uniforms.dof.value,
    fx: true,
    size(w, h) {
      main.setSize(w, h);
      let a = w >> 1,
        b = h >> 1;
      for (const t of [...ao, ...bl]) t.setSize(a, b);
      for (let i = 0; i < N; i++) {
        a = Math.max(2, a);
        b = Math.max(2, b);
        dn[i].setSize(a, b);
        up[i].setSize(a, b);
        a >>= 1;
        b >>= 1;
      }
      fin.uniforms.asp.value = w / h;
    },
    finish(time, c) {
      const k = Math.tan((c.fov * Math.PI) / 360);
      pr.value.set(c.near, c.far, k * c.aspect, k);
      fin.uniforms.fx.value = this.fx ? 1 : 0;
      if (this.fx) {
        const hw = ao[0].width,
          hh = ao[0].height;
        aom.uniforms.px.value.set(1 / hw, 1 / hh);
        pass(aom, ao[0]);
        aob.uniforms.t.value = ao[0].texture;
        aob.uniforms.px.value.set(1 / hw, 1 / hh);
        pass(aob, ao[1]);
        const R = hh * 0.0125;
        blm.uniforms.px.value.set(R / hw, R / hh);
        blm.uniforms.t.value = main.texture;
        blm.uniforms.first.value = 1;
        pass(blm, bl[0]);
        blm.uniforms.t.value = bl[0].texture;
        blm.uniforms.first.value = 0;
        pass(blm, bl[1]);
      }
      let src = main;
      for (let i = 0; i < N; i++) {
        down.uniforms.t.value = src.texture;
        down.uniforms.p.value.set(1 / src.width, 1 / src.height);
        down.uniforms.first.value = i ? 0 : 1;
        pass(down, dn[i]);
        src = dn[i];
      }
      for (let i = N - 2; i >= 0; i--) {
        upm.uniforms.t.value = src.texture;
        upm.uniforms.b.value = dn[i].texture;
        upm.uniforms.p.value.set(1 / src.width, 1 / src.height);
        pass(upm, up[i]);
        src = up[i];
      }
      fin.uniforms.t.value = main.texture;
      fin.uniforms.b.value = src.texture;
      fin.uniforms.time.value = time % 10;
      pass(fin, null);
    },
  };
}
