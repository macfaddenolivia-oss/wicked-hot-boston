/* For policymakers (policymakers.html): keeps the "More options" disclosures (details.opts in the By area of work cards) from
   hiding anything that is linked to or printed.
   - A link to a point inside a closed disclosure (#pt-… from the takeaways, from other pages, or typed in the address) opens it
     first, then scrolls the point into view, so it lands and shows its :target mark.
   - Printing opens every disclosure on the page and closes again the ones that were closed (css/style.css also shows their
     contents in print, for browsers that print without these events). */
'use strict';
(() => {
  const openFor = id => {
    const el = id && document.getElementById(id);
    if (!el) return null;
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    return el;
  };
  const land = () => {
    const el = openFor(decodeURIComponent(location.hash.slice(1)));
    if (el && el.closest('details')) el.scrollIntoView({ block: 'center' });
  };
  // Same-page links: open before the browser scrolls (also when the hash is already the same, which fires no hashchange)
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const el = openFor(decodeURIComponent(a.hash.slice(1)));
    if (el && location.hash === a.hash) { e.preventDefault(); el.scrollIntoView({ block: 'center' }); }
  });
  addEventListener('hashchange', land);
  if (location.hash) {
    land();
    addEventListener('load', land, { once: true });   // again once images and fonts have settled the layout
  }

  let closed = [];
  addEventListener('beforeprint', () => {
    closed = [...document.querySelectorAll('details:not([open])')];
    closed.forEach(d => { d.open = true; });
  });
  addEventListener('afterprint', () => { closed.forEach(d => { d.open = false; }); closed = []; });
})();
