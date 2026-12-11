(() => {
  const key = 'sunshine-cards-appearance';
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  let appearance = 'system';
  try {
    if (localStorage.getItem(key) === 'soft') appearance = 'soft';
  } catch {}

  function applyAppearance() {
    const theme = appearance === 'soft' ? 'soft' : systemDark.matches ? 'black' : 'light';
    root.dataset.theme = theme;
    themeColor.content = { light: '#f5f3ec', black: '#000000', soft: '#181b19' }[theme];
  }

  applyAppearance();
  systemDark.addEventListener('change', applyAppearance);
  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.getElementById('appearance');
    picker.value = appearance;
    picker.addEventListener('change', () => {
      appearance = picker.value;
      try { localStorage.setItem(key, appearance); } catch {}
      applyAppearance();
    });
  });
})();
