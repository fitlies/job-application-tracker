# Job application tracker

A private, responsive front-end for the live Google Sheet with Overview, Applications and Scout feed tabs. Read-only by default, with explicit opt-in editing. Static HTML/CSS/JavaScript; no application backend.

## What it does

- Google OAuth sign-in starts with only `spreadsheets.readonly`; **Enable editing** separately requests `spreadsheets` for the current session.
- Remembered browsers store only the public client ID and reconnect preference. Silent Google reconnect and token renewal leave access tokens in memory only.
- Live counts, application search/status filters, Scout search/triage/source filters, plus sortable desktop columns and a matching sort dropdown on the phone card views.
- Vacancy, PDF, Word and email-evidence hyperlinks from `HYPERLINK(...)` formulas or raw HTTP(S) URLs.
- Blank CV columns shown as **Not yet tailored**.
- Desktop tables with sortable columns, phone cards with a sort dropdown, accessible detail dialogs and 44px phone touch targets.
- Quick Actions update application status/follow-up dates and promote eligible Scout openings, with duplicate guards and post-write read-back verification.
- **Follow-up Radar** groups applications into Overdue, Due today, Upcoming and No date using Singapore calendar days. Done clears the date; Snooze sets it seven Singapore days ahead; both reuse verified Quick Actions. Overview shows the overdue/due-today count and prioritises dated follow-ups.

## Install and automatic refresh

- **Chrome/Edge:** use the browser menu's **Install app** action. **iPhone/iPad Safari:** use **Share → Add to Home Screen**.
- The service worker caches only the same-origin static shell, manifest and icons. It never caches sheet contents, Google API responses or OAuth tokens.
- Offline launches can render the connection shell; reading or refreshing the private sheet still requires a network connection and Google sign-in.
- Connected sessions refresh every **5 minutes while visible**, immediately after network reconnection, and when returning to the tab after **60 seconds**. Hidden, offline, disconnected and already-refreshing sessions are skipped.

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

From this directory, using **Node 24 or newer** for the browser runner:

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
node --check site/src/pwa.mjs
node --check site/src/actions.mjs
node --check site/src/dates.mjs
node --check site/sw.js
node --test tests/*.test.mjs
node tests/browser-runner.mjs
```

The browser runner uses installed Chrome/Chromium and covers desktop, phone layouts (headless Chrome clamps narrow windows at 500px, so the 320px narrow-phone layout runs inside an iframe), phone card sorting, Quick Action dialogs and production write/read-back paths, remembered reconnects, token renewal, automatic-refresh triggers, and a real-time service-worker/offline-shell suite. Set `CHROME_BIN` if Chrome is not in the standard location.

## GitHub Pages

`.github/workflows/pages.yml` publishes only `site/`; test fixtures and repository docs are not included in the deployed artifact. Deployment is gated on JavaScript syntax, unit tests, and headless Chrome desktop/phone/connection/PWA acceptance tests. Push to `main` or run the **Deploy GitHub Pages** workflow manually.
