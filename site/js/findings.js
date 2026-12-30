/* "Main takeaways": fills the numbers and draws the small visuals. Values come from data/ only;
   the only arithmetic is a relative risk shown as a percentage change, as in data.js.
   Three larger charts are the ones on Charts by incident type, from js/results.js: the temperature curve (1.1), the change
   per +5 °F for every type (1.2) and the extra incidents by poverty fifth (3.3), all for aggravated assault, all day. */
'use strict';

const $ = id => document.getElementById(id);
// A clear result: its 95% CI does not include no change (0% for changes, 1 for ratios)
const clearPct = e => e.lo > 0 || e.hi < 0;
const NEUTRAL = 'var(--mid)';

// Dot-and-whisker rows on one scale. rows: [{ label, v, lo, hi, colour, shape }], dom: [min, max], ref: the "no change" value
function whiskers(box, rows, dom, ref, fmt) {
  const W = 360, L = rows.some(r => r.label) ? 150 : 22, R = 22, rowH = 30, top = 8, H = top + rows.length * rowH + 22;
  const x = v => L + (v - dom[0]) / (dom[1] - dom[0]) * (W - L - R);
  const phone = matchMedia('(max-width: 820px)').matches;
  const ticks = [dom[0], ref, dom[1]].filter((t, i, a) => a.indexOf(t) === i);
  let s = `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
  s += `<line class="ref" x1="${x(ref)}" x2="${x(ref)}" y1="${top - 4}" y2="${H - 20}"/>`;
  // The no-change value is labeled "No change" on every chart; at an edge the label is anchored inside the chart
  ticks.forEach(t => {
    const label = t === ref ? 'No change' : fmt(t), half = label.length * 3.1, at = x(t);
    let anchor = at - half < 0 ? 'start' : at + half > W ? 'end' : 'middle';
    // phones (larger label text): the first label moves left where it would touch "No change"
    if (phone && t !== ref && t < ref && x(ref) - at < 62 && at - half >= 0) anchor = 'close';
    const tx = anchor === 'close' ? Math.min(at + 3, x(ref) - 46) : anchor === 'start' ? Math.max(0, at - 4) : anchor === 'end' ? Math.min(W, at + 4) : at;
    s += `<text class="tick" x="${tx}" y="${H - 5}" text-anchor="${anchor === 'close' ? 'end' : anchor}">${label}</text>`;
  });
  rows.forEach((r, i) => {
    const y = top + i * rowH + rowH / 2;
    if (r.label) s += `<text class="lab" x="0" y="${y + 4}">${r.label}</text>`;
    s += `<line x1="${x(Math.max(dom[0], r.lo))}" x2="${x(Math.min(dom[1], r.hi))}" y1="${y}" y2="${y}" style="stroke:${r.colour}" stroke-width="3" stroke-linecap="round"/>`;
    s += r.shape === 'square'
      ? `<rect x="${x(r.v) - 6}" y="${y - 6}" width="12" height="12" style="fill:${r.colour};stroke:var(--panel)" stroke-width="2"/>`
      : `<circle cx="${x(r.v)}" cy="${y}" r="6.5" style="fill:${r.colour};stroke:var(--panel)" stroke-width="2"/>`;
  });
  box.insertAdjacentHTML('beforeend', s + '</svg>');
}

// pctTick (zero labeled "No change") comes from js/results.js
const pad = (lo, hi, ref, step) => [Math.floor(Math.min(lo, ref) / step) * step, Math.ceil(Math.max(hi, ref) / step) * step];
// The key in the style of the other charts (ul.key: line plus symbol, from legend() in js/results.js), hidden from screen
// readers as before (the sr text says the same)
const key = items => {
  const ul = legend(items.map(([shape, colour, label]) => ({ shape: shape === 'sq' ? 1 : 0, colour, label })));
  ul.setAttribute('aria-hidden', 'true');
  return ul;
};
// A caption above the chart, styled like the figcaptions of the other charts (wording unchanged)
const caption = text => Object.assign(document.createElement('p'), { className: 'mini-cap', textContent: text });

function drawAssault() {
  const e = fromRR(find('effects', 'Main (linear, lags 0–3)', 'Aggravated assault'));
  whiskers($('v-assault'), [{ ...e, colour: clearPct(e) ? ALL : NEUTRAL }], pad(e.lo, e.hi, 0, 2), 0, pctTick);
}

// Hot nights: daytime and night change for each type, from summer_day_night.csv
function drawNights() {
  const box = $('v-nights'), types = [['Aggravated assault', 'Aggravated assault'], ['Disorder', 'Disorder'], ['Shooting victims', 'Shooting victims']];
  const rows = [];
  types.forEach(([o, label]) => {
    const d = fromRR(find('dayNight', 'Daytime (06-17)', 'hot_night', o)), n = fromRR(find('dayNight', 'Night (18-05)', 'hot_night', o));
    rows.push({ label, ...d, colour: clearPct(d) ? DAY : NEUTRAL }, { label: '', ...n, colour: clearPct(n) ? NIGHT : NEUTRAL, shape: 'square' });
  });
  box.append(caption('Change in incidents on hot nights compared with other May–September days, with 95% confidence intervals.'),
    key([['dot', DAY, 'Daytime'], ['sq', NIGHT, 'Night'], ['dot', NEUTRAL, 'Interval includes no change']]));
  whiskers(box, rows.map((r, i) => ({ ...r, label: i % 2 ? '' : r.label })), pad(Math.min(...rows.map(r => r.lo)), Math.max(...rows.map(r => r.hi)), 0, 20), 0, pctTick);
  const sr = document.createElement('p');
  sr.className = 'sr';
  sr.textContent = 'Hot nights, change compared with other summer days. ' + types.map(([o, label]) => {
    const d = fromRR(find('dayNight', 'Daytime (06-17)', 'hot_night', o)), n = fromRR(find('dayNight', 'Night (18-05)', 'hot_night', o));
    return `${label}: daytime ${est(d)} (95% CI ${ci(d)}), night ${est(n)} (95% CI ${ci(n)}).`;
  }).join(' ');
  box.append(sr);
}

function drawGunfire() {
  const a = fromRR(find('effects', 'Main (linear, lags 0–3)', 'All gunfire')), w = fromRR(find('effects', 'Warm season only (May–Sep)', 'All gunfire'));
  whiskers($('v-gunfire'), [
    { label: 'All year', ...a, colour: clearPct(a) ? ALL : NEUTRAL },
    { label: 'May–September only', ...w, colour: clearPct(w) ? ALL : NEUTRAL, shape: 'square' }
  ], pad(Math.min(a.lo, w.lo), Math.max(a.hi, w.hi), 0, 2), 0, pctTick);
}

// Which day: the same day and each of the next three, on one scale (lags.csv, aggravated assault; no p-values)
const LAG_NAMES = ['Same day', '1 day later', '2 days later', '3 days later'];
const lagRows = () => D.lags.filter(r => r.outcome === 'Aggravated assault').sort((a, b) => a.lag - b.lag).map(r => ({ name: LAG_NAMES[r.lag], ...fromRR(r) }));
function drawTiming() {
  const rows = lagRows(), box = $('v-timing');
  box.append(caption('Aggravated assault after a very warm day, compared with a 61 °F day, with 95% confidence intervals. Gray: the interval includes no change.'));
  whiskers(box, rows.map(r => ({ label: r.name, ...r, colour: clearPct(r) ? ALL : NEUTRAL })),
    pad(Math.min(...rows.map(r => r.lo)), Math.max(...rows.map(r => r.hi)), 0, 10), 0, pctTick);
  const sr = document.createElement('p');
  sr.className = 'sr';
  sr.textContent = rows.map(r => `${r.name}: ${est(r)} (95% CI ${ci(r)})${clearPct(r) ? '' : ', no clear change'}.`).join(' ');
  box.append(sr);
}

// Across the year: daytime and night change per +5 °F (timing.csv, aggravated assault)
function drawYearRound() {
  const d = fromRR(find('timing', 'Daytime (06-17)', 'Aggravated assault')), n = fromRR(find('timing', 'Night (18-05)', 'Aggravated assault'));
  whiskers($('v-yearround'), [
    { label: 'Daytime', ...d, colour: clearPct(d) ? DAY : NEUTRAL },
    { label: 'Night', ...n, colour: clearPct(n) ? NIGHT : NEUTRAL, shape: 'square' }
  ], pad(Math.min(d.lo, n.lo), Math.max(d.hi, n.hi), 0, 2), 0, pctTick);
}

// [data-f] numbers that fillText() in data.js does not write: the same-day lag estimate and CI, and p-values written as
// "p = …" for the extra-incident difference and the test across poverty fifths
function fillOwn() {
  document.querySelectorAll('[data-f]').forEach(n => {
    const [kind, outcome, a, b] = n.dataset.f.split('|');
    let text;
    if (kind === 'lag') {
      const e = lagRows()[Number(a)];
      text = b === 'ci' ? ci(e) : est(e);
    } else {
      const r = D[kind].find(r => r.outcome === outcome);
      if (!r) throw new Error('No data for ' + n.dataset.f);
      text = pText(r[a]);
    }
    n.textContent = text;
  });
}

function drawIslands() {
  const r = find('islands', 'In core vs outside core', 'Per +5 °F, all year', 'Aggravated assault');
  const sure = r.lo > 1 || r.hi < 1;
  whiskers($('v-islands'), [{ v: r.ratio, lo: r.lo, hi: r.hi, colour: sure ? ALL : NEUTRAL }], [0.95, 1.1], 1, t => t.toFixed(2));
}

// Land cover by heat zone (zone_landcover.csv), as exported; the last row is all analysed tracts
function drawLandcover() {
  const body = $('lc-body');
  if (!body) return;
  const words = { 1: 'Zone 1 (coolest)', 5: 'Zone 5 (hottest)' };
  const p = v => Number.isFinite(v) ? v.toFixed(1) + '%' : 'No data';
  body.replaceChildren(...D.landcover.map(r => {
    const tr = document.createElement('tr'), th = document.createElement('th');
    th.scope = 'row';
    th.textContent = r.heat_zone === '' ? 'All tracts' : words[r.heat_zone] || 'Zone ' + r.heat_zone;
    tr.append(th);
    [Number.isFinite(r.residents_per_sqmi) ? r.residents_per_sqmi.toLocaleString('en-US') : 'No data',
     p(r.pct_canopy), p(r.pct_building), p(r.pct_road), p(r.pct_imperv)].forEach(t => {
      const td = document.createElement('td');
      td.textContent = t;
      tr.append(td);
    });
    if (r.heat_zone === '') tr.className = 'all';
    return tr;
  }));
}

// Residents by heat zone: five small bars per measure, coloured from coolest to hottest zone
function drawPeople() {
  const box = $('v-people');
  const measures = [['pct_renters', 'Renting (households)'], ['pct_living_alone', 'Living alone (households)'], ['pct_no_vehicle', 'No car (households)'],
    ['pct_poverty', 'Below the poverty line (residents)'], ['HOUSINSECU', 'Housing insecurity (adults)'], ['FOODINSECU', 'Food insecurity (adults)']];
  const zones = ['zone_1', 'zone_2', 'zone_3', 'zone_4', 'zone_5'];
  const grid = document.createElement('div');
  grid.className = 'zone-bars';
  grid.setAttribute('aria-hidden', 'true');
  measures.forEach(([id, label]) => {
    const r = find('zones', id), max = Math.max(...zones.map(z => r[z]));
    const row = document.createElement('div');
    row.className = 'zrow';
    row.innerHTML = `<p>${label}</p><div class="zcols">` + zones.map((z, i) =>
      `<div class="zcol${r[z] === max ? ' peak' : ''}"><span class="zv">${r[z].toFixed(0)}%</span><i style="height:${(r[z] / max * 46).toFixed(1)}px;background:${HEAT[i]}"></i><span class="zn">${i + 1}</span></div>`).join('') + '</div>';
    grid.append(row);
  });
  const cap = caption('Heat zones 1 (coolest) to 5 (hottest). Each row has its own scale; the highest zone is in bold.');
  // Table view, for screen readers and anyone who prefers numbers
  const details = document.createElement('details');
  details.innerHTML = `<summary>View as a table</summary><div class="table-scroll" tabindex="0" role="region" aria-label="Residents by heat zone"><table>
    <caption>Residents by heat zone, population-weighted averages</caption><thead><tr><th scope="col">Measure</th>${zones.map((z, i) => `<th scope="col">Zone ${i + 1}</th>`).join('')}</tr></thead>
    <tbody>${measures.map(([id, label]) => `<tr><th scope="row">${label}</th>${zones.map(z => `<td>${find('zones', id)[z].toFixed(1)}%</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  box.append(cap, grid, details);
}

async function startFindings() {
  try {
    await loadData(['effects', 'comparisons', 'islands', 'zones', 'dayNight', 'landcover', 'canopy', 'curve', 'extremes', 'timing',
      'attributable', 'lags', 'extra', 'extraDiff', 'povTests', 'per10C', 'covid']);
    fillText();
    fillOwn();
    drawAssault();
    curvePlot($('mf-curve'), 'Aggravated assault');
    drawPer5($('mf-per5'), null);
    drawGunfire();
    drawTiming();
    drawNights();
    drawYearRound();
    drawIslands();
    drawPeople();
    drawExtra();
    drawLandcover();
    if (location.hash) $(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant' });
  } catch (e) {
    console.error(e);
    $('load-error').hidden = false;
  }
}

startFindings();
