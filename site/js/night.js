/* Decorative night touches, on the pages that can turn dark (Charts by incident type, the map, the Full report).
   1. Stars: while the page is dark, a still sky of twinkling stars, fixed to the screen, in the side margins
      from just below the header bar to the bottom. A star that would come within 24 px of visible content as
      the page scrolls fades out (0.3 s) and back in once clear, so none is ever seen behind content. None on
      phones. Static under prefers-reduced-motion. Paused when the tab is hidden.
   2. Day to night: a click on the page's own switch goes through nightShift(toDark, apply) (called by
      js/results.js and js/map.js). Over 2.2 s the moon (to dark) or sun (to light), NASA photographs, rises
      on the left, arcs across the top and sets on the right. With the View Transitions API, the whole page
      cross-fades from the old state to the new over those 2.2 s, under the arc. Without it (older browsers):
      the background blends gradually and a 1.1 s dissolve around the top of the arc hides text and cards
      while their colours switch; whenever they are more than 25% visible, every text colour keeps 4.5:1.
      Text readouts that change (the page's list) are hidden during the cross-fade and show their new value at
      the end. Further clicks on the switch are ignored until the change has finished.
      Under prefers-reduced-motion apply() runs at once: no arc, no fade.
   Everything here is aria-hidden and ignores the pointer. No data are read or shown. */
'use strict';
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const isDark = () => root.dataset.theme === 'dark';
  // Star colours: a slightly warm white, and now and then HEAT_DARK[0] from the site palette
  const C = { star: '#fff4e2', warm: '#f5e6a3' };

  /* ---------- Stars ---------- */
  // A still sky behind the page: the stars are fixed to the screen, in the side margins beside the main column, from
  // just below the header bar to the bottom of the screen. As the page scrolls, a star that would come within CLEAR px
  // of visible content (text, cards, charts, controls, header, footer, decorations; glow included) fades out over
  // FADE_MS and fades back in once it is clear. It starts fading early enough, given the scroll speed, to be out before
  // the content arrives; if content still gets within CLEAR px (a sudden jump), the star goes out at once.
  const CLEAR = 24, CELL = 80, FADE_MS = 300;   // one possible star per 80 × 80 px cell: about one per 6,500 px²
  const cv = document.createElement('canvas');
  cv.className = 'night-stars';
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  const ctx = cv.getContext('2d');
  let stars = [], raf = 0, last = 0, shown = false, scrolling = false, fading = false;
  let buckets = new Map(), stickies = [], BUCKET = 64;
  let lastY = scrollY, lastT = performance.now(), speed = 0;   // scroll speed, px per ms

  // The visible content, as boxes in page coordinates. Sticky elements move with the scroll, so they are measured
  // live each frame instead (with everything in them).
  const SKIP = 'script, style, noscript, template, .night-stars, .sky-arc, .sr, .skip';
  const REPLACED = new Set(['IMG', 'SVG', 'CANVAS', 'INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'IFRAME', 'VIDEO', 'svg']);
  function contentBoxes() {
    const W = innerWidth, sx = scrollX, sy = scrollY, boxes = [];
    stickies = [];
    const add = (r, inMain) => {
      if (r.width < 2 || r.height < 2 || r.right <= 0 || r.left >= W) return;
      boxes.push({ l: r.left + sx, r: r.right + sx, t: r.top + sy, b: r.bottom + sy, inMain });
    };
    for (const part of document.querySelectorAll('body > header, body > main, body > footer, body > nav, body > div:not(.night-stars)')) {
      const inMain = part.tagName === 'MAIN';
      const walk = document.createTreeWalker(part, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode: n => {
          if (n.nodeType !== 1) return NodeFilter.FILTER_ACCEPT;
          if (n.matches(SKIP)) return NodeFilter.FILTER_REJECT;
          const cs = getComputedStyle(n);
          if (cs.display === 'none') return NodeFilter.FILTER_REJECT;
          if (cs.position === 'sticky' || cs.position === 'fixed') { stickies.push({ el: n, inMain }); return NodeFilter.FILTER_REJECT; }
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      for (let n = walk.currentNode; n; n = walk.nextNode()) {
        if (n.nodeType === 3) {
          if (!n.textContent.trim() || !n.parentElement?.checkVisibility?.({ visibilityProperty: true, opacityProperty: true })) continue;
          const range = document.createRange(); range.selectNodeContents(n);
          for (const r of range.getClientRects()) add(r, inMain);
          continue;
        }
        const cs = getComputedStyle(n);
        if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
        const drawn = REPLACED.has(n.tagName) || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none' ||
          ['Top', 'Right', 'Bottom', 'Left'].some(k => parseFloat(cs['border' + k + 'Width']) > 0 && cs['border' + k + 'Style'] !== 'none') || cs.boxShadow !== 'none' ||
          // decorations drawn in ::before or ::after (the dividers and the skyline motifs): the whole element counts
          ['::before', '::after'].some(pe => { const ps = getComputedStyle(n, pe); return ps.content !== 'none' && ps.content !== 'normal' && ps.display !== 'none'; });
        if (drawn) add(n.getBoundingClientRect(), inMain);
      }
    }
    return boxes;
  }

  // Same stars in the same places each time (a seeded random number per cell)
  const rand = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function makeStars() {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const old = new Map(stars.map(st => [st.key, st.v]));
    stars = []; buckets = new Map();
    if (matchMedia('(max-width: 820px)').matches) return;   // phones: none
    const boxes = contentBoxes();
    // the main column: from the leftmost to the rightmost visible content in main (sticky parts included)
    let left = Infinity, right = -Infinity;
    for (const bx of boxes) if (bx.inMain) { left = Math.min(left, bx.l - scrollX); right = Math.max(right, bx.r - scrollX); }
    for (const st of stickies) if (st.inMain) { const r = st.el.getBoundingClientRect(); if (r.width) { left = Math.min(left, r.left); right = Math.max(right, r.right); } }
    if (!(left < right)) return;
    for (const bx of boxes) {   // index the boxes by rows of the page, for a quick look-up per star
      for (let k = Math.floor(bx.t / BUCKET); k <= Math.floor(bx.b / BUCKET); k++) { if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(bx); }
    }
    const header = document.querySelector('.site-header'), top = header ? header.offsetHeight : 0;
    for (let cy = 0; top + cy * CELL < H; cy++) {
      for (let cx = 0; cx * CELL < W; cx++) {
        const R = rand(cx * 73856093 ^ cy * 19349663 ^ 0x5bd1e995);
        // a quarter are large (4–6 px across, peak opacity about 0.8), the rest small (2–3.5 px, 0.4–0.6)
        const big = R() < .25, r = big ? 2 + R() : 1 + R() * .75, glow = r > 2.6, reach = glow ? r * 4 : r;
        const x = cx * CELL + R() * CELL, y = top + cy * CELL + R() * CELL;
        const a = big ? .75 + R() * .1 : .4 + R() * .2, sp = (Math.PI * 2) / (2000 + R() * 3000), ph = R() * Math.PI * 2, c = R() < .1 ? C.warm : C.star;
        if (x - reach < 4 || x + reach > W - 4 || y - reach < top || y + reach > H) continue;
        if (!(x + reach + CLEAR <= left || x - reach - CLEAR >= right)) continue;   // side margins only
        const key = cx + ',' + cy;
        stars.push({ key, x, y, r, a, glow, reach, sp, ph, c, v: old.get(key) ?? -1 });
      }
    }
  }

  // Is any visible content within d px of the star sideways and dy px above or below it?
  function near(st, d, dy = d) {
    const sy = scrollY, sx = scrollX, py = st.y + sy, px = st.x + sx;
    for (let k = Math.floor((py - dy) / BUCKET); k <= Math.floor((py + dy) / BUCKET); k++) {
      const list = buckets.get(k); if (!list) continue;
      for (const bx of list) if (px > bx.l - d && px < bx.r + d && py > bx.t - dy && py < bx.b + dy) return true;
    }
    for (const sk of stickies) {
      const r = sk.el.getBoundingClientRect();
      if (r.width && st.x > r.left - d && st.x < r.right + d && st.y > r.top - dy && st.y < r.bottom + dy) return true;
    }
    return false;
  }

  function draw(t, dt) {
    const H = innerHeight;
    ctx.clearRect(0, 0, innerWidth, H);
    // look ahead (up and down only: the page scrolls vertically) by the distance it will scroll during a fade, so a
    // star is out before content reaches it
    const ahead = Math.min(600, speed * FADE_MS);
    fading = false;
    for (const st of stars) {
      const hard = near(st, CLEAR + st.reach), want = hard || near(st, CLEAR + st.reach, CLEAR + st.reach + ahead) ? 0 : 1;
      if (st.v < 0 || hard || calm.matches) st.v = want;   // first draw, too close, or reduced motion: at once
      else if (st.v !== want) { st.v = want > st.v ? Math.min(1, st.v + dt / FADE_MS) : Math.max(0, st.v - dt / FADE_MS); }
      if (st.v !== want) fading = true;
      if (st.v <= 0) continue;
      // slow brightening and dimming, from about a third of the star's brightest to its brightest
      const tw = (calm.matches ? .85 : .3 + .7 * (.5 - .5 * Math.cos(t * st.sp + st.ph))) * st.v;
      if (st.glow) {
        const g = ctx.createRadialGradient(st.x, st.y, 0, st.x, st.y, st.r * 4);
        g.addColorStop(0, 'rgb(255 244 226 / .28)'); g.addColorStop(1, 'rgb(255 244 226 / 0)');
        ctx.globalAlpha = tw; ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r * 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = st.a * tw;
      ctx.fillStyle = st.c;
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // requestAnimationFrame only while needed: every frame while scrolling or fading; about 15 frames a second for the
  // twinkle; under reduced motion only while scrolling
  let scrollEnd = 0;
  function loop(t) {
    raf = 0;
    if (!shown || document.hidden) return;
    const dt = Math.min(100, t - (last || t));
    if (scrolling || fading || t - last >= 66 || !last) { last = t; draw(t, dt); }
    if (scrolling || fading || !calm.matches) raf = requestAnimationFrame(loop);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  function run() {
    if (!shown || !stars.length || document.hidden) { stop(); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
  }
  addEventListener('scroll', () => {
    const now = performance.now(), dy = Math.abs(scrollY - lastY), dtt = Math.max(1, now - lastT);
    speed = .6 * speed + .4 * (dy / dtt); lastY = scrollY; lastT = now;
    scrolling = true; clearTimeout(scrollEnd);
    scrollEnd = setTimeout(() => { scrolling = false; speed = 0; }, 150);
    run();
  }, { passive: true });
  function update() {
    const want = isDark();
    if (want && !shown) makeStars();
    shown = want;
    cv.classList.toggle('on', want);
    if (want) run();
    else setTimeout(() => { if (!shown) stop(); }, 700);   // after the fade-out
  }

  // Re-measure when the layout changes: the window size, charts drawn after loading, "Read more" opened or closed
  let resizing = 0;
  const remeasure = () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => { if (shown) { makeStars(); stop(); run(); } }, 150);
  };
  addEventListener('resize', remeasure);
  if (window.ResizeObserver) new ResizeObserver(remeasure).observe(document.body);
  // something shown or hidden in the page (the map's area card, a "Read more", a redrawn chart)
  new MutationObserver(remeasure).observe(document.querySelector('main') || document.body, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
  document.addEventListener('toggle', remeasure, true);
  document.addEventListener('visibilitychange', run);
  calm.addEventListener?.('change', () => { stop(); run(); });

  /* ---------- Sun and moon arc ---------- */
  // NASA photographs, cut out as circles (assets/night/; credits on How this was made). The sun file includes its glow:
  // its disc is 1/1.22 of the image, so the sun's box is 1.22 times the disc size.
  const IMG = { moon: { src: 'assets/night/moon.webp', box: 1 }, sun: { src: 'assets/night/sun.webp', box: 1.22 } };
  const ARC_MS = 2200;
  // Use the preloaded files straight away, so they are decoded before the first arc
  for (const k in IMG) { const im = new Image(); im.src = IMG[k].src; im.decode?.().catch(() => {}); }

  // The arc's path: from just off the left edge, up to the top at the halfway point, down past the right edge
  function arcSize(kind) {
    const disc = matchMedia('(max-width: 820px)').matches ? 70 : 110;
    return { disc, size: Math.round(disc * IMG[kind].box) };
  }
  function arcFrames(kind) {
    const W = innerWidth, { disc, size } = arcSize(kind), low = Math.min(200, innerHeight * .3), high = 6 - (size - disc) / 2;
    const frames = [];
    for (let i = 0; i <= 16; i++) {
      const f = i / 16, x = -size + f * (W + size), y = high + (low - high) * (2 * f - 1) ** 2;
      frames.push({
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(-10 + 20 * f).toFixed(1)}deg)`,
        opacity: f < .1 ? f / .1 : f > .9 ? (1 - f) / .1 : 1
      });
    }
    return frames;
  }
  const ARC_EASE = 'cubic-bezier(.37, 0, .63, 1)';   // gentle ease in and out (sine), symmetric about the halfway point
  function arcElement(kind) {
    document.querySelectorAll('.sky-arc').forEach(e => e.remove());
    const el = document.createElement('img');
    el.className = 'sky-arc ' + kind;
    el.src = IMG[kind].src; el.alt = ''; el.decoding = 'async';
    el.setAttribute('aria-hidden', 'true');
    el.width = el.height = arcSize(kind).size;
    document.body.append(el);
    return el;
  }
  function arc(kind) {
    if (!document.body.animate) return;
    const el = arcElement(kind);
    el.animate(arcFrames(kind), { duration: ARC_MS, easing: ARC_EASE }).finished.then(() => el.remove(), () => el.remove());
  }

  /* ---------- Day to night with the arc ---------- */
  // Surfaces that blend: the page background and the empty map background. Cards, text and everything else switch at
  // the halfway point. Text that sits on the page background, in each scheme: --ink, --ink-2, --link and the
  // browser's own link colour (used by the footer link).
  const BLEND = ['--page', '--map'];
  const TEXT_VARS = ['--ink', '--ink-2', '--link'], LINK = { light: 'rgb(0, 0, 238)', dark: 'rgb(158, 158, 255)' };
  const MIN_CONTRAST = 4.6;   // the 4.5:1 standard, with a little room for rounding
  let PAL = null;
  const rgb = c => { const m = c.match(/[\d.]+/g).map(Number); return m.slice(0, 3); };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; const [r, g, b] = c; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mixRGB = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);   // as color-mix(in srgb)
  function palettes() {
    const probe = document.createElement('span');
    probe.hidden = true; document.body.append(probe);
    const read = theme => {
      probe.setAttribute('data-theme', theme);
      const cs = getComputedStyle(probe), o = {};
      for (const v of [...BLEND, ...TEXT_VARS]) {
        probe.style.color = cs.getPropertyValue(v).trim();   // normalise any colour syntax to rgb()
        o[v] = getComputedStyle(probe).color;
      }
      probe.style.color = '';
      return o;
    };
    PAL = { light: read('light'), dark: read('dark') };
    probe.remove();
    // How far (0 = light page, 1 = dark page) the background can go while each scheme's text stays readable on it
    const page = [rgb(PAL.light['--page']), rgb(PAL.dark['--page'])];
    const ok = (scheme, t) => [...TEXT_VARS.map(v => rgb(PAL[scheme][v])), rgb(LINK[scheme])]
      .every(c => contrast(c, mixRGB(page[0], page[1], t)) >= MIN_CONTRAST);
    let lightMax = 0, darkMin = 1;
    for (let t = 0; t <= 1.0001; t += .005) { if (ok('light', t)) lightMax = t; else break; }
    for (let t = 1; t >= -.0001; t -= .005) { if (ok('dark', t)) darkMin = t; else break; }
    PAL.lightMax = lightMax; PAL.darkMin = darkMin;
  }

  const ease = u => .5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)));   // sine in-out
  let shift = null;
  function setBlend(t) {
    for (const v of BLEND) root.style.setProperty(v, `color-mix(in srgb, ${PAL.dark[v]} ${(t * 100).toFixed(1)}%, ${PAL.light[v]})`);
  }
  function endShift() {
    if (!shift) return;
    if (shift.vt) { shift.vt.skipTransition(); return; }   // its own clean-up runs when it finishes
    const s = shift; shift = null;
    cancelAnimationFrame(s.raf); clearTimeout(s.timer);
    if (!s.applied) { s.applied = true; s.apply(); }
    s.progress?.(1);
    for (const v of BLEND) root.style.removeProperty(v);
    root.style.removeProperty('--dissolve'); root.classList.remove('dissolving');
    // let the new colours settle before the site's own short colour transition comes back
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!shift) root.classList.remove('shifting'); }));
  }

  // Without View Transitions only. The dissolve at the top of the arc: over 1.1 s centred on the halfway point, text and cards (with their backgrounds)
  // fade down to 15%, hold, and fade back in, on a sine ease in and out. While they are below DISSOLVE.cut, the page background
  // crosses the middle greys and their colours switch; whenever they are more visible than that, the background
  // stays in the range where their colours keep 4.5:1.
  const DISSOLVE = { half: 550, hold: 250, low: .15, cut: .25 };
  const fadeAt = dt => {   // opacity of text and cards, dt ms from the top of the arc
    const d = Math.abs(dt);
    if (d >= DISSOLVE.half) return 1;
    if (d <= DISSOLVE.hold) return DISSOLVE.low;
    return DISSOLVE.low + (1 - DISSOLVE.low) * ease((d - DISSOLVE.hold) / (DISSOLVE.half - DISSOLVE.hold));   // sine in-out
  };
  let CROSS = DISSOLVE.hold;   // ms either side of the top during which the background may cross
  while (fadeAt(CROSS + 1) <= DISSOLVE.cut) CROSS++;

  // Browsers with the View Transitions API: one smooth cross-fade of the whole page, from the old state to the new,
  // over the whole arc (2.2 s, sine ease in and out), with the moon or sun on top. The arc is its own layer of the
  // transition (view-transition-name: sky-arc), moved along its path. The map's light-to-dark change is part of the
  // cross-fade. During these 2.2 s the page is a blend of the two finished states.
  //
  // Text readouts that change between the two states (the page gives their selectors) are hidden during the
  // cross-fade, so the old and new values never overlap: each has its own layer of the transition, in which the old
  // value fades out over the first 0.25 s and the new one fades in over the last 0.25 s. Labels inside a chart (SVG
  // text) cannot have their own layer: those that change are left out of the new state until the end, and the old
  // ones fade out with the page (a label that moves counts as changed).
  // The page's content blocks (headings, paragraphs, cards, charts; the page gives their selectors too) also get
  // their own layers, so that when text appears or disappears and moves what is below it, they slide to their new
  // place over the 2.2 s instead of showing twice; a block that appears or disappears is treated like a changing
  // readout. The page's sticky bar gets a layer too, so it stays on top.
  // (the 0.25 s fades are the keyframes night-ro-out and night-ro-in in css/style.css)
  function layers({ readouts = [], blocks = [] } = {}) {
    const H = innerHeight;
    const seen = el => {
      if (el.closest('.sr')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > -200 && r.top < H + 200;
    };
    const text = el => el instanceof SVGElement ? el.innerHTML : el.textContent;
    const find = () => {   // [element, key, is a readout], readouts first; each element once
      const out = new Map();
      [[readouts, true], [blocks, false]].forEach(([list, ro]) => list.forEach((sel, i) =>
        document.querySelectorAll(sel).forEach((el, j) => { if (!out.has(el)) out.set(el, { key: (ro ? 'r' : 'b') + i + '-' + j, ro }); })));
      return out;
    };
    let n = 0;
    const named = new Map(), byKey = new Map(), changed = new Set(), quiet = new Set(), hid = [];   // element -> name; key -> old record
    for (const [el, { key, ro }] of find()) if (seen(el)) {
      const name = 'night-ro-' + n++;
      named.set(el, name); byKey.set(key, { el, name, text: ro ? text(el) : null });
      el.style.viewTransitionName = name;
    }
    const bar = document.querySelector('main > .switch, main > .toc-bar');
    if (bar && getComputedStyle(bar).position === 'sticky') { bar.style.viewTransitionName = 'night-bar'; named.set(bar, 'night-bar'); }
    const labels = new Map();
    const label = t => {   // a chart label's text and where it sits in its chart: one that moves counts as changed too
      const r = t.getBoundingClientRect(), o = t.ownerSVGElement.getBoundingClientRect();
      return t.textContent + '@' + Math.round(r.left - o.left) + ',' + Math.round(r.top - o.top);
    };
    document.querySelectorAll('figure .plot svg').forEach((svg, i) => {
      if (seen(svg)) labels.set(svg.closest('figure').id || i, [...svg.querySelectorAll('text')].map(label));
    });
    const style = document.createElement('style');
    return {
      after() {   // the new state, just after apply()
        const before = new Set([...named.values()]), gone = new Set(before);
        for (const [el, { key, ro }] of find()) {
          if (!seen(el)) continue;   // not shown now (or far off screen): if it was, it fades out
          let name = named.get(el);
          const old = byKey.get(key);
          if (!name && old && !old.el.isConnected) name = old.name;   // the same readout, drawn again
          if (!name) name = 'night-ro-' + n++;
          named.set(el, name); el.style.viewTransitionName = name; gone.delete(name);
          if (!before.has(name) || (ro && !(old && old.name === name && old.text === text(el)))) changed.add(name);
        }
        gone.delete('night-bar');
        // a readout or block that is no longer shown fades out at the start (and one newly shown fades in at the end,
        // above), so a panel that takes another's place never shows over it
        gone.forEach(nm => changed.add(nm));
        document.querySelectorAll('figure .plot svg').forEach((svg, i) => {
          const was = labels.get(svg.closest('figure').id || i); if (!was) return;
          const now = [...svg.querySelectorAll('text')];
          now.forEach((t, k) => { if (now.length !== was.length || label(t) !== was[k]) { t.style.visibility = 'hidden'; hid.push(t); } });
        });
        const all = new Set([...named.values()]);
        style.textContent = [...all].map(nm => changed.has(nm)
          ? `html.night-vt::view-transition-group(${nm}) { animation: none; }
html.night-vt::view-transition-old(${nm}) { animation: night-ro-out ${ARC_MS}ms linear both; }
html.night-vt::view-transition-new(${nm}) { animation: night-ro-in ${ARC_MS}ms linear both; }`
          : `html.night-vt::view-transition-group(${nm}), html.night-vt::view-transition-old(${nm}), html.night-vt::view-transition-new(${nm}) { animation-duration: ${ARC_MS}ms; animation-timing-function: ${ARC_EASE}; }`).join('\n');
        document.head.append(style);
      },
      done() {
        named.forEach((nm, el) => { el.style.viewTransitionName = ''; });
        hid.forEach(t => { t.style.visibility = ''; });
        style.remove();
      }
    };
  }

  function viewShift(toDark, apply, parts) {
    const kind = toDark ? 'moon' : 'sun', el = arcElement(kind), first = arcFrames(kind)[0];
    el.classList.add('vt');
    el.style.transform = first.transform;   // just off the left edge, where the arc starts
    root.classList.add('shifting', 'night-vt');
    const ro = layers(parts);
    let vt;
    try { vt = document.startViewTransition(() => { apply(); ro.after(); }); }
    catch (e) { el.remove(); ro.done(); root.classList.remove('night-vt', 'shifting'); apply(); return; }
    const s = shift = { vt };
    vt.ready.then(() => {
      root.animate(arcFrames(kind), { duration: ARC_MS, easing: ARC_EASE, pseudoElement: '::view-transition-group(sky-arc)' });
    }).catch(() => {});
    vt.finished.finally(() => {
      el.remove();
      ro.done();
      if (shift === s) shift = null;
      root.classList.remove('night-vt');
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!shift) root.classList.remove('shifting'); }));
    });
  }

  // toDark: the scheme the click leads to. apply: the page's own switch. progress(p): optional, 0 to 1 over the
  // 2.2 s, for a surface the page blends itself (the night map), used only without View Transitions. parts:
  // optional, { readouts, blocks }: selectors for the page's text readouts and content blocks (see layers above).
  // While a change is under way (nightBusy() is true) the pages ignore further clicks on their switches, so two arcs
  // never overlap.
  window.nightBusy = () => !!shift;
  window.nightShift = (toDark, apply, progress, parts) => {
    if (shift) return;
    if (calm.matches || toDark === isDark()) { apply(); return; }
    if (document.startViewTransition) { viewShift(toDark, apply, parts); return; }
    // Without View Transitions: the background blends, and text and cards dissolve around the top of the arc
    if (!PAL) palettes();
    root.classList.add('shifting');
    // Background position along the light-to-dark blend (0 = light page, 1 = dark page): within the first scheme's
    // readable range until the dissolve hides the text, across the middle while it is hidden, then within the
    // second scheme's readable range
    const [a0, a1, b0, b1] = toDark ? [0, PAL.lightMax, PAL.darkMin, 1] : [1, PAL.darkMin, PAL.lightMax, 0];
    const H = ARC_MS / 2;
    const bgAt = ms => {
      const dt = ms - H;
      if (dt <= -CROSS) return a0 + (a1 - a0) * ease(ms / (H - CROSS));
      if (dt < CROSS) return a1 + (b0 - a1) * ease((dt + CROSS) / (2 * CROSS));
      return b0 + (b1 - b0) * ease((dt - CROSS) / (H - CROSS));
    };
    const s = shift = { apply, progress, applied: false, raf: 0, timer: 0, start: performance.now() };
    // background, dissolve and map for one moment; the colours switch (apply) at the top of the arc, while hidden
    const render = now => {
      const ms = now - s.start, dt = ms - H;
      if (dt >= 0 && !s.applied) { s.applied = true; apply(); }
      const o = fadeAt(dt);
      root.classList.toggle('dissolving', o < 1);
      root.style.setProperty('--dissolve', o.toFixed(3));
      setBlend(bgAt(ms));
      progress?.(ease(ms / ARC_MS));
      return ms;
    };
    s.timer = setTimeout(() => { if (shift === s) render(Math.max(performance.now(), s.start + H)); }, H);   // also when frames are paused (hidden tab)
    const frame = now => {
      if (shift !== s) return;
      if (render(now) >= ARC_MS) { endShift(); return; }
      s.raf = requestAnimationFrame(frame);
    };
    setBlend(a0);
    s.raf = requestAnimationFrame(frame);
    arc(toDark ? 'moon' : 'sun');
  };
  addEventListener('pagehide', endShift);

  let was = isDark();
  new MutationObserver(() => {
    const now = isDark();
    if (now === was) return;
    was = now;
    update();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  update();
})();
