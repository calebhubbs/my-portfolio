import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ideal, fill, actionFor, windowFor, halfCourt } from '../src/shot.mjs';
import { HOOP, M, R, makeBall, step, reset, aim, rim, net } from '../src/basketball/physics.mjs';
const read = (path) => fs.readFileSync('build/' + path, 'utf8');
test('published pages have titles, body and working local file references', () => {
  for (const name of ['index', 'text/index', 'about/index', 'work/rebuilding-bible-com/index']) {
    const html = read(name + '.html');
    assert.match(html, /<title[^>]*>.+<\/title>/);
    assert.equal(html.match(/<h1[ >]/g).length, 1);
    for (const [, path] of html.matchAll(/(?:src|srcSet|href|data-art)="(\/[^"#]*)/gi))
      assert.ok(fs.existsSync('build' + path), path);
  }
});
test('no header location or wordmark, and the game stays split out', () => {
  const home = read('index.html');
  assert.doesNotMatch(home.split('<body>')[1], /Oklahoma City|wordmark|logo/i);
  assert.match(home, /Explore my work/);
  assert.match(home, /Validated for 2M\+ concurrent viewers/);
  const { files, entrypoints } = JSON.parse(read('asset-manifest.json'));
  assert.ok(files['game.js']);
  assert.ok(!entrypoints.includes(files['game.js'].slice(1)));
  assert.doesNotMatch(read(files['main.js'].slice(1)), /WebGLRenderer/);
});

test('shot timing and action thresholds use seconds and metres', () => {
  assert.equal(fill, 0.56);
  assert.ok(Math.abs(ideal - 0.4256) < 1e-9);
  for (const [feet, ms] of [
    [10, 46],
    [18, 38],
    [23.75, 29],
    [28, 21],
    [halfCourt / 0.3048, 7],
  ]) {
    assert.equal(windowFor(feet * 0.3048), ms / 1000);
    assert.equal(windowFor(feet * 0.3048, true), (ms * 1.35) / 1000);
  }
  assert.equal(actionFor(20 * 0.3048, true, true), 'dunk');
  assert.equal(actionFor(20 * 0.3048 + 0.01, true, true), 'shoot');
  assert.equal(actionFor(3, false, true), 'shoot');
  assert.equal(actionFor(14 * 0.3048, false, false), 'layup');
  assert.equal(actionFor(14 * 0.3048 + 0.01, true, false), 'shoot');
});

function drop(hz, initial, duration = 1) {
  reset();
  const b = Object.assign(makeBall(), initial);
  let goals = 0;
  for (let i = 0; i < hz * duration; i++) step([b], 1 / hz, () => goals++);
  return { b, goals };
}

test('1 ms physics is independent of frame rate, with a flexible rim and net', () => {
  assert.equal(M, 0.624);
  assert.equal(R, 0.119);
  assert.equal(HOOP.y, 3.048);
  assert.equal(HOOP.r - HOOP.rod, 0.2286);
  const initial = { x: HOOP.x, y: 4, vy: -2, wz: -14 };
  const a = drop(30, initial);
  assert.equal(a.goals, 1);
  assert.deepEqual(drop(60, initial), a);
  assert.deepEqual(drop(144, initial), a);
  assert.ok(net.v.some((v) => Math.abs(v) > 0.001));
  assert.equal(drop(60, { ...initial, x: HOOP.x + 0.7 }).goals, 0);
  assert.equal(drop(60, { x: HOOP.x, y: 2.94, vy: 4 }, 0.08).goals, 0);
  drop(1000, { x: HOOP.x + HOOP.r, y: 3.2, vy: -5 }, 0.012);
  assert.ok(Math.abs(rim.v) > 0);
});

test('a clean angled entry pulls the lower net along, releases the ball and settles', () => {
  reset();
  const rest = net.p.slice();
  const ball = Object.assign(makeBall(), {
    x: HOOP.x + 0.067, y: HOOP.y + 0.1, vx: -4.3, vy: -4.8, wz: -17,
  });
  const skirt = net.p.length - 12 * 3;
  let goals = 0, sweep = 0, returnSwing = 0, lift = 0;
  for (let ms = 0; ms < 1000; ms++) {
    step([ball], 0.001, () => goals++);
    let x = 0, y = 0;
    for (let i = skirt; i < net.p.length; i += 3) {
      x += (net.p[i] - rest[i]) / 12;
      y += (net.p[i + 1] - rest[i + 1]) / 12;
    }
    sweep = Math.min(sweep, x);
    lift = Math.max(lift, y);
    if (ms > 200) returnSwing = Math.max(returnSwing, x);
    if (ms === 199) {
      assert.equal(goals, 1);
      assert.equal(ball.touch, 0);
      assert.ok(ball.y < HOOP.y - 0.43 - R && ball.vy < 0, 'ball clears the skirt');
      assert.ok(Math.abs(ball.vx) < 3, 'net absorbs horizontal momentum');
    }
  }
  assert.ok(sweep < -0.08 && lift > 0.06 && returnSwing > 0.01);
  assert.ok(net.p.every((v, i) => Math.abs(v - rest[i]) < 0.01), 'knots settle');
  assert.equal(goals, 1);
});

test('backspin and drag affect flight, glass and floor return the ball', () => {
  const { b } = drop(1000, { x: -6, y: R + 0.001, vy: -4 }, 0.001);
  assert.ok(Math.abs(b.vy / 4 - 0.77) < 0.015);
  assert.ok(drop(1000, { x: -12.9, y: 3.6, vx: -5 }, 0.03).b.vx > 0);
  const start = { x: -3, y: 3, vx: -6 };
  const flat = drop(60, start, 0.5).b;
  assert.ok(Math.abs(flat.vx) < 6);
  assert.ok(drop(60, { ...start, wz: -18 }, 0.5).b.y > flat.y);
});

test('a centred release can score and the same launch with lateral error misses', () => {
  const theta = (52 * Math.PI) / 180;
  const { sp, w } = aim([-8.4, 2.1, 0], theta, 0.018, 3);
  const shot = { x: -8.4, y: 2.1, vx: -Math.cos(theta) * sp, vy: Math.sin(theta) * sp, wz: w[2] };
  assert.equal(drop(60, shot, 2).goals, 1);
  assert.equal(drop(60, { ...shot, vz: 0.8 }, 2).goals, 0);
});

test('every sitemap page has unique search metadata and matching structured data before hydration', () => {
  const site = 'https://www.calebhubbs.com';
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(urls, ['/', '/text/', '/about', '/work/rebuilding-bible-com'].map(p => site + p));
  assert.ok(read('robots.txt').includes('Sitemap: ' + site + '/sitemap.xml'));
  const titles = new Set(), descriptions = new Set();
  for (const url of urls) {
    const html = read(new URL(url).pathname.slice(1).replace(/\/?$/, '/') + 'index.html');
    const scripts = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)];
    assert.equal(scripts.length, 1);
    const page = JSON.parse(scripts[0][1]);
    assert.equal(page.url, url);
    assert.equal(page['@type'], url.includes('/work/') ? 'TechArticle' : 'ProfilePage');
    const person = page.author || page.mainEntity;
    assert.equal(person.name, 'Caleb Hubbs');
    assert.ok(person.sameAs.includes('https://www.linkedin.com/in/calebhubbs'));
    assert.ok(fs.existsSync('build' + new URL(person.image).pathname));
    assert.ok(html.includes('rel="canonical" href="' + url + '"'));
    assert.ok(html.includes('property="og:url" content="' + url + '"'));
    assert.doesNotMatch(html, /noindex/);
    const meta = (key) => html.match(new RegExp('(?:name|property)="' + key + '" content="([^"]+)"'))[1];
    const title = html.match(/<title[^>]*>([^<]+)<\/title>/)[1];
    for (const prefix of ['og', 'twitter']) {
      assert.equal(meta(prefix + ':title'), title);
      assert.equal(meta(prefix + ':description'), meta('description'));
      assert.ok(fs.existsSync('build' + new URL(meta(prefix + ':image')).pathname));
    }
    titles.add(title);
    descriptions.add(meta('description'));
  }
  assert.equal(titles.size, urls.length);
  assert.equal(descriptions.size, urls.length);
  assert.match(read('404.html'), /noindex/);
});
