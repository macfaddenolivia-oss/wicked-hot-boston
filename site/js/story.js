/* Story page: a map that stays in place while the title, the cards and the ending scroll over it. Each card sets the map.
   No scroll library: IntersectionObserver (built into the browser) tells us which card is in view, and one
   requestAnimationFrame-throttled scroll listener drives the 3 p.m. → 3 a.m. crossfade and the progress timeline.
   All values come from data/ as on the other pages; the curve and the sun/moon split reuse
   curvePlot and drawSunMoon from js/results.js. No incident data are ever drawn on the map.
   Under prefers-reduced-motion everything is instant and still: no crossfades, camera moves or draw-ins. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => matchMedia('(max-width: 820px)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const BASEMAP = 'https://tiles.openfreemap.org/styles/';
  const GREY = '#c9ccd0', GREY_DARK = '#23282f';
  const HEAT_WORDS = ['Coolest', 'Cooler', 'Middle', 'Hotter', 'Hottest'];
  const degF = v => v.toFixed(1) + ' °F';
  const FADE_MS = 700, CAMERA_MS = 1800, DRAW_MS = 1600;
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  // The same layers, breaks, colours and legend text as the map page (js/map.js)
  const LAYERS = {
    ta_3pm_mean: { legend: 'Air temperature at 3 p.m.', breaks: [98, 100, 102, 104], step: 0.1, fmt: degF,
      note: 'Modeled for July 22, 2019. Colors are not comparable with the 3 a.m. layer.' },
    ta_3am_mean: { legend: 'Air temperature at 3 a.m.', breaks: [82, 84, 86, 88], step: 0.1, fmt: degF,
      note: 'Modeled for July 22, 2019. Colors are not comparable with the 3 p.m. layer.' },
    heat_zone: { legend: 'Heat zone', breaks: [2, 3, 4, 5], step: 1, fmt: String,
      classes: ['1: Coolest fifth of tracts', '2: Cooler', '3: Middle', '4: Hotter', '5: Hottest fifth of tracts'],
      note: 'Analyzed tracts in five equal groups, by average heat island index.' },
    pct_canopy: { legend: 'Tree canopy (% of land)', breaks: [10, 20, 30, 40], step: 0.1, fmt: v => v.toFixed(1) + '%',
      colours: GREENS, dark: GREENS_DARK, words: ['Lowest', 'Lower', 'Middle', 'Higher', 'Highest'],
      note: 'Share of land in 2019, the year of the heat maps. City of Boston Canopy Change Assessment.' }
  };
  const classLabels = l => l.classes || [
    'under ' + l.fmt(l.breaks[0]),
    ...[0, 1, 2].map(i => l.fmt(l.breaks[i]) + ' – ' + l.fmt(l.breaks[i + 1] - l.step)),
    l.fmt(l.breaks[3]) + ' or more'
  ].map((t, i) => (l.words || HEAT_WORDS)[i] + ': ' + t);
  const rampOf = (l, dark) => dark ? l.dark || HEAT_DARK : l.colours || HEAT;
  const fill = (id, dark) => {
    const l = LAYERS[id], ramp = rampOf(l, dark);
    return ['case', ['any', ['!', ['get', 'analysis_tract']], ['==', ['get', id], null]], dark ? GREY_DARK : GREY,
      ['step', ['to-number', ['get', id]], ramp[0], ...l.breaks.flatMap((b, i) => [b, ramp[i + 1]])]];
  };

  // What each card shows. dark: the night map and the page in dark mode. dim: the map fades back behind a chart.
  // intro is the opening title over the 3 p.m. map; it shows the same map as the 3 p.m. card.
  const STEPS = {
    intro: { layer: 'ta_3pm_mean', dark: false, view: 'city' },
    day: { layer: 'ta_3pm_mean', dark: false, view: 'city' },
    night: { layer: 'ta_3am_mean', dark: true, view: 'city' },
    cores: { layer: 'ta_3am_mean', dark: true, view: 'cores', cores: true },
    canopy: { layer: 'pct_canopy', dark: false, view: 'city' },
    zones: { layer: 'heat_zone', dark: false, view: 'city' },
    theory: { layer: null, dark: false, view: 'wide', dim: true },
    curve: { layer: 'heat_zone', dark: false, view: 'wide', dim: true },
    sunmoon: { layer: 'heat_zone', dark: false, view: 'wide', dim: true },
    future: { layer: null, dark: false, view: 'wide', dim: true },
    policy: { layer: 'heat_zone', dark: false, view: 'wide', dim: true },
    explore: { layer: 'heat_zone', dark: false, view: 'city' }
  };
  // In these steps the 3 p.m. → 3 a.m. change follows the scroll position through the 3 a.m. card
  const SCRUB = new Set(['intro', 'day', 'night']);
  // Short visible labels for the progress timeline. Screen readers hear each card's heading instead.
  const LABELS = { intro: 'Start', day: '3 p.m.', night: '3 a.m.', cores: 'Cores', canopy: 'Canopy', zones: 'Heat zones', theory: 'Why',
    curve: 'Curve', sunmoon: 'Hot nights', future: 'Future', policy: 'Policy', explore: 'Explore' };

  const getJSON = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); return r.json(); };

  // Basemap as on the map page: tracts under water, roads and labels
  async function mapStyle(sources, fills, lines, dark) {
    let style;
    try {
      const r = await fetch(BASEMAP + (dark ? 'dark' : 'positron'), { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(r.status);
      style = await r.json();
    } catch (e) {
      style = { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': dark ? '#1b1f24' : '#eceeef' } }] };
    }
    const under = style.layers.filter(l => l.type === 'background' || l.id === 'park');
    const water = style.layers.filter(l => l.id === 'water');
    water.forEach(l => { l.paint = { ...l.paint, 'fill-color': dark ? '#0f2436' : '#d3e5f0' }; });
    if (dark) {
      style.layers.filter(l => l.type === 'background').forEach(l => { l.paint = { 'background-color': '#1b1f24' }; });
      style.layers.filter(l => l.type === 'symbol' && l.paint?.['text-color']).forEach(l => {
        l.paint = { ...l.paint, 'text-color': '#e4e8ee', 'text-halo-color': 'rgba(10,12,15,.9)', 'text-halo-width': 1.4 };
      });
    }
    const hide = /^(building|landcover|landuse|aeroway|highway|railway|road|tunnel)/;
    const over = style.layers.filter(l => !under.includes(l) && !water.includes(l) && !hide.test(l.id));
    style.sources = { ...style.sources, ...sources };
    style.layers = [...under, ...fills, ...water, ...over.filter(l => l.type !== 'symbol'), ...lines, ...over.filter(l => l.type === 'symbol')];
    if (calm()) style.transition = { duration: 0, delay: 0 };
    return style;
  }

  // Heat-island core outlines: the same look on the map and in the draw-in overlay
  const CORE_LOOK = {
    day: { colour: '#ffffff', dash: [2, 1.2] },
    night: { colour: '#8fb2ff', dash: null }
  };
  const CASING = { colour: '#000', width: 5.5, opacity: 0.8 }, LINE_W = 2.6;

  async function makeMap(container, dark, data) {
    const src = d => ({ type: 'geojson', data: d });
    const fade = calm() ? 0 : FADE_MS;
    const core = name => [
      { id: `core-${name}-casing`, type: 'line', source: 'core-' + name, layout: { 'line-join': 'round', visibility: 'none' },
        paint: { 'line-color': CASING.colour, 'line-width': CASING.width, 'line-opacity': CASING.opacity } },
      { id: `core-${name}-line`, type: 'line', source: 'core-' + name, layout: { 'line-join': 'round', visibility: 'none' },
        paint: { 'line-color': CORE_LOOK[name].colour, 'line-width': LINE_W, ...(CORE_LOOK[name].dash ? { 'line-dasharray': CORE_LOOK[name].dash } : {}) } }
    ];
    // Two fill layers, so that a change of layer crossfades instead of jumping
    const first = dark ? 'ta_3am_mean' : 'ta_3pm_mean';
    const fillLayer = (id, on) => ({ id, type: 'fill', source: 'tracts',
      paint: { 'fill-color': fill(first, dark), 'fill-opacity': on ? 1 : 0, 'fill-opacity-transition': { duration: fade, delay: 0 } } });
    const style = await mapStyle(
      { tracts: src(data.tracts), 'core-day': src(data.day), 'core-night': src(data.night) },
      [fillLayer('fill-a', true), fillLayer('fill-b', false),
       { id: 'tract-line', type: 'line', source: 'tracts',
         paint: { 'line-color': dark ? '#0b0d10' : '#6b7078', 'line-width': 0.5, 'line-opacity-transition': { duration: fade, delay: 0 } } }],
      [...core('day'), ...core('night')], dark);
    const map = new maplibregl.Map({ container, style, bounds: data.city, fitBoundsOptions: { padding: 24 }, interactive: false,
      attributionControl: { compact: true }, fadeDuration: calm() ? 0 : 300 });
    map._sm = { front: 'a', layer: first, dark };
    await new Promise(r => map.once('style.load', r));
    // Not analyzed or no data: hatched, as on the map page (2026-12-25)
    map.addImage('hatch', hatchPattern(dark), { pixelRatio: 2 });
    map.addLayer({ id: 'nodata-hatch', type: 'fill', source: 'tracts', filter: noData(first),
      paint: { 'fill-pattern': 'hatch', 'fill-opacity': HATCH_O, 'fill-opacity-transition': { duration: fade, delay: 0 } } }, 'tract-line');
    return map;
  }

  // Diagonal hatching for tracts with no value or not analyzed: the same pattern as hatchPattern() in js/map.js
  const HATCH_O = 0.55;
  const noData = id => ['any', ['!', ['get', 'analysis_tract']], ['==', ['get', id], null]];
  function hatchPattern(dark) {
    const s = 16, c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.strokeStyle = dark ? '#c9ccd0' : '#3a3f46';
    g.lineWidth = 1.6;
    g.beginPath();
    for (const o of [-s, 0, s]) { g.moveTo(o, s); g.lineTo(o + s, 0); }
    g.stroke();
    return g.getImageData(0, 0, s, s);
  }

  // Show a layer on one map. A new layer fades in over the old one; null hides the tracts.
  function setFill(map, layer, opacity = 1) {
    const st = map._sm;
    if (layer && layer !== st.layer) {
      const back = st.front === 'a' ? 'b' : 'a';
      map.setPaintProperty('fill-' + back, 'fill-color', fill(layer, st.dark));
      map.setPaintProperty('fill-' + back, 'fill-opacity', opacity);
      map.setPaintProperty('fill-' + st.front, 'fill-opacity', 0);
      st.front = back; st.layer = layer;
    } else {
      map.setPaintProperty('fill-' + st.front, 'fill-opacity', layer ? opacity : 0);
    }
    map.setPaintProperty('tract-line', 'line-opacity', layer ? 1 : 0);
    if (layer) map.setFilter('nodata-hatch', noData(layer));
    map.setPaintProperty('nodata-hatch', 'fill-opacity', layer ? HATCH_O * opacity : 0);
  }

  function legend(step) {
    const box = $('sm-legend'), s = STEPS[step], l = LAYERS[s.layer], dark = s.dark;
    if (box.dataset.step === step) return;
    box.dataset.step = step;
    box.hidden = !l;
    if (!l) { $('sm-desc').textContent = 'Map of Boston, with no data shown.'; return; }
    const ramp = rampOf(l, dark);
    const rows = classLabels(l).map((t, i) => `<li><span class="swatch" style="background:${ramp[i]}"></span>${t}</li>`);
    rows.push(`<li><span class="swatch hatch" style="background-color:${dark ? GREY_DARK : GREY}"></span>Not analyzed or no data</li>`);
    let html = `<p class="lg-title">${l.legend}</p><ul>${rows.join('')}</ul><p class="lg-note">${l.note}</p>`;
    if (s.cores) html += `<p class="lg-title">Heat-island cores</p><ul><li><span class="line-key dash"></span>At 3 p.m.</li><li><span class="line-key solid"></span>At 3 a.m.</li></ul>`;
    box.innerHTML = html;
    $('sm-desc').textContent = 'Map of Boston census tracts: ' + l.legend.toLowerCase() + (s.cores ? ', with the 3 p.m. and 3 a.m. heat-island cores outlined' : '') + '.';
  }

  let maps = {}, data = {}, current = null, lastView = null, night = 0;
  const root = document.documentElement;
  const initialTheme = root.getAttribute('data-theme');

  /* ---------- Day to night: the map and the page background follow the scroll ---------- */
  // Background colours blend continuously. Text and panel colours switch at the halfway point (with the site's
  // short colour transition): blending them too would pass through a grey where text and panel are the same colour.
  const BLEND = ['--page', '--map', '--grid', '--line', '--edge'];
  let PAL = null;   // the light and dark colours, read from css/style.css so they are defined in one place
  function palettes() {
    const read = theme => {
      const d = document.createElement('div');
      d.setAttribute('data-theme', theme); d.hidden = true; document.body.append(d);
      const cs = getComputedStyle(d), o = Object.fromEntries(BLEND.map(v => [v, cs.getPropertyValue(v).trim()]));
      d.remove();
      return o;
    };
    PAL = { day: read(initialTheme || 'light'), night: read('dark') };
  }
  function theme(p) {
    if (calm()) p = p >= .5 ? 1 : 0;
    const blend = p > 0 && p < 1;
    for (const v of BLEND) {
      if (blend) root.style.setProperty(v, `color-mix(in srgb, ${PAL.night[v]} ${(p * 100).toFixed(1)}%, ${PAL.day[v]})`);
      else root.style.removeProperty(v);
    }
    if (p >= .5) root.setAttribute('data-theme', 'dark');
    else if (initialTheme) root.setAttribute('data-theme', initialTheme);
    else root.removeAttribute('data-theme');
  }

  // 0 while the 3 a.m. card is below the screen, 1 once its top is 55% of the way down (when the card becomes the current step)
  function nightProgress() {
    const r = document.querySelector('.sm-steps [data-step="night"]').getBoundingClientRect(), H = innerHeight;
    return clamp((H - r.top) / (H * 0.45));
  }

  function applyNight() {
    if (!maps.light || !current) return;
    const scrub = SCRUB.has(current) && !calm();
    let p = SCRUB.has(current) ? nightProgress() : STEPS[current].dark ? 1 : 0;
    if (calm()) p = SCRUB.has(current) ? (current === 'night' ? 1 : 0) : p;
    if (p > 0) stopPreload();
    if (p === night && $('map-dark').dataset.scrub === String(scrub)) return;
    night = p;
    const dark = $('map-dark');
    dark.classList.toggle('scrub', scrub);
    dark.dataset.scrub = String(scrub);
    dark.style.opacity = p;
    // Only the map in view can take keyboard focus (its attribution links); the hidden one is inert
    dark.inert = p < .5; $('map-light').inert = p >= .5;
    theme(p);
    if (SCRUB.has(current)) legend(p >= .5 ? 'night' : current === 'intro' ? 'intro' : 'day');
    skyShow();
  }

  /* ---------- Night sky: a few tiny stars in the clear top band of the map, on the dark steps only ---------- */
  // Decorative (aria-hidden, no data). A star goes only where no tract, core outline or map label is within 30 px,
  // right of the cards and clear of the legend and the progress timeline. Fewer than four clear places, or a phone
  // (the cards cross the whole map there): no stars. Shown at 70% opacity; static under reduced motion.
  const SKY_STEPS = new Set(['night', 'cores']), SKY_CLEAR = 30, SKY_GAP = 60;
  const sky = { stars: [], raf: 0, last: 0, on: false, ready: false, token: 0 };
  function skyPlace() {
    const cv = $('sm-stars'), box = $('sm-map').getBoundingClientRect(), W = box.width, H = box.height;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    sky.stars = [];
    if (phone() || !maps.dark) return;
    const out = [];
    const keep = (el, pad) => {
      const r = el && el.getBoundingClientRect();
      if (r && r.width) out.push([r.left - box.left - pad, r.top - box.top - pad, r.right - box.left + pad, r.bottom - box.top + pad]);
    };
    const card = document.querySelector('.sm-card:not(.sm-end)');
    if (card) out.push([0, 0, card.getBoundingClientRect().right - box.left + 40, H]);   // the whole card column
    keep($('sm-legend'), 24);
    keep($('sm-progress').querySelector('ol'), 24);
    const map = maps.dark, style = map.getStyle();
    const layers = style.layers.filter(l => l.type === 'symbol' || /^(fill-|tract-|core-)/.test(l.id)).map(l => l.id);
    const clear = (x, y) => !out.some(([a, b, c, d]) => x > a && x < c && y > b && y < d) &&
      !map.queryRenderedFeatures([[x - SKY_CLEAR, y - SKY_CLEAR], [x + SKY_CLEAR, y + SKY_CLEAR]], { layers }).length;
    const top = 16, bottom = Math.round(H * 0.3), want = Math.min(12, Math.max(4, Math.round(W * bottom / 16000)));
    for (let i = 0; i < 500 && sky.stars.length < want; i++) {
      const x = 16 + Math.random() * (W - 32), y = top + Math.random() * (bottom - top);
      if (!clear(x, y) || sky.stars.some(st => Math.hypot(st.x - x, st.y - y) < SKY_GAP)) continue;
      sky.stars.push({ x, y, r: .5 + Math.random() * .5, a: .6 + Math.random() * .4,
        sp: (Math.PI * 2) / (3500 + Math.random() * 6000), ph: Math.random() * Math.PI * 2 });
    }
    if (sky.stars.length < 4) sky.stars = [];
  }
  function skyDraw(t) {
    const cv = $('sm-stars'), ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#eef0f3';
    for (const st of sky.stars) {
      ctx.globalAlpha = st.a * (calm() ? .85 : .55 + .45 * Math.sin(t * st.sp + st.ph));
      ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function skyLoop(t) {
    sky.raf = requestAnimationFrame(skyLoop);
    if (t - sky.last < 66) return;   // about 15 frames a second
    sky.last = t; skyDraw(t);
  }
  function skyRun() {
    cancelAnimationFrame(sky.raf); sky.raf = 0;
    if (!sky.on || !sky.stars.length || document.hidden) return;
    if (calm()) skyDraw(0); else sky.raf = requestAnimationFrame(skyLoop);
  }
  // Fade in only on a dark step once the page is dark; fade out otherwise
  function skyShow() {
    const on = SKY_STEPS.has(current) && night >= .5 && sky.ready && sky.stars.length > 0;
    if (on === sky.on) return;
    sky.on = on;
    $('sm-stars').classList.toggle('on', on);
    if (on) skyRun();
    else { const k = sky.token; setTimeout(() => { if (!sky.on && k === sky.token) skyRun(); }, 900); }
  }
  // Re-place the stars once the camera has settled and the map has drawn: hide them while it moves
  function skyRefresh(wait) {
    const k = ++sky.token;
    sky.ready = false; skyShow();   // the old stars fade out where they are
    if (!SKY_STEPS.has(current) || !maps.dark) return;
    setTimeout(() => {
      if (k !== sky.token) return;
      let done = false;
      const go = () => { if (done || k !== sky.token || !SKY_STEPS.has(current)) return; done = true; skyPlace(); sky.ready = true; skyShow(); };
      maps.dark.once('idle', go); maps.dark.triggerRepaint(); setTimeout(go, 1500);
    }, wait);
  }
  document.addEventListener('visibilitychange', skyRun);

  /* ---------- Camera ---------- */
  function cameraFor(view) {
    const box = view === 'cores' ? data.coresBox : data.city;
    const w = $('sm-map').clientWidth, h = $('sm-map').clientHeight;
    let padding;
    if (phone()) {
      // the cards cover the lower part of the map, so the city is framed in the top part, under the legend
      padding = { top: 150, bottom: Math.round(h * 0.4), left: 16, right: 40 };
    } else {
      // the cards sit on the left, so the city is framed to their right
      const card = document.querySelector('.sm-card:not(.sm-end)').getBoundingClientRect();
      const left = Math.min(Math.round(card.right - $('sm-map').getBoundingClientRect().left + 32), Math.round(w * 0.55));
      padding = { top: 40, bottom: 40, left, right: 64 };
    }
    if (padding.left + padding.right > w - 80 || padding.top + padding.bottom > h - 80) padding = 20;
    const cam = maps.light.cameraForBounds(box, { padding });
    if (view === 'wide') cam.zoom -= 0.6;
    return cam;
  }
  function camera(view, instant) {
    if (view === lastView && !instant) return;
    lastView = view;
    const cam = cameraFor(view);
    for (const map of [maps.light, maps.dark]) {
      map.stop();
      if (calm() || instant) map.jumpTo(cam);
      else map.flyTo({ ...cam, bearing: 0, pitch: 0, duration: CAMERA_MS, curve: 1.2, easing: easeInOut, essential: true });
    }
  }

  /* ---------- Draw-in: the heat-island core outlines trace themselves once the map has settled ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  let drawToken = 0;
  function coresVisible(on) {
    for (const n of ['day', 'night']) for (const part of ['casing', 'line'])
      maps.dark.setLayoutProperty(`core-${n}-${part}`, 'visibility', on ? 'visible' : 'none');
  }
  function clearDraw() { drawToken++; $('sm-draw').replaceChildren(); }
  function drawCores() {
    const token = ++drawToken;
    $('sm-draw').replaceChildren();
    if (calm()) { coresVisible(true); return; }
    coresVisible(false);
    setTimeout(() => {
      if (token !== drawToken || current !== 'cores') return;
      const svg = $('sm-draw'), map = maps.dark;
      const rings = fc => fc.features.flatMap(f => f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat());
      const d = ring => 'M' + ring.map(c => { const p = map.project(c); return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join('L') + 'Z';
      const anims = [];
      for (const name of ['day', 'night']) {
        const paths = rings(data[name]).map(d), look = CORE_LOOK[name];
        const mask = document.createElementNS(NS, 'mask');
        mask.id = 'sm-mask-' + name;
        mask.setAttribute('maskUnits', 'userSpaceOnUse');
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('mask', `url(#${mask.id})`);
        g.setAttribute('fill', 'none');
        g.setAttribute('stroke-linejoin', 'round');
        for (const dd of paths) {
          const m = document.createElementNS(NS, 'path');
          Object.entries({ d: dd, stroke: '#fff', 'stroke-width': 10, fill: 'none', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 })
            .forEach(([k, v]) => m.setAttribute(k, v));
          mask.append(m);
          anims.push(m);
          const casing = document.createElementNS(NS, 'path');
          Object.entries({ d: dd, stroke: CASING.colour, 'stroke-width': CASING.width, 'stroke-opacity': CASING.opacity }).forEach(([k, v]) => casing.setAttribute(k, v));
          const line = document.createElementNS(NS, 'path');
          Object.entries({ d: dd, stroke: look.colour, 'stroke-width': LINE_W }).forEach(([k, v]) => line.setAttribute(k, v));
          if (look.dash) line.setAttribute('stroke-dasharray', look.dash.map(x => x * LINE_W).join(' '));
          g.append(casing, line);
        }
        svg.append(mask, g);
      }
      const runs = anims.map(m => m.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: DRAW_MS, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' }));
      Promise.all(runs.map(a => a.finished)).then(() => {
        if (token !== drawToken) return;
        // hand over to the map's own outlines, which stay sharp when the map is resized
        coresVisible(true);
        // remove the overlay once the map has drawn its outlines (or after half a second at most)
        let done = false;
        const clear = () => { if (done) return; done = true; if (token === drawToken) svg.replaceChildren(); };
        map.once('render', () => requestAnimationFrame(clear));
        map.triggerRepaint();
        setTimeout(clear, 500);
      }).catch(() => {});
    }, CAMERA_MS + 60);
  }

  /* ---------- Draw-in: the temperature curve traces itself from left to right when it comes into view ---------- */
  function curveDrawIn() {
    const fig = $('sm-curve');
    if (!fig || calm() || !('IntersectionObserver' in window)) return;
    let drawn = false;
    const prep = () => {
      const svg = fig.querySelector('.plot svg');
      if (drawn || !svg || svg.querySelector('#sm-curve-clip')) return;
      const s = d3.select(svg), w = svg.viewBox.baseVal.width, h = svg.viewBox.baseVal.height;
      s.append('clipPath').attr('id', 'sm-curve-clip').append('rect').attr('x', 0).attr('y', 0).attr('width', 0).attr('height', h).attr('data-w', w);
      s.selectAll(':scope > path').attr('clip-path', 'url(#sm-curve-clip)');
      s.select(':scope > g:last-of-type').attr('clip-path', 'url(#sm-curve-clip)');
    };
    new MutationObserver(prep).observe(fig, { childList: true, subtree: true });
    prep();
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      prep();
      drawn = true;
      const rect = fig.querySelector('#sm-curve-clip rect');
      if (!rect) return;
      d3.select(rect).transition().duration(DRAW_MS).ease(d3.easeCubicInOut).attr('width', +rect.dataset.w)
        .on('end', () => { const svg = rect.ownerSVGElement; svg.querySelectorAll('[clip-path="url(#sm-curve-clip)"]').forEach(e => e.removeAttribute('clip-path')); rect.parentNode.remove(); });
    }, { threshold: 0.35 });
    io.observe(fig);
  }

  /* ---------- Steps ---------- */
  function show(step) {
    if (step === current) return;
    const prev = current;
    current = step;
    progress();
    if (!maps.light) return;   // the maps are still loading: start() shows this step when they are ready
    const s = STEPS[step];
    // the 3 p.m. map stays under the 3 a.m. map, so the crossfade between them is clean
    setFill(maps.light, s.dark ? 'ta_3pm_mean' : s.layer);
    if (SCRUB.has(step)) setFill(maps.dark, 'ta_3am_mean', 1);
    else if (s.dark) setFill(maps.dark, s.layer, s.cores ? 0.55 : 1);
    if (s.cores) drawCores();
    else if (prev === 'cores' || drawToken) { clearDraw(); coresVisible(false); }
    $('sm-map').classList.toggle('dim', !!s.dim);
    $('sm-map').dataset.step = step;
    const fromView = lastView;
    camera(s.view);
    night = -1;   // make applyNight update
    applyNight();
    skyRefresh(s.view === fromView || calm() ? 50 : CAMERA_MS + 100);
    if (!SCRUB.has(step)) legend(step);
  }

  function watch() {
    const io = new IntersectionObserver(entries => {
      for (const en of entries) if (en.isIntersecting) show(en.target.dataset.step);
    }, { rootMargin: '-45% 0px -45% 0px' });
    document.querySelectorAll('.sm-steps [data-step]').forEach(c => io.observe(c));
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; applyNight(); progress(); });
    }, { passive: true });
    let t;
    addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => { header(); if (current && maps.light) { camera(STEPS[current].view, true); if (current === 'cores') { clearDraw(); coresVisible(true); } skyRefresh(50); } progress(); }, 150);
    });
  }

  /* ---------- Progress timeline ---------- */
  const stepEls = () => [...document.querySelectorAll('.sm-steps [data-step]')];
  function buildProgress() {
    const nav = $('sm-progress'), ol = nav.querySelector('ol');
    const track = document.createElement('span');
    track.className = 'track'; track.setAttribute('aria-hidden', 'true');
    ol.append(track);
    for (const el of stepEls()) {
      const step = el.dataset.step, h = el.querySelector('h1, h2');
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + h.id;
      a.dataset.step = step;
      if (step === 'day' || step === 'night') a.className = 'time';
      a.innerHTML = '<span class="lbl" aria-hidden="true"></span><span class="sr"></span><span class="dot" aria-hidden="true"></span>';
      a.querySelector('.lbl').textContent = LABELS[step];
      a.querySelector('.sr').textContent = h.textContent.replace(/\s+/g, ' ').trim();
      a.addEventListener('click', ev => { ev.preventDefault(); goTo(el, h); });
      li.append(a);
      ol.append(li);
    }
    nav.hidden = false;
    new IntersectionObserver(([en]) => nav.classList.toggle('on', en.isIntersecting)).observe(document.querySelector('.sm'));
    // the scroll cue under the title goes to the first card the same way
    const cue = document.querySelector('.sm-cue');
    if (cue) cue.addEventListener('click', ev => { ev.preventDefault(); const c = document.querySelector('.sm-steps [data-step="day"]'); goTo(c, c.querySelector('h2')); });
  }
  function goTo(el, h) {
    const top = el.dataset.step === 'intro' ? document.querySelector('.sm').getBoundingClientRect().top + scrollY
      // the middle of the screen, where a card becomes the current step, falls inside the card: tall cards start 30% down
      : el.getBoundingClientRect().top + scrollY - innerHeight * 0.5 + Math.min(el.offsetHeight / 2, innerHeight * 0.2);
    scrollTo({ top: Math.max(0, top), behavior: calm() ? 'instant' : 'smooth' });
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }
  function progress() {
    const links = [...document.querySelectorAll('#sm-progress a')];
    if (!links.length) return;
    // how far through the steps the page is: each step starts when its top reaches the middle of the screen
    const tops = stepEls().map(e => e.getBoundingClientRect().top - innerHeight * 0.55);
    let f = 0;
    for (let i = 0; i < tops.length; i++) {
      if (tops[i] > 0) { if (i > 0) f = i - 1 + clamp(-tops[i - 1] / (tops[i] - tops[i - 1])); break; }
      f = i;
    }
    document.querySelector('#sm-progress ol').style.setProperty('--p', (f / (links.length - 1)).toFixed(4));
    const at = stepEls().findIndex(e => e.dataset.step === current);
    links.forEach((a, i) => {
      a.classList.toggle('done', i < at);
      if (i === at) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
    });
  }

  /* ---------- Preload: while the 3 a.m. map is still hidden, it visits the other views so their tiles are cached ---------- */
  let preloading = false;
  function stopPreload() {
    if (!preloading) return;
    preloading = false;
    maps.dark.stop();
    maps.dark.jumpTo({ center: maps.light.getCenter(), zoom: maps.light.getZoom() });
  }
  async function preload() {
    preloading = true;
    const idle = m => new Promise(r => { m.once('idle', r); setTimeout(r, 6000); });
    for (const view of ['cores', 'wide']) {
      if (!preloading) return;
      maps.dark.jumpTo(cameraFor(view));
      await idle(maps.dark);
    }
    if (preloading) stopPreload();
  }

  function header() {
    const h = document.querySelector('.site-header');
    root.style.setProperty('--hdr', (h ? h.offsetHeight : 0) + 'px');
  }

  async function start() {
    header();
    palettes();
    try {
      await loadData(['zones', 'curve', 'dayNight', 'comparisons', 'landcover', 'tractLand']);
      fillText();
      curvePlot($('sm-curve'), 'Aggravated assault');
      curveDrawIn();
      drawSunMoon();
    } catch (e) {
      console.error(e);
      $('load-error').hidden = false;
    }
    buildProgress();
    watch();
    try {
      const [tracts, day, night] = await Promise.all([getJSON('data/tracts.geojson'),
        getJSON('data/heat_island_cores_day_3pm.geojson'), getJSON('data/heat_island_cores_night_3am.geojson')]);
      // tree canopy for each tract, as exported; a missing tract or an NA is "no data"
      const land = new Map((D.tractLand || []).map(r => [r.GEOID, r.pct_canopy]));
      tracts.features.forEach(f => { const v = land.get(f.properties.GEOID); f.properties.pct_canopy = Number.isFinite(v) ? v : null; });
      const bbox = fs => { const b = new maplibregl.LngLatBounds(); fs.forEach(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat(2).forEach(p => b.extend(p))); return b; };
      data = { tracts, day, night, city: bbox(tracts.features.filter(f => f.properties.analysis_tract)), coresBox: bbox([...day.features, ...night.features]) };
      [maps.light, maps.dark] = await Promise.all([makeMap('map-light', false, data), makeMap('map-dark', true, data)]);
      maps.light.getCanvas().setAttribute('aria-hidden', 'true');
      maps.dark.getCanvas().setAttribute('aria-hidden', 'true');
      const first = stepEls().find(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45; });
      const step = current || (first ? first.dataset.step : 'intro');
      current = null;
      camera(STEPS[step].view, true);
      show(step);
      maps.light.once('idle', () => {
        $('sm-map').classList.add('ready');
        if (night === 0 && SCRUB.has(current)) preload();
      });
    } catch (e) {
      console.error(e);
      $('sm-map').classList.add('ready');
      $('sm-legend').textContent = 'The map data could not be loaded.';
    }
  }
  start();
})();
