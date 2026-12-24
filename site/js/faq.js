/* Questions and answers (faq.html).
   - A link to a question (faq.html#q-why), or to anything inside a disclosure (a question, "Read more" or the
     References list), opens it and every disclosure around it, then brings the target into view.
   - "Open all / Close all" opens or closes the ten questions (not their "Read more"); its label follows their state.
   - The References summary shows the number of entries.
   - Printing opens every disclosure and restores them afterwards. */
'use strict';
(() => {
  const questions = [...document.querySelectorAll('details.faq')];
  const toggle = document.querySelector('.faq-toggle');

  const openTo = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const el = id && document.getElementById(id);
    if (!el) return;
    let opened = false;
    for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) if (!d.open) { d.open = true; opened = true; }
    if (opened) requestAnimationFrame(() => el.scrollIntoView());
  };
  openTo();
  addEventListener('hashchange', openTo);
  // In-page links (a citation or "see References" link pointing into a closed list) open their target even when the hash is unchanged
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href').length > 1) setTimeout(openTo);
  });

  const sync = () => {
    if (toggle) toggle.textContent = questions.every(d => d.open) ? 'Close all' : 'Open all';
  };
  questions.forEach(d => d.addEventListener('toggle', sync));
  if (toggle) toggle.addEventListener('click', () => {
    const open = !questions.every(d => d.open);
    questions.forEach(d => { d.open = open; });
    sync();
  });
  sync();

  const n = document.querySelector('.faq-refs .refs-n');
  if (n) n.textContent = `(${document.querySelectorAll('.faq-refs ul.refs > li').length})`;

  let wasOpen = [];
  addEventListener('beforeprint', () => {
    const all = [...document.querySelectorAll('main details')];
    wasOpen = all.map(d => d.open);
    all.forEach(d => { d.open = true; });
  });
  addEventListener('afterprint', () => {
    document.querySelectorAll('main details').forEach((d, i) => { d.open = wasOpen[i] ?? d.open; });
    sync();
  });
})();
