try {
  const theme = localStorage.getItem(`guanren-theme:${new URL('.', location.href).pathname}`) || 'system';
  document.documentElement.dataset.theme = theme;
} catch { document.documentElement.dataset.theme = 'system'; }
