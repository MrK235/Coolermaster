// Erzeugt die PNG-Icons (PWA, Apple, Android-Launcher) aus icons/icon.svg mit Playwright/Chromium.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const svg = readFileSync(root + 'icons/icon.svg', 'utf8');
const ziele = [['icons/icon-192.png', 192, 0], ['icons/icon-512.png', 512, 0], ['icons/apple-touch-icon.png', 180, 0], ['icons/icon-maskable-512.png', 512, 0.12],
  ['android/res/mipmap-mdpi/ic_launcher.png', 48, 0], ['android/res/mipmap-hdpi/ic_launcher.png', 72, 0], ['android/res/mipmap-xhdpi/ic_launcher.png', 96, 0],
  ['android/res/mipmap-xxhdpi/ic_launcher.png', 144, 0], ['android/res/mipmap-xxxhdpi/ic_launcher.png', 192, 0]];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [datei, px, rand] of ziele) {
  mkdirSync(root + datei.replace(/\/[^/]+$/, ''), { recursive: true });
  await page.setViewportSize({ width: px, height: px });
  const innen = Math.round(px * (1 - 2 * rand));
  await page.setContent(`<html><body style="margin:0;background:#101c22;display:grid;place-items:center;width:${px}px;height:${px}px">${svg.replace('<svg ', `<svg width="${innen}" height="${innen}" `)}</body></html>`);
  await page.screenshot({ path: root + datei, omitBackground: rand === 0 });
  console.log(datei, px);
}
await browser.close();
