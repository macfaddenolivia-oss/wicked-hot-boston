/* "Where it's hottest" map.
   All values are read from data/ and shown as exported: nothing is recomputed here.
   The `breaks` below only decide which colour a value gets. */
'use strict';

// Not analysed or no data, on the light and the dark map
const GREY = '#c9ccd0', GREY_DARK = '#23282f';
const BASEMAP = 'https://tiles.openfreemap.org/styles/';

// One fixed scale for the thermometer, whatever the temperature band
const DIFF = ['#2b4c9b', '#7395c9', '#c3cfe6', '#f6f3ea', '#fecc5c', '#fd8d3c', '#e0301e'];
// Night "About average" is a muted neutral, lighter than the basemap so it never reads as missing data (2026-12-25; was #3f3f3c).
// Hottest night class: a bright golden orange, the lightest and most vivid warm color on the dark map, so the warm side reads
// amber → orange → glowing gold (2026-12-25; was #ffb09a, which read as pink). Its lightness step from #e08a22 keeps the two
// apart under deuteranopia and protanopia, where an orange-red would not be.
const DIFF_DARK = ['#b5d3ff', '#6f9ee8', '#4470b8', '#6c6b64', '#9a651a', '#e08a22', '#ffcc33'];
const HEAT_WORDS = ['Coolest', 'Cooler', 'Middle', 'Hotter', 'Hottest'];
const LEVEL_WORDS = ['Lowest', 'Lower', 'Middle', 'Higher', 'Highest'];

const degF = v => v.toFixed(1) + ' °F';
const pct = v => v.toFixed(1) + '%';
const count = v => v.toLocaleString('en-US');
// The Census Bureau reports 250,001 for any median above $250,000.
const usd = v => v > 250000 ? 'Over $250,000' : '$' + v.toLocaleString('en-US');

const ACS = 'American Community Survey 2020–2024 5-year estimate.';
const LAND = 'Share of land in 2019, the year of the heat maps. City of Boston Canopy Change Assessment.';
// Land-cover colours (GREENS, GREYS) are in data.js. No-data tracts are hatched on every layer (since 2026-12-25), so they cannot be
// read as a grey class.
const CDC = 'CDC PLACES 2025, a model-based estimate for adults.';

// breaks: lower limits of classes 2 to 5. step: smallest unit in the exported values.
const LAYERS = [
  { id: 'heat_zone', group: 'Heat', label: 'Heat zone', legend: 'Heat zone', breaks: [2, 3, 4, 5], step: 1, fmt: String,
    classes: ['1: Coolest fifth of tracts', '2: Cooler', '3: Middle', '4: Hotter', '5: Hottest fifth of tracts'],
    note: 'Analyzed tracts in five equal groups, by average heat island index.' },
  { id: 'uhii_mean', group: 'Heat', label: 'Heat island index', legend: 'Heat island index (°F above rural)', breaks: [3, 5, 7, 9], step: 0.1, fmt: degF,
    note: 'How much warmer the tract was than a rural reference, averaged over July 18–24, 2019.' },
  { id: 'ta_3am_mean', group: 'Heat', label: 'Night-time temperature (3 a.m.)', legend: 'Air temperature at 3 a.m.', breaks: [82, 84, 86, 88], step: 0.1, fmt: degF,
    note: 'Modeled for July 22, 2019. Colors are not comparable with the 3 p.m. layer.' },
  { id: 'ta_3pm_mean', group: 'Heat', label: 'Daytime temperature (3 p.m.)', legend: 'Air temperature at 3 p.m.', breaks: [98, 100, 102, 104], step: 0.1, fmt: degF,
    note: 'Modeled for July 22, 2019. Colors are not comparable with the 3 a.m. layer.' },

  { id: 'vuln_count', group: 'Vulnerability summary', label: 'Number of high vulnerability measures', legend: 'High measures, out of 8', breaks: [1, 3, 5, 7], step: 1, fmt: String,
    note: 'How many of eight measures are in Boston’s top fifth: age 65+, living alone, poverty, no vehicle, COPD, heart disease, disability and utility shut-off threat.' },

  { id: 'pct_65plus', group: 'Residents and households', label: 'Aged 65 or older', legend: 'Residents aged 65 or older', breaks: [5, 10, 15, 20], step: 0.1, fmt: pct, note: ACS },
  { id: 'pct_living_alone', group: 'Residents and households', label: 'Living alone', legend: 'Households of one person', breaks: [20, 30, 40, 50], step: 0.1, fmt: pct, note: ACS },
  { id: 'poverty_fifth', group: 'Residents and households', label: 'Poverty fifth', legend: 'Poverty fifth', breaks: [2, 3, 4, 5], step: 1, fmt: String,
    classes: ['1: Lowest poverty', '2: Lower', '3: Middle', '4: Higher', '5: Highest poverty'],
    note: 'Analyzed tracts in five equal groups, by the share of residents below the poverty line. ' + ACS },
  { id: 'pct_poverty', group: 'Residents and households', label: 'Below the poverty line', legend: 'Residents below the poverty line', breaks: [10, 20, 30, 40], step: 0.1, fmt: pct, note: ACS },
  { id: 'med_income', group: 'Residents and households', label: 'Median household income', legend: 'Median household income', breaks: [60000, 90000, 120000, 150000], step: 1, fmt: usd,
    note: ACS + ' Darker means higher income. Medians above $250,000 are not reported exactly.' },
  { id: 'pct_no_vehicle', group: 'Residents and households', label: 'No vehicle', legend: 'Households without a vehicle', breaks: [15, 30, 45, 60], step: 0.1, fmt: pct, note: ACS },
  { id: 'pct_renters', group: 'Residents and households', label: 'Renting', legend: 'Households that rent', breaks: [40, 55, 70, 85], step: 0.1, fmt: pct, note: ACS },
  { id: 'pct_limited_eng', group: 'Residents and households', label: 'Limited English', legend: 'Limited-English-speaking households', breaks: [5, 10, 20, 30], step: 0.1, fmt: pct, note: ACS },

  { id: 'COPD', group: 'Health and social needs (adults)', label: 'COPD', legend: 'Adults with COPD', breaks: [2, 4, 6, 8], step: 0.1, fmt: pct, note: 'Chronic obstructive pulmonary disease. ' + CDC },
  { id: 'CHD', group: 'Health and social needs (adults)', label: 'Coronary heart disease', legend: 'Adults with coronary heart disease', breaks: [2, 4, 6, 8], step: 0.1, fmt: pct, note: CDC },
  { id: 'DISABILITY', group: 'Health and social needs (adults)', label: 'Any disability', legend: 'Adults with any disability', breaks: [20, 25, 30, 35], step: 0.1, fmt: pct, note: CDC },
  { id: 'SHUTUTILITY', group: 'Health and social needs (adults)', label: 'Utility shut-off threat', legend: 'Adults facing a utility shut-off threat', breaks: [5, 10, 15, 20], step: 0.1, fmt: pct, note: 'In the past 12 months. ' + CDC },
  { id: 'FOODINSECU', group: 'Health and social needs (adults)', label: 'Food insecurity', legend: 'Adults with food insecurity', breaks: [10, 20, 30, 40], step: 0.1, fmt: pct, note: 'In the past 12 months. ' + CDC },
  { id: 'HOUSINSECU', group: 'Health and social needs (adults)', label: 'Housing insecurity', legend: 'Adults with housing insecurity', breaks: [10, 15, 20, 25], step: 0.1, fmt: pct, note: 'In the past 12 months. ' + CDC },

  { id: 'pct_canopy', group: 'What’s on the ground', label: '% tree canopy', legend: 'Tree canopy (% of land)', breaks: [10, 20, 30, 40], step: 0.1, fmt: pct,
    colours: GREENS, dark: GREENS_DARK, note: LAND },
  { id: 'pct_building', group: 'What’s on the ground', label: '% buildings', legend: 'Buildings (% of land)', breaks: [15, 25, 35, 45], step: 0.1, fmt: pct,
    colours: GREYS, dark: GREYS_DARK, hatch: true, note: LAND },
  { id: 'pct_imperv', group: 'What’s on the ground', label: '% impervious', legend: 'Impervious surfaces (% of land)', breaks: [50, 60, 70, 80], step: 0.1, fmt: pct,
    colours: GREYS, dark: GREYS_DARK, hatch: true, note: 'Buildings, roads and other paved surfaces. ' + LAND },

  // Cooling spaces: markers from the three location files, over the tracts colored by heat zone (field)
  { id: 'cooling', field: 'heat_zone', group: 'Cooling spaces', label: 'Cooling spaces', legend: 'Cooling spaces', breaks: [2, 3, 4, 5], step: 1,
    fmt: String, colours: HEAT, dark: HEAT_DARK, cooling: true,
    classes: ['Heat zone 1: coolest fifth of tracts', 'Heat zone 2', 'Heat zone 3', 'Heat zone 4', 'Heat zone 5: hottest fifth of tracts'],
    note: 'Tracts are colored by heat zone. Select a marker for its name and hours.' }
];
const byId = Object.fromEntries(LAYERS.map(l => [l.id, l]));
const prop = l => l.field || l.id;   // the tract property a layer is colored by
const GROUND = ['pct_canopy', 'pct_building', 'pct_imperv'];
// The thermometer layer: its values come from thermometer_tract_temps.csv for the chosen band
const THERMO = { id: 'thermo', group: 'Heat', legend: 'Compared with the Boston average', breaks: [-1.95, -0.95, -0.45, 0.45, 0.95, 1.45],
  colours: DIFF, dark: DIFF_DARK, fmt: v => signed(v) + ' °F',
  classes: ['2 °F or more cooler', '1 – 1.9 °F cooler', '0.5 – 0.9 °F cooler', 'About average', '0.5 – 0.9 °F hotter', '1 – 1.4 °F hotter', '1.5 °F or more hotter'],
  note: 'Tract temperatures from PRISM (800 m grid), which smooths very local hot spots; see the heat-island layer for finer detail. The colors mean the same at every temperature.' };
const ramp = (l, dark) => dark ? l.dark || (l.group === 'Heat' ? HEAT_DARK : VULN) : l.colours || (l.group === 'Heat' ? HEAT : VULN);
const value = (l, p) => l === THERMO ? thermo.rows.get(p.GEOID)?.diff_from_boston_f ?? null : p[prop(l)];
const colourOf = (l, v, dark) => ramp(l, dark)[l.breaks.filter(b => v >= b).length];

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const show = (l, p) => value(l, p) == null ? 'No data' : l.fmt(value(l, p));
// GEOID 25025XXXXYY -> census tract number XXXX.YY
const tractName = g => 'Tract ' + Number(g.slice(5, 9)) + (g.slice(9) === '00' ? '' : '.' + g.slice(9));

// The layer shown first: heat zones, or the one named in the address (map.html?layer=pct_canopy), as linked from Main takeaways
let layer = byId[new URLSearchParams(location.search).get('layer')] || byId.heat_zone;
let tracts, map, selected = null, ready = false;
let view = 'layers';                          // layers, swipe or thermometer
const maps = { light: null, dark: null };     // the dark map is made when it is first needed
const wrap = document.querySelector('.map-wrap');
const place = {};                             // GEOID -> neighbourhood name, from tract_neighborhood.csv
const OUTSIDE = 'Tract only, outside Boston’s neighborhood boundaries';
const HOT_BAND = '70–74';                     // the night band shown in the area card
const isDark = () => document.documentElement.dataset.theme === 'dark';
const DAY_LAYER = byId.ta_3pm_mean, NIGHT_LAYER = byId.ta_3am_mean;
const layerOn = m => view === 'swipe' ? (m.dark ? NIGHT_LAYER : DAY_LAYER) : layer;
const thermo = { measure: 'Night minimum', temp: { 'Daytime maximum': 92, 'Night minimum': 72 }, band: null, rows: new Map() };
let sort = { col: 'GEOID', dir: 1 };

/* ---------- Legend and controls ---------- */

function classLabels(l) {
  if (l.classes) return l.classes;
  const f = l.id === 'vuln_count' ? String : l.fmt;
  const b = l.breaks, upTo = i => b[i] - l.step;
  const words = l.group === 'Heat' ? HEAT_WORDS : LEVEL_WORDS;
  return [
    l.id === 'vuln_count' ? '0' : 'Under ' + f(b[0]),
    ...[0, 1, 2].map(i => f(b[i]) + ' – ' + f(upTo(i + 1))),
    f(b[3]) + ' or more'
  ].map((t, i) => words[i] + ': ' + (t.startsWith('Under') ? 'under' + t.slice(5) : t));
}

function fillLegend(list, l, dark) {
  const rows = classLabels(l).map((t, i) => [ramp(l, dark)[i], t]);
  rows.push([dark ? GREY_DARK : GREY, 'Not analyzed or no data']);
  const marks = l.cooling ? COOL_KEY.map(([cls, text]) => {
    const li = el('li', null, 'mark-row'), s = el('span', null, 'cool-mark ' + cls);
    s.setAttribute('aria-hidden', 'true');
    li.append(s, el('span', text));
    return li;
  }) : [];
  list.replaceChildren(...marks, ...rows.map(([colour, text], i) => {
    const li = el('li'), s = el('span', null, 'swatch' + (i === rows.length - 1 ? ' hatch' : ''));
    s.style.backgroundColor = colour;
    s.setAttribute('aria-hidden', 'true');
    li.append(s, el('span', text));
    return li;
  }));
}

// Layers with a "what is this?" entry in info.js
const LAYER_INFO = { uhii_mean: 'uhii', ta_3pm_mean: 'day', ta_3am_mean: 'night', poverty_fifth: 'fifths', cooling: 'cooling' };

/* ---------- Cooling spaces ---------- */

const EVENING = 18;   // "open after 6 p.m.", as in cooling_access.csv: a library closing later than 18:00 on a typical weekday
const COOL_KEY = [['center', '2026 cooling center'], ['library-late', 'Library open after 6 p.m. on a typical weekday'],
  ['library', 'Library closing by 6 p.m.'], ['bcyf', 'BCYF community center']];
const libName = n => /library/i.test(n) ? n : n + ' Library';   // "Adams Street" → "Adams Street Library"
const COOL_LAYERS = ['cool-bcyf', 'cool-libraries', 'cool-centers'];
// What a marker says: its name, then what it is and its hours
const coolText = (id, p) => id === 'cool-centers' ? [p.name, `2026 cooling center, open ${clock(p.opens)}–${clock(p.closes)}`]
  : id === 'cool-libraries' ? [libName(p.name), `Boston Public Library: open until ${clock(p.closes)} on a typical weekday`]
  : [p.name, 'BCYF community center' + (p.street ? ', ' + p.street : ''), ...(p.has_pool ? ['Has an indoor pool'] : [])];

// The "What is this?" entry; the closing time is read from the cooling-center file
// (the title is there from the start, for the legend's ? button; the text is added once the file is read)
INFO.cooling = { title: 'What are these cooling spaces?', text: [], link: ['methods.html#h-cooling', 'More in Methods and data →'] };
function coolingInfo() {
  const latest = clock(Math.max(...D.centers.map(f => f.properties.closes)));   // "5 p.m." already ends the sentence
  INFO.cooling = {
    title: 'What are these cooling spaces?',
    text: [`Cooling centers open during heat emergencies; in 2026 all close by ${latest}${latest.endsWith('.') ? '' : '.'} Library hours are typical weekday hours as listed in December 2026.`],
    link: ['methods.html#h-cooling', 'More in Methods and data →']
  };
}

// A diamond for the cooling centers, so they stand apart from the round library and community-center markers
function diamond() {
  const s = 40, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.beginPath(); g.moveTo(s / 2, 2); g.lineTo(s - 2, s / 2); g.lineTo(s / 2, s - 2); g.lineTo(2, s / 2); g.closePath();
  g.fillStyle = '#1757ac'; g.fill();
  g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
  return g.getImageData(0, 0, s, s);
}

function coolLayers(mp) {
  const fc = features => ({ type: 'geojson', data: { type: 'FeatureCollection', features } });
  mp.addSource('cool-bcyf', fc(D.bcyf));
  mp.addSource('cool-libraries', fc(D.libraries));
  mp.addSource('cool-centers', fc(D.centers));
  mp.addImage('cool-diamond', diamond(), { pixelRatio: 2 });
  const hidden = { visibility: 'none' };
  mp.addLayer({ id: 'cool-bcyf', type: 'circle', source: 'cool-bcyf', layout: hidden,
    paint: { 'circle-radius': 3.5, 'circle-color': '#3a3f46', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.2 } });
  mp.addLayer({ id: 'cool-libraries', type: 'circle', source: 'cool-libraries', layout: hidden,
    paint: { 'circle-radius': 6, 'circle-color': ['case', ['>', ['get', 'closes'], EVENING], '#5b2a86', '#fff'],
      'circle-stroke-color': ['case', ['>', ['get', 'closes'], EVENING], '#fff', '#5b2a86'], 'circle-stroke-width': 2 } });
  mp.addLayer({ id: 'cool-centers', type: 'symbol', source: 'cool-centers',
    layout: { ...hidden, 'icon-image': 'cool-diamond', 'icon-size': 1, 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
  // One popup, for the top marker under the click (a cooling center sits on top of its community center)
  mp.on('click', e => {
    const f = coolAt(mp, e.point)[0];
    if (!f) return;
    const [name, ...lines] = coolText(f.layer.id, f.properties), box = el('div', null, 'cool-pop');
    box.append(el('strong', name), ...lines.map(t => el('span', t)));
    new maplibregl.Popup({ closeButton: true, maxWidth: '260px' }).setLngLat(f.geometry.coordinates).setDOMContent(box).addTo(mp);
  });
  for (const id of COOL_LAYERS) {
    mp.on('mouseenter', id, () => { mp.getCanvas().style.cursor = 'pointer'; });
  }
}
const coolOn = () => !!layer.cooling && view === 'layers';
function applyCooling() {
  for (const m of readyMaps()) for (const id of COOL_LAYERS) if (m.map.getLayer(id)) m.map.setLayoutProperty(id, 'visibility', coolOn() ? 'visible' : 'none');
}
// Markers under a point of the map, when the cooling layer is on
const coolAt = (mp, point) => coolOn() ? mp.queryRenderedFeatures(point, { layers: COOL_LAYERS.filter(id => mp.getLayer(id)) }) : [];

// The table for the cooling layer: every space, its type and its hours
function drawCoolTable() {
  const byName = (a, b) => a.properties.name.localeCompare(b.properties.name);
  const rows = [
    ...[...D.centers].sort(byName).map(f => [f.properties.name, '2026 cooling center', `${clock(f.properties.opens)}–${clock(f.properties.closes)} (heat emergencies)`, '']),
    ...[...D.libraries].sort(byName).map(f => [libName(f.properties.name), 'Boston Public Library', `Until ${clock(f.properties.closes)} (typical weekday)`, '']),
    ...[...D.bcyf].sort(byName).map(f => [f.properties.name, 'BCYF community center', 'Not listed', f.properties.has_pool ? 'Yes' : 'No'])
  ];
  $('table-caption').textContent = 'Cooling spaces: 2026 cooling centers, Boston Public Library branches and BCYF community centers';
  $('thead').replaceChildren(...['Name', 'Type', 'Hours', 'Pool'].map(t => { const th = el('th', t); th.scope = 'col'; return th; }));
  $('tbody').replaceChildren(...rows.map(r => { const tr = el('tr'); r.forEach(t => tr.append(el('td', t))); return tr; }));
}

function drawLegend() {
  $('legend-title').textContent = layer.legend;
  if (LAYER_INFO[layer.id]) $('legend-title').append(' ', info.button(LAYER_INFO[layer.id]));
  $('layer-note').textContent = layer.note;
  $('day-note').hidden = layer !== THERMO || thermo.measure !== 'Daytime maximum';
  fillLegend($('legend'), layer, isDark());
  fillLegend($('legend-day'), DAY_LAYER, false);
  fillLegend($('legend-night'), NIGHT_LAYER, true);
  drawKey();
}

/* The key on the map (2026-12-25): the classes of what is shown, "Not analyzed or no data" (hatched), the heat-island core outline
   and the hot-and-vulnerable dots when they are on, and the cooling-space markers. In the day-vs-night view, both sides. Open on
   larger screens, on the map; on phones (2026-12-30) it sits below the map, always open, so it never covers it. */
const CORE_WHEN = { uhii: 'whole week', day: 'at 3 p.m.', night: 'at 3 a.m.' };
function keySection(title, sub, l, dark, core, themed) {
  const sec = el('div', null, 'mk-sec');
  if (themed) sec.dataset.theme = dark ? 'dark' : 'light';
  sec.append(el('p', title, 'mk-title'));
  if (sub) sec.append(el('p', sub, 'mk-sub'));
  const ul = el('ul');
  fillLegend(ul, l, dark);
  if (core) {
    const li = el('li', null, 'mark-row'), s = el('span', null, 'mk-line' + (dark ? ' on-dark-map' : ''));
    s.setAttribute('aria-hidden', 'true');
    li.append(s, el('span', `Heat-island core, ${CORE_WHEN[core]} (${dark ? 'white' : 'dark'} outline)`));
    ul.append(li);
  }
  if (view === 'layers' && $('hotvuln').checked) {
    const li = el('li', null, 'mark-row'), s = el('span', null, 'swatch dots');
    s.setAttribute('aria-hidden', 'true');
    li.append(s, el('span', 'Hot tract with high vulnerability (dots)'));
    ul.append(li);
  }
  sec.append(ul);
  return sec;
}
function drawKey() {
  const body = $('map-key-body');
  if (!body) return;
  const chosen = document.querySelector('input[name=core]:checked')?.value || 'none';
  if (view === 'swipe') {
    body.replaceChildren(keySection('Day: ' + DAY_LAYER.legend, 'Left of the divider', DAY_LAYER, false, 'day', true),
      keySection('Night: ' + NIGHT_LAYER.legend, 'Right of the divider', NIGHT_LAYER, true, 'night', true));
  } else {
    const sub = layer === THERMO && thermo.band ? `${thermo.measure}, ${bandText(thermo.band)} at Logan` : '';
    body.replaceChildren(keySection(layer.legend, sub, layer, isDark(), chosen === 'none' ? null : chosen, false));
  }
}
function initKey() {
  const btn = $('map-key-btn'), box = $('map-key');
  const set = open => { btn.setAttribute('aria-expanded', String(open)); box.classList.toggle('open', open); };
  const phone = matchMedia('(max-width: 820px)');
  const place = () => { (phone.matches ? document.querySelector('.map-col') : wrap).append(box); set(true); };
  place();
  phone.addEventListener('change', place);
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
}

function buildSelect() {
  const groups = {};
  for (const l of LAYERS) {
    if (!groups[l.group]) {
      groups[l.group] = document.createElement('optgroup');
      groups[l.group].label = l.group;
      $('layer').append(groups[l.group]);
    }
    groups[l.group].append(new Option(l.label, l.id));
  }
  $('layer').value = layer.id;
}

const fillColour = (l, dark) => l === THERMO
  ? ['match', ['get', 'GEOID'], ...[...thermo.rows].flatMap(([id, r]) => [id, colourOf(l, r.diff_from_boston_f, dark)]), dark ? GREY_DARK : GREY]
  : ['case',
  ['any', ['!', ['get', 'analysis_tract']], ['==', ['get', prop(l)], null]], dark ? GREY_DARK : GREY,
  ['step', ['to-number', ['get', prop(l)]], ramp(l, dark)[0], ...l.breaks.flatMap((b, i) => [b, ramp(l, dark)[i + 1]])]];

// Hatch the tracts with no value (or not analysed), on every layer (2026-12-25; was the grey layers only), so they never look
// like a class of the scale; on the thermometer, the tracts with a value are those in the chosen band's rows
function setHatch(m) {
  const l = layerOn(m);
  m.map.setLayoutProperty('nodata-hatch', 'visibility', 'visible');
  m.map.setFilter('nodata-hatch', l === THERMO ? ['!', ['in', ['get', 'GEOID'], ['literal', [...thermo.rows.keys()]]]]
    : ['any', ['!', ['get', 'analysis_tract']], ['==', ['get', prop(l)], null]]);
}

const readyMaps = () => Object.values(maps).filter(m => m && m.ready);

function setCore(name) {
  document.querySelector(`input[name=core][value=${name}]`).checked = true;
  applyOverlays();
}

function chooseLayer(id) {
  layer = byId[id];
  $('layer').value = id;
  // Match the core outline to the layer, unless it has been switched off
  if (document.querySelector('input[name=core]:checked').value !== 'none') setCore({ ta_3am_mean: 'night', ta_3pm_mean: 'day' }[id] || 'uhii');
  applyLayer();
}

function applyLayer() {
  document.querySelectorAll('#quick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.layer === layer.id));
  drawLegend();
  drawTable();
  readyMaps().forEach(m => { m.map.setPaintProperty('tract-fill', 'fill-color', fillColour(layerOn(m), m.dark)); setHatch(m); });
  applyCooling();
  drawCard();
}

function applyOverlays() {
  const chosen = document.querySelector('input[name=core]:checked').value;
  for (const m of readyMaps()) {
    const core = view === 'swipe' ? (m.dark ? 'night' : 'day') : chosen;
    for (const c of ['uhii', 'night', 'day']) {
      for (const part of ['casing', 'line']) {
        m.map.setLayoutProperty(`core-${c}-${part}`, 'visibility', c === core ? 'visible' : 'none');
      }
    }
    m.map.setLayoutProperty('hotvuln', 'visibility', $('hotvuln').checked && view === 'layers' ? 'visible' : 'none');
  }
  drawKey();
}

/* ---------- Look up your area ---------- */

function buildLookup() {
  const groups = {};
  for (const f of tracts.features) (groups[place[f.properties.GEOID] || OUTSIDE] ??= []).push(f);
  const names = Object.keys(groups).sort((a, b) => (a === OUTSIDE) - (b === OUTSIDE) || a.localeCompare(b));
  for (const name of names) {
    const group = document.createElement('optgroup');
    group.label = name;
    groups[name].sort((a, b) => a.properties.GEOID.localeCompare(b.properties.GEOID)).forEach(f => {
      const id = f.properties.GEOID;
      group.append(new Option(name === OUTSIDE ? tractName(id) : `${name}: ${tractName(id)}`, id));
    });
    $('area-list').append(group);
  }
  $('area-list').addEventListener('change', e => {
    const f = tracts.features.find(x => x.properties.GEOID === e.target.value);
    if (f) findOnMap(f); else select(null);
  });
  $('area-close').addEventListener('click', () => { select(null); $('area-list').focus(); });
}

function drawCard() {
  const p = selected, body = $('area-body');
  $('area').hidden = !p;
  if (!p) return;
  const open = body.querySelector('details')?.open;
  const h = el('h2', tractName(p.GEOID) + ' ');
  h.append(info.button('tract'));
  body.replaceChildren(h, el('p', place[p.GEOID] || OUTSIDE, 'place'));
  if (!p.analysis_tract) {
    body.append(el('p', 'Not analyzed: fewer than 500 residents, or almost no heat data.'));
    return;
  }
  const main = el('dl', null, 'main');
  const row = (term, text, small, key) => {
    const dd = el('dd', text), dt = el('dt', term);
    if (small) dd.append(el('small', small));
    if (key) dt.append(' ', info.button(key));
    main.append(dt, dd);
  };
  if (view === 'swipe') {
    row('On the map now', `${show(DAY_LAYER, p)} at 3 p.m., ${show(NIGHT_LAYER, p)} at 3 a.m.`);
  } else if (layer === THERMO) {
    const r = thermo.rows.get(p.GEOID);
    row('On the map now', `${show(THERMO, p)} compared with the Boston average`,
      `${thermo.measure}, ${bandText(thermo.band)} at Logan. Average here: ${degF(r.mean_temp_f)}`);
  } else if (!['uhii_mean', 'vuln_count', 'poverty_fifth', 'cooling'].includes(layer.id)) {
    row('On the map now', show(layer, p), layer.legend);
  }
  row('Heat island', p.uhii_mean == null ? 'No data' : `${degF(p.uhii_mean)} warmer than a rural reference`, '', 'uhii');
  const n = D.thermo.find(r => r.measure === 'Night minimum' && r.band === HOT_BAND && r.GEOID === p.GEOID);
  row('Hot nights', !n ? 'No data' : n.diff_from_boston_f === 0 ? 'Same as the Boston average'
    : `${degF(Math.abs(n.diff_from_boston_f))} ${n.diff_from_boston_f > 0 ? 'warmer' : 'cooler'} than the Boston average`,
  n && `${count(n.days)} nights with a low of ${HOT_BAND} °F at Logan`);
  row('Heat vulnerability', p.vuln_count == null ? 'No data' : `${p.vuln_count} of 8 measures are high for Boston`,
    p.hot_vulnerable ? 'Hot tract with high vulnerability' : '');
  row('Poverty fifth', p.poverty_fifth == null ? 'No data' : `${p.poverty_fifth} of 5`, '1 is the lowest poverty, 5 the highest', 'fifths');
  row('What’s on the ground', GROUND.every(id => p[id] == null) ? 'No data'
    : GROUND.map(id => `${byId[id].label.slice(2)} ${show(byId[id], p)}`).join(', '), 'Share of land in 2019');
  const more = el('details'), dl = el('dl', null, 'more');
  dl.append(el('dt', 'Residents (estimate)'), el('dd', count(p.acs_pop)));
  LAYERS.filter(l => !l.cooling && !['uhii_mean', 'vuln_count', 'poverty_fifth', ...GROUND].includes(l.id)).forEach(l => dl.append(el('dt', l.legend), el('dd', show(l, p))));
  more.append(el('summary', 'More about this tract'), dl);
  more.open = !!open;
  body.append(main, more);
}

function select(p) {
  selected = p;
  readyMaps().forEach(m => m.map.setFilter('tract-selected', ['==', ['get', 'GEOID'], p ? p.GEOID : '']));
  $('area-list').value = p ? p.GEOID : '';
  $('area').scrollTop = 0;
  drawCard();
  $('area-status').textContent = p ? `Showing ${tractName(p.GEOID)}, ${place[p.GEOID] || OUTSIDE}` : '';
}

/* ---------- Table ---------- */

function drawTable() {
  if (!tracts) return;
  if (coolOn() && D.centers) { drawCoolTable(); return; }
  const cols = [
    { id: 'GEOID', label: 'Tract', get: p => p.GEOID },
    { id: 'place', label: 'Neighborhood', get: p => place[p.GEOID] || '~', text: p => place[p.GEOID] || 'None' },
    { id: 'zone', label: 'Heat zone', get: p => p.heat_zone, text: p => show(byId.heat_zone, p) },
    { id: 'value', label: layer.legend, get: p => value(layer, p), text: p => show(layer, p) },
    { id: 'night', label: NIGHT_LAYER.legend, get: p => value(NIGHT_LAYER, p), text: p => show(NIGHT_LAYER, p) },
    { id: 'mean', label: 'Average temperature', get: p => thermo.rows.get(p.GEOID)?.mean_temp_f, text: p => degF(thermo.rows.get(p.GEOID).mean_temp_f) },
    { id: 'pop', label: 'Residents', get: p => p.acs_pop, text: p => count(p.acs_pop) }
  ].filter(c => !(c.id === 'zone' && layer.id === 'heat_zone') && !(c.id === 'mean' && layer !== THERMO) && !(c.id === 'night' && view !== 'swipe'));

  $('table-caption').textContent = (view === 'swipe' ? 'Air temperature at 3 p.m. and 3 a.m., July 22, 2019' : layer.legend) + (layer === THERMO ? ` (${thermo.measure.toLowerCase()}, ${bandText(thermo.band)} at Logan)` : '') + ', by census tract (analyzed tracts only)';
  $('thead').replaceChildren(...cols.map(c => {
    const th = el('th'), on = sort.col === c.id;
    th.scope = 'col';
    if (on) th.setAttribute('aria-sort', sort.dir > 0 ? 'ascending' : 'descending');
    const b = el('button', c.label + (on ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''));
    b.addEventListener('click', () => {
      sort = { col: c.id, dir: on ? -sort.dir : (['GEOID', 'place'].includes(c.id) ? 1 : -1) };
      drawTable();
      $('thead').querySelectorAll('button')[cols.indexOf(c)].focus();
    });
    th.append(b);
    return th;
  }));

  const col = cols.find(c => c.id === sort.col) || cols.find(c => c.id === 'value');
  const rows = tracts.features.filter(f => f.properties.analysis_tract).sort((a, b) => {
    const x = col.get(a.properties), y = col.get(b.properties);
    if (x == null || y == null) return (x == null) - (y == null);   // no data always last
    return (x < y ? -1 : x > y ? 1 : 0) * sort.dir || a.properties.GEOID.localeCompare(b.properties.GEOID);
  });
  $('tbody').replaceChildren(...rows.map(f => {
    const p = f.properties, tr = el('tr');
    for (const c of cols) {
      const td = el('td', c.id === 'GEOID' ? null : c.text(p));
      if (c.id === 'GEOID') {
        const b = el('button', tractName(p.GEOID));
        b.addEventListener('click', () => findOnMap(f));
        td.append(b);
      }
      tr.append(td);
    }
    return tr;
  }));
}

function bounds(geometry) {
  const b = new maplibregl.LngLatBounds();
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  polys.forEach(poly => poly[0].forEach(pt => b.extend(pt)));
  return b;
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const activeMap = () => wrap.dataset.maps === 'dark' && maps.dark ? maps.dark : maps.light;

function findOnMap(f) {
  select(f.properties);
  const m = activeMap();
  if (m) m.map.easeTo({ center: bounds(f.geometry).getCenter(), zoom: 13, offset: [matchMedia('(max-width: 820px)').matches ? 0 : 150, 0], duration: calm() ? 0 : 600 });
  document.querySelector('.map-col').scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' });
}

/* ---------- Map ---------- */

// Put the tracts under the basemap's water, roads and labels, so the coast stays
// clear and the tract colours match the legend exactly.
async function mapStyle(sources, layers, dark) {
  let style;
  try {
    const r = await fetch(BASEMAP + (dark ? 'dark' : 'positron'), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(r.status);
    style = await r.json();
  } catch (e) {
    console.warn('Basemap unavailable; showing tracts only.', e);
    style = { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': dark ? '#1b1f24' : '#eceeef' } }] };
  }
  const under = style.layers.filter(l => l.type === 'background' || l.id === 'park');
  const water = style.layers.filter(l => l.id === 'water');
  water.forEach(l => { l.paint = { ...l.paint, 'fill-color': dark ? '#0f2436' : '#d3e5f0' }; });   // distinct from the grey tracts
  if (dark) {   // lighter place names and a softer background than the original style
    style.layers.filter(l => l.type === 'background').forEach(l => { l.paint = { 'background-color': '#1b1f24' }; });
    style.layers.filter(l => l.type === 'symbol' && l.paint?.['text-color']).forEach(l => {
      l.paint = { ...l.paint, 'text-color': '#e4e8ee', 'text-halo-color': 'rgba(10,12,15,.9)', 'text-halo-width': 1.4 };
    });
  }
  const hide = dark ? /^(building|landcover|landuse|aeroway|highway_minor|highway_path|highway_name_motorway|railway|road|tunnel)/ : /^(building|landcover|landuse|aeroway|highway_minor|highway_path|railway|tunnel)/;
  const over = style.layers.filter(l => !under.includes(l) && !water.includes(l) && !hide.test(l.id));
  // Main roads stay as faint orientation lines, so they do not break up small tracts.
  over.filter(l => l.type === 'line' && /^highway/.test(l.id)).forEach(l => {
    if (/casing/.test(l.id)) l.layout = { ...l.layout, visibility: 'none' };
    else l.paint = { ...l.paint, 'line-opacity': dark ? 0.18 : 0.4 };
  });
  const lines = over.filter(l => l.type !== 'symbol'), labels = over.filter(l => l.type === 'symbol');
  style.sources = { ...style.sources, ...sources };
  style.layers = [...under, ...layers.fill, ...water, ...lines, ...layers.line, ...labels];
  return style;
}

function dotPattern() {
  const s = 20, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  for (const [r, colour] of [[5, '#fff'], [3.4, '#111']]) {
    g.fillStyle = colour;
    g.beginPath(); g.arc(s / 2, s / 2, r, 0, 7); g.fill();
  }
  return g.getImageData(0, 0, s, s);
}

// Diagonal hatching for tracts with no value or not analyzed (every layer)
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

function coreLayers(name, dark) {
  const base = { type: 'line', source: 'core-' + name, layout: { 'line-join': 'round', visibility: 'none' } };
  return [
    { ...base, id: `core-${name}-casing`, paint: { 'line-color': dark ? '#000' : '#fff', 'line-width': 5.5 } },
    { ...base, id: `core-${name}-line`, paint: { 'line-color': dark ? '#fff' : '#111', 'line-width': 2.5 } }
  ];
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ': ' + r.status);
  return r.json();
}

const cores = {};

async function start() {
  buildSelect();
  drawLegend();
  $('layer').addEventListener('change', e => chooseLayer(e.target.value));
  // The heat-island, 3 p.m. and 3 a.m. buttons explain the layer the first time they are chosen; the ? in the legend reopens it
  const explained = new Set();
  document.querySelectorAll('#quick button').forEach(b => b.addEventListener('click', () => {
    chooseLayer(b.dataset.layer);
    const key = LAYER_INFO[b.dataset.layer];
    if (key && key !== 'fifths' && !explained.has(key)) { explained.add(key); info.open(key, b); }
  }));
  document.querySelectorAll('input[name=core]').forEach(i => i.addEventListener('change', applyOverlays));
  $('hotvuln').addEventListener('change', applyOverlays);
  initKey();

  try {
    [tracts, cores.uhii, cores.night, cores.day] = await Promise.all([
      getJSON('data/tracts.geojson'),
      getJSON('data/heat_island_cores_uhii.geojson'),
      getJSON('data/heat_island_cores_night_3am.geojson'),
      getJSON('data/heat_island_cores_day_3pm.geojson'),
      loadData(['povertyFifth', 'thermo', 'curve', 'extremes', 'places', 'tractLand']),
      loadGeo(['centers', 'libraries', 'bcyf'])
    ]);
    coolingInfo();
    const fifth = new Map(D.povertyFifth.map(r => [r.GEOID, r.poverty_fifth]));
    const land = new Map(D.tractLand.map(r => [r.GEOID, r]));
    tracts.features.forEach(f => {
      f.properties.poverty_fifth = fifth.get(f.properties.GEOID) ?? null;
      // land cover as exported; a missing tract or an NA is "no data"
      const r = land.get(f.properties.GEOID);
      for (const id of GROUND) f.properties[id] = r && Number.isFinite(r[id]) ? r[id] : null;
    });
  } catch (e) {
    console.error(e);
    $('map-message').textContent = 'The map data could not be loaded.';
    return;
  }
  D.places.forEach(r => { if (r.neighborhood !== 'NA' && r.neighborhood !== '') place[r.GEOID] = r.neighborhood; });
  buildLookup();
  startThermometer();
  startSwipe();
  readHash();

  maps.light = await makeMap(false);
  if (!maps.light) return;
  map = maps.light.map;
  await updateMaps();
}

// Makes the light (day) or dark (night) map. Both show the same tracts.
async function makeMap(dark) {
  const src = data => ({ type: 'geojson', data }), m = { dark, ready: false }, blue = dark ? '#4da3ff' : '#1757ac';
  const style = await mapStyle(
    { tracts: { ...src(tracts), promoteId: 'GEOID' }, 'core-uhii': src(cores.uhii), 'core-night': src(cores.night), 'core-day': src(cores.day) },
    {
      fill: [
        { id: 'tract-fill', type: 'fill', source: 'tracts', paint: { 'fill-color': fillColour(layerOn(m), dark) } },
        { id: 'tract-line', type: 'line', source: 'tracts', paint: { 'line-color': dark ? '#0b0d10' : '#6b7078', 'line-width': 0.6 } }
      ],
      line: [
        ...['uhii', 'night', 'day'].flatMap(c => coreLayers(c, dark)),
        { id: 'tract-hover', type: 'line', source: 'tracts',
          paint: { 'line-color': blue, 'line-width': ['case', ['boolean', ['feature-state', 'hover'], false], 3, 0] } },
        { id: 'tract-selected', type: 'line', source: 'tracts', filter: ['==', ['get', 'GEOID'], selected ? selected.GEOID : ''],
          paint: { 'line-color': blue, 'line-width': 4 } }
      ]
    }, dark);

  const all = new maplibregl.LngLatBounds();
  tracts.features.filter(f => f.properties.analysis_tract).forEach(f => all.extend(bounds(f.geometry)));
  const from = maps.light?.map;
  try {
    m.map = new maplibregl.Map({
      container: dark ? 'map-dark' : 'map', style,
      ...(from ? { center: from.getCenter(), zoom: from.getZoom() } : { bounds: all, fitBoundsOptions: { padding: 20 } }),
      minZoom: 9, maxZoom: 16, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false,
      attributionControl: { compact: true }
    });
  } catch (e) {
    console.error(e);
    $('map-message').textContent = 'This browser cannot draw the map. The same values are in the table below.';
    $('table-details').open = true;
    return null;
  }
  const mp = m.map;
  mp.touchZoomRotate.disableRotation();
  mp.keyboard.disableRotation();
  mp.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  mp.addControl(new maplibregl.ScaleControl({ unit: 'imperial' }), 'bottom-left');
  mp.getCanvas().setAttribute('aria-label', (dark ? 'Night map' : 'Map') + '. Use the arrow keys to move and + or − to zoom.');

  mp.once('style.load', () => {   // does not wait for the background tiles
    mp.addImage('dots', dotPattern(), { pixelRatio: 2 });
    mp.addImage('hatch', hatchPattern(dark), { pixelRatio: 2 });
    mp.addLayer({ id: 'nodata-hatch', type: 'fill', source: 'tracts', layout: { visibility: 'none' },
      paint: { 'fill-pattern': 'hatch', 'fill-opacity': 0.55 } }, 'tract-line');
    mp.addLayer({ id: 'hotvuln', type: 'fill', source: 'tracts', layout: { visibility: 'none' },
      filter: ['==', ['get', 'hot_vulnerable'], true], paint: { 'fill-pattern': 'dots' } }, 'core-uhii-casing');
    coolLayers(mp);
    m.ready = true;
    if (!dark) ready = true;
    $('map-message').hidden = true;
    mp.setPaintProperty('tract-fill', 'fill-color', fillColour(layerOn(m), dark));
    setHatch(m);
    mp.setFilter('tract-selected', ['==', ['get', 'GEOID'], selected ? selected.GEOID : '']);
    applyOverlays();
    applyCooling();
  });

  // In the swipe view the two maps move together
  mp.on('move', () => {
    const other = dark ? maps.light : maps.dark;
    if (view !== 'swipe' || syncing || !other) return;
    syncing = true;
    other.map.jumpTo({ center: mp.getCenter(), zoom: mp.getZoom() });
    syncing = false;
  });

  const props = Object.fromEntries(tracts.features.map(f => [f.properties.GEOID, f.properties]));
  let hover = null;
  const setHover = id => {
    if (hover === id) return;
    if (hover) mp.setFeatureState({ source: 'tracts', id: hover }, { hover: false });
    hover = id;
    if (id) mp.setFeatureState({ source: 'tracts', id }, { hover: true });
    mp.getCanvas().style.cursor = id ? 'pointer' : '';
  };
  mp.on('mousemove', 'tract-fill', e => {
    const p = props[e.features[0].properties.GEOID], tip = $('tip'), l = layerOn(m).cooling ? byId.heat_zone : layerOn(m), mark = coolAt(mp, e.point)[0];
    setHover(p.GEOID);
    if (mark) tip.replaceChildren(...coolText(mark.layer.id, mark.properties).map((t, i) => el(i ? 'span' : 'strong', t)));
    else tip.replaceChildren(
      el('strong', p.analysis_tract ? show(l, p) : 'Not analyzed'),
      el('span', (p.analysis_tract ? l.legend + (l === THERMO ? ` (average ${degF(thermo.rows.get(p.GEOID).mean_temp_f)})` : '') + ', ' : '')
        + [place[p.GEOID], tractName(p.GEOID)].filter(Boolean).join(', ')));
    tip.hidden = false;
    const w = mp.getContainer().clientWidth, h = mp.getContainer().clientHeight;
    tip.style.left = Math.max(4, Math.min(e.point.x + 14, w - tip.offsetWidth - 6)) + 'px';
    tip.style.top = Math.max(4, Math.min(e.point.y + 14, h - tip.offsetHeight - 6)) + 'px';
  });
  mp.on('mouseleave', 'tract-fill', () => { setHover(null); $('tip').hidden = true; });
  mp.on('click', 'tract-fill', e => {
    $('tip').hidden = true;
    if (coolAt(mp, e.point).length) return;   // a marker's own popup opens instead
    select(props[e.features[0].properties.GEOID]);
  });
  return m;
}

/* ---------- Views: layers, day vs night, thermometer ---------- */

let syncing = false, making = null;
const HASH = { layers: '', swipe: '#day-night', thermometer: '#thermometer' };
const readHash = () => setView(Object.keys(HASH).find(v => HASH[v] === location.hash) || 'layers');

// Page colours and which map shows. Night on the thermometer darkens the whole page;
// in the swipe view only the night side of the map is dark.
const mapsFor = (v, measure) => v === 'swipe' ? 'swipe' : v === 'thermometer' && measure === 'Night minimum' ? 'dark' : 'light';
async function updateMaps() {
  const wanted = () => mapsFor(view, thermo.measure);
  const want = wanted();
  setDark(want === 'dark');
  drawLegend();
  if (!maps.light) return;
  if (want !== 'light' && !maps.dark) {
    making ??= makeMap(true);
    maps.dark = await making;
    if (!maps.dark || want !== wanted()) return;
  }
  const from = activeMap();
  if (maps.dark && wrap.dataset.maps !== want) {
    const to = from.dark ? maps.light : maps.dark;
    syncing = true;
    to.map.jumpTo({ center: from.map.getCenter(), zoom: from.map.getZoom() });
    syncing = false;
  }
  wrap.dataset.maps = want;
}

// A click that turns the page dark or light goes with the moon or sun arc (js/night.js). With View Transitions the
// whole page, map included, cross-fades from light to dark over the arc; the night map is made first (the first time)
// so the cross-fade ends on it. Without them, the night map fades in or out here over the whole arc, and the page's
// own switch (the layer, the legend, the page colours) runs at its halfway point.
// While a change is under way (or the night map is still being made for one), further clicks on the switches are
// ignored, so two arcs never overlap.
let waiting = false;
const shiftBusy = () => waiting || !!window.nightBusy?.();
// The text readouts that change between day and night: hidden during the cross-fade, new value shown at the end.
// The sidebar's blocks slide to their new place when text above them changes length.
const PARTS = {
  readouts: ['#thermometer', '#therm-temp', '#therm-kind', '#therm-band', '#therm-days', '#city-label', '#city-num',
    '#city-below', '#city-few', '#city-day', '#city-night', '#legend-title', '#legend', '#layer-note', '#day-note', '#sticky', '#map-key-body'],
  blocks: ['.controls > *', '.therm > *', '.therm-read > *', '.city > *', '.legend > *']
};
async function toNight(want, apply) {
  const dark = want === 'dark';
  if (!window.nightShift || dark === isDark() || !maps.light) { apply(); return; }
  if (dark && !maps.dark) {
    making ??= makeMap(true);
    if (document.startViewTransition) {
      waiting = true;
      try { maps.dark = await making; } finally { waiting = false; }
      if (!maps.dark) { apply(); return; }
    }
  }
  const side = $('night-side'), light = $('map');
  // the swipe view keeps its own half-and-half map: only a whole-map change from light to dark (or back) fades
  const fade = [wrap.dataset.maps || 'light', want].sort().join() === 'dark,light';
  window.nightShift(dark, apply, fade && (p => {
    if (p >= 1) { side.style.opacity = side.style.visibility = side.style.transition = light.style.visibility = ''; return; }
    side.style.transition = 'none';
    side.style.visibility = light.style.visibility = 'visible';
    side.style.opacity = (dark ? p : 1 - p).toFixed(3);
  }), PARTS);
}

function setView(v) {
  view = v;
  document.querySelectorAll('.mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === v));
  document.querySelectorAll('[data-show]').forEach(n => { n.hidden = !n.dataset.show.split(' ').includes(v); });
  const layout = document.querySelector('.map-layout');
  layout.classList.toggle('thermo-on', v === 'thermometer');
  layout.classList.toggle('swipe-on', v === 'swipe');
  layer = v === 'thermometer' ? THERMO : v === 'swipe' ? DAY_LAYER : byId[$('layer').value];
  updateMaps();
  if (v === 'thermometer') drawThermometer();
  applyLayer();
  applyOverlays();
}

function startSwipe() {
  const h = $('handle');
  let at = 50;
  const move = p => {
    at = Math.max(2, Math.min(98, p));
    wrap.style.setProperty('--at', at + '%');
    h.setAttribute('aria-valuenow', Math.round(at));
    h.setAttribute('aria-valuetext', `Day on the left ${Math.round(at)}% of the map, night on the right ${100 - Math.round(at)}%`);
  };
  h.addEventListener('pointerdown', e => { h.setPointerCapture(e.pointerId); h.focus({ preventScroll: true }); e.preventDefault(); });
  h.addEventListener('pointermove', e => {
    if (!h.hasPointerCapture(e.pointerId)) return;
    const box = wrap.getBoundingClientRect();
    move(100 * (e.clientX - box.left) / box.width);
  });
  h.addEventListener('keydown', e => {
    const next = { ArrowLeft: at - 2, ArrowDown: at - 2, ArrowRight: at + 2, ArrowUp: at + 2, PageDown: at - 10, PageUp: at + 10, Home: 0, End: 100 }[e.key];
    if (next == null) return;
    e.preventDefault();
    move(next);
  });
  move(50);
  document.querySelectorAll('.mode button').forEach(b => b.addEventListener('click', () => {
    if (shiftBusy()) return;
    history.replaceState(null, '', HASH[b.dataset.mode] || location.pathname);
    toNight(mapsFor(b.dataset.mode, thermo.measure), () => setView(b.dataset.mode));
  }));
  addEventListener('hashchange', readHash);
}

/* ---------- Thermometer ---------- */

const RANGE = { 'Daytime maximum': [65, 102], 'Night minimum': [50, 80] };
const HOT_NIGHT = 70;   // daily low, the definition used in the analysis
const NS = 'http://www.w3.org/2000/svg';
let bands = {};   // measure -> [{ name, from }], in order of temperature

const bandAt = (measure, t) => bands[measure].findLast(b => t >= b.from);
const bandText = name => name.endsWith('and above') ? name.replace(' and above', ' °F and above') : name + ' °F';
const bandColour = i => (thermo.measure === 'Night minimum' ? HEAT_DARK : HEAT)[Math.round(i * (HEAT.length - 1) / (bands[thermo.measure].length - 1))];

function drawThermometer() {
  const svg = $('thermometer'), flat = matchMedia('(max-width: 820px)').matches;
  const [lo, hi] = RANGE[thermo.measure], t = thermo.temp[thermo.measure], list = bands[thermo.measure];
  const W = flat ? svg.parentNode.clientWidth : 118, H = flat ? 84 : 320;
  const a = flat ? 34 : H - 44, b = flat ? W - 16 : 14;     // ends of the scale, cold to hot
  const at = v => a + (b - a) * (v - lo) / (hi - lo);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  const add = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    svg.append(n);
  };
  const bar = (from, to, half, attrs) => add('rect', flat
    ? { x: Math.min(from, to), width: Math.abs(to - from), y: 30 - half, height: half * 2, ...attrs }
    : { y: Math.min(from, to), height: Math.abs(to - from), x: 30 - half, width: half * 2, ...attrs });
  const colour = bandColour(list.indexOf(bandAt(thermo.measure, t)));
  svg.replaceChildren();
  bar(a, b, 9, { fill: 'var(--panel)', stroke: 'var(--mid)', 'stroke-width': 1.5, rx: 9 });
  bar(a, at(t), 6, { fill: colour });
  if (thermo.measure === 'Daytime maximum') {
    // Hatching from 95 °F: few days
    const defs = document.createElementNS(NS, 'defs');
    defs.innerHTML = '<pattern id="therm-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--panel)" fill-opacity=".55"/><line x1="0" y1="0" x2="0" y2="5" stroke="var(--mid)" stroke-width="2.4"/></pattern>';
    svg.append(defs);
    bar(at(FEW_DAYS_FROM), b, 8, { fill: 'url(#therm-hatch)', rx: 7 });
  }
  add('circle', { cx: flat ? 20 : 30, cy: flat ? 30 : H - 26, r: 17, fill: colour, stroke: 'var(--mid)', 'stroke-width': 1.5 });
  for (const band of list.slice(1)) {
    const p = at(band.from);
    add('line', flat ? { x1: p, x2: p, y1: 42, y2: 52, stroke: 'var(--mid)' } : { x1: 42, x2: 52, y1: p, y2: p, stroke: 'var(--mid)' });
    add('text', flat ? { x: p, y: 68, 'text-anchor': 'middle' } : { x: 57, y: p + 5 }, band.from + ' °F');
  }
  add('circle', { cx: flat ? at(t) : 30, cy: flat ? 30 : at(t), r: 13, fill: 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': 3 });
  svg.dataset.a = a; svg.dataset.b = b; svg.dataset.flat = flat ? 1 : '';
}

function updateThermometer() {
  const m = thermo.measure, t = thermo.temp[m], band = bandAt(m, t), day = m === 'Daytime maximum';
  const key = m + band.name;
  if (thermo.key !== key) {
    thermo.key = key;
    thermo.band = band.name;
    thermo.rows = new Map(D.thermo.filter(r => r.measure === m && r.band === band.name).map(r => [r.GEOID, r]));
    if (layer === THERMO) applyLayer();
  }
  const days = count([...thermo.rows.values()][0].days);
  drawThermometer();
  $('therm-temp').textContent = t + ' °F';
  $('therm-kind').textContent = day ? 'high at Logan airport' : 'low at Logan airport';
  $('therm-band').textContent = `The map shows the average for ${day ? 'days' : 'nights'} in this band: ${bandText(band.name)}`;
  $('therm-days').textContent = `${days} ${day ? 'days' : 'nights'}, May–September, June 2015 to December 2025`;
  const s = $('thermometer'), [lo, hi] = RANGE[m];
  s.setAttribute('aria-valuemin', lo); s.setAttribute('aria-valuemax', hi); s.setAttribute('aria-valuenow', t);
  s.setAttribute('aria-valuetext', `${t} °F. Band ${bandText(band.name)}, ${days} ${day ? 'days' : 'nights'}`);

  // Citywide figure: the temperature curve by day, the hot-night estimate by night
  const type = $('city-type').value, hot = !day && band.from >= HOT_NIGHT, few = day && t >= FEW_DAYS_FROM;
  const r = day ? D.curve.find(c => c.outcome === type && c.temp_f === t) : hot ? find('extremes', 'hot_night', type) : null;
  const label = day ? `Citywide, ${t} °F day vs 61 °F day` : 'Citywide, hot nights vs other summer days (all\u00a0incidents\u00a0that\u00a0day)'   // non-breaking spaces keep the bracket on one line;
  const below = `Below the hot-night threshold (${HOT_NIGHT} °F)`;
  $('city-label').textContent = label;
  $('city-num').hidden = !r;
  $('city-num').classList.toggle('few', few);
  $('city-below').hidden = !!r;
  $('city-below').textContent = below;
  $('city-few').hidden = !few;
  $('city-few').textContent = `${FEW_DAYS_FROM} °F and above: ${FEW_DAYS_LABEL}`;
  $('city-day').hidden = !day;
  $('city-night').hidden = !hot;
  $('sticky').replaceChildren(el('span', label));
  if (r) {
    const e = fromRR(r);
    $('city-change').textContent = est(e);
    $('city-ci').textContent = `95% CI ${ci(e)}${hot ? ', ' + pText(r.p) : ''}`;
    $('sticky').append(`${type}: `, el('strong', est(e), few ? 'few' : ''), ` 95% CI ${ci(e)}`);
    if (few) $('sticky').append(el('em', FEW_DAYS_LABEL));
  } else $('sticky').append(below);
}

function setTemp(t) {
  const [lo, hi] = RANGE[thermo.measure];
  t = Math.max(lo, Math.min(hi, Math.round(t)));
  if (t === thermo.temp[thermo.measure]) return;
  thermo.temp[thermo.measure] = t;
  updateThermometer();
}

function startThermometer() {
  for (const r of D.thermo) {
    const list = bands[r.measure] ??= [];
    if (!list.some(b => b.name === r.band)) list.push({ name: r.band, from: r.band.startsWith('Below') ? -Infinity : parseInt(r.band, 10) });
  }
  Object.values(bands).forEach(l => l.sort((a, b) => a.from - b.from));
  [...new Set(D.curve.map(r => r.outcome))].forEach(o => $('city-type').append(new Option(o, o)));
  $('city-type').addEventListener('change', updateThermometer);
  document.querySelectorAll('input[name=measure]').forEach(i => {
    i.checked = i.value === thermo.measure;
    i.addEventListener('change', () => {
      // during a change, put the choice back as it was
      if (shiftBusy()) { document.querySelectorAll('input[name=measure]').forEach(x => { x.checked = x.value === thermo.measure; }); return; }
      toNight(mapsFor(view, i.value), () => {
        thermo.measure = i.value;
        document.querySelectorAll('input[name=measure]').forEach(x => { x.checked = x.value === thermo.measure; });
        updateMaps(); updateThermometer();
      });
    });
  });

  const s = $('thermometer');
  const fromPointer = e => {
    const box = s.getBoundingClientRect(), [lo, hi] = RANGE[thermo.measure], a = +s.dataset.a, b = +s.dataset.b;
    const p = s.dataset.flat ? e.clientX - box.left : e.clientY - box.top;
    setTemp(lo + (hi - lo) * (p - a) / (b - a));
  };
  s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); s.focus({ preventScroll: true }); fromPointer(e); e.preventDefault(); });
  s.addEventListener('pointermove', e => { if (s.hasPointerCapture(e.pointerId)) fromPointer(e); });
  s.addEventListener('keydown', e => {
    const t = thermo.temp[thermo.measure], [lo, hi] = RANGE[thermo.measure];
    const next = { ArrowUp: t + 1, ArrowRight: t + 1, ArrowDown: t - 1, ArrowLeft: t - 1, PageUp: t + 5, PageDown: t - 5, Home: lo, End: hi }[e.key];
    if (next == null) return;
    e.preventDefault();
    setTemp(next);
  });
  addEventListener('resize', () => { if (layer === THERMO) drawThermometer(); });
  updateThermometer();
}

start();

/* ---------- Printing ---------- */

// Browsers print a WebGL map as an empty box, so a still copy takes its place on paper (print styles at the end of css/style.css)
addEventListener('beforeprint', () => {
  if (!maps.light?.ready) return;
  const want = wrap.dataset.maps, copy = el('canvas', null, 'map-print'), pen = copy.getContext('2d');
  const add = (m, from) => {
    m.map.redraw();   // the picture can only be read right after drawing
    const c = m.map.getCanvas(), x = Math.round(c.width * from);
    if (!copy.dataset.set) { copy.width = c.width; copy.height = c.height; copy.dataset.set = '1'; }
    pen.drawImage(c, x, 0, c.width - x, c.height, x, 0, c.width - x, c.height);
  };
  if (want !== 'dark') add(maps.light, 0);
  if (want !== 'light' && maps.dark?.ready) add(maps.dark, want === 'swipe' ? (parseFloat(getComputedStyle(wrap).getPropertyValue('--at')) || 50) / 100 : 0);
  document.querySelectorAll('.map-print').forEach(e => e.remove());
  wrap.prepend(copy);
});
addEventListener('afterprint', () => document.querySelectorAll('.map-print').forEach(e => e.remove()));
