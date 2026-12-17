export const AUTO_REFRESH_MS = 300000;
export const RETURN_REFRESH_MS = 60000;

export function shouldAutoRefresh({ connected, online, visible, busy, elapsedMs, thresholdMs }) {
  return Boolean(connected && online && visible && !busy && elapsedMs >= thresholdMs);
}
