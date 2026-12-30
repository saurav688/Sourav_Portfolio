// Packs the whole site into standalone/index.html, which opens with a double-click.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'esnext', write: false });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script'), css = await readFile('src/style.css', 'utf8');
let html = (await readFile('index.html', 'utf8'))
  .replace(/<script>\/\* double-click helper \*\/.*?<\/script>\n/, '')
  .replace('<link rel="stylesheet" href="./src/style.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="./src/main.js"></script>', () => `<script type="module">${js}</script>`);
// photos and models go inside the file too, because browsers block local files from loading each other
const type = { webp: 'image/webp', glb: 'model/gltf-binary', json: 'application/json' }, pack = {};
for (const f of await readdir('public/assets')) pack[f] = `data:${type[f.split('.').pop()]};base64,` + (await readFile('public/assets/' + f)).toString('base64');
html = html.replace('<script type="module">', () => `<script>globalThis.__assets=${JSON.stringify(pack)}</script>\n<script type="module">`);
await mkdir('standalone', { recursive: true });
await writeFile('standalone/index.html', html);
console.log('standalone/index.html', Math.round(html.length / 1024) + ' KB');
