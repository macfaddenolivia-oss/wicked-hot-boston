/* Visual trial: key numbers fade in, cards and charts fade in on scroll, and the Home hero map.
   No values are computed here. Nothing moves under prefers-reduced-motion. */
'use strict';
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IO = 'IntersectionObserver' in window;

  /* ---------- Key numbers: fade in the final value ---------- */
  // Each number is hidden only until it is in view and its final text is on the page, then it fades in.
  // No intermediate values are ever shown. Anything still waiting after 4 s is shown regardless.
  const NUMS = '.big[data-part="est"], .big > [data-part="est"]:first-child, .big > span[data-n]:first-child, .ratios strong, [data-count], .study .stat b:not(.words)';
  const filled = el => /\d/.test(el.textContent);
  function watchNums() {
    if (!IO || calm) return;
    const els = [...document.querySelectorAll(NUMS)];
    const show = el => el.classList.add('in');
    const io = new IntersectionObserver(entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const el = en.target; io.unobserve(el);
        let tries = 0;
        const go = () => (filled(el) || tries++ > 40) ? show(el) : setTimeout(go, 100);
        go();
      }
    }, { threshold: 0.5 });
    els.forEach(e => { e.classList.add('num-wait'); io.observe(e); });
    setTimeout(() => els.forEach(show), 4000);
    addEventListener('beforeprint', () => els.forEach(show));
  }

  /* ---------- Fade-in ---------- */
  const FADE = '.card, .finding, .pcard, .pbox, .study, .diagram, .hero-stats, main figure:not(.diagram figure)';
  function watchFades() {
    if (!IO || calm) return;
    const els = [...document.querySelectorAll(FADE)].filter(e => !e.closest('.hero') && !e.closest('.stage') && !e.closest('#map-wrap'));
    const io = new IntersectionObserver(entries => {
      for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }, { rootMargin: '0px 0px -6% 0px' });
    els.forEach(e => { e.classList.add('reveal'); io.observe(e); });
    // never leave anything hidden: after printing starts or if the observer is slow, show everything
    addEventListener('beforeprint', () => els.forEach(e => e.classList.add('in')));
  }

  /* ---------- Home hero: 3 p.m. and 3 a.m. air temperature by tract, crossfading ---------- */
  // Same breaks and colours as the 3 p.m. and 3 a.m. layers on the map page (js/map.js).
  const BREAKS = { ta_3pm_mean: [98, 100, 102, 104], ta_3am_mean: [82, 84, 86, 88] };
  const colour = (v, breaks, ramp) => ramp[breaks.filter(b => v >= b).length];
  async function heroMap() {
    const box = document.getElementById('hero-maps');
    if (!box) return;
    const r = await fetch('data/tracts.geojson');
    if (!r.ok) return;
    const tracts = await r.json();
    const NS = 'http://www.w3.org/2000/svg', squash = Math.cos(42.32 * Math.PI / 180);
    const rings = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat();
    const pts = tracts.features.flatMap(rings).flat();
    const range = i => pts.reduce(([a, b], p) => [Math.min(a, p[i]), Math.max(b, p[i])], [Infinity, -Infinity]);
    const [x0, x1] = range(0), [y0, y1] = range(1);
    const W = 1000, k = W / ((x1 - x0) * squash), H = (y1 - y0) * k;
    const d = f => rings(f).map(rg => 'M' + rg.map(p => ((p[0] - x0) * squash * k).toFixed(1) + ',' + ((y1 - p[1]) * k).toFixed(1)).join('L') + 'Z').join('');
    const paths = tracts.features.map(f => [f, d(f)]);
    const mq = matchMedia('(max-width: 700px)');
    const fit = svg => {   // on phones the map sits above the title, on wider screens to the right of it
      svg.setAttribute('viewBox', mq.matches ? `-20 -20 ${W + 40} ${H + 40}` : `${-W * 0.55} -20 ${W * 1.6} ${H + 40}`);
      svg.setAttribute('preserveAspectRatio', mq.matches ? 'xMidYMid meet' : 'xMaxYMid meet');
    };
    mq.addEventListener('change', () => box.querySelectorAll('svg.day, svg.night').forEach(fit));
    const layer = (cls, id, ramp, bg, grey, stroke) => {
      const svg = document.createElementNS(NS, 'svg');
      fit(svg);
      svg.setAttribute('class', cls);
      svg.setAttribute('aria-hidden', 'true');
      const rect = document.createElementNS(NS, 'rect');
      Object.entries({ x: -W * 2, y: -H, width: W * 5, height: H * 3, class: bg }).forEach(([a, v]) => rect.setAttribute(a, v));
      svg.append(rect);
      for (const [f, dd] of paths) {
        const p = document.createElementNS(NS, 'path'), v = f.properties[id];
        p.setAttribute('d', dd);
        p.setAttribute('fill', f.properties.analysis_tract && v != null ? colour(+v, BREAKS[id], ramp) : grey);
        p.setAttribute('stroke', stroke);
        p.setAttribute('stroke-width', '0.8');
        svg.append(p);
      }
      return svg;
    };
    box.prepend(layer('day', 'ta_3pm_mean', HEAT, 'day-bg', '#c9ccd0', '#ffffff'),
                layer('night', 'ta_3am_mean', HEAT_DARK, 'night-bg', '#3a3f47', '#141922'));
    const hero = box.closest('.hero'), btn = hero.querySelector('.hero-pause');
    if (!calm) hero.classList.add('playing');
    btn?.addEventListener('click', () => {
      const on = hero.classList.toggle('playing');
      btn.setAttribute('aria-pressed', String(!on));
      btn.setAttribute('aria-label', on ? 'Pause the map animation' : 'Play the map animation');
      btn.innerHTML = on ? '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="1" width="3.5" height="12"/><rect x="8.5" y="1" width="3.5" height="12"/></svg>'
                         : '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1l10 6-10 6z"/></svg>';
    });
  }

  const start = () => { watchFades(); watchNums(); heroMap().catch(() => {}); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
