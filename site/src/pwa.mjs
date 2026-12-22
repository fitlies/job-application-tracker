import { urgentFollowUpCount } from './dates.mjs';

export const AUTO_REFRESH_MS = 300000;
export const RETURN_REFRESH_MS = 60000;

let stylesheetUpdate;

async function checkStylesheet(current) {
  const releaseUrl = new URL('../release.json', import.meta.url);
  releaseUrl.searchParams.set('check', String(Date.now()));
  const response = await fetch(releaseUrl, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) return;
  const release = await response.json();
  if (release.appVersion !== current.dataset.appVersion
    || typeof release.stylesheet !== 'string'
    || !/^assets\/styles\.[a-f0-9]{16}\.css$/.test(release.stylesheet)) return;
  const href = new URL(release.stylesheet, releaseUrl).href;
  if (current.href === href) return;

  const replacement = current.cloneNode();
  replacement.removeAttribute('id');
  replacement.href = href;
  const loaded = await new Promise(resolve => {
    const timeout = setTimeout(() => resolve(false), 10000);
    const finish = success => {
      clearTimeout(timeout);
      resolve(success);
    };
    replacement.addEventListener('load', () => finish(true), { once: true });
    replacement.addEventListener('error', () => finish(false), { once: true });
    current.after(replacement);
  });
  if (!loaded) {
    replacement.remove();
    return;
  }
  replacement.id = current.id;
  current.remove();
}

export function refreshStylesheet() {
  const current = document.getElementById('tracker-styles');
  if (!current?.dataset.appVersion || navigator.onLine === false) return;
  if (!stylesheetUpdate) {
    stylesheetUpdate = checkStylesheet(current)
      .catch(() => { /* Keep the loaded stylesheet and retry at the next check. */ })
      .finally(() => { stylesheetUpdate = undefined; });
  }
  return stylesheetUpdate;
}

export function shouldAutoRefresh({ connected, online, visible, busy, elapsedMs, thresholdMs }) {
  return Boolean(connected && online && visible && !busy && elapsedMs >= thresholdMs);
}

export function updateFollowUpBadge(applications, todayKey, nav = (typeof navigator === 'undefined' ? null : navigator)) {
  const count = urgentFollowUpCount(applications, todayKey);
  if (!nav || typeof nav.setAppBadge !== 'function' || typeof nav.clearAppBadge !== 'function') return count;
  try {
    if (count > 0) nav.setAppBadge(count);
    else nav.clearAppBadge();
  } catch { /* The badge is best-effort; the tracker still works without it. */ }
  return count;
}
