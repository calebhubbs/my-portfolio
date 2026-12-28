// Record consecutive simulation frames of each action using the same Three scene and rig.
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const close = process.argv.includes('--close');
const dir = 'node_modules/.cache/' + (close ? 'motion-review' : 'court-review');
mkdirSync(dir, { recursive: true });
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {WebGLRenderer} from 'three';
import {createArena} from './src/basketball/arena.js';
import {makeGame} from './src/basketball/simulation.js';
import {Sound} from './src/basketball/audio.js';
import {HOOP} from './src/basketball/physics.mjs';
window.setup=()=>{
const canvas=document.querySelector('canvas');
const renderer=new WebGLRenderer({canvas});
const view=createArena(canvas,false,false,renderer,true);
view.resize();
const g=makeGame({...view,Sound,onEnd(){},onScore(){},fx:view.effect});
window.court={g,view,canvas,HOOP};
return view.player.ready;
};
`,
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader'],
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(-1000));
  });
  await page.route('http://court.local/**', (route) =>
    route.fulfill(
      route.request().url().endsWith('webp')
        ? { contentType: 'image/webp', body: readFileSync('public/images/figure-face.webp') }
        : { contentType: 'text/html', body: '<canvas style="width:640px;height:360px"></canvas>' },
    ),
  );
  await page.goto('http://court.local/');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => window.setup());
  for (const name of process.argv.slice(2).filter((s) => s !== '--close')) {
    const { image, log } = await page.evaluate(
      ([name, close]) => {
        const [action, frame] = name.split('-');
        const { view, g, canvas, HOOP } = window.court;
        const basket = action === 'rim' || action === 'net';
        const random = Math.random;
        const sheet = document.createElement('canvas');
        sheet.width = 1200;
        sheet.height = 225 * 3;
        const ctx = sheet.getContext('2d'),
          log = [];
        const step = () => {
          g.step(1 / 120);
          g.step(1 / 120);
          view.update(g, 1 / 60);
        };
        g.take(action === 'free' ? 'line' : 'free');
        const moving = ['run', 'cut', 'drive'].includes(action);
        if (moving) g.put(-4, 0);
        if (action === 'layup') g.put(-8.8, 1.4);
        const handle = ['cross', 'twoStep', 'hesitation', 'hang', 'shammgod', 'legsCross', 'behind'].includes(
          action,
        );
        if (handle) g.put(-12.1, -3.95);
        const dunk = ['one', 'two', 'pump', 'mill', 'legs', 'spin', 'flip', 'walk'].includes(action);
        for (let i = 0; i < 55; i++) step();
        if (moving || action === 'layup' || dunk) {
          g.move.x = -1;
          g.sprint = dunk || action === 'run';
        }
        if (dunk || action === 'layup') {
          for (let i = 0; i < 14; i++) step();
          g.style = dunk ? action : null;
          g.press(0);
          g.release(60);
        } else if (handle) g.cross(action === 'legsCross' ? 'legs' : action);
        else if (!moving && action !== 'idle') g.press(0);
        const start = frame
          ? Number(frame)
          : action === 'cut' || action === 'drive'
            ? 25
            : basket
              ? 90
              : action === 'run'
                ? 7
                : dunk
                  ? 16
                  : 0;
        const stride = frame
          ? 1
          : handle
            ? ['twoStep', 'shammgod'].includes(action)
              ? 6
              : 4
            : action === 'fake'
              ? 3
              : basket
                ? 2
                : action === 'run'
                  ? 4
                  : dunk
                    ? 8
                    : action === 'layup'
                      ? 9
                      : 6;
        for (let i = 0; i <= start + 8 * stride; i++) {
          if (i === 30 && action === 'cut') {
            g.move.x = 0;
            g.move.z = -1;
          }
          if (i === 30 && action === 'drive') g.cross('twoStep');
          if (i === 4 && action === 'fake') g.release(65);
          if (i === 26 && !dunk && !handle) {
            // Repeat release variations for close-up reviews of two different entries.
            if (basket) {
              let seed = (action === 'rim' ? 3 : 1) * 47099;
              Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            }
            g.release(425.6);
          }
          step();
          if (i < start || (i - start) % stride) continue;
          if (close && basket) {
            const c = view.cam;
            c.position.set(HOOP.x + 0.75, HOOP.y - 0.32, 2.6);
            c.lookAt(HOOP.x, HOOP.y - 0.22, 0);
            c.fov = 21;
          } else if (close) {
            // Follow the player for close inspection. The game uses the broadcast camera.
            const p = view.player.root.pos,
              c = view.cam;
            const a = handle ? 1.45 : action === 'cut' ? 0.78 : 1.35;
            c.position.set(p.x + 5 * Math.cos(a), 1.38, p.z + 5 * Math.sin(a));
            c.lookAt(p.x, action === 'jump' ? 1.23 : 0.95, p.z);
            c.fov = action === 'jump' ? 31 : 23;
          }
          view.render();
          const n = log.length;
          ctx.drawImage(canvas, (n % 3) * 400, Math.floor(n / 3) * 225, 400, 225);
          const b = g.balls[0];
          log.push([i, g.state, ...[b.x, b.y, b.z].map((x) => +x.toFixed(2)), b.touch]);
        }
        Math.random = random;
        return { image: sheet.toDataURL('image/jpeg', 0.91), log };
      },
      [name, close],
    );
    writeFileSync(dir + '/' + name + '.jpg', Buffer.from(image.split(',')[1], 'base64'));
    console.log(name, JSON.stringify(log));
  }
} finally {
  await browser.close();
}
