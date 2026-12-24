/* Pages without charts: loads the data files named in [data-n] and fills in the numbers (fillText in data.js). */
'use strict';
(async () => {
  const names = [...new Set([...document.querySelectorAll('[data-n]')].map(n => n.dataset.n.split('|')[0]))];
  if (!names.length) return;
  try {
    await loadData(names);
    fillText();
  } catch (e) {
    console.error(e);
    document.querySelectorAll('[data-n]').forEach(n => { if (!n.textContent) n.textContent = '(not available)'; });
  }
})();
