# Caleb Hubbs portfolio

Use the Node version in `.nvmrc` and the pnpm version pinned in `package.json`. Run `pnpm install --frozen-lockfile` and `pnpm start` for the development server.

## Build and verify

```sh
pnpm test --watchAll=false --watchman=false --runInBand
pnpm build
pnpm test:build
pnpm exec playwright install chromium
pnpm test:e2e
pnpm test:court
pnpm preview
```

The CRA production build runs `scripts/prerender.mjs` to render the same React Router views into `build/`. The static server at http://127.0.0.1:4173 serves this directory with gzip. Rebuild after edits before testing JavaScript-disabled navigation or measuring transfers. Playwright starts a separate server on port 4201 and saves captures in `node_modules/.cache/playwright-results/`. The local server does not provide Vercel Analytics or Speed Insights.

- `/` shows the locker. `/text/`, `/about` and `/work/rebuilding-bible-com` are the reading pages. Keep new routes in sync with `scripts/prerender.mjs` and `public/sitemap.xml`.
- `src/Locker.jsx` places controls over the two images in `public/images/`. The coordinates are percentages of the rendered images. The career timeline and selected work live in `src/data.js`.
- `src/locker.js` loads the practice court only after Play, TV or ball activation. A replacement `src/game.js` must export synchronous `mount(root)` and immediately return a disposer for its animation, listeners, assets and DOM.

## Basketball

Choose **Play** in the locker. The Three.js court runs entirely in the browser. Use WASD or arrows to move, Shift for turbo, and Space for the action shown on screen. On touchscreens, use the stick and the labeled buttons. A tap fakes a jump shot. Hold and release in the green to shoot. Drive with turbo inside 20 feet for a dunk, or use the action button without turbo inside 14 feet for a layup. Hold through the dunk to hang on the rim. After a shot, use the same button to chase the rebound immediately.

Press **C** or tap **Cross** to cycle the dribble moves. Add turbo to spin or move away from the basket to step back. Use the shortcuts to choose a specific move. Hold the touch button to see the directions.

| Key | Swipe on Cross | Move | What to look for |
| --- | --- | --- | --- |
| 1 | Left | [Two-step](https://www.nba.com/news/remembering-tim-hardaway-manu-ginobili-lindsay-whalen-and-swin-cash) | A low bounce between the legs, a weight shift and a quick cross back |
| 2 | Up | [Hesitation cross](https://blog.drdishbasketball.com/basketball-drills-3-kyrie-irving-go-to-moves) | Rise and slow down, then change hands and accelerate |
| 3 | Right | [Hang fake](https://www.theplayerstribune.com/articles/jamal-crawford-clippers-shot-creators) | Show the crossover and take the ball back out with the same hand |
| 4 | Down | [Shammgod](https://www.nba.com/mavs/godshammgod) | Push the ball forward, reach across with the other hand and pull it back |

**Free throws** runs for ten attempts. In either mode three consecutive baskets unlock unlimited turbo and increase the green window by 35% until a miss. Sound starts off. Web Audio generates court effects on demand. The browser stores best scores locally.

### Motion and physics

The figure, arena, crowd and retargeted motion data come from the supplied locker-room portfolio source. Body meshes are CC0 according to the source brief. The motion data comes from the [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/), funded by NSF EIA-0196217. The bundled clips cover walk (06_02), run (102_05), spin (102_12), crossover (102_19), free throw (124_04), jumper (124_05) and layup (124_06). The new moves combine the captured crossover with original foot placement, timing and arm IK. The eight dunk styles build on the layup takeoff. No NBA player motion recordings are used.

The free throw uses a 52-degree target angle and three revolutions per second of backspin, informed by [Tran and Silverberg's free-throw study](https://www.tandfonline.com/doi/abs/10.1080/02640410802004948). The aiming code computes a release velocity. After release, 1 ms integration handles flight and impacts. A basket counts once the ball descends through the opening and clears the rim.

The left-handed jumper lifts the ball above the brow, separates the guide hand and rolls the shooting wrist through the release. [Hal Wissel's jump shot guide](https://basketballworld.com/Jump_Shot_Mechanics_by_Hal_Wissel.pdf) and a [breakdown of Kevin Durant's high release](https://hoopsking.com/blogs/default-blog/kevin-durants-basketball-shooting-secrets-for-youth-success) informed the pose. The release timing and joint limits are tuned for this figure's proportions.

The shoulder socket rises with the arm, the elbow keeps its bend direction between samples, and forearm rotation is separate from wrist bend. The rig draws on [scapular motion during arm elevation](https://pubmed.ncbi.nlm.nih.gov/40845626/) and [elbow anatomy](https://pmc.ncbi.nlm.nih.gov/articles/PMC5821063/). The free arm follows the captured stride, and the outside leg absorbs the change of direction before the player pushes off. References include [arm swing during running](https://pubmed.ncbi.nlm.nih.gov/19181900/), [basketball bounce timing](https://pubmed.ncbi.nlm.nih.gov/20499557/) and [braking during cuts](https://pmc.ncbi.nlm.nih.gov/articles/PMC10895398/).

The 43 cm net uses 12 attachment loops and a stiffer upper section, following [FIBA Basketball Equipment §1.3](https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2024-official-basketball-rules-and-basketball-equipment.pdf#page=10). Friction between the spinning ball and the knots transfers momentum in both directions. The lower rows can spread, lift, swing back and settle. Even well-timed releases have small variations in angle, depth and direction. The variation is tuned for play, informed by [research on free-throw release variability](https://pubmed.ncbi.nlm.nih.gov/20552519/). The ball's contacts determine whether a make is clean.

### Checking gameplay

- `pnpm test:motion` samples the skinned joints at 120 Hz in Chromium. It checks arm rotation, elbow and wrist limits, wrist separation, torso lean on the Shammgod and the left-handed release.
- `node scripts/review-court.mjs --close jump-21 run cut-30 drive twoStep shammgod` writes close-ups to `node_modules/.cache/motion-review/`. A frame suffix selects nine consecutive frames at 60 Hz.
- `node scripts/review-court.mjs --close net-95 rim-95 net-104 rim-104` compares clean entry, rim contact and the following net motion at the same release timing.
- `pnpm test:court` runs eight accelerated minutes of simulated play in Chromium, followed by a ten-shot round and targeted checks. It exercises the player rig, camera framing, physics and rules without drawing each frame. Its timings measure game time, not device frame rate. Run `pnpm test:court --sweep` for 120 releases at each of six distances and counts of clean makes, rim makes, glass makes and misses.
- `pnpm review:court` renders action sequences to `node_modules/.cache/court-review/`. For nine consecutive frames beginning at frame 14, run `node scripts/review-court.mjs twoStep-14`. The review harness can select a dunk style for inspection. Scoring still goes through the normal physics.
- `pnpm test:e2e` uses the built site and checks the visible interface with keyboard and emulated touch input.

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
