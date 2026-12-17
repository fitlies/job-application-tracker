# Job application tracker

A private, responsive, read-only front-end for the live Google Sheet with Overview, Applications and Scout feed tabs. Static HTML/CSS/JavaScript; no application backend.

## What it does

- Google OAuth sign-in with only `spreadsheets.readonly`.
- Live counts, application search/status filters and Scout search/triage/source filters.
- Vacancy, PDF, Word and email-evidence hyperlinks from `HYPERLINK(...)` formulas or raw HTTP(S) URLs.
- Blank CV columns shown as **Not yet tailored**.
- Desktop tables, phone cards, accessible detail dialogs and 44px phone touch targets.
- Access tokens remain in memory. Only the non-secret OAuth client ID is remembered per browser.

## Google Cloud setup (once)

1. Create or select a Google Cloud project and enable **Google Sheets API**.
2. Configure **APIs & Services → OAuth consent screen**. For an External app in testing, add each allowed Google email under **Test users**.
3. Open **APIs & Services → Credentials → Create Credentials → OAuth client ID** and choose **Web application**.
4. Add the hosting origin under **Authorized JavaScript origins**:
   - Production: `https://fitlies.github.io`
   - Local testing: `http://127.0.0.1:4173`
   Do not add a path or trailing slash. This flow needs no redirect URI.
5. Put the client ID in `site/config.js` as `googleClientId`, or paste it into the app's connection screen. A client ID is a public browser identifier; never put a client secret in this repository.

The signed-in Google account must already have permission to view spreadsheet `1RiFP-Gfz_9oIG3ILDvD6efBs1rKBgY3xs-F_oY3Rb18`. The dashboard does not bypass sheet sharing.

## Local verification

From this directory:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open:

- Production entry: `http://127.0.0.1:4173/site/index.html`
- Sanitized UI preview: `http://127.0.0.1:4173/tests/preview.html`
- Browser checks: `http://127.0.0.1:4173/tests/browser.html`
- Connection checks: `http://127.0.0.1:4173/tests/connect.html`

Run syntax and unit checks:

```sh
node --check site/src/data.mjs
node --check site/src/auth.mjs
node --check site/src/ui.mjs
node --check site/src/main.mjs
node --test tests/*.test.mjs
node tests/browser-runner.mjs
```

The browser runner uses installed Chrome/Chromium and covers desktop, 390px phone layouts, the open detail dialog, and disconnect/reconnect during a hanging refresh. Set `CHROME_BIN` if Chrome is not in the standard location.

## GitHub Pages

`.github/workflows/pages.yml` publishes only `site/`; test fixtures and repository docs are not included in the deployed artifact. Deployment is gated on JavaScript syntax, unit tests, and headless Chrome desktop/phone/connection acceptance tests. Push to `main` or run the **Deploy GitHub Pages** workflow manually.
