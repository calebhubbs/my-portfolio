# Caleb Hubbs portfolio

Use the Node version in `.nvmrc` and the pnpm version pinned in `package.json`. Run `pnpm install --frozen-lockfile` and `pnpm start` for the development server.

## Build and verify

```sh
pnpm test --watchAll=false --watchman=false --runInBand
pnpm build
pnpm test:build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm preview
```

The CRA production build runs `scripts/prerender.mjs` to render the same React Router views into `build/`. The static server at http://127.0.0.1:4173 serves this directory with gzip. Rebuild after edits before testing JavaScript-disabled navigation or measuring transfers. Playwright starts a separate server on port 4201 and saves captures in `node_modules/.cache/playwright-results/`. The local server does not provide Vercel Analytics or Speed Insights.

- `/` shows the locker. `/text/`, `/about` and `/work/rebuilding-bible-com` are the reading pages. Keep new routes in sync with `scripts/prerender.mjs` and `public/sitemap.xml`.
- `src/Locker.jsx` places controls over the two images in `public/images/`. The coordinates are percentages of the rendered images. The career timeline and selected work live in `src/data.js`.
- `src/locker.js` loads the practice court only after Play, TV or ball activation. A replacement `src/game.js` must export synchronous `mount(root)` and immediately return a disposer for its animation, listeners, assets and DOM.

## Vercel release

From the linked `my-portfolio` checkout, after preview authorization, run `vercel deploy --environment preview`. Keep the build command `pnpm build` and output directory `build`. Check all four routes directly, including with scripts off, and verify CSS, JS, WOFF2 and WebP response types. Check `/#work`, `/#contact`, keyboard focus, touch, the game and its exit on the preview. Test Safari on iPhone and Chrome on Android and record frame rates separately from browser emulation.

Retain the previous production deployment URL for rollback. Only after explicit production approval, promote the verified deployment with `vercel promote <deployment-url>`. Repeat the checks on https://www.calebhubbs.com and use `vercel rollback <previous-production-url>` if a critical path fails.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `pnpm build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
