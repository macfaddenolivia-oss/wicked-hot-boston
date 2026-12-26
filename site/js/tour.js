/* Presenter tour, for live presentations. The steps are in js/tour-steps.js (loaded only when the tour starts).
   Start: ?tour in the address (?tour=5 starts at step 5), or T on any page. No visible button for visitors.
   Next: → Space PageDown Enter. Back: ← PageUp (presentation clickers send PageDown/PageUp). Exit: Esc.
   The tour stays on across page changes (sessionStorage) until Esc. It changes pages with location.replace, so it adds
   no entries to the browser history. Every switch is set through the page's own control (a click on its button or
   radio, a change on its menu, arrow keys on the thermometer), so the page does exactly what it does for a visitor.
   Going back restores what the page showed at the earlier step. Until the tour starts, this file only listens for T. */
'use strict';
(() => {
  const KEY = 'wickedHotTour';
  const STEPS_SRC = new URL('tour-steps.js' + new URL(document.currentScript.src).search, document.currentScript.src).href;   // same ?v= as tour.js
  const $ = s => document.querySelector(s);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const here = () => decodeURIComponent(location.pathname.split('/').pop()) || 'index.html';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const frame = () => new Promise(r => requestAnimationFrame(r));
  const busy = () => !!window.nightBusy?.();
  async function until(ok, ms = 10000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      try { if (ok()) return true; } catch { /* the page is still building */ }
      await sleep(50);
    }
    return false;
  }
  const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ at })); } catch { /* private mode */ } };
  const forget = () => { try { sessionStorage.removeItem(KEY); } catch { /* private mode */ } };

  let steps = null, at = 0, active = false, token = 0, baseline = null, ui = null;

  /* ---------- The switches, each set through the page's own control ---------- */
  const change = (sel, v) => { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); };
  const hasOption = (sel, v) => !!sel && [...sel.options].some(o => o.value === v);
  const thermReady = () => !!$('#therm-temp')?.textContent;
  const SET = {
    type: {   // the incident-type pill buttons on Charts by incident type (a radio group), by their names
      ready: () => !!$('#type [role="radio"]') && $('#hero5').childElementCount,
      get: () => $('#type [aria-checked="true"]')?.dataset.type,
      valid: v => [...document.querySelectorAll('#type [role="radio"]')].some(b => b.dataset.type === v),
      set: v => [...document.querySelectorAll('#type [role="radio"]')].find(b => b.dataset.type === v).click()
    },
    view: {
      ready: () => !!$('#view button'),
      get: () => $('#view button[aria-pressed="true"]')?.dataset.view,
      valid: v => !!$(`#view button[data-view="${v}"]`),
      set: v => $(`#view button[data-view="${v}"]`).click()
    },
    mapMode: {
      ready: () => !!$('.mode button') && thermReady(),
      get: () => $('.mode button[aria-pressed="true"]')?.dataset.mode,
      valid: v => !!$(`.mode button[data-mode="${v}"]`),
      set: v => $(`.mode button[data-mode="${v}"]`).click()
    },
    mapLayer: {
      ready: () => $('#layer').options.length,
      get: () => $('#layer').value,
      valid: v => hasOption($('#layer'), v),
      // the layer menu only shows in the layers view; the layer is set the next time the tour is there
      can: () => SET.mapMode.get() === 'layers',
      set: v => change($('#layer'), v)
    },
    measure: {
      ready: thermReady,
      // read from the readout, which changes only once the page has switched (after the arc, if any)
      get: () => /^high/.test($('#therm-kind').textContent) ? 'Daytime maximum' : 'Night minimum',
      valid: v => !!$(`input[name=measure][value="${v}"]`),
      set: v => $(`input[name=measure][value="${v}"]`).click()
    },
    temp: {
      ready: thermReady,
      get: () => +$('#thermometer').getAttribute('aria-valuenow'),
      valid: v => Number.isFinite(v),
      norm: v => { const s = $('#thermometer'); return Math.max(+s.getAttribute('aria-valuemin'), Math.min(+s.getAttribute('aria-valuemax'), Math.round(v))); },
      set: v => {
        const s = $('#thermometer'), n = v - SET.temp.get(), key = n > 0 ? 'ArrowUp' : 'ArrowDown';
        for (let k = 0; k < Math.abs(n); k++) s.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      }
    },
    story: {
      // the story's own progress timeline: its links scroll to a card, and the card sets the map
      ready: () => !!$('#sm-progress a'),
      valid: v => !!$(`#sm-progress a[data-step="${v}"]`),
      set: v => $(`#sm-progress a[data-step="${v}"]`).click()
    }
  };
  // Settable switches are applied in this order. The map view goes last when going into the thermometer (so the
  // measure and reading are right before it shows) and first when going back to the layers.
  const ORDER = ['type', 'view', 'mapLayer', 'measure', 'temp', 'mapMode', 'story'];
  const order = want => {
    const keys = ORDER.filter(k => k in want);
    return want.mapMode === 'layers' ? ['mapMode', ...keys.filter(k => k !== 'mapMode')] : keys;
  };
  // What the page should show at step i: as the page was when the tour reached it, plus every switch set from the
  // first step of this visit to the page up to step i
  function wanted(i) {
    let j = i;
    while (j > 0 && steps[j - 1].page === steps[i].page) j--;
    const want = { ...baseline };
    for (let k = j; k <= i; k++) Object.assign(want, steps[k].set || {});
    return want;
  }
  // The switches the tour touches on this page, as they are before it changes any of them (the thermometer reading
  // and the story card follow the scroll or the measure, so they are not restored)
  async function takeBaseline() {
    if (baseline) return;
    const keys = [...new Set(steps.filter(s => s.page === here()).flatMap(s => Object.keys(s.set || {})))]
      .filter(k => SET[k]?.get && k !== 'temp');
    await until(() => keys.every(k => SET[k].ready()), 15000);
    baseline = {};
    for (const k of keys) { try { baseline[k] = SET[k].get(); } catch { /* not on this page */ } }
  }

  /* ---------- Scrolling and the soft outline ---------- */
  const list = sel => sel == null ? [] : Array.isArray(sel) ? sel : [sel];
  function rectOf(sels) {
    let r = null;
    for (const s of list(sels)) for (const el of document.querySelectorAll(s)) {
      const b = el.getBoundingClientRect();
      if (!b.width && !b.height) continue;
      r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) }
        : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    }
    return r && { ...r, height: r.bottom - r.top };
  }
  function scrollTarget(step) {
    const sel = step.scroll ?? list(step.highlight)[0];
    if (sel === 'top' || sel == null) return 0;
    const r = rectOf(sel);
    if (!r) return null;
    const pad = 28, max = document.documentElement.scrollHeight - innerHeight;
    // bars that stay at the top of the window as the page scrolls (the switch on Charts by incident type, the contents bar on
    // Main takeaways) cover part of it
    const bar = [...document.querySelectorAll('.site-header, main > .switch, main > .toc-bar')]
      .filter(e => /sticky|fixed/.test(getComputedStyle(e).position)).reduce((h, e) => h + e.offsetHeight, 0);
    const room = innerHeight - bar;
    // centred in the space below those bars if it fits, otherwise its top just below them
    const top = r.height + 2 * pad <= room ? r.top - bar - (room - r.height) / 2 : r.top - bar - pad;
    return Math.max(0, Math.min(max, scrollY + top));
  }
  async function settle(my) {
    let last = scrollY, since = performance.now();
    const end = since + 3000;
    while (performance.now() < end && my === token) {
      await frame();
      if (Math.abs(scrollY - last) > 0.5) { last = scrollY; since = performance.now(); } else if (performance.now() - since > 160) return;
    }
  }
  async function scrollFor(step, my) {
    const top = scrollTarget(step);
    if (top == null || Math.abs(top - scrollY) < 2) return;
    scrollTo({ top, behavior: calm() ? 'instant' : 'smooth' });
    await settle(my);
  }

  const CSS = `
.tour-ring { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 5; pointer-events: none; border-radius: 12px; opacity: 0;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--link) 70%, transparent), 0 0 0 8px color-mix(in srgb, var(--link) 14%, transparent);
  transition: opacity .45s ease; }
.tour-ring.on { opacity: 1; }
.tour-ring.dim { box-shadow: 0 0 0 2px color-mix(in srgb, var(--link) 70%, transparent), 0 0 0 8px color-mix(in srgb, var(--link) 14%, transparent),
  0 0 0 200vmax rgb(8 10 14 / .3); }
.tour-count { position: fixed; left: 12px; bottom: 12px; z-index: 60; pointer-events: none; margin: 0; padding: 5px 10px;
  font: 500 13px/1 Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums; letter-spacing: .02em;
  color: var(--ink-2); background: var(--panel); border: 1px solid var(--line); border-radius: 999px; }
@media (prefers-reduced-motion: reduce) { .tour-ring { transition: none; } }
@media print { .tour-ring, .tour-count { display: none; } }`;

  function build() {
    if (ui) return;
    const style = document.createElement('style');
    style.textContent = CSS;
    const ring = document.createElement('div');
    ring.className = 'tour-ring';
    ring.setAttribute('aria-hidden', 'true');
    const count = document.createElement('p');
    count.className = 'tour-count';
    count.setAttribute('role', 'status');
    count.innerHTML = '<span aria-hidden="true"></span><span class="sr"></span>';
    document.head.append(style);
    document.body.append(ring, count);
    ui = { style, ring, count, target: null, raf: 0 };
    const follow = () => {
      if (!ui) return;
      if (ui.target) {
        const r = rectOf(ui.target), p = 10;
        if (r) Object.assign(ring.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.right - r.left + 2 * p + 'px', height: r.height + 2 * p + 'px' });
      }
      ui.raf = requestAnimationFrame(follow);
    };
    follow();
  }
  function teardown() {
    if (!ui) return;
    cancelAnimationFrame(ui.raf);
    ui.style.remove(); ui.ring.remove(); ui.count.remove();
    ui = null;
  }
  function counter() {
    ui.count.firstChild.textContent = `${at + 1} / ${steps.length}`;
    ui.count.lastChild.textContent = `Tour step ${at + 1} of ${steps.length}`;
  }
  const hideRing = () => { ui.target = null; ui.ring.classList.remove('on'); };
  function showRing(step) {
    if (!list(step.highlight).length) return;
    ui.target = step.highlight;
    ui.ring.classList.toggle('dim', !!step.dim);
    ui.ring.classList.add('on');
  }

  /* ---------- Steps ---------- */
  async function apply(i, my) {
    const step = steps[i];
    hideRing();
    if (step.page !== here()) {
      await until(() => !busy(), 4000);   // let a day/night change finish first
      if (my === token) location.replace(step.page);
      return;
    }
    await takeBaseline();
    if (my !== token) return;
    const want = wanted(i), keys = order(want);
    await until(() => keys.every(k => SET[k].ready()) && list(step.highlight).every(s => $(s)), 15000);
    if (my !== token) return;
    // scroll first, so a day/night change happens where the audience is looking; the story scrolls itself
    const own = 'story' in want;
    if (!own) await scrollFor(step, my);
    for (const k of keys) {
      const S = SET[k];
      let v = want[k];
      if (!S.valid(v)) { console.warn(`Tour step ${i + 1}: "${v}" is not a choice for ${k} on this page.`); continue; }
      if (S.norm) v = S.norm(v);
      for (let tries = 0; tries < 3 && my === token; tries++) {
        await until(() => !busy(), 6000);
        if (my !== token) return;
        if (S.can && !S.can()) break;
        if (S.get && S.get() === v) break;
        S.set(v);
        await sleep(80);
        if (k === 'story') {
          // the story's link focuses the card's heading: drop that focus box so the card has one outline only
          const f = document.activeElement;
          if (f && f.matches('.sm-steps h1, .sm-steps h2')) f.blur();
        }
        if (!S.get) break;
        await until(() => !busy() && S.get() === v, 6000);
      }
    }
    await until(() => !busy(), 6000);
    if (my !== token) return;
    // the page may have moved as it switched: settle, then correct the scroll if the target moved
    await settle(my);
    if (!own) await scrollFor(step, my);
    if (my === token) showRing(step);
  }
  function go(n) {
    n = Math.max(0, Math.min(steps.length - 1, n));
    if (n === at) return;
    at = n;
    save();
    counter();
    apply(at, ++token);
  }

  async function load() {
    if (window.TOUR_STEPS) return window.TOUR_STEPS;
    await new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = STEPS_SRC; s.onload = ok; s.onerror = fail;
      document.head.append(s);
    });
    return window.TOUR_STEPS;
  }
  async function begin(n, resume) {
    try { steps = await load(); } catch (e) { console.error('The tour steps could not be loaded.', e); return; }
    if (!steps?.length) return;
    active = true;
    at = Math.max(0, Math.min(steps.length - 1, n));
    // after a page change the tour did not make (a link, the browser's back button), go to this page's nearest step
    if (resume && steps[at].page !== here()) {
      const near = steps.map((s, j) => s.page === here() ? j : null).filter(j => j != null)
        .sort((a, b) => Math.abs(a - at) - Math.abs(b - at) || a - b)[0];
      if (near != null) at = near;
    }
    save();
    build();
    counter();
    if (resume && steps[at].page !== here()) return;   // not a tour page: wait for the next key
    apply(at, ++token);
  }
  function exit() {
    active = false;
    token++;
    baseline = null;
    forget();
    teardown();
  }

  /* ---------- Keys ---------- */
  const NEXT = new Set(['ArrowRight', ' ', 'Spacebar', 'PageDown', 'Enter']), BACK = new Set(['ArrowLeft', 'PageUp']);
  const typing = t => t?.isContentEditable || !!t?.closest?.('textarea, select, input:not([type=radio], [type=checkbox], [type=button], [type=submit], [type=range])');
  addEventListener('keydown', e => {
    if (!e.isTrusted || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!active) {
      if ((e.key === 't' || e.key === 'T') && !e.shiftKey && !typing(e.target) && !$('dialog[open]')) { e.preventDefault(); begin(0); }
      return;
    }
    if ($('dialog[open]')) return;   // a "What is this?" dialog keeps its own keys (Esc closes it)
    if (e.shiftKey || !(NEXT.has(e.key) || BACK.has(e.key) || e.key === 'Escape')) return;
    // the tour's keys go to the tour only, not to the focused button, menu, map or thermometer
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.key === 'Escape') exit(); else go(at + (NEXT.has(e.key) ? 1 : -1));
  }, true);
  // a focused button acts on Space when the key comes up: keep that from the page too
  addEventListener('keyup', e => {
    if (active && e.isTrusted && (e.key === ' ' || e.key === 'Enter') && !$('dialog[open]')) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* ---------- Start ---------- */
  function startup() {
    const q = new URLSearchParams(location.search);
    if (q.has('tour')) {
      const n = parseInt(q.get('tour'), 10);
      q.delete('tour');
      // take ?tour out of the address without adding a history entry
      history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
      begin(Number.isFinite(n) ? n - 1 : 0);
      return;
    }
    const saved = read();
    if (saved && Number.isFinite(saved.at)) begin(saved.at, true);
  }
  // a page shown again from the browser's back-forward cache: follow the tour as it now is
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    const saved = read();
    if (!saved && active) { active = false; token++; teardown(); }
    else if (saved && !active) begin(saved.at, true);
  });
  startup();
})();
