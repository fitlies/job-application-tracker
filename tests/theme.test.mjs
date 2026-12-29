import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import {
  THEME_STORAGE_KEY,
  resolveAutoTheme,
  normalizeThemeMode,
  readThemeMode,
  saveThemeMode,
  resolveTheme
} from '../site/src/theme.mjs';

const projectRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const siteFile = relative => path.join(projectRoot, 'site', relative);

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key)
  };
}

test('resolveAutoTheme maps 07:00-18:59 to light and 19:00-06:59 to dark', () => {
  assert.equal(resolveAutoTheme(new Date(2026, 11, 30, 6, 59)), 'dark');
  assert.equal(resolveAutoTheme(new Date(2026, 11, 30, 7, 0)), 'light');
  assert.equal(resolveAutoTheme(new Date(2026, 11, 30, 12, 30)), 'light');
  assert.equal(resolveAutoTheme(new Date(2026, 11, 30, 18, 59)), 'light');
  assert.equal(resolveAutoTheme(new Date(2026, 11, 30, 19, 0)), 'dark');
  assert.equal(resolveAutoTheme(new Date(2026, 11, 30, 0, 15)), 'dark');
});

test('theme mode storage normalizes invalid values and clears key for auto', () => {
  const storage = memoryStorage({ [THEME_STORAGE_KEY]: 'sepia' });
  assert.equal(normalizeThemeMode('dark'), 'dark');
  assert.equal(normalizeThemeMode('light'), 'light');
  assert.equal(normalizeThemeMode('unknown'), 'auto');
  assert.equal(readThemeMode(storage), 'auto');

  assert.equal(saveThemeMode('dark', storage), 'dark');
  assert.equal(storage.getItem(THEME_STORAGE_KEY), 'dark');
  assert.equal(resolveTheme('dark', new Date(2026, 11, 30, 12, 0)), 'dark');

  assert.equal(saveThemeMode('light', storage), 'light');
  assert.equal(resolveTheme('light', new Date(2026, 11, 30, 22, 0)), 'light');

  assert.equal(saveThemeMode('auto', storage), 'auto');
  assert.equal(storage.getItem(THEME_STORAGE_KEY), null);
});

test('theme-init.js applies data-theme, data-theme-mode and meta theme-color before first paint', async () => {
  const source = await readFile(siteFile('theme-init.js'), 'utf8');
  const html = await readFile(siteFile('index.html'), 'utf8');
  assert.match(html, /<script src="\.\/theme-init\.js"><\/script>/);
  assert.doesNotMatch(html, /script-src[^;]*unsafe-inline/);

  const meta = {
    content: '#f4f5f1',
    setAttribute(name, value) { if (name === 'content') this.content = value; }
  };
  const document = {
    documentElement: { dataset: {} },
    querySelector: selector => (selector === 'meta[name="theme-color"]' ? meta : null)
  };
  const localStorage = memoryStorage({ [THEME_STORAGE_KEY]: 'dark' });
  runInNewContext(source, { document, localStorage, Date });
  assert.equal(document.documentElement.dataset.theme, 'dark');
  assert.equal(document.documentElement.dataset.themeMode, 'dark');
  assert.equal(meta.content, '#000000');

  localStorage.setItem(THEME_STORAGE_KEY, 'light');
  runInNewContext(source, { document, localStorage, Date });
  assert.equal(document.documentElement.dataset.theme, 'light');
  assert.equal(document.documentElement.dataset.themeMode, 'light');
  assert.equal(meta.content, '#f4f5f1');
});

test('OLED dark mode CSS defines pure black canvas and sw.js caches theme assets', async () => {
  const css = await readFile(siteFile('assets/styles.css'), 'utf8');
  assert.match(css, /:root\[data-theme="dark"\][\s\S]*--canvas:\s*#000000/);
  assert.match(css, /:root\[data-theme="dark"\][\s\S]*color-scheme:\s*dark/);

  const sw = await readFile(siteFile('sw.js'), 'utf8');
  assert.match(sw, /'\.\/theme-init\.js'/);
  assert.match(sw, /'\.\/src\/theme\.mjs'/);
});
