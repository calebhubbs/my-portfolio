// Integration boundary. Mount synchronously in the supplied empty element and return cleanup.
import * as T from 'three';
import { arena } from './arena';
import { fill, ideal, windowFor, release, velocity } from './shot.mjs';

export function mount(root) {
  const touch = matchMedia('(pointer:coarse)').matches || window.innerWidth < 761;
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.08, 55);
  const { ball, player, arms, legs, body, feet, spot, net } = arena(scene);
  const canvas = renderer.domElement;
  player.position.set(0, 0, 4.25);
  root.innerHTML =
    '<div class="game-hud" role="status"></div><div class="meter" hidden><i></i><b></b></div><div class="hint"></div>' +
    (touch
      ? '<button id="move" class="pad">Move</button><button id="shoot" class="pad">Shoot</button>'
      : '');
  root.classList.toggle('touch', touch);
  canvas.setAttribute(
    'aria-label',
    'Practice court. Move with arrow keys. Hold Space and release in the green. Hold Space after a shot to run to the ball.',
  );
  root.prepend(canvas);
  const $ = (selector) => root.querySelector(selector);
  const hud = $('.game-hud'),
    hint = $('.hint'),
    meter = $('.meter'),
    zone = $('i'),
    bar = $('b');
  const events = new AbortController(),
    on = (o, e, cb) => o.addEventListener(e, cb, { signal: events.signal });
  const keys = new Set(),
    stick = new T.Vector2(),
    speed = new T.Vector3(),
    dir = new T.Vector3(),
    target = new T.Vector3();
  const p = player.position,
    b = ball.position;
  let held = true,
    scored = false,
    shots = 0,
    makes = 0,
    started = null,
    pickup = false,
    jump = 0,
    twitch = 0,
    clock = 0,
    flight = 0,
    moveID = null,
    shootID = null;
  const clamp = T.MathUtils.clamp;
  const distance = () => Math.hypot(p.x, p.z);
  const updateScore = () => {
    hud.textContent = makes + ' / ' + shots + ' made';
  };
  const heldHint = touch
    ? 'Drag Move · Hold Shoot, release in green'
    : 'WASD or arrows to move · Hold Space or click and release in green';
  function message(s) {
    if (hint.textContent !== s) hint.textContent = s;
  }
  message(heldHint);
  updateScore();
  function begin(time) {
    if (!held) {
      pickup = true;
      return;
    }
    if (started !== null) return;
    started = time;
    const margin = windowFor(distance());
    zone.style.left = ((ideal - margin) * 100) / fill + '%';
    zone.style.width = (margin * 200) / fill + '%';
    bar.style.left = '0';
    meter.hidden = false;
  }
  function end(time) {
    pickup = false;
    if (started === null) return;
    const seconds = (time - started) / 1000;
    started = null;
    meter.hidden = true;
    if (!held || seconds < 0.075) return;
    const d = distance(),
      { green, offset } = release(seconds, d);
    // Begin at the release point even if the input landed between render frames.
    b.set(p.x - 0.22, 2.09, p.z - 0.2);
    speed.fromArray(velocity(b.toArray(), [offset * 0.43, 3.05, -offset], 0.91 + d * 0.047));
    held = false;
    scored = false;
    flight = 0;
    jump = 0.41;
    shots++;
    updateScore();
    message(green ? 'Perfect release' : seconds < ideal ? 'Early' : 'Late');
    if (touch) $('#shoot').textContent = 'Rebound';
  }
  function cancel() {
    started = null;
    pickup = false;
    meter.hidden = true;
    keys.clear();
    stick.set(0, 0);
    moveID = shootID = null;
  }
  on(window, 'blur', cancel);
  on(document, 'visibilitychange', cancel);
  on(window, 'keydown', (e) => {
    if (
      ![
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'KeyA',
        'KeyD',
        'KeyW',
        'KeyS',
        'Space',
      ].includes(e.code) ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) begin(e.timeStamp);
  });
  on(window, 'keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'Space') end(e.timeStamp);
  });
  function shooting(el) {
    on(el, 'pointerdown', (e) => {
      if (e.button !== 0 || shootID !== null) return;
      e.preventDefault();
      shootID = e.pointerId;
      el.setPointerCapture(shootID);
      begin(e.timeStamp);
    });
    on(el, 'pointerup', (e) => {
      if (e.pointerId === shootID) {
        shootID = null;
        end(e.timeStamp);
      }
    });
    on(el, 'pointercancel', cancel);
  }
  shooting(canvas);
  if (touch) {
    const move = $('#move');
    shooting($('#shoot'));
    function drag(e) {
      if (e.pointerId !== moveID) return;
      const rect = move.getBoundingClientRect();
      stick
        .set(
          (e.clientX - rect.left - rect.width / 2) / 33,
          (e.clientY - rect.top - rect.height / 2) / 33,
        )
        .clampLength(0, 1);
    }
    on(move, 'pointerdown', (e) => {
      moveID = e.pointerId;
      move.setPointerCapture(moveID);
      drag(e);
    });
    on(move, 'pointermove', drag);
    on(move, 'lostpointercapture', () => {
      moveID = null;
      stick.set(0, 0);
    });
  }
  function resize() {
    const w = root.clientWidth,
      h = root.clientHeight;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 57 : 48;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio, Math.sqrt(1700000 / (w * h))));
    renderer.setSize(w, h, false);
  }
  resize();
  on(window, 'resize', resize);
  const pressed = (a, b) => Number(keys.has(a) || keys.has(b));
  function step(dt) {
    clock += dt;
    jump = Math.max(0, jump - dt);
    twitch = Math.max(0, twitch - dt);
    dir.set(
      stick.x + pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft'),
      0,
      stick.y + pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp'),
    );
    if (pickup && !held) dir.set(b.x - p.x, 0, b.z - p.z).multiplyScalar(4);
    dir.clampLength(0, 1);
    if (started === null) p.addScaledVector(dir, dt * (pickup ? 6.5 : 4.7));
    p.x = clamp(p.x, -6.8, 6.8);
    p.z = clamp(p.z, 0.5, 11);
    player.rotation.y = Math.atan2(p.x, p.z);
    const stride = Math.sin(clock * 13) * dir.length();
    legs[0].rotation.x = stride * 0.6;
    legs[1].rotation.x = -stride * 0.6;
    body.position.y = jump ? 0.37 * Math.sin((Math.PI * jump) / 0.41) : Math.abs(stride) * 0.065;
    arms[0].rotation.x = started !== null || jump > 0 ? 2.72 : 0.48 + Math.sin(clock * 10) * 0.28;
    arms[1].rotation.x = started !== null ? 2.4 : -0.5 * stride;
    if (held) {
      b.set(-0.39, started !== null ? 1.85 : 0.16 + 0.82 * Math.abs(Math.cos(clock * 5)), -0.19)
        .applyQuaternion(player.quaternion)
        .add(p);
      return;
    }
    flight += dt;
    const previous = b.y;
    b.addScaledVector(speed, dt);
    b.y -= 4.905 * dt * dt;
    speed.y -= 9.81 * dt;
    ball.rotation.x -= dt * 5;
    const r = Math.hypot(b.x, b.z);
    if (!scored && previous >= 3.05 && b.y < 3.05 && r < 0.14) {
      scored = true;
      twitch = 0.42;
      makes++;
      updateScore();
      message('Made it!');
      speed.x *= 0.3;
      speed.z *= 0.25;
    } else if (!scored && Math.abs(b.y - 3.05) < 0.144 && Math.abs(r - 0.258) < 0.144) {
      const normal = new T.Vector3(b.x * (1 - 0.258 / r), b.y - 3.05, b.z * (1 - 0.258 / r));
      if (normal.length() < 0.144 && speed.dot(normal) < 0) {
        normal.normalize();
        speed.reflect(normal).multiplyScalar(0.65);
        b.addScaledVector(normal, 0.015);
      }
    }
    if (b.z < -0.26 && speed.z < 0 && b.y > 2.82 && b.y < 4.12 && Math.abs(b.x) < 1.02)
      speed.z *= -0.67;
    if (b.y < 0.13) {
      b.y = 0.13;
      speed.y = Math.abs(speed.y) * 0.66;
      if (speed.y < 0.4) speed.y = 0;
      const friction = speed.y === 0 ? Math.exp(-dt * 2.5) : 0.78;
      speed.x *= friction;
      speed.z *= friction;
    }
    for (const [axis, min, max] of [
      ['x', -6.95, 6.95],
      ['z', -0.2, 11.2],
    ]) {
      if (b[axis] < min || b[axis] > max) {
        b[axis] = clamp(b[axis], min, max);
        speed[axis] *= -0.65;
      }
    }
    if (flight > 1.55)
      message(
        touch
          ? 'Hold Rebound to run to the ball'
          : 'Go get the ball · Hold Space or click and hold to chase it',
      );
    if (flight > 0.8 && b.y < 1.45 && Math.hypot(p.x - b.x, p.z - b.z) < 0.96) {
      held = true;
      pickup = false;
      message(heldHint);
      if (touch) $('#shoot').textContent = 'Shoot';
    }
  }
  let raf,
    last = performance.now();
  function frame(now) {
    let dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    if (!document.hidden) {
      for (let rest = dt; rest > 0; rest -= 1 / 120) step(Math.min(1 / 120, rest));
      if (started !== null) bar.style.left = clamp((now - started) / 10 / fill, 0, 99) + '%';
      feet.position.set(p.x, 0.012, p.z);
      spot.position.set(b.x, 0.014, b.z);
      net.scale.y = 1 + Math.sin(twitch * 26) * twitch * 0.6;
      // Keep the hoop and the player visible. Zoom out for distant rebounds.
      const portrait = camera.aspect < 1;
      const zoom = portrait ? Math.max(1, 1.09 / camera.aspect) : 0;
      const chase = held ? 0 : Math.max(0, Math.abs(b.x - p.x) * 0.9, b.z - p.z);
      const extra = zoom + Math.abs(p.x) * (portrait ? 1.05 : 0.28) + chase;
      camera.position.set(p.x * 0.85 + 1.15, 2.54 + extra * 0.22, p.z + 4.6 + extra);
      target.set(p.x * 0.53, 1.4, p.z * 0.66 - 0.4);
      camera.lookAt(target);
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(frame);
  }
  frame(last);
  return () => {
    cancelAnimationFrame(raf);
    events.abort();
    const assets = new Set();
    scene.traverse((o) => {
      if (o.geometry) assets.add(o.geometry);
      if (o.material) {
        assets.add(o.material);
        if (o.material.map) assets.add(o.material.map);
      }
      if (o.isInstancedMesh) o.dispose();
    });
    assets.forEach((x) => x.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    root.classList.remove('touch');
    root.replaceChildren();
  };
}
