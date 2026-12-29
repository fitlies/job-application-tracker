(function () {
  try {
    var saved = localStorage.getItem('jat-theme-mode');
    var hour = new Date().getHours();
    var autoTheme = hour >= 7 && hour < 19 ? 'light' : 'dark';
    var mode = saved === 'light' || saved === 'dark' ? saved : 'auto';
    var resolved = mode === 'auto' ? autoTheme : mode;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themeMode = mode;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#000000' : '#f4f5f1');
  } catch (e) {}
})();
