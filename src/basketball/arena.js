import * as THREE from 'three';
import { U, LIGHT, REFLECT, Builder, solidMat, lin } from './light.js';
import { buildBowl } from './bowl.js';
import { buildCourt, buildHoop, HX, RIM_Y } from './court.js';
import { makePlayer } from './player.js';
import { makePost } from './post.js';
import { makeFx } from './fx.js';

import { broadcast } from './camera.js';
const V3 = THREE.Vector3;
export function createArena(canvas, mobile, reduce, renderer, offlineCapture = false) {
  // Software WebGL can stall input behind the GPU command queue. Start at the
  // lower detail level there, and keep full detail on hardware renderers.
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    !offlineCapture &&
    info &&
    /SwiftShader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  mobile ||= software;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = true;
  renderer.setClearColor(0x04070d, 1);
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(50, 1, 0.08, 160),
    mcam = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
  mcam.layers.set(REFLECT);
  const rt = (w, h, o = {}) =>
    new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const mirror = rt(256, 256, { type: THREE.HalfFloatType }),
    shadow = rt(software ? 512 : 1024, software ? 512 : 1024, { depthBuffer: false });
  const bowl = buildBowl(scene, { mobile, software });
  const court = buildCourt(scene, { mobile, mirror, shadow });
  const hoop = buildHoop(scene, -1);
  const player = makePlayer(scene, { mobile });

  const expo = { v: 1, to: 1 };

  // ---- catwalk rigs, beams and the moving spots
  const { CX, CZ, CY } = bowl.catwalk,
    spots = [];
  for (let i = -7; i <= 7; i++) for (const s of [-1, 1]) spots.push([i * 2.3, CY - 0.45, s * CZ]);
  for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) spots.push([s * CX, CY - 0.45, i * 2.5]);
  const lampG = new THREE.CircleGeometry(0.3, 14),
    lamps = new THREE.InstancedMesh(
      lampG,
      new THREE.ShaderMaterial({
        uniforms: U,
        vertexShader:
          'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
        fragmentShader:
          'uniform float uKey; varying vec2 v; void main(){ float d = length(v) * 2.; gl_FragColor = vec4(vec3(1., .95, .86) * (.15 + uKey * 11. * smoothstep(1., .35, d)), 1.); }',
      }),
      spots.length,
    );
  const cans = new Builder(),
    O = new THREE.Object3D();
  spots.forEach((p, i) => {
    O.position.set(...p);
    O.lookAt(p[0] * 0.45, 0, p[2] * 0.25);
    O.updateMatrix();
    lamps.setMatrixAt(i, O.matrix);
    const b = new V3(0, 0, -0.32).applyQuaternion(O.quaternion);
    cans.box(p[0] + b.x, p[1] + b.y, p[2] + b.z, 0.62, 0.62, 0.6, lin('#2e3442'), 0.3, O.quaternion);
  });
  lamps.layers.enable(REFLECT);
  scene.add(lamps, cans.mesh(solidMat()));
  const beamMat = (gain) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { ...U, uG: { value: gain } },
      vertexShader:
        'varying float vH; varying vec3 vP, vN; void main(){ vH = uv.y; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader:
        LIGHT +
        `uniform float uG; varying float vH; varying vec3 vP, vN; void main(){ vec3 V = normalize(cameraPosition - vP); float e = pow(clamp(abs(dot(normalize(vN + 1e-5), V)), 0., 1.), 2.6); float n = .72 + .28 * noise2(vP.xz * .35 + vec2(uTime * .06, vP.y * .3)); float a = e * n * uG * (.10 + .90 * pow(clamp(vH, 0., 1.), 1.6)) * smoothstep(0., .10, vH) * uKey; gl_FragColor = vec4(vec3(1., .93, .83) * a, 1.); }`,
    });
  const cone = (r, h) => new THREE.CylinderGeometry(0.22, r, h, 36, 1, true).translate(0, -h / 2, 0),
    beams = new THREE.Group(),
    aim = (m, p, t) => {
      m.position.copy(p);
      m.quaternion.setFromUnitVectors(new V3(0, -1, 0), t.clone().sub(p).normalize());
    };
  const bm = beamMat(0.017);
  for (const x of [-13.8, -6.9, 0, 6.9, 13.8])
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(cone(4.4, 27), bm);
      aim(m, new V3(x, CY - 0.4, s * CZ), new V3(x * 0.5, 0, s * -1));
      beams.add(m);
    }
  scene.add(beams);
  // drifting dust in the light over the court
  {
    const N = mobile ? 260 : 520,
      P = new Float32Array(N * 3);
    for (let i = 0; i < N; i++)
      P.set([(Math.random() - 0.5) * 34, Math.random() * 16, (Math.random() - 0.5) * 34 + 5], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const m = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...U, uPx: bowl.lamps.material.uniforms.uPx },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'uniform float uTime, uPx, uKey; varying float a; void main(){ vec3 p = position; p.y = mod(p.y - uTime * .05 + sin(uTime * .1 + p.x), 16.); p.x += sin(uTime * .13 + p.z) * .5; vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * 26. / -m.z, 1., 5.); a = uKey * smoothstep(40., 6., -m.z) * smoothstep(1., 3., -m.z); }',
        fragmentShader:
          'varying float a; void main(){ gl_FragColor = vec4(vec3(1., .9, .75) * smoothstep(.5, .1, length(gl_PointCoord - .5)) * a * .20, 1.); }',
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
  }

  // ---- shadows: four lights, one channel each, projected straight onto the floor
  const SC = new THREE.Vector4(-9.2, 0, 9.0, 8.6),
    shScene = new THREE.Scene(),
    shCam = new THREE.Camera();
  court.mat.uniforms.uShM.value.copy(SC);
  const shMat = (skin) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      uniforms: { sc: { value: SC }, ...(skin ? { uB: player.uB } : {}) },
      vertexShader:
        (skin ? player.SKIN : '') +
        `uniform vec4 sc; varying vec4 c; void main(){ vec4 w = ${skin ? 'sk() * vec4(position, 1.)' : 'modelMatrix * vec4(position, 1.)'}; int i = gl_InstanceID; vec2 l = vec2(i < 2 ? .5 : -.5, (i == 0 || i == 2) ? .595 : -.595); vec2 s = (w.xz - l * w.y - sc.xy) / sc.zw; c = vec4(i == 0, i == 1, i == 2, i == 3) * clamp(1.08 - w.y * .11, .25, 1.); gl_Position = vec4(s, 0., 1.); }`,
      fragmentShader: 'varying vec4 c; void main(){ gl_FragColor = c; }',
    });
  const caster = (geo, skin, src) => {
    const g = skin ? geo : new THREE.InstancedBufferGeometry();
    if (!skin) {
      g.setAttribute('position', geo.attributes.position);
      if (geo.index) g.setIndex(geo.index);
      g.instanceCount = 4;
    }
    const m = new THREE.Mesh(g, shMat(skin));
    m.frustumCulled = false;
    if (src) {
      m.matrixAutoUpdate = false;
      m.onBeforeRender = () => {};
      m.userData.src = src;
    }
    shScene.add(m);
    return m;
  };
  caster(player.shadowGeo, true);
  const cBalls = [player.ball].map((m) => caster(m.geometry, false, m));
  caster(hoop.solid.geometry, false, hoop.solid);
  caster(hoop.rim.geometry, false, hoop.rim);

  const rU = { f: { value: 1 }, on: { value: 0 } },
    ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.575, 72).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: rU,
        vertexShader:
          'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader:
          'uniform float f, on; varying vec2 p; void main(){ float a = atan(p.x, p.y) / 6.2832 + .5; float k = step(a, f); gl_FragColor = vec4(mix(vec3(.92, .97, 1.), vec3(.25, 1.5, .95), on), mix(.16, .85, k)); }',
      }),
    );
  ring.visible = false;
  scene.add(ring);
  const rB = { f: { value: 1 }, on: { value: 1 } },
    ringB = new THREE.Mesh(ring.geometry, ring.material.clone());
  ringB.material.uniforms = rB;
  ringB.visible = false;
  scene.add(ringB); // a second ring marks a loose ball

  const post = makePost(renderer, mobile ? 0 : 2, mobile);
  if (mobile) post.fx = false;
  let W = 1,
    H = 1,
    dpr = 1,
    scale = software ? 0.65 : 1;
  const cheerState = { v: 0, to: 0 };
  const cheer = (k) => {
    cheerState.to = Math.max(cheerState.to, k);
  };
  const fx = makeFx(scene, { player, mobile, reduce, rim: new V3(-HX, RIM_Y, 0) });
  let flash = 0;
  const near_ = [];
  {
    const bx = new THREE.Box3();
    scene.updateMatrixWorld(true);
    scene.traverse((m) => {
      if (!m.isMesh || m === player.mesh || !m.geometry?.attributes?.position) return;
      if (m.geometry.isInstancedBufferGeometry && m.geometry.boundingBox) bx.copy(m.geometry.boundingBox);
      else if (m.isInstancedMesh || (!m.geometry.boundingBox && m.geometry.isInstancedBufferGeometry)) return;
      else {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        bx.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      }
      if (bx.min.z > 7.6 && bx.min.y < 9) near_.push(m);
    });
  }
  for (const m of near_) m.visible = false;

  const follow = broadcast(cam, reduce);

  function resize() {
    W = Math.max(2, canvas.clientWidth);
    H = Math.max(2, canvas.clientHeight);
    cam.aspect = W / H;
    dpr =
      Math.min(window.devicePixelRatio || 1, 1.65, Math.sqrt((mobile ? 1100000 : 2100000) / (W * H))) * scale;
    renderer.setPixelRatio(1);
    const w = Math.round(W * dpr),
      h = Math.round(H * dpr);
    renderer.setSize(w, h, false);
    post.size(w, h);
    fx.size(h);
    mirror.setSize(w >> 1, h >> 1);
    bowl.lamps.material.uniforms.uPx.value = (h / 900) * 2.0;
  }
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1),
    fw = new V3(),
    mt = new V3();
  function render() {
    cam.near = 0.15;
    mcam.near = Math.max(0.1, cam.near);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    for (const c of cBalls) {
      const m = c.userData.src;
      c.visible = m.visible;
      if (m.visible) {
        m.updateMatrixWorld();
        c.matrix.copy(m.matrixWorld);
      }
    }
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(shadow);
    renderer.render(shScene, shCam);
    player.shadowPass(renderer);
    // mirrored camera under the floor
    mcam.position.set(cam.position.x, -cam.position.y, cam.position.z);
    fw.set(0, 0, -1).applyQuaternion(cam.quaternion);
    mt.copy(cam.position).add(fw);
    mt.y *= -1;
    mcam.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    mcam.up.y *= -1;
    mcam.up.negate();
    mcam.lookAt(mt);
    mcam.fov = cam.fov;
    mcam.aspect = cam.aspect;
    mcam.updateProjectionMatrix();
    mcam.updateMatrixWorld();
    court.mat.uniforms.uMirM.value
      .copy(bias)
      .multiply(mcam.projectionMatrix)
      .multiply(mcam.matrixWorldInverse);
    renderer.setClearColor(0x05080f, 1);
    renderer.setRenderTarget(mirror);
    renderer.render(scene, mcam);
    renderer.setClearColor(0x04070d, 1);
    renderer.setRenderTarget(post.main);
    renderer.render(scene, cam);
    post.finish(U.uTime.value, cam);
  }
  const focus = (dt) => {
    const D = post.dof,
      k = 1 - Math.exp(-dt * 4);
    D.x += (cam.position.distanceTo(player.root.pos) - D.x) * k;
    D.y -= D.y * k;
    D.z -= D.z * k;
  };

  Object.assign(U.uTime, { value: 0 });
  U.uFlash.value = U.uWave.value = U.uCheer.value = 0;
  U.uKey.value = U.uClear.value = 1;
  function update(game, dt) {
    U.uTime.value += dt;
    const play = true;
    U.uKey.value += (1 - U.uKey.value) * (1 - Math.exp(-dt * 2));
    U.uClear.value += (1 - U.uClear.value) * (1 - Math.exp(-dt * 2.2));
    post.fin.uniforms.clean.value = U.uClear.value;
    U.uHouse.value += (0.68 - U.uHouse.value) * (1 - Math.exp(-dt * 1.6));
    U.uWave.value += ((play && game.mode === 'line' ? 1 : 0) - U.uWave.value) * (1 - Math.exp(-dt * 3));
    cheerState.v +=
      (cheerState.to - cheerState.v) * (1 - Math.exp(-dt * (cheerState.to > cheerState.v ? 9 : 2.2)));
    cheerState.to = Math.max(0, cheerState.to - dt * 0.42);
    U.uCheer.value = cheerState.v;
    hoop.tick(dt);
    ring.visible = play && !game.over;
    ring.position.set(player.root.pos.x, 0.012, player.root.pos.z);
    {
      const b = game.balls[0];
      ringB.visible = play && game.mode === 'free' && game.act === 'call' && !b.held;
      ringB.position.set(b.x, 0.013, b.z);
      ringB.scale.setScalar(0.62 + 0.08 * Math.sin(U.uTime.value * 7));
    }
    rU.f.value = game.mode === 'free' ? game.fuel : 1;
    rU.on.value += ((game.turbo ? 1 : 0) - rU.on.value) * (1 - Math.exp(-dt * 12));
    expo.to = 1.17;
    flash *= Math.exp(-dt * 11);
    U.uFlash.value = flash;
    fx.step(dt, game, play);
    player.hot.value += ((game.fire && play ? 1 : 0) - player.hot.value) * (1 - Math.exp(-dt * 6));
    expo.v += (expo.to - expo.v) * (1 - Math.exp(-dt * 1.7));
    post.fin.uniforms.expo.value = expo.v;
    focus(dt);

    follow(player.root.pos, game, dt);
  }
  return {
    player,
    hoop,
    cam,
    cheer,
    update,
    render,
    resize,
    effect(k, d = {}) {
      fx.on(k, d);
      if (k === 'slam' && !reduce) flash = d.fire ? 0.24 : 0.12;
    },
    lowerQuality() {
      if (post.fx) post.fx = false;
      else if (scale > 0.56) {
        scale = Math.max(0.56, scale * 0.83);
        resize();
      }
    },
    dispose() {
      player.dispose();
      post.dispose();
      mirror.dispose();
      shadow.dispose();
      const resources = new Set();
      for (const layer of [scene, shScene])
        layer.traverse((obj) => {
          if (obj.isInstancedMesh) resources.add(obj);
          if (obj.geometry) resources.add(obj.geometry);
          for (const mat of [obj.material].flat()) {
            if (!mat) continue;
            resources.add(mat);
            if (mat.map) resources.add(mat.map);
            for (const u of Object.values(mat.uniforms || {})) {
              if (u.value?.isTexture && !u.value.isRenderTargetTexture) resources.add(u.value);
            }
          }
        });
      resources.forEach((r) => r.dispose());
    },
  };
}
