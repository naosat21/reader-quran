(() => {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem('quran-app')) || {};
  } catch {
    saved = {};
  }
  const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const theme = ['light', 'dark'].includes(saved.theme) ? saved.theme : system;
  document.documentElement.dataset.theme = theme;
  document.documentElement.lang = saved.lang === 'ru' ? 'ru' : 'kk';
})();
