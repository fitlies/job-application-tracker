import { requestGoogleToken, isValidClientId } from './auth.mjs';
import { loadSheetData } from './data.mjs';
import { mountDashboard } from './ui.mjs';

const root = document.getElementById('app');
const config = window.JOB_TRACKER_CONFIG || {};
const CLIENT_ID_KEY = 'job-tracker.google-client-id';
let accessToken = null;
let dashboard = null;
let busy = false;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  })[character]);
}

function storedClientId() {
  try { return localStorage.getItem(CLIENT_ID_KEY) || ''; }
  catch { return ''; }
}

function rememberClientId(value) {
  try { localStorage.setItem(CLIENT_ID_KEY, value); }
  catch { /* The app still works when browser storage is unavailable. */ }
}

function renderLoading(message) {
  root.innerHTML = `<div class="loading-shell"><div class="loading-card"><div class="brand-lockup"><span class="brand-mark" aria-hidden="true">JT</span><div><strong>Job tracker</strong><span>Private workspace</span></div></div><div class="loading-line"></div><p role="status">${escapeHtml(message)}</p></div></div>`;
}

function renderConnect(errorMessage = '') {
  const clientId = config.googleClientId || storedClientId();
  root.innerHTML = `
    <main class="connect-shell">
      <section class="connect-intro">
        <div class="brand-lockup"><span class="brand-mark" aria-hidden="true">JT</span><div><strong>Job tracker</strong><span>Private workspace</span></div></div>
        <div class="connect-copy"><p class="eyebrow">YOUR LIVE GOOGLE SHEET</p><h1>Job application tracker</h1><p>Applications, Scout openings and tailored CVs—together on your phone, tablet and desktop.</p></div>
        <p class="connect-privacy">Read-only by design. Your sheet stays private, and this app never stores your Google access token.</p>
      </section>
      <section class="connect-panel">
        <form class="connect-form" data-connect-form novalidate>
          <h2>Connect your sheet</h2>
          <p>Use a Google OAuth web client ID with access to the sheet. Google will ask for read-only Sheets permission.</p>
          ${errorMessage ? `<p class="form-error" role="alert">${escapeHtml(errorMessage)}</p>` : ''}
          <label>Google OAuth client ID
            <input name="google-client-id" type="text" value="${escapeHtml(clientId)}" placeholder="123-… .apps.googleusercontent.com" autocomplete="off" autocapitalize="off" spellcheck="false" required>
          </label>
          <button class="button button-primary" type="submit">Connect with Google</button>
          <details>
            <summary>One-time Google Cloud setup</summary>
            <ol>
              <li>In <strong>Google Cloud Console</strong>, create or select a project and enable the <strong>Google Sheets API</strong>.</li>
              <li>Open <strong>APIs &amp; Services → OAuth consent screen</strong>. Configure an External app and add your Google email under <strong>Test users</strong> while the app is in testing.</li>
              <li>Open <strong>APIs &amp; Services → Credentials → Create Credentials → OAuth client ID</strong>. Choose <strong>Web application</strong>.</li>
              <li>Add this exact <strong>Authorized JavaScript origin</strong>:<br><code>${escapeHtml(location.origin)}</code><br>No redirect URI is needed for this token flow.</li>
            </ol>
            <p>Paste the resulting client ID above. It is safe to use in a browser; it is not a client secret. Google Cloud labels may vary.</p>
          </details>
        </form>
      </section>
    </main>`;
}

function disconnect(message = '') {
  accessToken = null;
  dashboard?.destroy();
  dashboard = null;
  renderConnect(message);
}

function showDashboardError(message) {
  root.querySelector('.dashboard-error')?.remove();
  const error = document.createElement('p');
  error.className = 'form-error dashboard-error';
  error.setAttribute('role', 'alert');
  error.textContent = message;
  root.querySelector('.current-view')?.prepend(error);
}

async function refreshDashboard() {
  if (!dashboard || !accessToken || busy) return;
  busy = true;
  const button = root.querySelector('[data-refresh]');
  if (button) { button.disabled = true; button.textContent = 'Refreshing…'; }
  try {
    const nextData = await loadSheetData({ spreadsheetId: config.spreadsheetId, accessToken });
    dashboard.update(nextData, new Date());
  } catch (error) {
    if (error.message.includes('(401)')) disconnect('Your Google session expired. Connect again to refresh the sheet.');
    else showDashboardError(`Could not refresh: ${error.message}`);
  } finally {
    busy = false;
    const currentButton = root.querySelector('[data-refresh]');
    if (currentButton) { currentButton.disabled = false; currentButton.textContent = 'Refresh'; }
  }
}

async function connect(form) {
  if (busy) return;
  const formData = new FormData(form);
  const clientId = String(config.googleClientId || formData.get('google-client-id') || '').trim();
  if (!isValidClientId(clientId)) {
    renderConnect('Enter a valid Google OAuth web client ID. It should end in .apps.googleusercontent.com.');
    return;
  }
  rememberClientId(clientId);
  busy = true;
  renderLoading('Opening secure Google sign-in…');
  try {
    accessToken = await requestGoogleToken(clientId);
    renderLoading('Reading Overview, Applications and Scout feed…');
    const data = await loadSheetData({ spreadsheetId: config.spreadsheetId, accessToken });
    dashboard = mountDashboard(root, data, {
      lastUpdated: new Date(),
      onRefresh: refreshDashboard,
      onSignOut: () => disconnect()
    });
  } catch (error) {
    disconnect(`Could not connect: ${error.message}`);
  } finally {
    busy = false;
  }
}

root.addEventListener('submit', event => {
  if (!event.target.matches('[data-connect-form]')) return;
  event.preventDefault();
  connect(event.target);
});

renderConnect();
