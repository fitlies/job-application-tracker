# Design

- Static HTML/CSS/JS, no framework: `site/src/*.mjs` (`data`, `auth`, `ui`, `main`, `pwa`, `actions`, `dates`), `site/ui.mjs`, `site/sw.js`.
- The service worker caches the shell only; sheet contents, API responses and tokens are never cached.
- Tests: `node --check` on every module and `site/sw.js`, `node --test tests/*.test.mjs` (~1 s), `node tests/browser-runner.mjs` (~10 s, needs Chrome).
- GitHub Actions `pages.yml` publishes only `site/` and gates on syntax, unit tests and headless Chrome acceptance tests.
- New behaviour needs a test in `tests/` that fails without it.
