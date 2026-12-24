/* Reads the results in data/ and writes them into the page.
   Nothing is recomputed: the only arithmetic is showing a relative risk as a
   percentage change, (RR - 1) x 100, and showing an attributable share as "1 in N" (N = 100 / share, rounded to a
   whole number). Used by the home and results pages. */
'use strict';

// Colors used on every page
const HEAT = ['#ffffb2', '#fecc5c', '#fd8d3c', '#f03b20', '#bd0026'];
const VULN = ['#f2f0f7', '#cbc9e2', '#9e9ac8', '#756bb1', '#54278f'];
// Same order on dark: red is still hottest, in shades that stand out from a dark background
const HEAT_DARK = ['#f5e6a3', '#f5c04f', '#f58a3a', '#f0563d', '#c9283f'];
// What's on the ground: greens for tree canopy, greys for buildings and paving (more = darker on the light map,
// lighter on the dark map)
const GREENS = ['#edf8e9', '#bae4b3', '#74c476', '#31a354', '#006d2c'];
const GREENS_DARK = ['#1e3523', '#2c5e36', '#3f8f4c', '#6cc072', '#b9e6b0'];
const GREYS = ['#f2f2f2', '#c8c8c8', '#969696', '#636363', '#252525'];
const GREYS_DARK = ['#34373c', '#55595f', '#808489', '#b0b3b7', '#e6e7e9'];
// Chart colors are defined in style.css, for both color schemes
const DAY = 'var(--c-day)', NIGHT = 'var(--c-night)', ALL = 'var(--c-all)';

const setDark = on => { document.documentElement.dataset.theme = on ? 'dark' : 'light'; };

// Daily highs from this up are rare, so estimates there are marked as uncertain (display only)
const FEW_DAYS_FROM = 95, FEW_DAYS_LABEL = 'few days; wide uncertainty';

const FILES = {
  effects: 'effects_per5F.csv', curve: 'curve.csv', timing: 'timing.csv', extremes: 'summer_extremes.csv',
  dayNight: 'summer_day_night.csv', attributable: 'attributable.csv', poverty: 'by_poverty_fifth.csv',
  comparisons: 'comparisons.csv', islands: 'heat_island_tests.csv', zones: 'zone_profile.csv', lags: 'lags.csv',
  thermo: 'thermometer_tract_temps.csv', povertyFifth: 'tract_poverty_fifth.csv', places: 'tract_neighborhood.csv',
  landcover: 'zone_landcover.csv', tractLand: 'tract_landcover.csv',
  extra: 'extra_by_poverty_fifth.csv', extraDiff: 'extra_q5_minus_q1.csv', povTests: 'poverty_fifth_tests.csv',
  per10C: 'comparison_per_10C.csv', canopy: 'canopy_effect.csv', covid: 'covid_sensitivity.csv', cooling: 'cooling_access.csv',
  threshold: 'threshold_days.csv'
};
// Columns that identify a row, in the order used by data-n in the HTML
const KEYS = {
  effects: ['check', 'outcome'], timing: ['subset', 'outcome'], extremes: ['exposure', 'outcome'],
  dayNight: ['group', 'exposure', 'outcome'], attributable: ['outcome', 'part'],
  comparisons: ['comparison', 'exposure', 'outcome'], islands: ['comparison', 'exposure', 'outcome'],
  zones: ['measure'], landcover: ['heat_zone']
};
const TEXT = new Set(['check', 'outcome', 'subset', 'exposure', 'group', 'part', 'p', 'poverty_quintile', 'source', 'comparison', 'measure', 'band', 'GEOID', 'neighborhood', 'heat_zone', 'model', 'per_5F', 'per_10C_18F', 'analysis', 'window', 'window_key', 'scale', 'space', 'by', 'label', 'clear']);
const D = {};

/* ---------- Formatting ---------- */

const change = rr => (rr - 1) * 100;
const signed = v => {
  const s = Math.abs(v).toFixed(1);
  return (s === '0.0' ? '' : v < 0 ? '−' : '+') + s;
};
// A CI bound or other value with no plus sign: a true minus sign for negatives only ("−0.2", "5.0")
const bound = (v, d = 1) => {
  const s = Math.abs(v).toFixed(d);
  return (v < 0 && Number(s) !== 0 ? '−' : '') + s;
};
// p-values to 2 significant figures ("p = 0.023", "p = 0.50"), and "p < 0.001" below that; never "p = 0.000"
const pNum = p => Number(p) < 0.001 ? '< 0.001' : Number(p).toPrecision(2);
const pText = p => p == null || p === '' ? '' : 'p ' + (Number(p) < 0.001 ? pNum(p) : '= ' + pNum(p));
const int = v => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US');

// One common shape for every estimate: { v, lo, hi } in percent, plus p and an optional note
// A missing row or an NA gives undefined, which the charts show as "no estimate"
const has = v => Number.isFinite(v);
const fromRR = (r, note) => !r || !has(r.rr) ? undefined : { v: change(r.rr), lo: change(r.lo), hi: change(r.hi), p: r.p, note };
const fromAF = r => !r || !has(r.af) ? undefined : { v: r.af, lo: r.af_lo, hi: r.af_hi, share: true, note: `${int(r.an)} incidents (${int(r.an_lo)} to ${int(r.an_hi)}) of ${int(r.total_incidents)}` };
// An attributable share (share: true) is not a change, so it has no plus sign
const est = e => (e.share ? bound(e.v) : signed(e.v)) + '%';
// Ratio of two effects, from the tests in comparisons.csv and heat_island_tests.csv
const ratioCI = r => `${r.lo.toFixed(3)} to ${r.hi.toFixed(3)}`;
const ratioText = r => `${r.ratio.toFixed(3)} (95% CI ${ratioCI(r)}), ${pText(r.p)}`;
const ci = e => `${bound(e.lo)} to ${bound(e.hi)}`;

// Small CSV reader (handles quoted fields), so pages without charts need no library
function parseCSV(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell);
  const [head, ...body] = rows.filter(r => r.length);
  return body.map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

async function loadData(names) {
  await Promise.all(names.map(async k => {
    const res = await fetch('data/' + FILES[k]);
    if (!res.ok) throw new Error(FILES[k] + ': ' + res.status);
    D[k] = parseCSV(await res.text());
    for (const r of D[k]) for (const c in r) if (!TEXT.has(c)) r[c] = Number(r[c]);
  }));
}

const find = (file, ...ids) => D[file].find(r => KEYS[file].every((k, i) => r[k] === ids[i]));

// How many of these estimates have a 95% CI that includes no change (lo ≤ 1 ≤ hi), as a word: "none" if none,
// "all" if all, "most" if more than half, otherwise "some". Counted only, nothing recomputed. Used by Home and the
// Full report for "…and most of their intervals include no change", so the two always agree.
function noChangeWord(file, check, outcomes) {
  const rows = outcomes.map(o => {
    const r = find(file, check, o);
    if (!r) throw new Error(`No data for ${file}|${check}|${o}`);
    return r;
  });
  const k = rows.filter(r => r.lo <= 1 && r.hi >= 1).length;
  return k === 0 ? 'none' : k === rows.length ? 'all' : k > rows.length / 2 ? 'most' : 'some';
}

// Fills every element with a data-n attribute, e.g. data-n="timing|Night (18-05)|Robbery"
function fillText() {
  document.querySelectorAll('[data-n]').forEach(n => {
    const [file, ...ids] = n.dataset.n.split('|');
    if (file === 'zones') {   // zones|measure|zone column, as a whole percentage
      n.textContent = find(file, ids[0])[ids[1]].toFixed(0) + '%';
      return;
    }
    // Extra incidents per 10,000 residents per 100 days 5 °F warmer, to 2 decimals:
    // extra|outcome|poverty fifth|column and extraDiff|outcome|column (diff, lo, hi)
    if (file === 'extra' || file === 'extraDiff') {
      const r = D[file].find(r => r.outcome === ids[0] && (file === 'extraDiff' || r.poverty_fifth === Number(ids[1])));
      if (!r) throw new Error('No data for ' + n.dataset.n);
      n.textContent = bound(r[ids.at(-1)], 2);
      return;
    }
    // Per 10 °C (18 °F), exported as text such as "+16.6% (+11.6 to +21.9)": shown as "+16.6% (95% CI 11.6 to 21.9)"
    if (file === 'per10C') {
      const r = D[file].find(r => r.check === ids[0] && r.outcome === ids[1]);
      if (!r) throw new Error('No data for ' + n.dataset.n);
      n.textContent = r.per_10C_18F.replace('(', '(95% CI ').replace(/(\(95% CI |to )\+/g, '$1').replace(/-(?=\d)/g, '−');
      return;
    }
    // Canopy: canopy|outcome|model|column (ratio, lo, hi), to 3 decimals
    if (file === 'canopy') {
      const r = D[file].find(r => r.outcome === ids[0] && r.model === ids[1]);
      if (!r) throw new Error('No data for ' + n.dataset.n);
      n.textContent = r[ids[2]].toFixed(3);
      if (ids[2] === 'ratio' && r.p != null) n.title = pText(r.p);   // p-value as a tooltip on the estimate
      return;
    }
    // COVID-19 sensitivity: covid|analysis|outcome|window_key|column (estimate, lo, hi), a ratio to 3 decimals
    if (file === 'covid') {
      const r = D[file].find(r => r.analysis === ids[0] && r.outcome === ids[1] && r.window_key === ids[2]);
      if (!r) throw new Error('No data for ' + n.dataset.n);
      n.textContent = ids[3] === 'p' ? pText(r.p) : bound(r[ids[3]], 3);   // p as "p = 0.049"
      if (ids[3] === 'estimate' && r.p != null) n.title = pText(r.p);   // p-value as a tooltip on the estimate
      return;
    }
    if (file === 'landcover') {   // landcover|column|heat zone, as a whole percentage (e.g. % tree canopy)
      n.textContent = find(file, ids[1])[ids[0]].toFixed(0) + '%';
      return;
    }
    // "all", "most", "some" or "none": effects|check|outcome;outcome;…|noChange (noChangeWord below)
    if (ids.at(-1) === 'noChange') {
      n.textContent = noChangeWord(file, ids[0], ids[1].split(';'));
      return;
    }
    // "1 in N": attributable|outcome|part|oneIn, N = 100 / the attributable share (%), rounded to a whole number
    if (ids.at(-1) === 'oneIn') {
      const r = find(file, ...ids.slice(0, -1));
      if (!r || !(r.af > 0)) throw new Error('No data for ' + n.dataset.n);
      n.textContent = String(Math.round(100 / r.af));
      return;
    }
    const asCount = ids.at(-1) === 'count';
    const r = find(file, ...ids);
    if (!r) throw new Error('No data for ' + n.dataset.n);
    const part = n.dataset.part;   // est, ci or p: one piece of the estimate, for the cards
    if (part) {
      if ('ratio' in r) {   // ratio tests: the ratio itself, or its CI and p
        n.textContent = part === 'est' ? r.ratio.toFixed(3) : part === 'ci' ? `95% CI ${ratioCI(r)}, ${pText(r.p)}` : pText(r.p);
        return;
      }
      const e = file === 'attributable' ? { v: r.af, lo: r.af_lo, hi: r.af_hi } : fromRR(r);
      const pct = v => file === 'attributable' ? v.toFixed(1) : signed(v);
      if (part === 'pct') { n.textContent = bound(e.v) + '%'; return; }   // no sign, for "4.4% more"
      n.textContent = part === 'est' ? pct(e.v) + '%' : part === 'ci' ? `95% CI ${bound(e.lo)} to ${bound(e.hi)}` + (r.p != null ? `, ${pText(r.p)}` : '') : pText(r.p);
      return;
    }
    if (asCount) n.textContent = `about ${int(r.an)} incidents (95% CI ${int(r.an_lo)} to ${int(r.an_hi)}) out of ${int(r.total_incidents)}`;
    else if ('ratio' in r) n.textContent = ratioText(r);
    else if (file === 'attributable') n.textContent = `or ${r.af.toFixed(1)}% (95% CI ${bound(r.af_lo)} to ${bound(r.af_hi)})`;
    else n.textContent = `${est(fromRR(r))} (95% CI ${ci(fromRR(r))})`;
  });
}

/* ---------- Cooling spaces (cooling_access.csv and the three location files) ---------- */

// Locations, as exported: the 2026 cooling centers (name, opens, closes), BCYF community centers (name, street, neighborhood) and
// Boston Public Library branches (name, street, closes: a typical weekday closing hour)
const GEO = { centers: 'cooling_centers_2026.geojson', bcyf: 'bcyf_centers.geojson', libraries: 'bpl_libraries.geojson' };
async function loadGeo(names) {
  await Promise.all(names.map(async k => {
    const res = await fetch('data/' + GEO[k]);
    if (!res.ok) throw new Error(GEO[k] + ': ' + res.status);
    D[k] = (await res.json()).features;
  }));
}
// An hour as exported (17 → "5 p.m.", 9.5 → "9:30 a.m."); a range uses an en dash: "9 a.m.–5 p.m."
const clock = h => {
  const whole = Math.floor(h), min = Math.round((h - whole) * 60);
  return (whole % 12 || 12) + (min ? ':' + String(min).padStart(2, '0') : '') + (whole < 12 ? '\u00a0a.m.' : '\u00a0p.m.');   // no line break inside "5 p.m."
};
// The main distance in cooling_access.csv: the shorter of the two exported (800 m); the other (1,200 m) is a check
const coolWithin = () => Math.min(...D.cooling.map(r => r.within_m));

/* Fills every element with a data-c attribute:
   data-c="share|heat_zone|5|BCYF center or library": share of residents within the main distance, by heat zone or poverty
     fifth (pov_q), as a whole percentage
   data-c="within": that distance in meters; data-c="centers": how many 2026 cooling centers; data-c="latest": the latest
   closing time of any of them
   data-c="threshold|Robbery|90|est" (or lo, hi): very hot (90 °F) and warm (80 °F) days vs other summer days, from
     threshold_days.csv: the change as "+29.9%" (its p-value in a tooltip), or a CI bound as "8.2" */
async function fillCooling() {
  try {
    const kinds = new Set([...document.querySelectorAll('[data-c]')].map(n => n.dataset.c.split('|')[0]));
    const cool = [...kinds].some(k => k !== 'threshold');
    await Promise.all([cool && loadData(['cooling']), cool && loadGeo(['centers']), kinds.has('threshold') && loadData(['threshold'])]);
    const within = cool ? coolWithin() : null;
    document.querySelectorAll('[data-c]').forEach(n => {
      const [kind, by, group, space] = n.dataset.c.split('|');
      if (kind === 'threshold') {
        const r = D.threshold.find(r => r.label === by && r.threshold_f === Number(group));
        if (!r) throw new Error('No data for ' + n.dataset.c);
        const e = fromRR(r);
        if (space === 'est') { n.textContent = est(e); n.title = pText(r.p); } else n.textContent = bound(e[space]);
      } else if (kind === 'within') n.textContent = int(within);
      else if (kind === 'centers') n.textContent = String(D.centers.length);
      else if (kind === 'latest') n.textContent = clock(Math.max(...D.centers.map(f => f.properties.closes)));
      else {
        const r = D.cooling.find(r => r.by === by && String(r.group) === group && r.space === space && r.within_m === within);
        if (!r) throw new Error('No data for ' + n.dataset.c);
        n.textContent = Math.round(r.share * 100) + '%';
      }
    });
  } catch (e) {
    console.error(e);
    document.querySelectorAll('[data-c]').forEach(n => { if (!n.textContent) n.textContent = '(not available)'; });
  }
}
// Pages with cooling numbers fill them on their own (data.js loads with defer, so this runs before DOMContentLoaded)
document.addEventListener('DOMContentLoaded', () => { if (document.querySelector('[data-c]')) fillCooling(); });
