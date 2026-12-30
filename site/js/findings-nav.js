/* Contents bar, shared by Main takeaways and the Full report (div.toc-bar > nav.toc-nav; styles under "Contents bar" in
   css/style.css). Markup: ul > li > a for each numbered section, with an optional ul.toc-sub > li > a for its subsections
   (shown by CSS as a dropdown on hover or keyboard focus).
   - Marks the section in view, and the subsection in view within it, with aria-current (li.open on the section).
   - While the bar is stuck to the top (.is-stuck), shows the subsections of the section in view in a compact second row
     (.toc-row, .has-row on the bar), only when it has some. The row is a visual copy for pointer users (aria-hidden, not in
     the tab order: keyboard users reach the same links through the dropdown); it hangs below the bar, so nothing moves.
   - Keeps --toc-h (the bar's height, plus the second row when the target section has one, while the bar is sticky; else 0)
     up to date, so each link lands with its heading below the bar.
   - Phones and small tablets (820 px and narrower; 2026-12-30): the bar is one sticky row with a "Jump to section" button that
     also names the section in view and opens the list of sections and subsections (.jump on the bar once this script runs,
     .jump-open while the list is open). A choice, Esc or a tap outside closes it.
   Scrolling is the browser's own (html { scroll-behavior }, off under reduced motion). No values are computed here. */
'use strict';
(() => {
  const bar = document.querySelector('.toc-bar');
  if (!bar) return;
  const nav = bar.querySelector('.toc-nav') || bar;
  const root = document.documentElement;
  const target = a => document.getElementById(decodeURIComponent(a.hash.slice(1)));
  // sections: [{ li, a, el, subs: [{ a, el }] }]
  const sections = [...nav.querySelectorAll(':scope > ul > li')].map(li => {
    const a = li.querySelector(':scope > a');
    const subs = [...li.querySelectorAll(':scope > ul > li > a')].map(s => ({ a: s, el: target(s) })).filter(s => s.el);
    return { li, a, el: target(a), subs };
  }).filter(s => s.el);
  const sticky = () => getComputedStyle(bar).position === 'sticky';

  // the second row
  const row = document.createElement('div');
  row.className = 'toc-row';
  row.setAttribute('aria-hidden', 'true');
  bar.appendChild(row);
  let rowFor = null;
  function fillRow(sec) {
    if (rowFor === sec) return;
    rowFor = sec;
    row.replaceChildren(...(sec ? sec.subs : []).map(x => {
      const c = x.a.cloneNode(true);
      c.tabIndex = -1;
      c.removeAttribute('aria-current');
      c._of = x;
      return c;
    }));
  }
  const syncRow = () => { for (const c of row.children) c._of.a.hasAttribute('aria-current') ? c.setAttribute('aria-current', 'true') : c.removeAttribute('aria-current'); };

  // phones: the "Jump to section" button (hidden by CSS on wider screens)
  const jump = document.createElement('button');
  jump.type = 'button';
  jump.className = 'toc-btn';
  jump.setAttribute('aria-expanded', 'false');
  nav.id = nav.id || 'toc-list';
  jump.setAttribute('aria-controls', nav.id);
  jump.innerHTML = '<span class="tb-text"><span class="tb-label">Jump to section</span><span class="tb-now"></span></span>'
    + '<svg class="caret" viewBox="0 0 10 6" aria-hidden="true" focusable="false"><path d="M1 1l4 4 4-4"/></svg>';
  bar.prepend(jump);
  bar.classList.add('jump');
  const jumpOpen = () => jump.getAttribute('aria-expanded') === 'true';
  const setJump = (open, focusButton) => {
    jump.setAttribute('aria-expanded', String(open));
    bar.classList.toggle('jump-open', open);
    if (open) nav.scrollTop = Math.max(0, (nav.querySelector('li.open')?.offsetTop || 0) - 16);
    else if (focusButton) jump.focus({ preventScroll: true });
  };
  jump.addEventListener('click', () => setJump(!jumpOpen()));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setJump(false); });
  bar.addEventListener('keydown', e => { if (e.key === 'Escape' && jumpOpen()) { e.stopPropagation(); setJump(false, true); } });
  bar.addEventListener('focusout', e => { if (jumpOpen() && e.relatedTarget && !bar.contains(e.relatedTarget)) setJump(false); });
  document.addEventListener('pointerdown', e => { if (jumpOpen() && !bar.contains(e.target)) setJump(false); });

  let barH = 0;
  const measure = () => {
    barH = sticky() ? bar.offsetHeight + (row.childElementCount ? row.offsetHeight : 0) : 0;
    root.style.setProperty('--toc-h', barH + 'px');
  };
  const setStuck = () => {
    const on = sticky() && bar.getBoundingClientRect().top <= (parseFloat(getComputedStyle(bar).top) || 0) + 0.5;   // stuck below the sticky header
    bar.classList.toggle('is-stuck', on);
    bar.classList.toggle('has-row', on && row.childElementCount > 0);
  };

  // After a click, that place stays marked until the reader scrolls themselves: near the end of the page a short
  // section cannot reach the top, and the one below it would otherwise take the mark.
  let pinned = null;   // { sec, sub }
  const unpin = () => { pinned = null; };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => addEventListener(t, unpin, { passive: true, capture: true }));

  let curSec = null, curSub = null;
  function mark(sec, sub) {
    if (sec === curSec && sub === curSub) return;
    const secChanged = sec !== curSec;
    curSec = sec; curSub = sub;
    for (const s of sections) {
      const on = s === sec;
      s.li.classList.toggle('open', on);
      on ? s.a.setAttribute('aria-current', 'true') : s.a.removeAttribute('aria-current');
      for (const x of s.subs) x === sub ? x.a.setAttribute('aria-current', 'true') : x.a.removeAttribute('aria-current');
    }
    jump.querySelector('.tb-now').textContent = sec ? sec.a.textContent : '';
    fillRow(sec && sec.subs.length ? sec : null);
    syncRow();
    if (secChanged) { measure(); setStuck(); }
  }
  const above = (el, line) => el.getBoundingClientRect().top <= line;
  function update() {
    setStuck();
    if (pinned) return mark(pinned.sec, pinned.sub);
    // a heading counts as in view once its top passes a third of the way down the space below the bar
    const line = barH + Math.max(24, (innerHeight - barH) / 3);
    let sec = null;
    for (const s of sections) if (above(s.el, line)) sec = s;
    // at the very bottom, the last section is the one being read
    const last = sections[sections.length - 1];
    if (last && innerHeight + scrollY >= root.scrollHeight - 2 && last.el.getBoundingClientRect().top < innerHeight) sec = last;
    let sub = null;
    if (sec) for (const x of sec.subs) if (above(x.el, line)) sub = x;
    mark(sec, sub);
  }
  const find = a => {
    for (const s of sections) {
      if (s.a === a) return { sec: s, sub: null };
      const x = s.subs.find(x => x.a === a);
      if (x) return { sec: s, sub: x };
    }
    return null;
  };
  // the section (and subsection) an element on the page belongs to, for links from other pages (page.html#id)
  const locate = el => {
    const top = el.getBoundingClientRect().top;
    let sec = null;
    for (const s of sections) if (s.el === el || s.el.getBoundingClientRect().top <= top + 1) sec = s;
    if (!sec) return null;
    let sub = null;
    for (const x of sec.subs) if (x.el === el || x.el.getBoundingClientRect().top <= top + 1) sub = x;
    return { sec, sub };
  };

  let queued = false;
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', () => { measure(); soon(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); soon(); }).observe(bar);

  // a click on a link (in the bar or its second row) marks its place first, so --toc-h is right before the browser scrolls
  bar.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    const hit = a && (a._of ? find(a._of.a) : find(a));
    if (hit) { pinned = hit; mark(hit.sec, hit.sub); }
  });
  addEventListener('hashchange', () => {
    const a = [...nav.querySelectorAll('a[href^="#"]')].find(a => a.hash === location.hash);
    const hit = a && find(a);
    if (hit) { pinned = hit; mark(hit.sec, hit.sub); }
  });

  measure();
  // opened at page.html#id: mark that place and land it below the bar (and its second row) once the page is laid out
  const hashEl = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const hashHit = hashEl && locate(hashEl);
  if (hashHit && sticky()) {
    pinned = hashHit; mark(hashHit.sec, hashHit.sub);
    addEventListener('load', () => { if (pinned === hashHit) hashEl.scrollIntoView({ block: 'start', behavior: 'instant' }); }, { once: true });
  }
  update();
})();
