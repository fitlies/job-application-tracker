import { urgentFollowUpCount } from './dates.mjs';

export const AUTO_REFRESH_MS = 300000;
export const RETURN_REFRESH_MS = 60000;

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
