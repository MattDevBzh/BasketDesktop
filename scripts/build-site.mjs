import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSite } from './site-template.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const output = join(root, 'dist/site');
const read = file => readFile(file, 'utf8');
async function latest() {
  const url = 'https://api.github.com/repos/MattDevBzh/BasketDesktop/releases/latest';
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error('GitHub Releases HTTP ' + response.status);
  return response.json();
}

const release = process.argv[2] ? JSON.parse(await read(resolve(process.argv[2]))) : await latest();
const html = renderSite(await read(join(root, 'website/index.html')), release);
await mkdir(join(output, 'assets/sprites'), { recursive: true });
for (const file of ['website/style.css', 'website/demo.mjs', 'website/fonts',
  'docs/visuels/tir-fixe.webp', 'docs/visuels/tir.webp', 'assets/icon.svg',
  'src/physics.mjs', 'src/stars.mjs']) {
  const target = file.replace(/^(website|docs\/visuels)\//, '');
  await cp(join(root, file), join(output, target), { recursive: true });
}
// Keep the full sprite geometry and transparency. Only the browser copy of
// the renderer uses WebP, so desktop packaging stays completely independent.
for (const name of ['ball', 'hoop']) {
  const file = 'assets/sprites/' + name;
  execFileSync('cwebp', ['-quiet', '-q', '87', join(root, file + '.png'), '-o', join(output, file + '.webp')]);
}
const renderer = await read(join(root, 'src/draw.mjs'));
const sprite = '../assets/sprites/${name}.png';
if (!renderer.includes(sprite)) throw new Error('Vérifier le chemin des sprites du jeu');
await writeFile(join(output, 'src/draw.mjs'), renderer.replace(sprite, '../assets/sprites/${name}.webp'));
await writeFile(join(output, 'index.html'), html);
console.log('BasketDesktop ' + release.tag_name + ' • dist/site');
