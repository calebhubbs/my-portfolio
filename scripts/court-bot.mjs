// Drive the real simulation, capture rig and IK in Chromium, without waiting on the GPU.
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import {broadcast} from './src/basketball/camera.js';
    import { PerspectiveCamera,Vector3,Scene } from 'three';
    import {makePlayer} from './src/basketball/player.js';
    import {makeGame} from './src/basketball/simulation.js';
    import {reset} from './src/basketball/physics.mjs';
    window.setup = events=>{
      reset();
      const player=makePlayer(new Scene(),{mobile:true});
      const noop=()=>{};
      const game=makeGame({player,Sound:new Proxy({},{get:()=>noop}),hoop:{shake:noop,flex:noop,net:{sync:noop}},cheer:noop,...events});
      const cameras=[16/9,390/844].map(aspect=>{
        const cam=new PerspectiveCamera(50,aspect,.15,160);
        return {cam,update:broadcast(cam,false)};
      });
      const v=new Vector3();
      function framed(dt){
        const p=player.root.pos, b=game.balls[0];
        for(const {cam,update} of cameras){
          update(p,game,dt);
          for(const point of [[p.x,p.y,p.z],[p.x,p.y+2,p.z],[-12.73,3.048,0],[b.x,b.y,b.z]]){
            v.set(...point).project(cam);
            if(!(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<=1))return false;
          }
        }
        return true;
      }
      return {player,game,framed};
    };`,
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const count = process.argv.includes('--sweep') ? 120 : 24;
  const report = await page.evaluate((samples) => {
    let seed = 9;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    Math.random = random;
    const results = {
      seconds: 480,
      frames: 0,
      shots: {},
      styles: {},
      moves: [],
      errors: [],
      stuck: [],
      longestChase: 0,
    };
    let kind,
      streak = 0,
      finished = 0;
    const {
      player,
      game: g,
      framed,
    } = window.setup({
      onEnd: () => finished++,
      onShot() {
        kind = g.mode === 'line' ? 'line' : g.drive()?.kind || 'jump';
        if (g.drive()?.style) results.styles[g.drive().style] = (results.styles[g.drive().style] || 0) + 1;
      },
      onScore(s, ok) {
        if (ok === null) return;
        const record = (results.shots[kind] ??= { made: 0, attempts: 0, clean: 0, contact: 0 });
        record.attempts++;
        if (ok) {
          record.made++;
          record[g.balls[0].touch ? 'contact' : 'clean']++;
        }
        streak = ok ? streak + 1 : 0;
        if (s.streak !== streak || s.fire !== streak >= 3) results.errors.push('streak');
      },
    });
    const p = player.root.pos,
      b = g.balls[0];
    let state = '',
      age = 0,
      next = 0,
      up = -1;
    const hz = 60,
      dt = 1 / hz;
    const advance = () => {
      g.step(dt / 2);
      g.step(dt / 2);
    };
    g.take();
    for (let i = 0; i < 480 * hz; i++) {
      const ms = (i * 1000) / hz;
      if (up >= 0 && ms >= up) {
        g.release(up);
        up = -1;
      }
      if (g.state === 'loose') {
        g.move.x = g.move.z = 0;
        if (!g.chasing && age > 0.15) g.press(ms);
      } else if (g.state === 'ready' && i >= next) {
        const d = Math.hypot(p.x + 12.73, p.z);
        const drive = d > 3 && random() < 0.6;
        const a = drive ? Math.atan2(-p.z, -12.73 - p.x) : d < 3 ? (random() - 0.5) * 2.5 : random() * 6.28;
        g.move.x = Math.cos(a);
        g.move.z = Math.sin(a);
        g.sprint = random() < 0.56;
        const n = random();
        if (n < 0.22) {
          g.cross();
          if (!results.moves.includes(g.moveKind)) results.moves.push(g.moveKind);
        } else if (n < 0.63 && up < 0) {
          if (!drive && d > 4.3) g.move.x = g.move.z = 0;
          g.press(ms);
          up = ms + (random() < 0.55 ? 425.6 : 120 + random() * 430);
        }
        next = i + Math.round(12 + random() * 31);
      }
      advance();
      results.frames++;
      if (!framed(dt)) {
        results.errors.push({ i, state, error: 'framing' });
        break;
      }
      if (g.fire && g.turbo && g.fuel < 0.999) results.errors.push('turbo on fire');
      if (state !== g.state) {
        state = g.state;
        age = 0;
      } else age += dt;
      if (state === 'loose') results.longestChase = Math.max(age, results.longestChase);
      const finite = [p.x, p.y, p.z, player.root.yaw, b.x, b.y, b.z, b.vx, b.vy, b.vz, ...b.q].every(
        Number.isFinite,
      );
      if (
        !finite ||
        player.uB.value.some((m) => m.elements.some((x) => !Number.isFinite(x))) ||
        p.y < -0.01 ||
        b.y < 0.118 ||
        g.balls.length !== 1 ||
        Math.abs(b.z) > 9 ||
        b.x > 0 ||
        b.x < -16.2
      ) {
        results.errors.push({ i, state, p: p.toArray(), ball: [b.x, b.y, b.z] });
        break;
      }
      if (age > (state === 'loose' ? 8 : state === 'ready' ? 15 : 5)) {
        results.stuck.push({ i, state, p: p.toArray(), ball: [b.x, b.y, b.z] });
        break;
      }
    }
    results.longestChase = +results.longestChase.toFixed(2);
    streak = 0;
    kind = 'line';
    g.take('line');
    for (let i = 0; i < 6000 && !g.over; i++) {
      if (g.state === 'ready') g.press(1000);
      if (g.state === 'load' && g.meter >= 0.75) g.release(1425.6);
      advance();
    }
    results.line = [g.baskets, g.shot, finished];
    if (g.shot !== 10 || finished !== 1) results.errors.push('free throws');
    if (
      !['jump', 'layup', 'dunk', 'line'].every((k) => results.shots[k]?.attempts > 0) ||
      results.moves.length !== 9
    )
      results.errors.push('coverage');
    g.take();
    g.press(0);
    g.release(65);
    for (let i = 0; i < 30; i++) advance();
    if (g.state !== 'ready' || g.shot !== 0) results.errors.push('pump fake');
    g.press(1000);
    for (let i = 0; i < 60; i++) advance();
    if (g.state !== 'load' || g.shot !== 0 || g.meter !== 1) results.errors.push('hold');
    g.cancel();
    g.take();
    g.move.x = 1;
    g.sprint = true;
    for (let i = 0; i < 330; i++) advance();
    if (!g.exhausted || g.fuel > 1e-6) results.errors.push('turbo exhaustion');
    g.move.x = 0;
    g.sprint = false;
    for (let i = 0; i < 210; i++) advance();
    if (g.exhausted || g.fuel < 0.99999) results.errors.push('turbo recovery');
    // Check each new combination from a stationary start and at speed.
    // Count real floor impacts and compare the receiving side to the first hand.
    results.handles = {};
    for (const [name, expected, crosses] of [
      ['twoStep', 2, false],
      ['hesitation', 1, true],
      ['hang', 1, false],
      ['shammgod', 2, true],
    ]) {
      for (const moving of [false, true]) {
        g.take();
        g.put(-6, 0);
        g.move.x = moving ? -1 : 0;
        g.cross(name);
        let impacts = 0,
          frames = 0;
        while (g.state === 'cross' && frames++ < 180) {
          const v = b.vy;
          g.step(1 / 120);
          if (b.y < 0.17 && v < 0 && b.vy > 0) impacts++;
        }
        const local = player.root.from(p.clone().set(b.x, b.y, b.z));
        results.handles[name + (moving ? 'Drive' : '')] = [
          impacts,
          Math.round((frames * 1000) / 120),
          +local.x.toFixed(2),
        ];
        if (
          g.state !== 'ready' ||
          impacts !== expected ||
          local.x < 0 !== crosses ||
          Math.abs(local.x) > 0.85
        )
          results.errors.push(name);
      }
    }
    const practice = window.setup({ onScore() {}, onEnd() {} });
    const drill = practice.game;
    results.dunkChecks = {};
    for (const style of ['one', 'two', 'mill', 'spin', 'legs', 'pump', 'walk', 'flip']) {
      drill.take();
      drill.move.x = -1;
      drill.sprint = true;
      for (let j = 0; j < 28; j++) drill.step(1 / 120);
      drill.style = style;
      drill.press(0);
      if (drill.drive()?.style !== style) results.errors.push('takeoff ' + style);
      drill.release(60);
      drill.move.x = 0;
      drill.sprint = false;
      let airborne = false;
      for (let j = 0; j < 480; j++) {
        drill.step(1 / 120);
        airborne ||= practice.player.root.pos.y > 0.4;
        if (!practice.framed(1 / 120)) {
          results.errors.push('camera ' + style);
          break;
        }
        if (drill.state === 'loose' && drill.last !== null) break;
      }
      results.dunkChecks[style] = drill.last;
      if (
        !airborne ||
        drill.shot !== 1 ||
        drill.last === null ||
        drill.state !== 'loose' ||
        practice.player.root.pos.y > 0.015
      )
        results.errors.push('landing ' + style);
    }
    // Replay identical input across several distances. Reset the random
    // stream at release to compare the same scatter samples at each spot.
    results.perfect = {};
    for (const d of ['line', 4.4, 5.5, 7.4, 10, 12.73]) {
      const mix = { clean: 0, rim: 0, glass: 0, miss: 0 };
      for (let i = 1; i <= samples; i++) {
        seed = i * 47099;
        drill.take(d === 'line' ? 'line' : 'free');
        if (d !== 'line') drill.put(-12.73 + d, 0);
        for (let j = 0; j < 110; j++) drill.step(1 / 120);
        drill.press(0);
        for (let j = 0; j < 51; j++) drill.step(1 / 120);
        seed = i * 47099;
        drill.release(425.6);
        for (let j = 0; j < 550 && drill.last === null; j++) drill.step(1 / 120);
        if (drill.last === null) results.errors.push('unresolved shot at ' + d);
        const ball = drill.balls[0];
        mix[!drill.last ? 'miss' : ball.glass ? 'glass' : ball.touch ? 'rim' : 'clean']++;
      }
      results.perfect[d] = mix;
      if (!mix.clean || !mix.rim || mix.miss > samples * 0.1) results.errors.push('release mix at ' + d);
    }
    return results;
  }, count);
  console.log(JSON.stringify(report, null, 2));
  if (report.errors.length || report.stuck.length || report.frames !== 28800) process.exitCode = 1;
} finally {
  await browser.close();
}
