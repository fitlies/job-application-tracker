(() => {
  try {
    const mode = localStorage.getItem('ui.theme');
    document.documentElement.dataset.theme = ['light', 'dark', 'oled'].includes(mode) ? mode : 'auto';
  } catch {
    document.documentElement.dataset.theme = 'auto';
  }
})();
