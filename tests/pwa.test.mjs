import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const projectRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const siteFile = relative => path.join(projectRoot, 'site', relative);

test('PWA manifest and PNG icons support installation', async () => {
  const manifest = JSON.parse(await readFile(siteFile('manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'Job Application Tracker');
  assert.equal(manifest.short_name, 'Job Tracker');
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');

  const expectedIcons = [
    ['./assets/icons/icon-192.png', 192, 'any'],
    ['./assets/icons/icon-512.png', 512, 'any'],
    ['./assets/icons/icon-maskable-512.png', 512, 'maskable']
  ];
  for (const [src, size, purpose] of expectedIcons) {
    const entry = manifest.icons.find(icon => icon.src === src && icon.purpose === purpose);
    assert.ok(entry, `Missing ${purpose} icon ${src}`);
    assert.equal(entry.sizes, `${size}x${size}`);
    assert.equal(entry.type, 'image/png');
    const bytes = await readFile(siteFile(src));
    assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG');
    assert.equal(bytes.readUInt32BE(16), size, `${src} width`);
    assert.equal(bytes.readUInt32BE(20), size, `${src} height`);
  }
});

test('production HTML advertises the manifest and mobile home-screen metadata', async () => {
  const html = await readFile(siteFile('index.html'), 'utf8');
  assert.match(html, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="\.\/assets\/icons\/icon-192\.png">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Job Tracker">/);
});

test('non-index in-scope navigations do not overwrite the cached index', async () => {
  const indexUrl = 'https://example.test/site/index.html';
  const cachedHtml = { body: 'cached HTML' };
  const entries = new Map([[indexUrl, cachedHtml]]);
  const cachedManifest = { body: 'cached manifest copy' };
  const freshManifest = { ok: true, type: 'basic', clone: () => cachedManifest };
  const listeners = new Map();
  const self = {
    registration: { scope: 'https://example.test/site/' },
    location: { origin: 'https://example.test' },
    addEventListener: (type, listener) => listeners.set(type, listener)
  };
  const caches = {
    open: async () => ({ put: async (key, response) => entries.set(key, response) }),
    match: async key => entries.get(key)
  };
  const source = await readFile(siteFile('sw.js'), 'utf8');
  runInNewContext(source, { self, caches, fetch: async () => freshManifest, Response, URL });

  let responsePromise;
  listeners.get('fetch')({
    request: { method: 'GET', mode: 'navigate', url: 'https://example.test/site/manifest.webmanifest' },
    respondWith: value => { responsePromise = Promise.resolve(value); }
  });
  const response = await responsePromise;
  assert.equal(response, freshManifest);
  assert.equal(entries.get(indexUrl), cachedHtml, 'manifest navigation must not replace the HTML cache');
});

test('fresh navigation responses survive CacheStorage failure without stale fallback', async () => {
  const staleHtml = { body: 'stale HTML' };
  const freshHtml = { ok: true, type: 'basic', clone: () => ({ body: 'fresh HTML copy' }) };
  const listeners = new Map();
  const self = {
    registration: { scope: 'https://example.test/site/' },
    location: { origin: 'https://example.test' },
    addEventListener: (type, listener) => listeners.set(type, listener)
  };
  let staleReads = 0;
  const caches = {
    open: async () => { throw new Error('CacheStorage unavailable'); },
    match: async () => { staleReads += 1; return staleHtml; }
  };
  const source = await readFile(siteFile('sw.js'), 'utf8');
  runInNewContext(source, { self, caches, fetch: async () => freshHtml, Response, URL });

  let responsePromise;
  listeners.get('fetch')({
    request: { method: 'GET', mode: 'navigate', url: 'https://example.test/site/' },
    respondWith: value => { responsePromise = Promise.resolve(value); }
  });
  const response = await responsePromise;
  assert.equal(response, freshHtml, 'cache writes must not decide whether a fresh response is usable');
  assert.equal(staleReads, 0, 'a successful fetch must not trigger stale fallback');
});

test('automatic refresh requires an online, visible, connected, idle and due session', async () => {
  const { AUTO_REFRESH_MS, RETURN_REFRESH_MS, shouldAutoRefresh } = await import('../site/src/pwa.mjs');
  assert.equal(AUTO_REFRESH_MS, 300000);
  assert.equal(RETURN_REFRESH_MS, 60000);
  const eligible = {
    connected: true,
    online: true,
    visible: true,
    busy: false,
    elapsedMs: AUTO_REFRESH_MS,
    thresholdMs: AUTO_REFRESH_MS
  };
  assert.equal(shouldAutoRefresh(eligible), true);
  assert.equal(shouldAutoRefresh({ ...eligible, elapsedMs: AUTO_REFRESH_MS - 1 }), false);
  for (const field of ['connected', 'online', 'visible']) {
    assert.equal(shouldAutoRefresh({ ...eligible, [field]: false }), false, field);
  }
  assert.equal(shouldAutoRefresh({ ...eligible, busy: true }), false);
  assert.equal(shouldAutoRefresh({ ...eligible, elapsedMs: RETURN_REFRESH_MS, thresholdMs: RETURN_REFRESH_MS }), true);
});

test('updateFollowUpBadge sets and clears the home-screen badge by urgent count', async () => {
  const { updateFollowUpBadge } = await import('../site/src/pwa.mjs');
  const today = '2026-12-18';
  const records = [
    { followUpDue: '2026-12-17' },
    { followUpDue: '2026-12-18' },
    { followUpDue: '2026-12-20' },
    { followUpDue: '' }
  ];
  const calls = [];
  const nav = {
    setAppBadge: value => calls.push(['set', value]),
    clearAppBadge: () => calls.push(['clear'])
  };
  assert.equal(updateFollowUpBadge(records, today, nav), 2);
  assert.deepEqual(calls, [['set', 2]]);

  assert.equal(updateFollowUpBadge([{ followUpDue: '2026-12-20' }], today, nav), 0);
  assert.deepEqual(calls, [['set', 2], ['clear']]);
});

test('updateFollowUpBadge tolerates missing badge support and set failures', async () => {
  const { updateFollowUpBadge } = await import('../site/src/pwa.mjs');
  const today = '2026-12-18';
  const records = [{ followUpDue: '2026-12-17' }];
  assert.equal(updateFollowUpBadge(records, today, null), 1);
  assert.equal(updateFollowUpBadge(records, today, {}), 1);
  const throwing = { setAppBadge: () => { throw new Error('unsupported'); }, clearAppBadge: () => {} };
  assert.equal(updateFollowUpBadge(records, today, throwing), 1);
});

test('CI provides current Node and checks the PWA modules before browser tests', async () => {
  const workflow = await readFile(path.join(projectRoot, '.github/workflows/pages.yml'), 'utf8');
  assert.match(workflow, /uses: actions\/setup-node@v\d+/);
  assert.match(workflow, /node-version: ['"]?24['"]?/);
  assert.match(workflow, /node --check site\/src\/pwa\.mjs/);
  assert.match(workflow, /node --check site\/src\/actions\.mjs/);
  assert.match(workflow, /node --check site\/src\/dates\.mjs/);
  assert.match(workflow, /node --check site\/sw\.js/);
});
