import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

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

function themeSandbox(storage) {
  const toggle = {
    dataset: {}, attributes: {}, textContent: '',
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener() {}
  };
  const select = { dataset: {}, value: 'auto', addEventListener() {} };
  const meta = {
    content: '#ffffff',
    setAttribute(name, value) { if (name === 'content') this.content = value; }
  };
  const events = [];
  const window = {
    listeners: {},
    addEventListener(type, handler) { this.listeners[type] = handler; },
    dispatchEvent(event) { events.push(event); }
  };
  const document = {
    readyState: 'complete',
    documentElement: { dataset: {} },
    querySelector: selector => (selector === 'meta[name="theme-color"]' ? meta : null),
    querySelectorAll: selector => {
      if (selector === '[data-theme-toggle]') return [toggle];
      if (selector === '[data-theme-select]') return [select];
      return [];
    },
    addEventListener() {}
  };
  return { window, document, meta, toggle, select, events, storage };
}

test('index.html wires design tokens and theme-toggle before app styles without inline scripts', async () => {
  const html = await readFile(siteFile('index.html'), 'utf8');
  assert.match(html, /<html lang="en" data-app="job-tracker" data-theme="auto">/);
  assert.match(html, /<script src="\.\/theme-init\.js"><\/script>\s*<script src="\.\/theme-toggle\.js"><\/script>/);
  assert.match(html, /<link rel="stylesheet" href="\.\/design-tokens\.css">\s*<link rel="stylesheet" id="tracker-styles" href="\.\/assets\/styles\.css">/);
  assert.ok(html.indexOf('./theme-toggle.js') < html.indexOf('./design-tokens.css'));
  assert.doesNotMatch(html, /src\/theme\.mjs/);
  assert.doesNotMatch(html, /script-src[^;]*unsafe-inline/);
});

test('theme-init.js applies ui.theme before first paint', async () => {
  const source = await readFile(siteFile('theme-init.js'), 'utf8');
  for (const [stored, expected] of [['dark', 'dark'], ['oled', 'oled'], ['light', 'light'], ['sepia', 'auto'], [null, 'auto']]) {
    const storage = memoryStorage(stored ? { 'ui.theme': stored } : {});
    const document = { documentElement: { dataset: {} } };
    runInNewContext(source, { document, localStorage: storage });
    assert.equal(document.documentElement.dataset.theme, expected);
  }
});

test('theme-toggle.js reads and writes ui.theme, ignores legacy keys and syncs controls', async () => {
  const source = await readFile(siteFile('theme-toggle.js'), 'utf8');
  const storage = memoryStorage({ 'jat-theme-mode': 'dark' });
  const sandbox = themeSandbox(storage);
  runInNewContext(source, { ...sandbox, localStorage: storage, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } } });

  assert.equal(sandbox.window.FitriTheme.get(), 'auto');
  assert.equal(sandbox.document.documentElement.dataset.theme, 'auto');
  assert.equal(sandbox.select.value, 'auto');
  assert.equal(storage.getItem('ui.theme'), null);

  assert.equal(sandbox.window.FitriTheme.set('oled'), 'oled');
  assert.equal(storage.getItem('ui.theme'), 'oled');
  assert.equal(sandbox.document.documentElement.dataset.theme, 'oled');
  assert.equal(sandbox.select.value, 'oled');
  assert.equal(sandbox.events.at(-1).detail.theme, 'oled');

  assert.equal(sandbox.window.FitriTheme.set('sepia'), 'auto');
  assert.equal(storage.getItem('ui.theme'), 'auto');
  assert.equal(sandbox.window.FitriTheme.cycle(), 'light');
  assert.equal(sandbox.window.FitriTheme.cycle(), 'dark');
  assert.equal(sandbox.window.FitriTheme.cycle(), 'oled');
  assert.equal(sandbox.window.FitriTheme.cycle(), 'auto');

  storage.setItem('ui.theme', 'dark');
  sandbox.window.listeners.storage({ key: 'ui.theme' });
  assert.equal(sandbox.document.documentElement.dataset.theme, 'dark');
  assert.equal(sandbox.select.value, 'dark');
});

test('design-tokens.css defines Indigo job-tracker accents and OLED canvas', async () => {
  const tokens = await readFile(siteFile('design-tokens.css'), 'utf8');
  assert.match(tokens, /:root\[data-app="job-tracker"\]\s*\{[\s\S]*?--accent:\s*#4338ca/);
  assert.match(tokens, /:root\[data-app="job-tracker"\]\[data-theme="dark"\],\s*:root\[data-app="job-tracker"\]\[data-theme="oled"\]\s*\{[\s\S]*?--accent:\s*#818cf8/);
  assert.match(tokens, /:root\[data-theme="oled"\]\s*\{[\s\S]*?--bg-canvas:\s*#000000/);
  assert.match(tokens, /html,\s*body\s*\{[^}]*overflow-x:\s*clip/);
});

test('app styles use tokens, avoid banned patterns and sw.js caches new theme assets', async () => {
  const css = await readFile(siteFile('assets/styles.css'), 'utf8');
  assert.match(css, /var\(--bg-canvas\)/);
  assert.match(css, /minmax\(0,\s*1fr\)/);
  assert.doesNotMatch(css, /transition:\s*all/);
  assert.doesNotMatch(css, /100vw/);
  assert.doesNotMatch(css, /transition:[^;]*(?:width|height|top|left)/);

  const sw = await readFile(siteFile('sw.js'), 'utf8');
  assert.match(sw, /'\.\/design-tokens\.css'/);
  assert.match(sw, /'\.\/theme-toggle\.js'/);
  assert.match(sw, /'\.\/theme-init\.js'/);
  assert.doesNotMatch(sw, /'\.\/src\/theme\.mjs'/);
});
