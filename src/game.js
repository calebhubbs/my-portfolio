import { Vector3, WebGLRenderer } from 'three';
import { createArena } from './basketball/arena';
import { makeGame } from './basketball/simulation';
import { Sound } from './basketball/audio';
import { listen, reset } from './basketball/physics.mjs';
import { sweet } from './shot.mjs';
import { shortcuts } from './basketball/handles';
import './basketball/court.css';

const controls = `
  <canvas aria-label="Basketball court. Move with WASD or arrows. Shift sprints, C cycles dribbles. Number keys 1 to 4 select two-step, hesitation, hang fake or Shammgod. Hold Space and release in green." tabindex="0"></canvas>
  <div class="modes" role="group" aria-label="Practice mode">
    <button data-mode="free">Shootaround</button><button data-mode="line">Free throws</button>
  </div>
  <button class="audio" aria-pressed="false">Sound off</button>
  <div class="scorebar">
    <span class="points"></span>
    <span class="game-hud" role="status"></span>
    <span class="streak"></span>
  </div>
  <div class="fuel" aria-label="Turbo remaining"><i></i></div>
  <div class="meter" hidden><i></i><b></b><span></span></div>
  <output class="callout" hidden></output>
  <div class="hint"></div>
  <div class="pads">
    <button id="move" aria-label="Drag to move"><i></i></button>
    <button id="turbo">Turbo</button><button id="cross" aria-label="Tap to cycle moves. Swipe left for two-step, up for hesitation, right for hang fake or down for Shammgod.">Cross</button><button id="shoot">Shoot</button>
  </div>
  <div class="finish" hidden><strong></strong><span></span><button>Play again</button></div>`;

function bindInput(root, game, signal) {
  const $ = (selector) => root.querySelector(selector);
  const on = (el, type, handler) => el.addEventListener(type, handler, { signal });
  const keys = new Set();
  let active = null;
  function move() {
    const pressed = (a, b) => Number(keys.has(a) || keys.has(b));
    game.move.x = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
    game.move.z = pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp');
    game.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }
  function start(id, event) {
    if (active !== null) return;
    active = id;
    game.press(event.timeStamp);
  }
  function end(id, event) {
    if (id !== active) return;
    active = null;
    if (event.type === 'pointercancel') game.cancel();
    else game.release(event.timeStamp);
  }
  on(window, 'keydown', (e) => {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      game.over ||
      !/^(Key[WASDC]|Arrow(Left|Right|Up|Down)|Shift(Left|Right)|Space|Digit[1-4])$/.test(e.code)
    )
      return;
    if (e.code === 'Space' && e.target.tagName === 'BUTTON') return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Space') start('key', e);
    else if (e.code === 'KeyC') game.cross();
    else if (e.code.startsWith('Digit')) game.cross(shortcuts[Number(e.code[5]) - 1]);
    else {
      keys.add(e.code);
      move();
    }
  });
  on(window, 'keyup', (e) => {
    if (e.code === 'Space') end('key', e);
    if (keys.delete(e.code)) move();
  });
  const stick = $('#move');
  function drag(e) {
    const rect = stick.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2,
      z = e.clientY - rect.top - rect.height / 2;
    const d = Math.max(1, Math.hypot(x, z) / (rect.width * 0.35));
    game.move.x = x / d / (rect.width * 0.35);
    game.move.z = z / d / (rect.width * 0.35);
    stick.firstChild.style.transform = 'translate(' + x / d + 'px,' + z / d + 'px)';
  }
  for (const el of [stick, $('#turbo'), $('#cross'), $('#shoot'), $('canvas')]) {
    let pointer = null,
      origin;
    on(el, 'contextmenu', (e) => e.preventDefault());
    on(el, 'pointerdown', (e) => {
      if (pointer !== null || e.button !== 0 || game.over) return;
      e.preventDefault();
      pointer = e.pointerId;
      el.setPointerCapture(pointer);
      if (el === stick) drag(e);
      else if (el.id === 'turbo') game.sprint = true;
      else if (el.id === 'cross') {
        origin = [e.clientX, e.clientY];
        game.choosing = true;
      } else start(pointer, e);
    });
    if (el === stick)
      on(el, 'pointermove', (e) => {
        if (pointer === e.pointerId) drag(e);
      });
    const releasePointer = (e) => {
      if (e.pointerId !== pointer) return;
      if (el === stick) {
        game.move.x = game.move.z = 0;
        stick.firstChild.style.transform = '';
      } else if (el.id === 'turbo') game.sprint = false;
      else if (el.id === 'cross') {
        game.choosing = false;
        if (e.type === 'pointerup') {
          const dx = e.clientX - origin[0],
            dy = e.clientY - origin[1];
          const index = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 2) : dy < 0 ? 1 : 3;
          game.cross(Math.hypot(dx, dy) > 18 ? shortcuts[index] : undefined);
        }
      } else end(pointer, e);
      pointer = null;
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(el, type, releasePointer);
    on(window, 'blur', () => {
      pointer = null;
    });
  }
  function clear() {
    game.choosing = false;
    keys.clear();
    move();
    game.cancel();
    active = null;
    stick.firstChild.style.transform = '';
  }
  on(window, 'blur', clear);
  on(document, 'visibilitychange', clear);
  return clear;
}

function hintFor(game, mobile, action) {
  if (game.choosing) return '← Two-step   ↑ Hesitate   → Hang   ↓ Shammgod';
  if (game.state === 'cross') return game.moveName;
  if (game.state === 'fake') return 'Pump fake';
  if (game.state === 'fly') {
    if (Math.abs(game.err) <= game.green) return 'In rhythm';
    return game.err < 0 ? 'Early' : 'Late';
  }
  if (game.state === 'loose') {
    if (game.mode === 'line') return 'At the line';
    if (game.chasing) return 'Chasing rebound';
    return mobile ? 'Tap Get ball' : 'Space  ·  Get ball';
  }
  if (game.act === 'layup' || game.act === 'dunk') return (mobile ? 'Tap ' : 'Space  ·  ') + action;
  const controls =
    game.mode === 'line'
      ? ''
      : mobile
        ? 'Swipe Cross   ·   '
        : 'WASD  Move     Shift  Turbo     C / 1–4  Moves     ';
  return controls + (mobile ? 'Hold Shoot' : 'Hold Space') + ' · release in green';
}

// The locker owns the dialog and the lazy import. All court resources live for one mount.
export function mount(root) {
  const mobile = matchMedia('(pointer:coarse)').matches || window.innerWidth < 761;
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const events = new AbortController();
  const $ = (selector) => root.querySelector(selector);
  const label = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  let renderer,
    arena,
    raf,
    observer,
    disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    events.abort();
    observer?.disconnect();
    listen(null);
    Sound.dispose();
    arena?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    root.replaceChildren();
    root.classList.remove('touch', 'playing', 'burning', 'line');
  }
  try {
    root.innerHTML = controls;
    root.classList.toggle('touch', mobile);
    root.classList.add('playing');
    const canvas = $('canvas');
    renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    if (
      !renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float')
    )
      throw new Error('Court requires HDR render targets');
    reset();
    arena = createArena(canvas, mobile, reduce, renderer);
    const meter = $('.meter'),
      zone = $('.meter i'),
      needle = $('.meter b'),
      cue = $('.hint'),
      pop = $('.callout');
    const shot = $('#shoot'),
      cross = $('#cross'),
      fuel = $('.fuel i'),
      finish = $('.finish');
    const position = new Vector3();
    let until = 0;
    function feedback(text, duration = 1000) {
      label(pop, text);
      until = performance.now() + duration;
      pop.hidden = false;
    }
    function hud() {
      const line = game.mode === 'line';
      root.classList.toggle('line', line);
      root.classList.toggle('burning', game.fire);
      label($('.points'), line ? 'FT ' + Math.min(10, game.shot + 1) + ' / 10' : game.made + ' PTS');
      label($('.game-hud'), game.baskets + ' / ' + game.shot + ' made');
      label($('.streak'), game.fire ? 'On fire ×' + game.streak : 'Run ' + game.streak);
      for (const el of root.querySelectorAll('[data-mode]'))
        el.setAttribute('aria-pressed', el.dataset.mode === game.mode);
    }
    const game = makeGame({
      ...arena,
      Sound,
      fx: arena.effect,
      onShot: hud,
      onScore(s, ok) {
        hud();
        if (ok !== null) feedback(s.note);
      },
      onEnd(s) {
        finish.hidden = false;
        label($('.finish strong'), s.made + ' for 10');
        label($('.finish span'), 'Best round  ·  ' + s.best + ' / 10');
        $('.finish button').focus({ preventScroll: true });
      },
    });
    const clear = bindInput(root, game, events.signal);
    function begin(mode) {
      clear();
      game.take(mode);
      finish.hidden = true;
      until = 0;
      canvas.focus({ preventScroll: true });
    }
    for (const el of root.querySelectorAll('[data-mode]')) el.onclick = () => begin(el.dataset.mode);
    $('.finish button').onclick = () => begin('line');
    $('.audio').onclick = () => {
      Sound.start(!Sound.on);
      $('.audio').setAttribute('aria-pressed', Sound.on);
      label($('.audio'), Sound.on ? 'Sound on' : 'Sound off');
      canvas.focus({ preventScroll: true });
    };
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        dispose();
        root.innerHTML =
          '<p class="hint" role="alert">Graphics connection lost. Return to the locker and reopen Play.</p>';
      },
      { signal: events.signal },
    );
    function drawHUD(now) {
      const { state, act } = game;
      const loading = state === 'gather' || state === 'load';
      meter.hidden = !loading;
      if (loading) {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        position.copy(arena.player.root.pos);
        position.y += 1.26;
        position.project(arena.cam);
        const px = ((position.x + 1) * w) / 2;
        const x = px > w - 93 ? px - 70 : px + Math.min(100, w * 0.15);
        meter.style.left = Math.max(22, Math.min(w - 35, x)) + 'px';
        meter.style.top = Math.max(120, Math.min(h - 104, ((1 - position.y) * h) / 2)) + 'px';
        zone.style.bottom = (sweet - game.green) * 100 + '%';
        zone.style.height = game.green * 200 + '%';
        needle.style.bottom = game.charge(now) * 100 + '%';
        label(meter.lastChild, Math.round(game.from / 0.3048) + ' ft');
      }
      pop.hidden = now > until || loading || game.over;
      fuel.style.transform = 'scaleX(' + game.fuel + ')';
      const action =
        act === 'call' ? 'Get ball' : act === 'dunk' ? 'Dunk' : act === 'layup' ? 'Layup' : 'Shoot';
      label(shot, action);
      label(cross, game.sprint ? 'Spin' : 'Cross');
      label(cue, hintFor(game, mobile, action));
      cue.hidden = game.over || loading || !pop.hidden;
    }
    begin('free');
    observer = new ResizeObserver(arena.resize);
    observer.observe(root);
    arena.resize();
    let last = performance.now(),
      elapsed = 0,
      frames = 0;
    function frame(now) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (!document.hidden) {
        for (let remaining = dt; remaining > 1e-8; remaining -= 1 / 120)
          game.step(Math.min(remaining, 1 / 120));
        arena.update(game, dt);
        arena.render();
        drawHUD(now);
        frames++;
        elapsed += dt;
        if (elapsed >= 1.5) {
          if (frames / elapsed < 42) arena.lowerQuality();
          elapsed = frames = 0;
        }
      }
      raf = requestAnimationFrame(frame);
    }
    // Return control to the dialog before the first shader compilation.
    // Closing before paint cancels this callback through the same disposer.
    raf = requestAnimationFrame(frame);
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}
