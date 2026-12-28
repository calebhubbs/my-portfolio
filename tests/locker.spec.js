const { test, expect } = require('@playwright/test');
test('work, detail, back, focus and secondary panels', async ({ page }) => {
  const errors = [],
    files = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => files.push(r.url()));
  await page.goto('/');
  const cta = page.getByText('Explore my work');
  await cta.click();
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await page.locator('.list [data-open="p0"]').click();
  await expect(page.locator('#active-heading')).toHaveText('Rebuilding Bible.com');
  await page.locator('[data-panel="p0"] .next').click();
  await expect(page.locator('#active-heading')).toHaveText('Getting Bible.com indexed');
  await page.keyboard.press('Escape');
  await expect(cta).toBeFocused();
  for (const id of ['career', 'about', 'contact']) {
    await page.locator('nav [data-open="' + id + '"]').click();
    await expect(page.locator('[data-panel="' + id + '"]')).toBeVisible();
    if (id === 'career') {
      await expect(page.locator('summary')).toHaveCount(5);
      await page.locator('summary').first().click();
      await expect(page.locator('details[open]')).toHaveCount(1);
    }
    await page.locator('#detail [data-close]').click();
    await expect(page.locator('#detail')).toBeHidden();
  }
  expect(files.some((s) => s.includes('.chunk.js'))).toBe(false);
  expect(errors).toEqual([]);
});
test('small, tablet and desktop layouts fit and article navigation works', async ({ page }, testInfo) => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 840],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    for (const url of ['/', '/text/', '/about', '/work/rebuilding-bible-com']) {
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      const label = url.split('/').filter(Boolean).pop() || 'home';
      await page.screenshot({ path: testInfo.outputPath(label + '-' + width + '.png') });
      const last = await page.locator('nav a').last().boundingBox();
      expect(last.x + last.width).toBeLessThanOrEqual(width);
      const name = await page.locator('h1').evaluate((h) => h.scrollWidth - h.clientWidth);
      expect(name).toBeLessThanOrEqual(2);
    }
  }
});
test('no scripts required for portfolio links', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  page.setDefaultTimeout(10000);
  for (const path of ['/', '/about', '/work/rebuilding-bible-com', '/text/']) {
    const response = await page.goto(path);
    expect(response.status()).toBe(200);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://www.calebhubbs.com' + path);
  }
  await page.goto('/#contact');
  await expect(page.locator('.email')).toBeVisible();
  await page.goto('/#work');
  await expect(page.locator('[data-panel=work] .row')).toHaveCount(7);
  await page.locator('.row[data-open=p1]').click();
  await expect(page.locator('[data-panel=p1]')).toBeVisible();
  await page.locator('.static-exit').click();
  await page.locator('nav [data-open="work"]').click();
  await page.getByRole('link', { name: 'Rebuilding Bible.com' }).click();
  await expect(page.locator('h1')).toHaveText('Rebuilding Bible.com');
  await page.close();
});
for (const mobile of [false, true]) {
  test(
    'shoot, collect the ball and exit ' + (mobile ? 'touch' : 'desktop'),
    async ({ browser, baseURL }, testInfo) => {
      const page = await browser.newPage({
        baseURL,
        viewport: mobile ? { width: 390, height: 844 } : { width: 1100, height: 720 },
        hasTouch: mobile,
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto('/');
      await page.locator('nav [data-open="play"]').click();
      await expect(page.locator('#court canvas')).toBeVisible({ timeout: 10000 });
      await page.locator('.leave').waitFor();
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      await page.screenshot({ path: testInfo.outputPath('court.png') });
      // Timestamp the input at its source so a busy WebGL command queue
      // cannot change the duration between press and release.
      const client = await page.context().newCDPSession(page);
      const timestamp = Date.now() / 1000;
      if (mobile) {
        await expect(page.locator('#move')).toBeVisible();
        const { x, y, width, height } = await page.locator('#shoot').boundingBox();
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          timestamp,
          touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
        });
        await page.waitForTimeout(210);
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          timestamp: timestamp + 0.21,
          touchPoints: [],
        });
      } else {
        const key = { code: 'Space', key: ' ', windowsVirtualKeyCode: 32 };
        await client.send('Input.dispatchKeyEvent', { ...key, type: 'keyDown', timestamp });
        await client.send('Input.dispatchKeyEvent', { ...key, type: 'keyUp', timestamp: timestamp + 0.235 });
      }
      await expect(page.locator('.hint')).toHaveText('Early');
      await expect(page.locator('.game-hud')).toHaveText('0 / 1 made');
      await page.keyboard.down('Space');
      await expect(page.locator('.hint')).toContainText(/release in green|Layup/, { timeout: 20000 });
      await page.keyboard.up('Space');
      await page.locator('.leave').click();
      await expect(page.locator('#court canvas')).toHaveCount(0);
      await expect(page.locator('nav [data-open="play"]')).toBeFocused();
      expect(errors).toEqual([]);
      await page.close();
    },
  );
}
test('network failure leaves an accessible way back to the locker', async ({ page }) => {
  await page.route('**/static/js/game.*.chunk.js', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Play', exact: true }).click();
  await expect(page.locator('#retry')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Caleb Hubbs' })).toBeVisible();
  await page.locator('.intro .action').click();
  await expect(page.locator('#active-heading')).toHaveText('Projects');
});
test('tap the mobile shoebox and use the deep link directly', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  await page.goto('/');
  await page.locator('.hot[data-open="p0"]').tap();
  await expect(page.locator('#active-heading')).toHaveText('Rebuilding Bible.com');
  await page.reload();
  await expect(page.locator('#active-heading')).toHaveText('Rebuilding Bible.com');
  await page.locator('#detail [data-close]').tap();
  await expect(page.locator('#detail')).toBeHidden();
  await page.close();
});
test('a centered release scores and updates the counter', async ({ page }) => {
  await page.goto('/');
  await page.locator('nav [data-open=play]').click();
  await expect(page.locator('#court canvas')).toBeVisible({ timeout: 10000 });
  // Simulate exactly 430 ms of input even on a slow software renderer.
  await page.evaluate(() => {
    // Hold release variance repeatable for this single shot. The court bot
    // samples a full range of releases through the same physics.
    let seed = 47099;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const t = performance.now();
    for (const [name, stamp] of [
      ['keydown', t],
      ['keyup', t + 430],
    ]) {
      const event = new KeyboardEvent(name, { code: 'Space', bubbles: true });
      Object.defineProperty(event, 'timeStamp', { value: stamp });
      window.dispatchEvent(event);
    }
  });
  await expect(page.locator('.game-hud')).toHaveText('1 / 1 made', { timeout: 15000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('#game')).toBeHidden();
});

test('fresh visits stay under 500 KB and do not fetch the game', async ({ browser, baseURL }) => {
  for (const [width, height] of [[390, 844], [1440, 840]]) {
    const page = await browser.newPage({ baseURL, viewport: { width, height } });
    const requests = [];
    page.on('requestfinished', request => requests.push(request));
    await page.goto('/', { waitUntil: 'networkidle' });
    const sizes = await Promise.all(requests.map(request => request.sizes()));
    const bytes = sizes.reduce((n, r) => n + r.responseBodySize + r.responseHeadersSize, 0);
    console.log(width, 'px, local response bytes including headers:', bytes);
    expect(requests.some(r => r.url().includes('.chunk.js'))).toBe(false);
    expect(requests.filter(r => r.url().endsWith('room.webp'))).toHaveLength(1);
    expect(requests.some(r => r.url().endsWith('.jpg'))).toBe(false);
    await page.locator('.story-link').click();
    await expect(page.locator('.story-portrait img')).toBeVisible();
    await expect.poll(() => page.locator('.story-portrait img').evaluate(img => img.naturalWidth)).toBe(256);
    expect(bytes).toBeLessThan(500000);
    await page.close();
  }
});

test('keyboard focus, all projects, Back and case study round trip', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.hot[data-open=p0] span')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Enter');
  const rows = page.locator('[data-panel=work] .row');
  await expect(rows).toHaveCount(7);
  for (let i = 0; i < 7; i++) {
    await rows.nth(i).click();
    await expect(page.locator('[data-panel=p' + i + '] h2')).toBeFocused();
    await page.locator('.all').click();
  }
  await page.goBack();
  await expect(page.locator('.intro .action')).toBeFocused();
  await page.locator('.hot[data-open=p0]').click();
  await page.getByText('Read the case study').click();
  await expect(page.locator('h1')).toHaveText('Rebuilding Bible.com');
  await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
  await page.goBack();
  await expect(page.locator('#active-heading')).toHaveText('Rebuilding Bible.com');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.hot[data-open=p0]')).toBeFocused();
});

test('legacy links, clipboard denial, mail and external destinations', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
    });
  });
  await page.goto('/#work');
  await expect(page.locator('#active-heading')).toHaveText('Projects');
  await page.goto('/#contact');
  await expect(page.locator('#active-heading')).toHaveText('Get in touch');
  await page.getByText('Copy email').click();
  await expect(page.locator('.copy')).toHaveText("Couldn't copy");
  for (const [name, url] of [
    ['calebhubbs33@gmail.com', 'mailto:calebhubbs33@gmail.com'],
    ['LinkedIn', 'https://www.linkedin.com/in/calebhubbs'],
    ['GitHub', 'https://github.com/calebhubbs'],
  ]) {
    await expect(page.getByRole('link', { name })).toHaveAttribute('href', url);
  }
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
  await page.locator('.hot[data-open=p6]').click();
  await page.locator('.all').click();
  await page.locator('.row[data-open=p5]').click();
  await expect(page.getByText('Visit Community Legal')).toHaveAttribute('href', 'https://communitylegal-tx.org/');
});

test('only explicit play starts a session, and both objects can reopen it', async ({ page }) => {
  const chunks = [];
  page.on('request', request => {
    if (request.url().includes('.chunk.js')) chunks.push(request.url());
  });
  await page.goto('/#play', { waitUntil: 'networkidle' });
  expect(chunks).toEqual([]);
  for (const label of ['Shoot around', 'Play basketball']) {
    const link = page.getByRole('link', { name: label, exact: true });
    await link.click();
    await expect(page.locator('#court canvas')).toHaveCount(1, { timeout: 10000 });
    await expect(page.locator('.game-hud')).toHaveText('0 / 0 made');
    await page.goBack();
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(link).toBeFocused();
  }
});

test('closing during import discards the late module', async ({ page }) => {
  let release;
  const paused = new Promise(resolve => { release = resolve; });
  const pattern = '**/static/js/game.*.chunk.js';
  await page.route(pattern, async route => {
    await paused;
    await route.continue();
  });
  await page.goto('/');
  const request = page.waitForRequest(pattern);
  await page.locator('nav [data-open=play]').click();
  await request;
  await page.keyboard.press('Escape');
  await expect(page.locator('#game')).toBeHidden();
  const finished = page.waitForResponse(pattern);
  release();
  await finished;
  await page.waitForLoadState('networkidle');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.locator('nav [data-open=play]').click();
  await expect(page.locator('canvas')).toHaveCount(1, { timeout: 10000 });
  await page.locator('.leave').click();
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('failed WebGL initialization leaves a keyboard exit', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await page.locator('nav [data-open=play]').click();
  await expect(page.locator('#retry')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('nav [data-open=play]')).toBeFocused();
});

test('artwork targets and mobile dialog scrolling', async ({ page }, testInfo) => {
  await page.goto('/');
  for (const name of ['about', 'running', 'career', 'contact']) {
    await page.locator('.hot[data-open=' + name + ']').click();
    await expect(page.locator('[data-panel=' + name + ']')).toBeVisible();
    await page.locator('#detail-photo').evaluate(img => img.decode());
    await page.keyboard.press('Escape');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [[1440, 840], [320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.locator('nav [data-open=work]').click();
    await page.locator('.row[data-open=p0]').click();
    await expect(page.locator('#active-heading')).toHaveText('Rebuilding Bible.com');
    await page.locator('#detail-photo').evaluate(img => img.decode());
    await page.screenshot({ path: testInfo.outputPath('project-' + width + '.png') });
    await expect(page.locator('#active-heading')).toHaveCSS('animation-name', 'none');
    await page.locator('[data-panel=p0] .next').scrollIntoViewIfNeeded();
    await expect(page.locator('#detail [data-close]')).toBeInViewport();
    await page.locator('#detail [data-close]').click();
    await expect(page.locator('#detail')).toBeHidden();
  }
});

test('select moves by keyboard and swipe, switch modes, and opt in to sound', async ({
  browser,
  baseURL,
}, testInfo) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.locator('nav [data-open=play]').click();
  const court = page.locator('#court');
  await expect(court.locator('canvas')).toBeVisible({ timeout: 10000 });
  const hint = court.locator('.hint');
  const meter = court.locator('.meter');
  await expect(meter).toBeHidden();
  // Observe short moves even when a software frame takes longer than the polling interval.
  await page.evaluate(() => {
    window.moves = [];
    new MutationObserver(() => window.moves.push(document.querySelector('#court .hint').textContent)).observe(
      document.querySelector('#court .hint'),
      { childList: true, subtree: true },
    );
  });
  await page.keyboard.press('Digit1');
  await expect.poll(() => page.evaluate(() => window.moves)).toContain('Two-step');
  await expect(hint).toContainText('Hold Shoot');
  const client = await page.context().newCDPSession(page);
  const box = await court.locator('#cross').boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await expect(hint).toContainText('↓ Shammgod');
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 44 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => window.moves)).toContain('Shammgod');
  await expect(hint).toContainText('Hold Shoot');
  const audio = court.locator('.audio');
  await expect(audio).toHaveText('Sound off');
  await audio.tap();
  await expect(audio).toHaveText('Sound on');
  await court.locator('[data-mode=line]').tap();
  await expect(court.locator('.points')).toHaveText('FT 1 / 10');
  await expect(court.locator('#cross')).toBeHidden();
  await page.keyboard.down('Space');
  await expect(meter).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('free-throw.png') });
  await page.keyboard.up('Space');
  await expect(meter).toBeHidden();
  await expect(court.locator('.game-hud')).toHaveText('0 / 1 made');
  await page.keyboard.press('Escape');
  await expect(court.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
  await page.close();
});

test('career clipboard stays readable and the team print keeps the full photo', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const clipboard = page.locator('#object-career');
  const photo = page.locator('#detail-photo');
  for (const [width, height] of [[1440, 840], [1024, 768], [1920, 820], [768, 1024], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    const desktop = width > 760 && width / height > 1.1;
    const opener = desktop ? clipboard : page.locator('#nav-career');
    if (desktop) {
      await clipboard.hover();
      await expect(clipboard.locator('svg')).toBeVisible();
      await expect(clipboard).toContainText('Staff Engineer');
      await expect(clipboard).toContainText('GAC Champions');
      await expect(clipboard.locator('span')).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath('locker-' + width + '.png') });
    } else {
      await expect(clipboard).toBeHidden();
    }
    await opener.click();
    await expect(page.locator('#active-heading')).toHaveText('Career');
    const size = await photo.evaluate(async img => {
      await img.decode();
      return {
        ratio: img.clientWidth / img.clientHeight,
        natural: img.naturalWidth / img.naturalHeight,
      };
    });
    expect(Math.abs(size.ratio - size.natural)).toBeLessThan(.01);
    await expect(photo).toBeInViewport({ ratio: 1 });
    await expect(page.getByText('The YouVersion team')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('team-' + width + '.png') });
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  }
});

test('the story below the locker is reachable and route metadata follows navigation', async ({ page }) => {
  await page.goto('/');
  await page.locator('.story-link').click();
  await expect(page.locator('#story-title')).toBeInViewport();
  await expect(page.locator('.history time')).toHaveCount(6);
  await page.locator('.history a[href="/about"]').click();
  await expect(page).toHaveTitle(/About Caleb Hubbs/);
  await page.locator('article a[href="/work/rebuilding-bible-com"]').click();
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
  const graph = page.locator('script[type="application/ld+json"]');
  await expect(graph).toHaveCount(1);
  const entityType = () => graph.evaluate((el) => JSON.parse(el.textContent)['@type']);
  await expect.poll(entityType).toBe('TechArticle');
  await page.goBack();
  await expect(graph).toHaveCount(1);
  await expect.poll(entityType).toBe('ProfilePage');
});
