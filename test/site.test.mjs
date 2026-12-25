import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderSite } from '../scripts/site-template.mjs';
import { Game } from '../src/physics.mjs';

const template = readFileSync(new URL('../website/index.html', import.meta.url), 'utf8');
const release = {
  draft: false, prerelease: false, tag_name: 'v1.2.3',
  assets: ['Windows-x64', 'macOS-arm64', 'macOS-x64'].map(id => 'BasketDesktop-' + id + '-v1.2.3.zip')
    .concat('SHA256SUMS.txt').map(name => ({
      name, state: 'uploaded', size: 1250000,
      browser_download_url: 'https://github.com/MattDevBzh/BasketDesktop/releases/download/v1.2.3/' + name,
    })),
};

test('Pages includes the complete set of versioned downloads and valid anchors', () => {
  const page = renderSite(template, release);
  assert.doesNotMatch(page, /{{|}}/);
  const links = Array.from(page.matchAll(/href="([^"]+)"/g), match => match[1]);
  for (const asset of release.assets) assert.ok(links.includes(asset.browser_download_url));
  for (const link of links.filter(value => value.startsWith('#'))) {
    assert.ok(page.includes('id="' + link.slice(1) + '"'), link);
  }
  assert.ok(links.every(link => !link.startsWith('/')), 'Links must work under /BasketDesktop/');
});

test('Pages cannot publish drafts, prereleases, incomplete or substituted assets', () => {
  for (const override of [{ draft: true }, { prerelease: true }, { tag_name: 'v1.2.3-rc' },
    { assets: release.assets.slice(0, -1) }]) {
    assert.throws(() => renderSite(template, { ...release, ...override }));
  }
  for (const override of [{ size: 0 }, { state: 'new' }, { browser_download_url: 'https://example.com' }]) {
    const bad = structuredClone(release);
    Object.assign(bad.assets[0], override);
    assert.throws(() => renderSite(template, bad));
  }
});

test('The keyboard shot scores one three-pointer with the desktop engine', () => {
  const game = new Game([{ x: 0, y: 0, width: 580, height: 480 }]);
  game.hoop = { x: 349, y: 232 };
  Object.assign(game.ball, { x: 100, y: 260 });
  game.release(299, -735);
  for (let i = 0; i < 70; i++) game.advance(1 / 60);
  assert.equal(game.total, 3);
  assert.equal(game.made, 1);
});
