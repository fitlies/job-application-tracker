const CACHE_NAME = 'job-tracker-shell-v4';
const SHELL_STYLESHEET = './assets/styles.css';
const SHELL_FILES = [
  './index.html',
  './manifest.webmanifest',
  './config.js',
  './design-tokens.css',
  './theme-init.js',
  './theme-toggle.js',
  './assets/styles.css',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './src/main.mjs',
  './src/actions.mjs',
  './src/pwa.mjs',
  './src/auth.mjs',
  './src/data.mjs',
  './src/dates.mjs',
  './src/ui.mjs',
  './src/verification.mjs'
];
const SHELL_URLS = [...new Set([...SHELL_FILES, SHELL_STYLESHEET])]
  .map(file => new URL(file, self.registration.scope).href);
const INDEX_URL = new URL('./index.html', self.registration.scope).href;
const CACHE_KEYS = new Map(SHELL_URLS.map(url => [new URL(url).pathname, url]));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_URLS.map(url => new Request(url, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith('job-tracker-shell-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const scopePath = new URL(self.registration.scope).pathname;
  const versionedStylesheet = url.pathname.startsWith(scopePath)
    && /^assets\/styles\.[a-f0-9]{16}\.css$/.test(url.pathname.slice(scopePath.length));
  const isIndexNavigation = request.mode === 'navigate'
    && (url.pathname === scopePath || url.pathname === new URL(INDEX_URL).pathname);
  const cacheKey = versionedStylesheet ? url.origin + url.pathname
    : isIndexNavigation ? INDEX_URL : CACHE_KEYS.get(url.pathname);
  if (!cacheKey) return;

  event.respondWith((async () => {
    let response;
    try {
      response = versionedStylesheet ? await fetch(request) : await fetch(request, { cache: 'no-cache' });
      if (!response.ok || response.type !== 'basic') throw new Error('Shell response unavailable');
    } catch {
      const cached = await caches.match(cacheKey);
      return cached || Response.error();
    }
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(cacheKey, response.clone());
    } catch { /* A fresh response remains usable when CacheStorage is unavailable. */ }
    return response;
  })());
});
