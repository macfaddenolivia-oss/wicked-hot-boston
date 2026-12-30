/* Home page: the three-step story and the key findings. Values come from data/. */
'use strict';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const getJSON = async f => {
  const r = await fetch('data/' + f);
  if (!r.ok) throw new Error(f + ': ' + r.status);
  return r.json();
};

/* Step 1: heat zones, drawn as a light SVG (no map library needed) */
function heroMap(tracts, cores) {
  const NS = 'http://www.w3.org/2000/svg', W = 600, squash = Math.cos(42.32 * Math.PI / 180);
  const rings = f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat();
  const pts = tracts.features.filter(f => f.properties.analysis_tract).flatMap(rings).flat();
  const range = i => pts.reduce(([a, b], p) => [Math.min(a, p[i]), Math.max(b, p[i])], [Infinity, -Infinity]);
  const [x0, x1] = range(0), [y0, y1] = range(1);
  const k = W / ((x1 - x0) * squash), H = Math.round((y1 - y0) * k);
  const path = f => rings(f).map(r => 'M' + r.map(p => ((p[0] - x0) * squash * k).toFixed(1) + ',' + ((y1 - p[1]) * k).toFixed(1)).join('L') + 'Z').join('');
  const svg = document.createElementNS(NS, 'svg');
  const set = (n, a) => { for (const key in a) n.setAttribute(key, a[key]); return n; };
  set(svg, { viewBox: `-4 -4 ${W + 8} ${H + 8}`, role: 'img', 'aria-label': 'Map of Boston census tracts by heat zone. The hottest tracts are in and around downtown; the coolest are mostly in the south-west.' });
  for (const f of tracts.features) {
    const z = f.properties.heat_zone;
    svg.append(set(document.createElementNS(NS, 'path'), { d: path(f), fill: z ? HEAT[z - 1] : '#c9ccd0', stroke: '#fff', 'stroke-width': .7 }));
  }
  for (const f of cores.features) svg.append(set(document.createElementNS(NS, 'path'), { d: path(f), fill: 'none', stroke: '#111', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }));
  $('hero-map').append(svg);
}

/* Step 2: three estimates with their confidence intervals */
function heroChange() {
  const rows = [
    ['All hours', find('effects', 'Main (linear, lags 0–3)', 'Aggravated assault'), ALL],
    ['Daytime', find('timing', 'Daytime (06-17)', 'Aggravated assault'), DAY],
    ['Night', find('timing', 'Night (18-05)', 'Aggravated assault'), NIGHT]
  ].map(([name, r, colour]) => ({ name, colour, e: fromRR(r) }));
  const top = Math.ceil(Math.max(...rows.map(r => r.e.hi)) / 2) * 2, at = v => 100 * v / top + '%';
  $('hero-change').append(...rows.map(({ name, colour, e }) => {
    const row = el('div', null, 'est'), track = el('div', null, 'track'), line = el('i'), dot = el('b');
    track.setAttribute('aria-hidden', 'true');
    Object.assign(line.style, { left: at(e.lo), width: 100 * (e.hi - e.lo) / top + '%', background: colour });
    Object.assign(dot.style, { left: at(e.v), background: colour });
    track.append(line, dot);
    const text = el('p');
    text.append(el('span', name), ' ', el('strong', est(e)), ` 95% CI ${ci(e)}`);
    row.append(text, track);
    return row;
  }));
  const axis = el('div', null, 'axis');
  axis.setAttribute('aria-hidden', 'true');
  for (const v of [0, top / 2, top]) {
    const t = el('span', v ? `+${v}%` : 'No change');
    t.style.left = at(v);
    axis.append(t);
  }
  $('hero-change').append(axis);
}

/* Step 3: hottest and coolest fifths of tracts */
function heroPeople() {
  const measures = [['pct_no_vehicle', 'No vehicle'], ['pct_living_alone', 'Living alone'], ['pct_renters', 'Renting'], ['pct_poverty', 'Below the poverty line']];
  $('hero-people').append(...measures.map(([id, name]) => {
    const r = find('zones', id), box = el('div', null, 'people');
    box.append(el('p', name));
    for (const [zone, label, colour] of [['zone_5', 'Hottest', HEAT[4]], ['zone_1', 'Coolest', HEAT[1]]]) {
      const row = el('div', null, 'hbar'), track = el('div', null, 'htrack'), fill = el('i');
      Object.assign(fill.style, { width: r[zone] + '%', background: colour });
      track.append(fill);
      row.append(el('span', label), track, el('strong', r[zone].toFixed(0) + '%'));
      box.append(row);
    }
    return box;
  }));
}

/* The visual follows the step being read: the last one whose top has passed a line on the screen. The line is the middle of the
   screen, or on phones, where the chart sits above the text, a third of the way down the space below the chart. Read afresh on
   every scroll, so Safari's toolbar coming and going does not matter. Also keeps --stage-h (the chart area's height). */
function followSteps() {
  const phone = matchMedia('(max-width: 820px)'), stage = document.querySelector('.stage');
  const views = [...document.querySelectorAll('.view')], scenes = [...document.querySelectorAll('.scene')];
  const set = () => {
    const low = stage.getBoundingClientRect().bottom;
    const line = phone.matches ? low + Math.max(0, innerHeight - low) * .35 : innerHeight * .51;
    const now = scenes.filter(s => s.getBoundingClientRect().top <= line).at(-1) || scenes[0];
    views.forEach(v => v.classList.toggle('on', v.dataset.view === now.dataset.step));
  };
  let queued = false;
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; set(); }); } };
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon);
  new ResizeObserver(() => { document.documentElement.style.setProperty('--stage-h', stage.offsetHeight + 'px'); soon(); }).observe(stage);
  set();
}

followSteps();
Promise.all([
  getJSON('tracts.geojson'), getJSON('heat_island_cores_uhii.geojson'),
  loadData(['effects', 'timing', 'attributable', 'islands', 'zones', 'dayNight', 'comparisons'])
]).then(([tracts, cores]) => {
  fillText();
  heroMap(tracts, cores);
  heroChange();
  heroPeople();
}).catch(e => {
  console.error(e);
  $('load-error').hidden = false;
});
