/* 404 page: the small Day / Night switch. It only swaps the page colors (data-theme on <html>), like the site's other
   Day / Night switches but without the sky animation; nothing is remembered between visits. */
(() => {
  const btns = [...document.querySelectorAll('.nf-mode [data-theme-set]')];
  btns.forEach(b => b.addEventListener('click', () => {
    const t = b.dataset.themeSet;
    if (t === 'dark') document.documentElement.dataset.theme = 'dark';
    else document.documentElement.removeAttribute('data-theme');
    btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  }));
})();
