export const THEME_STORAGE_KEY = 'jat-theme-mode';

export function resolveAutoTheme(now = new Date()) {
  const hour = now.getHours();
  return hour >= 7 && hour < 19 ? 'light' : 'dark';
}

export function normalizeThemeMode(value) {
  return value === 'light' || value === 'dark' ? value : 'auto';
}

export function readThemeMode(storage = safeLocalStorage()) {
  try {
    return normalizeThemeMode(storage?.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

export function saveThemeMode(mode, storage = safeLocalStorage()) {
  const normalized = normalizeThemeMode(mode);
  try {
    if (normalized === 'auto') storage?.removeItem(THEME_STORAGE_KEY);
    else storage?.setItem(THEME_STORAGE_KEY, normalized);
  } catch {}
  return normalized;
}

export function resolveTheme(mode, now = new Date()) {
  const normalized = normalizeThemeMode(mode);
  return normalized === 'auto' ? resolveAutoTheme(now) : normalized;
}

function safeLocalStorage() {
  try { return globalThis.localStorage; }
  catch { return null; }
}

export function themeToggleMarkup(id = 'theme-toggle') {
  return `<div class="theme-toggle" id="${id}" role="group" aria-label="Theme mode">
    <button type="button" class="theme-btn" data-theme-mode="auto" aria-pressed="false">Auto</button>
    <button type="button" class="theme-btn" data-theme-mode="light" aria-pressed="false">Light</button>
    <button type="button" class="theme-btn" data-theme-mode="dark" aria-pressed="false">Dark</button>
  </div>`;
}

export function applyTheme(mode = readThemeMode(), { doc = document, now = new Date() } = {}) {
  const normalized = normalizeThemeMode(mode);
  const resolved = resolveTheme(normalized, now);
  doc.documentElement.dataset.theme = resolved;
  doc.documentElement.dataset.themeMode = normalized;
  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#000000' : '#f4f5f1');
  syncThemeToggleButtons(doc, normalized, resolved);
  return { mode: normalized, resolved };
}

export function syncThemeToggleButtons(doc = document, mode = readThemeMode(), resolved = resolveTheme(mode)) {
  let tz = 'local time';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time'; }
  catch {}
  doc.querySelectorAll('.theme-toggle .theme-btn[data-theme-mode]').forEach(button => {
    const active = button.dataset.themeMode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    if (button.dataset.themeMode === 'auto') {
      button.title = `Follow ${tz} (07:00–19:00 light, 19:00–07:00 OLED black · now ${resolved})`;
    } else if (button.dataset.themeMode === 'light') {
      button.title = 'Light theme';
    } else {
      button.title = 'OLED black dark theme';
    }
  });
}

let controllerBound = false;

export function initThemeController({ doc = document, win = window } = {}) {
  applyTheme(readThemeMode(), { doc });
  if (controllerBound) return;
  controllerBound = true;

  doc.addEventListener('click', event => {
    const button = event.target?.closest?.('.theme-toggle .theme-btn[data-theme-mode]');
    if (!button) return;
    const mode = saveThemeMode(button.dataset.themeMode);
    applyTheme(mode, { doc });
  });

  win.setInterval(() => {
    if (readThemeMode() === 'auto') applyTheme('auto', { doc });
  }, 60000);

  doc.addEventListener('visibilitychange', () => {
    if (!doc.hidden && readThemeMode() === 'auto') applyTheme('auto', { doc });
  });
}
