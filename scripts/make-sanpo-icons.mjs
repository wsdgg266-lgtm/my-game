#!/usr/bin/env node
/**
 * さんぽクエスト の PWA アイコンを作る。
 *   node scripts/make-sanpo-icons.mjs
 *
 * アプリと同じ items.js + hero.js の勇者を Playwright の Chromium で PNG にする。
 * 作り直したいときだけ実行すればよい。
 */
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = new URL('../sanpo/icons/', import.meta.url);
const js = ['items.js', 'hero.js'].map(f => readFileSync(new URL('../sanpo/' + f, import.meta.url), 'utf8')).join('\n');

const html = scale => `<html><body style="margin:0">
<div id="i" style="width:512px;height:512px;position:relative;overflow:hidden;background:#7cc46b">
  <svg viewBox="0 0 512 512" style="position:absolute;inset:0">
    <rect width="512" height="512" fill="#e4e9f2"/>
    <path d="M-20 400 C 100 330, 160 300, 250 300 S 420 220, 540 120" stroke="#9fd38a" stroke-width="190" fill="none"/>
    <path d="M-20 400 C 100 330, 160 300, 250 300 S 420 220, 540 120" stroke="#f2a516" stroke-width="18" stroke-dasharray="2 30" stroke-linecap="round" fill="none"/>
  </svg>
  <div style="position:absolute;left:${256 - 150 * scale}px;top:${256 - 237 * scale}px;width:${300 * scale}px;height:${400 * scale}px" id="m"></div>
</div><script>${js}</script><script>
document.getElementById('m').innerHTML = HERO.svg({ gender: 'boy', level: 5, equip: { weapon: 'w2', cape: 'c1' } });
document.querySelector('#m svg').style.cssText = 'width:100%;height:100%';
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const [file, size, scale] of [
  ['icon-180.png', 180, 1], ['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.78],
]) {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512 });
  await page.setContent(html(scale));
  await page.locator('#i').screenshot({ path: new URL(file, OUT).pathname });
  await page.close();
  console.log('作成:', file);
}
await browser.close();
