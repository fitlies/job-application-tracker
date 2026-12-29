# Security and threat model

- Credentials: Google OAuth in the browser only. Access tokens stay in memory; no refresh token, no token in localStorage.
- `googleClientId` in `site/config.js` is public by design; a client secret must never enter this repo.
- Scopes: `spreadsheets.readonly` at sign-in; `spreadsheets` only after "Enable editing" for that session.
- Access control is the Google Sheet's own sharing; the app does not bypass it.
- Writes are read back and verified, with duplicate guards on promote.
- Never cache sheet data, API responses or tokens; keep the CSP strict.
