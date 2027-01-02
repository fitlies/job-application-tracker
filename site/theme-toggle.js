/* ==========================================================================
   Fitri Core Theme Toggle (auto | light | dark | oled)
   Canonical source: ~/Documents/claude-home/core/theme-toggle.js
   Storage key: localStorage["ui.theme"] (never touches other app state)
   Usage:
     1) Load in <head> (no defer) to avoid light/dark flash:
        <script src="./theme-toggle.js"></script>
     2) Add any button or select in your header:
        <button type="button" class="btn" data-theme-toggle></button>
        <!-- or -->
        <select data-theme-select aria-label="Theme">
          <option value="auto">Auto</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="oled">OLED</option>
        </select>
   ========================================================================== */
(() => {
  const KEY = 'ui.theme';
  const MODES = ['auto', 'light', 'dark', 'oled'];
  const LABELS = { auto: 'Theme: Auto', light: 'Theme: Light', dark: 'Theme: Dark', oled: 'Theme: OLED' };

  const read = () => {
    try {
      const v = localStorage.getItem(KEY);
      return MODES.includes(v) ? v : 'auto';
    } catch {
      return 'auto';
    }
  };

  const syncControls = (mode) => {
    document.querySelectorAll('[data-theme-toggle]').forEach((el) => {
      el.textContent = LABELS[mode];
      el.setAttribute('aria-label', `${LABELS[mode]} (click to switch)`);
      el.dataset.themeState = mode;
    });
    document.querySelectorAll('[data-theme-select]').forEach((el) => {
      if (el.value !== mode) el.value = mode;
    });
  };

  const apply = (mode, persist = true) => {
    const next = MODES.includes(mode) ? mode : 'auto';
    document.documentElement.dataset.theme = next;
    if (persist) {
      try { localStorage.setItem(KEY, next); } catch {}
    }
    syncControls(next);
    window.dispatchEvent(new CustomEvent('fitri:theme-change', { detail: { theme: next } }));
    return next;
  };

  const cycle = () => {
    const cur = read();
    return apply(MODES[(MODES.indexOf(cur) + 1) % MODES.length]);
  };

  const bind = () => {
    const mode = read();
    syncControls(mode);
    document.querySelectorAll('[data-theme-toggle]').forEach((el) => {
      if (el.dataset.themeBound) return;
      el.dataset.themeBound = '1';
      el.addEventListener('click', cycle);
    });
    document.querySelectorAll('[data-theme-select]').forEach((el) => {
      if (el.dataset.themeBound) return;
      el.dataset.themeBound = '1';
      el.addEventListener('change', (e) => apply(e.target.value));
    });
  };

  // Apply immediately in <head> before first paint to prevent theme flash
  apply(read(), false);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind, { once: true });
  } else {
    bind();
  }

  window.addEventListener('storage', (e) => {
    if (e.key === KEY) apply(read(), false);
  });

  window.FitriTheme = { get: read, set: apply, cycle, modes: MODES };
})();
