import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ideal, release, windowFor, velocity } from '../src/shot.mjs';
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
test('distance changes timing and a centred release reaches the rim', () => {
  assert.ok(windowFor(7.24) < windowFor(3));
  for (const distance of [1, 4.25, 7.24, 11]) {
    assert.equal(release(ideal, distance).offset, 0);
    assert.ok(release(0.2, distance).offset < 0);
    assert.ok(release(0.55, distance).offset > 0);
    const start = [-0.22, 2.09, distance],
      end = [0, 3.05, 0],
      seconds = 1;
    const v = velocity(start, end, seconds);
    for (let i = 0; i < 3; i++)
      assert.ok(Math.abs(start[i] + v[i] * seconds - (i === 1 ? 4.905 : 0) - end[i]) < 0.0001);
  }
});
