// Measure the skinned joints, not the animation targets. Sample both sides at 120 Hz.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Scene} from 'three';
import {makePlayer} from './src/basketball/player.js';
import {makeGame} from './src/basketball/simulation.js';

window.setup=()=>{
  const rig=makePlayer(new Scene(),{mobile:true}),noop=()=>{};
  const g=makeGame({player:rig,Sound:new Proxy({},{get:()=>noop}),hoop:{shake:noop,flex:noop,net:{sync:noop}},cheer:noop,onScore:noop,onEnd:noop});
  const point=k=>rig.J[k].clone().applyMatrix4(rig.uB.value[rig.BI[k]]);
  const arm=s=>{
    const shoulder=point('arm'+s),elbow=point('fore'+s),wrist=point('hand'+s);
    const upper=elbow.clone().sub(shoulder),lower=wrist.clone().sub(elbow);
    const finger=rig.J['tip'+s].clone().sub(rig.J['hand'+s]).transformDirection(rig.uB.value[rig.BI['hand'+s]]);
    return {wrist,upper,lower,finger};
  };
  return {g,rig,arm,point};
};`,
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const report = await page.evaluate(() => {
    const { g, arm, rig, point } = window.setup(),
      deg = 180 / Math.PI;
    const results = {};
    for (const action of [
      'idle',
      'run',
      'cut',
      'cross',
      'legs',
      'twoStep',
      'hesitation',
      'hang',
      'shammgod',
      'movingShammgod',
      'behind',
      'jump',
      'free',
      'drive',
      'spin',
      'back',
    ]) {
      g.take(action === 'free' ? 'line' : 'free');
      if (action !== 'free') g.put(-4, 0);
      const step = () => g.step(1 / 120);
      for (let i = 0; i < 120; i++) step();
      const prev = {};
      const m = (results[action] = { upper: 0, lower: 0, hand: 0, flex: 0, bend: 0, lean: 0, overlap: 0 });
      if (['run', 'cut', 'drive', 'movingShammgod', 'spin', 'back'].includes(action)) {
        g.move.x = action === 'back' ? 1 : -1;
        g.sprint = action === 'run' || action === 'spin';
      } else if (['jump', 'free'].includes(action)) g.press(0);
      else if (action !== 'idle') g.cross(action);
      const movingHandle = ['drive', 'movingShammgod', 'spin', 'back'].includes(action);
      for (let i = 0; i < (movingHandle ? 240 : 142); i++) {
        if (i === 51 && (action === 'jump' || action === 'free')) g.release(425.6);
        if (i === 60 && action === 'cut') {
          g.move.x = 0;
          g.move.z = -1;
        }
        if (i === 60 && action === 'drive') g.cross('twoStep');
        if (i === 60 && action === 'movingShammgod') g.cross('shammgod');
        if (i === 60 && (action === 'spin' || action === 'back')) g.cross();
        if (i === 60 && movingHandle && g.state !== 'cross') throw new Error(action + ' failed to start');
        step();
        const left = arm('L'),
          right = arm('R');
        const pos = rig.ball.position;
        const torso = point('neck').sub(point('hips')).normalize();
        m.lean = Math.max(m.lean, Math.acos(torso.y) * deg);
        if (g.state === 'fly' && !m.release) {
          m.release = [pos.y, left.wrist.y, right.wrist.y, left.wrist.distanceTo(pos)].map(
            (v) => +v.toFixed(3),
          );
        }
        if (left.wrist.distanceTo(right.wrist) < 0.14) m.overlap++;
        for (const [s, a] of [
          ['L', left],
          ['R', right],
        ]) {
          const p = prev[s] || a;
          const up = a.upper.angleTo(p.upper) * deg;
          const lower = a.lower.angleTo(p.lower) * deg;
          m.upper = Math.max(m.upper, up);
          m.lower = Math.max(m.lower, lower);
          m.hand = Math.max(m.hand, a.finger.angleTo(p.finger) * deg);
          m.flex = Math.max(m.flex, a.upper.angleTo(a.lower) * deg);
          m.bend = Math.max(m.bend, a.finger.angleTo(a.lower) * deg);
          prev[s] = a;
        }
      }
      for (const k of Object.keys(m)) if (typeof m[k] === 'number') m[k] = +m[k].toFixed(2);
    }
    return results;
  });
  console.table(report);
  // Regression limits for this stylized rig at 120 Hz, including landing squash.
  // Upper, lower and hand are direction changes per tick. Flex, bend and lean
  // are absolute angles. Wrist separation is a proxy for overlapping hands.
  for (const [action, m] of Object.entries(report)) {
    assert(Object.values(m).flat().every(Number.isFinite), action + ' has invalid joint data');
    assert(m.upper < 16 && m.lower < 16 && m.hand < 18, action + ' arm snapped');
    assert(m.flex <= 142 && m.bend <= 83, action + ' exceeded the elbow or wrist limit');
    assert.equal(m.overlap, 0, action + ' wrists came within 14 cm');
  }
  for (const move of ['shammgod', 'movingShammgod']) {
    assert(report[move].lean < 50, move + ' leaned too far during the reach');
  }
  for (const action of ['jump', 'free']) {
    const [height, left, right, gap] = report[action].release;
    assert(left > right + 0.1 && gap < 0.32, action + ' lost the left-hand finish');
    if (action === 'jump') assert(height > 2.18, 'Jumper lost its high release');
  }
} finally {
  await browser.close();
}
