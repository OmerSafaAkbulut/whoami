(function () {
  var saved = null;
  try {
    saved = localStorage.getItem('whoami.mode');
  } catch (error) {}
  var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.mode = saved === 'red' || saved === 'blue' ? saved : dark ? 'red' : 'blue';
})();
