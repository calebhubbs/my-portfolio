import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const template = readFileSync('build/index.html', 'utf8');
const { files } = JSON.parse(readFileSync('build/asset-manifest.json', 'utf8'));

// Compile the server entry only. Resolve photos to the exact URLs hashed by CRA.
const outfile = 'node_modules/.cache/portfolio-render.cjs';
await build({
  entryPoints: ['scripts/render.jsx'],
  outfile,
  bundle: true,
  platform: 'node',
  packages: 'external',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.css': 'empty' },
  plugins: [{
    name: 'cra-images',
    setup(builder) {
      builder.onLoad({ filter: /\.jpg$/ }, ({ path }) => {
        const url = files['static/media/' + basename(path)];
        if (!url) throw new Error('Missing CRA asset: ' + path);
        return { contents: url, loader: 'text' };
      });
    },
  }],
});

const { render } = await import('../' + outfile);
for (const path of ['/', '/text/', '/about', '/work/rebuilding-bible-com']) {
  const dir = join('build', path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), render(path, template));
}
copyFileSync('node_modules/three/LICENSE', 'build/three-LICENSE.txt');
