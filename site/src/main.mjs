import { requestGoogleToken, isValidClientId, READONLY_SCOPE, WRITE_SCOPE } from './auth.mjs';
import { loadSheetData } from './data.mjs';
import { updateApplication, promoteScout } from './actions.mjs';
import { mountDashboard } from './ui.mjs';
import { initThemeController, syncThemeToggleButtons, themeToggleMarkup } from './theme.mjs';
import { AUTO_REFRESH_MS, RETURN_REFRESH_MS, refreshStylesheet, shouldAutoRefresh, updateFollowUpBadge } from './pwa.mjs';

const root = document.getElementById('app');
const config = window.JOB_TRACKER_CONFIG || {};
const CLIENT_ID_KEY = 'job-tracker.google-client-id';
const AUTO_RECONNECT_KEY = 'job-tracker.auto-reconnect';
let accessToken = null;
let activeClientId = '';
let currentScope = READONLY_SCOPE;
let dashboard = null;
let busy = false;
let refreshController = null;
let connectController = null;
let connectionAttempt = 0;
let lastLoadedAt = 0;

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

function setAutoReconnect(enabled) {
  try { localStorage.setItem(AUTO_RECONNECT_KEY, enabled ? 'on' : 'off'); }
  catch { /* Remembered reconnect is optional when storage is unavailable. */ }
}

function autoReconnectEnabled() {
  try { return Boolean(storedClientId()) && localStorage.getItem(AUTO_RECONNECT_KEY) !== 'off'; }
  catch { return false; }
}

function renderLoading(message) {
  root.innerHTML = `<div class="loading-shell"><div class="loading-card"><div class="brand-lockup"><span class="brand-mark" aria-hidden="true">JT</span><div><strong>Job tracker</strong><span>Private workspace</span></div></div><div class="loading-line"></div><p role="status">${escapeHtml(message)}</p><button class="button button-secondary loading-cancel" type="button" data-cancel-connect>Cancel</button></div></div>`;
}

function renderConnect(errorMessage = '') {
  const clientId = config.googleClientId || storedClientId();
  const remember = storedClientId() ? autoReconnectEnabled() : true;
  const collapseClientId = Boolean(config.googleClientId) && !/client id/i.test(errorMessage);
  const clientIdField = `<label>Google OAuth client ID
            <input name="google-client-id" type="text" value="${escapeHtml(clientId)}" placeholder="123-….apps.googleusercontent.com" autocomplete="off" autocapitalize="off" spellcheck="false" required>
          </label>`;
  root.innerHTML = `
    <main class="connect-shell">
      <section class="connect-intro">
        <div class="brand-lockup"><span class="brand-mark" aria-hidden="true">JT</span><div><strong>Job tracker</strong><span>Private workspace</span></div></div>
        <div class="connect-copy"><p class="eyebrow">YOUR LIVE GOOGLE SHEET</p><h1>Job application tracker</h1><p>Applications, Scout openings and tailored CVs—together on your phone, tablet and desktop.</p></div>
        <p class="connect-privacy">Read-only by design. Your sheet stays private, and this app never stores your Google access token.</p>
      </section>
      <section class="connect-panel">
        <div class="connect-theme-bar">${themeToggleMarkup('connect-theme-toggle')}</div>
        <form class="connect-form" data-connect-form novalidate>
          <h2>Connect your sheet</h2>
          <p>${collapseClientId ? 'Google will ask for read-only Sheets permission to load your tracker.' : 'Use a Google OAuth web client ID with access to the sheet. Google will ask for read-only Sheets permission.'}</p>
          ${errorMessage ? `<p class="form-error" role="alert">${escapeHtml(errorMessage)}</p>` : ''}
          ${collapseClientId ? '' : clientIdField}
          <label class="remember-option"><input name="remember-browser" type="checkbox"${remember ? ' checked' : ''}><span>Remember this browser and reconnect when my Google session allows it. Access tokens are never saved.</span></label>
          <button class="button button-primary" type="submit">Connect with Google</button>
          ${collapseClientId ? `<details class="connect-settings"><summary>Connection settings</summary>${clientIdField}</details>` : ''}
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
  syncThemeToggleButtons();
}

function disconnect(message = '', { manual = false } = {}) {
  if (manual) setAutoReconnect(false);
  connectionAttempt += 1;
  accessToken = null;
  activeClientId = '';
  currentScope = READONLY_SCOPE;
  connectController?.abort();
  connectController = null;
  refreshController?.abort();
  refreshController = null;
  busy = false;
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
  const host = root.querySelector('[data-dashboard-alerts]') || root.querySelector('.current-view');
  host?.prepend(error);
}

async function enableEditing() {
  if (!dashboard || busy) return;
  busy = true;
  const attempt = connectionAttempt;
  const activeDashboard = dashboard;
  const button = root.querySelector('[data-enable-edit]');
  if (button) { button.disabled = true; button.textContent = 'Authorizing…'; }
  try {
    const clientId = activeClientId;
    const token = await requestGoogleToken(clientId, undefined, { scope: WRITE_SCOPE, prompt: 'consent' });
    if (attempt !== connectionAttempt || dashboard !== activeDashboard) return;
    accessToken = token;
    currentScope = WRITE_SCOPE;
    activeDashboard.setEditing(true);
  } catch (error) {
    if (attempt === connectionAttempt) showDashboardError(`Could not enable editing: ${error.message}`);
  } finally {
    if (attempt === connectionAttempt) busy = false;
    if (button?.isConnected) { button.disabled = false; button.textContent = 'Enable editing'; }
  }
}

async function performQuickAction(action) {
  if (!dashboard || currentScope !== WRITE_SCOPE || busy) throw new Error('Enable editing and wait for the current request to finish first.');
  busy = true;
  const activeDashboard = dashboard;
  const attempt = connectionAttempt;
  const controller = new AbortController();
  refreshController = controller;
  const timeout = setTimeout(() => controller.abort(new Error('Quick action timed out after 20 seconds.')), 20000);
  let result;
  try {
    result = await action(controller.signal);
  } finally {
    clearTimeout(timeout);
    if (refreshController === controller) {
      refreshController = null;
      busy = false;
    }
  }
  if (attempt !== connectionAttempt || dashboard !== activeDashboard) {
    throw new Error('Session changed during the quick action. Reconnect and review the sheet before retrying.');
  }
  await refreshDashboard();
  return result;
}

function todayInSingapore() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
}

function syncFollowUpBadge(data) {
  updateFollowUpBadge(data?.applications || [], todayInSingapore());
}

async function updateApplicationAction(record, updates) {
  return performQuickAction(signal => updateApplication({
    spreadsheetId: config.spreadsheetId,
    accessToken,
    rowNumber: record?.sheetRow,
    company: record?.company,
    role: record?.role,
    status: updates.status,
    followUpDue: updates.followUpDue,
    lastUpdate: todayInSingapore(),
    expected: {
      status: record?.status,
      followUpDue: record?.followUpDue
    },
    signal
  }));
}

async function promoteScoutAction(record) {
  return performQuickAction(signal => promoteScout({
    spreadsheetId: config.spreadsheetId,
    accessToken,
    record,
    lastUpdate: todayInSingapore(),
    signal
  }));
}

async function refreshDashboard() {
  refreshStylesheet();
  if (!dashboard || !accessToken || busy) return;
  busy = true;
  const controller = new AbortController();
  refreshController = controller;
  let tokenAtStart = accessToken;
  const button = root.querySelector('[data-refresh]');
  if (button) { button.disabled = true; button.textContent = 'Refreshing…'; }
  const readSheet = () => loadSheetData({
    spreadsheetId: config.spreadsheetId, accessToken: tokenAtStart, signal: controller.signal
  });
  try {
    let nextData;
    try {
      nextData = await readSheet();
    } catch (error) {
      if (controller.signal.aborted || !error.message.includes('(401)') || !autoReconnectEnabled()) throw error;
      const clientId = activeClientId;
      const renewedToken = await requestGoogleToken(clientId, undefined, { prompt: 'none', scope: currentScope });
      if (controller.signal.aborted) return;
      accessToken = renewedToken;
      tokenAtStart = renewedToken;
      nextData = await readSheet();
    }
    if (controller.signal.aborted || tokenAtStart !== accessToken || !dashboard) return;
    root.querySelector('.dashboard-error')?.remove();
    dashboard.update(nextData, new Date());
    syncFollowUpBadge(nextData);
    lastLoadedAt = Date.now();
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error.message.includes('(401)')) disconnect('Your Google session expired. Connect again to refresh the sheet.');
    else showDashboardError(`Could not refresh: ${error.message}`);
  } finally {
    if (refreshController === controller) {
      refreshController = null;
      busy = false;
      const currentButton = root.querySelector('[data-refresh]');
      if (currentButton) { currentButton.disabled = false; currentButton.textContent = 'Refresh'; }
    }
  }
}

function attemptAutoRefresh(thresholdMs) {
  const allowed = shouldAutoRefresh({
    connected: Boolean(dashboard && accessToken),
    online: navigator.onLine,
    visible: document.visibilityState === 'visible',
    busy,
    elapsedMs: Date.now() - lastLoadedAt,
    thresholdMs
  });
  if (allowed) refreshDashboard();
}

async function connect(form, { silent = false } = {}) {
  if (busy) return;
  const formData = form ? new FormData(form) : null;
  const formClientId = formData ? String(formData.get('google-client-id') || '').trim() : '';
  const clientId = (formClientId || config.googleClientId || storedClientId() || '').trim();
  if (!isValidClientId(clientId)) {
    renderConnect('Enter a valid Google OAuth web client ID. It should end in .apps.googleusercontent.com.');
    return;
  }
  rememberClientId(clientId);
  if (formData) setAutoReconnect(formData.get('remember-browser') === 'on');
  const attempt = ++connectionAttempt;
  const controller = new AbortController();
  connectController = controller;
  let timeout;
  busy = true;
  renderLoading(silent ? 'Reconnecting securely with your Google session…' : 'Opening secure Google sign-in…');
  try {
    const token = await requestGoogleToken(clientId, undefined, { prompt: silent ? 'none' : 'consent' });
    if (attempt !== connectionAttempt) return;
    if (silent) setAutoReconnect(true);
    activeClientId = clientId;
    accessToken = token;
    currentScope = READONLY_SCOPE;
    renderLoading('Reading Overview, Applications and Scout feed…');
    timeout = setTimeout(() => controller.abort(new Error('Google Sheets did not respond within 20 seconds.')), 20000);
    const data = await loadSheetData({
      spreadsheetId: config.spreadsheetId, accessToken: token, signal: controller.signal
    });
    if (attempt !== connectionAttempt || controller.signal.aborted) return;
    dashboard = mountDashboard(root, data, {
      lastUpdated: new Date(),
      onRefresh: refreshDashboard,
      onEnableEdit: enableEditing,
      onUpdateApplication: updateApplicationAction,
      onPromoteScout: promoteScoutAction,
      onSignOut: () => disconnect('', { manual: true })
    });
    syncFollowUpBadge(data);
    lastLoadedAt = Date.now();
  } catch (error) {
    if (attempt !== connectionAttempt) return;
    disconnect(silent ? '' : `Could not connect: ${error.message}`);
  } finally {
    clearTimeout(timeout);
    if (attempt === connectionAttempt) {
      connectController = null;
      busy = false;
    }
  }
}

root.addEventListener('submit', event => {
  if (!event.target.matches('[data-connect-form]')) return;
  event.preventDefault();
  connect(event.target);
});

root.addEventListener('click', event => {
  if (event.target.closest('[data-cancel-connect]')) disconnect('', { manual: true });
});

window.setInterval(() => attemptAutoRefresh(0), AUTO_REFRESH_MS);
window.addEventListener('online', () => attemptAutoRefresh(0));
window.addEventListener('focus', refreshStylesheet);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  refreshStylesheet();
  attemptAutoRefresh(RETURN_REFRESH_MS);
});

initThemeController();
renderConnect();
if (autoReconnectEnabled()) connect(null, { silent: true });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url).href)
    .catch(() => { /* The live app still works when service workers are unavailable. */ });
}
