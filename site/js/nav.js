/* Header menu, on every page (styles under "Header menu" in css/style.css). Trial of 2026-12-23; backup of the earlier menu in
   header_trial_backup_2026-12-23/ in the project root.
   Menu: Story, Main takeaways, For policymakers, Explore, Methods & more. The logo links
   home (accessible name "Wicked Hot: How heat shapes safety in Boston, home", which includes the visible tagline).
   - Explore: a split button. "Explore" is an ordinary link to explore.html; beside it a small arrow button ("Explore menu")
     opens a panel with Charts by incident type and Map.
   - Methods & more (2026-12-30): built the same way. The label links to methods.html; its panel has Methods and data, Full
     report, How this was made, and Questions and answers.
   The two panels (desktop):
   - Mouse: opens on hover over its item and closes a moment after the pointer leaves; a click on the button opens or closes it.
   - Touch: a tap on the button opens or closes it; a tap anywhere else closes it.
   - Keyboard: Enter or Space on the button opens or closes it; Down arrow opens it and moves to the first link; Up and Down
     arrows, Home and End move between the links; Esc closes it and returns to the button; tabbing out closes it.
   The arrow's aria-expanded says whether the panel is open.
   Up to 919 px (phones, tablets; was 1139 px until 2026-12-30, with seven items): the menu is a "Menu" button (aria-expanded) that opens a full-width panel with every page, the
   links of each panel indented under its label. Opening moves focus to the first link; Esc, a tap outside or tabbing
   out of the panel closes it, and Esc returns focus to the "Menu" button.
   The header is sticky: this script keeps --hdr (its height) and --sw-h (the height of the switch bar on Charts by incident
   type) up to date, which the switch bar, the contents bars and in-page
   links use to sit and land below it, and adds .scrolled once the page has scrolled (translucent, blurred, soft shadow).
   CURRENT_STYLE picks how the current page is marked: 'pill' (a soft background) or 'line' (a 2px heat-gradient underline).
   Without this script the panel still opens on hover or keyboard focus (.nav-drop without .ready). */
'use strict';
(() => {
  const CURRENT_STYLE = 'pill';
  const header = document.querySelector('.site-header');
  if (!header) return;
  const root = document.documentElement;
  header.classList.add(CURRENT_STYLE === 'line' ? 'cur-line' : 'cur-pill');

  // --hdr and .scrolled
  const setH = () => root.style.setProperty('--hdr', header.offsetHeight + 'px');
  setH();
  new ResizeObserver(setH).observe(header);
  // the sticky switch bar on Charts by incident type: --sw-h, its height, so in-page links land below it too
  const sw = document.querySelector('main > .switch');
  if (sw) new ResizeObserver(() => root.style.setProperty('--sw-h', sw.offsetHeight + 'px')).observe(sw);
  const onScroll = () => header.classList.toggle('scrolled', scrollY > 2);
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  // The "Menu" button is used up to this width (the full menu does not fit on one line below it); keep in step with the
  // "Phones and tablets" media query in css/style.css
  const MENU_MAX = 919;
  const phone = () => matchMedia(`(max-width: ${MENU_MAX}px)`).matches;

  /* ---------- Desktop dropdowns ---------- */
  const drops = [...header.querySelectorAll('.nav-drop')].map(drop => {
    const btn = drop.querySelector('.nav-drop-btn'), menu = drop.querySelector('.nav-menu');
    const d = { drop, btn, menu, timer: 0, byHover: false };
    d.links = () => [...menu.querySelectorAll('a')];
    d.isOpen = () => btn.getAttribute('aria-expanded') === 'true';
    d.set = (open, { focusButton = false } = {}) => {
      clearTimeout(d.timer);
      if (!open) d.byHover = false;
      if (open) drops.forEach(o => { if (o !== d && o.isOpen()) o.set(false); });
      btn.setAttribute('aria-expanded', String(open));
      drop.classList.toggle('open', open);
      if (!open && focusButton) btn.focus();
    };
    drop.classList.add('ready');

    // A click that follows a hover keeps the panel open (the hover already opened it); otherwise it toggles
    btn.addEventListener('click', () => {
      if (d.byHover && d.isOpen()) { d.byHover = false; return; }
      d.set(!d.isOpen());
    });
    drop.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || phone()) return;
      clearTimeout(d.timer);
      if (!d.isOpen()) { d.set(true); d.byHover = true; }
    });
    drop.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse' || phone()) return;
      clearTimeout(d.timer);
      d.timer = setTimeout(() => { if (!drop.contains(document.activeElement) || d.byHover) d.set(false); }, 300);
    });
    btn.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      d.set(true);
      d.links()[0]?.focus();
    });
    menu.addEventListener('keydown', e => {
      if (phone()) return;
      const all = d.links(), i = all.indexOf(document.activeElement);
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
      if (to === undefined || i < 0) return;
      e.preventDefault();
      all[(to + all.length) % all.length].focus();
    });
    // Esc closes the panel only
    drop.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !d.isOpen()) return;
      e.stopPropagation();
      d.set(false, { focusButton: true });
    });
    drop.addEventListener('focusout', e => { if (!drop.contains(e.relatedTarget)) d.set(false); });
    return d;
  });
  document.addEventListener('pointerdown', e => drops.forEach(d => { if (d.isOpen() && !d.drop.contains(e.target)) d.set(false); }));

  /* ---------- Phone menu ---------- */
  const mbtn = header.querySelector('.menu-btn'), nav = header.querySelector('#site-nav');
  if (mbtn && nav) {
    const isOpen = () => mbtn.getAttribute('aria-expanded') === 'true';
    const set = (open, { focusButton = false } = {}) => {
      mbtn.setAttribute('aria-expanded', String(open));
      header.classList.toggle('menu-open', open);
      if (open) nav.querySelector('a')?.focus();
      else if (focusButton) mbtn.focus();
    };
    mbtn.addEventListener('click', () => set(!isOpen()));
    header.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !isOpen()) return;
      e.stopPropagation();
      set(false, { focusButton: true });
    });
    // tabbing out closes it (a tap on the panel's own background moves focus nowhere and keeps it open)
    nav.addEventListener('focusout', e => { const t = e.relatedTarget; if (isOpen() && phone() && t && !nav.contains(t) && t !== mbtn) set(false); });
    document.addEventListener('pointerdown', e => { if (isOpen() && !nav.contains(e.target) && !mbtn.contains(e.target)) set(false); });
    addEventListener('resize', () => { if (isOpen() && !phone()) set(false); });
  }
  addEventListener('resize', () => drops.forEach(d => { if (d.isOpen() && phone()) d.set(false); }));
})();

/* ---------- Email links ----------
   The contact address is not written in the HTML (to keep it away from scrapers). Each
   <span class="em" data-em="user|domain|tld"> becomes a normal email link at page load;
   without JavaScript its <noscript> shows "user [at] domain [dot] tld". */
(() => {
  document.querySelectorAll('span.em[data-em]').forEach(el => {
    const [u, d, t] = el.dataset.em.split('|');
    const addr = u + '\u0040' + d + '.' + t;
    const a = document.createElement('a');
    a.href = 'mai' + 'lto:' + addr;
    a.textContent = addr;
    el.replaceChildren(a);
  });
})();

/* ---------- Logo tagline fit ----------
   The tagline is justified to the logo row's width in CSS. Where the visitor's system font sets it wider than the row, tighten
   its letter-spacing in small steps until it fits (at most -0.04 em), and check again when fonts load or the window resizes. */
(() => {
  const t = document.querySelector('.site-header .tagline');
  if (!t) return;
  const fit = () => {
    t.style.letterSpacing = '';
    if (!t.offsetParent) return;   // hidden
    for (let em = 0; t.scrollWidth > t.clientWidth + 0.5 && em > -0.04; ) {
      em -= 0.005;
      t.style.letterSpacing = em.toFixed(3) + 'em';
    }
  };
  fit();
  if (document.fonts) document.fonts.ready.then(fit);
  addEventListener('resize', fit);
})();


/* Section links that land while the page is still filling in (2026-12-25). On pages with section links (the contents bar on
   Methods, Main takeaways and the Full report; the FAQ), charts, tables and numbers are added above a linked section after the
   browser has started scrolling to it, so it stopped short (about 1,200 px on phones). While the page keeps growing, for up to
   5 s after the address's section is known, scroll to it again, instantly; scrollIntoView keeps the header and contents-bar
   offsets (scroll-padding-top, scroll-margin-top). Stops at the reader's first scroll, tap, click or key. */
(() => {
  if (!document.querySelector('main > .toc-bar, main .faq-group')) return;
  let el = null, stop = 0, ro = null, t = 0;
  const end = () => { stop = 0; ro?.disconnect(); ro = null; };
  const go = () => { if (el && performance.now() < stop) el.scrollIntoView({ block: 'start', behavior: 'instant' }); else end(); };
  const settle = () => {
    const id = location.hash && decodeURIComponent(location.hash.slice(1));
    el = id ? document.getElementById(id) : null;
    if (!el) return end();
    stop = performance.now() + 5000;
    if (!ro) { ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(go, 60); }); ro.observe(document.body); }
    go();
  };
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => addEventListener(ev, end, { passive: true, capture: true }));
  addEventListener('load', settle, { once: true });
  addEventListener('hashchange', () => { el = null; end(); });
  if (document.readyState === 'complete') settle(); else document.addEventListener('DOMContentLoaded', settle, { once: true });
})();

/* ---------- Back to top (phones and small tablets, 820 px and narrower; 2026-12-30) ----------
   A small round button at the bottom right on pages longer than four screens, shown after a screen and a half (hidden on wider
   screens by CSS: .top-btn). On the Map and the Story it waits until the map has scrolled away, so it never covers a map.
   It never covers words: it is hidden while the page moves, and comes back once the page rests after scrolling up, only if no text,
   control or picture is under it. At the end of the page it always shows, in the room the footer leaves for it (.has-top). */
(() => {
  if (!document.querySelector('.site-header')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'top-btn';
  b.setAttribute('aria-label', 'Back to top');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/></svg>';
  document.body.append(b);
  const map = document.querySelector('main .sm, main .map-layout');
  const root = document.documentElement, small = matchMedia('(max-width: 820px)');
  const seen = n => !n.checkVisibility || n.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  // is anything to read or use under the button (with a little room around it)?
  const covers = () => {
    const r = b.getBoundingClientRect(), gap = 6;
    const hit = q => q.width > 0 && q.height > 0 && q.right > r.left - gap && q.left < r.right + gap && q.bottom > r.top - gap && q.top < r.bottom + gap;
    for (const n of document.querySelectorAll('button, .button, select, input, img, canvas, svg:not(.ico)'))
      if (n !== b && !b.contains(n) && hit(n.getBoundingClientRect()) && seen(n)) return true;
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let n; (n = walk.nextNode());) {
      if (!n.data.trim()) continue;
      range.selectNodeContents(n);
      if ([...range.getClientRects()].some(hit) && seen(n.parentElement)) return true;
    }
    return false;
  };
  let last = scrollY, up = false, timer = 0;
  const rest = () => {
    if (!small.matches) return;
    const long = root.scrollHeight > innerHeight * 4;
    if (long) root.classList.add('has-top');
    const end = scrollY + innerHeight >= root.scrollHeight - 8;
    b.classList.toggle('on', long && (up || end) && scrollY > innerHeight * 1.5
      && (!map || map.getBoundingClientRect().bottom < innerHeight - 70) && !covers());
  };
  const moved = () => {
    if (scrollY !== last) { up = scrollY < last; last = scrollY; }
    b.classList.remove('on');
    clearTimeout(timer);
    timer = setTimeout(rest, 160);
  };
  b.addEventListener('click', () => {
    scrollTo({ top: 0 });   // smooth or instant as html { scroll-behavior } says (instant under reduced motion)
    document.querySelector('.site-header .brand')?.focus({ preventScroll: true });
  });
  addEventListener('scroll', moved, { passive: true });
  addEventListener('resize', moved);
  new ResizeObserver(moved).observe(document.body);   // charts, tables and "Read more" change what is under it
  rest();
})();

/* ---------- Printing ---------- */
// "Read more" and "More options" are opened for the paper copy, then closed again (the print styles at the end of css/style.css also
// show their contents, for browsers that print without these events)
(() => {
  let closed = [];
  addEventListener('beforeprint', () => {
    closed = [...document.querySelectorAll('main details.more:not([open])')];
    closed.forEach(d => { d.open = true; });
  });
  addEventListener('afterprint', () => { closed.forEach(d => { d.open = false; }); closed = []; });
})();
