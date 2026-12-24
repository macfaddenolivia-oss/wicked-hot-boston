/* Full report (report.html): fills in every result number from data/, and runs the Day / Night switch.
   Numbers in [data-n] use fillText() in js/data.js, as on the other pages. Numbers in [data-r] are written in the report's
   own style: in running text "4.4% (95% CI 3.1 to 5.6)" (no plus sign, as the sentence says "more"), in the 3.1 table
   "+4.4% (3.1 to 5.6)" (its header says 95% CI); p-values to 2 significant figures (pNum in js/data.js). Nothing is recomputed: the only
   arithmetic is showing a relative risk as a percentage change, (RR − 1) × 100. A title attribute gives the p-value
   where the file has one.
     pct|effects|check|outcome               percentage change per +5 °F with its 95% CI
     pct|dayNight|group|exposure|outcome     the same, from summer_day_night.csv
     p|effects|check|outcome                 the p-value alone (table column)
     ratio|comparisons|comparison|exposure|outcome   ratio test: "1.307, 95% CI 1.038 to 1.647"
     per10|check|outcome                     per 10 °C (18 °F), from the text in comparison_per_10C.csv
     count|landcover|heat zone|column        a whole number with thousands separators (empty zone = all tracts)
     value|povTests|outcome|column           the value as exported
     times|extraDiff|outcome|baseline_ratio  a whole-number ratio as a word ("three")
   It also checks the typed sentence in 3.3 against zone_profile.csv and logs a warning if it stops being true. */
'use strict';
(() => {
  const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const minus = s => s.replace(/-(?=\d)/g, '−');
  const pc = v => { const s = Math.abs(v).toFixed(1); return (v < 0 && s !== '0.0' ? '−' : '') + s + '%'; };
  const need = (r, spec) => { if (!r) throw new Error('No data for ' + spec); return r; };

  function fill(n) {
    const spec = n.dataset.r, [kind, ...rest] = spec.split('|');
    let text, p;
    if (kind === 'pct' || kind === 'p') {
      const [file, ...ids] = rest, r = need(find(file, ...ids), spec);
      if (kind === 'p') { n.textContent = pNum(r.p); return; }   // as pText(), without "p ="
      const e = fromRR(r);
      text = n.closest('td') ? `${signed(e.v)}% (${bound(e.lo)} to ${bound(e.hi)})` : `${pc(e.v)} (95% CI ${bound(e.lo)} to ${bound(e.hi)})`; p = r.p;
    } else if (kind === 'ratio') {
      const [file, ...ids] = rest, r = need(find(file, ...ids), spec);
      text = `${r.ratio.toFixed(3)}, 95% CI ${ratioCI(r)}`; p = r.p;
    } else if (kind === 'per10') {
      const r = need(D.per10C.find(r => r.check === rest[0] && r.outcome === rest[1]), spec);
      const m = r.per_10C_18F.match(/^([+-]?[\d.]+)% \(([+-]?[\d.]+) to ([+-]?[\d.]+)\)$/);
      if (!m) throw new Error('Unexpected format in comparison_per_10C.csv: ' + r.per_10C_18F);
      const s = v => minus(v.replace(/^\+/, ''));
      text = `${m[1].startsWith('-') ? '' : '+'}${s(m[1])}% (95% CI ${s(m[2])} to ${s(m[3])})`;
    } else if (kind === 'count') {
      const [file, zone, col] = rest, r = need(find(file, zone), spec);
      text = int(r[col]);
    } else if (kind === 'value' || kind === 'times') {
      const [file, outcome, col] = rest, r = need(D[file].find(r => r.outcome === outcome), spec);
      if (kind === 'value') text = /(^|_)p$/.test(col) ? pNum(r[col]) : String(r[col]);
      else {
        if (!Number.isInteger(r[col]) || !WORDS[r[col]]) throw new Error('Not a whole number from 0 to 10: ' + spec);
        text = WORDS[r[col]];
      }
    } else throw new Error('Unknown number type: ' + spec);
    n.textContent = text;
    if (p != null) n.title = pText(p);
  }

  async function numbers() {
    const nodes = [...document.querySelectorAll('[data-r]')];
    const names = new Set([...document.querySelectorAll('[data-n]')].map(n => n.dataset.n.split('|')[0]));
    nodes.forEach(n => {
      const [kind, file] = n.dataset.r.split('|');
      names.add(kind === 'per10' ? 'per10C' : file);
    });
    names.add('zones');   // for checkZones()
    try {
      await loadData([...names]);
      fillText();
      nodes.forEach(fill);
      checkZones();
      // p-values as tooltips for the [data-n] estimates whose file has one (canopy ratios, extra-incident difference)
      document.querySelectorAll('[data-n^="canopy|"][data-n$="|ratio"], [data-n^="extraDiff|"][data-n$="|diff"]').forEach(n => {
        const [file, outcome, model] = n.dataset.n.split('|');
        const r = D[file].find(r => r.outcome === outcome && (file === 'extraDiff' || r.model === model));
        if (r?.p != null) n.title = pText(r.p);
      });
    } catch (e) {
      console.error(e);
      document.getElementById('load-error').hidden = false;
      document.querySelectorAll('[data-n], [data-r]').forEach(n => { if (!n.textContent) n.textContent = '(not available)'; });
    }
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }

  // 3.3 says, in typed text: "Renting, living alone and having no car are most common in the hottest zone".
  // Warn (console only) if zone 5 no longer has the highest share of any of these in zone_profile.csv.
  function checkZones() {
    const zones = ['zone_1', 'zone_2', 'zone_3', 'zone_4', 'zone_5'];
    for (const [m, words] of [['pct_renters', 'renting'], ['pct_living_alone', 'living alone'], ['pct_no_vehicle', 'no car']]) {
      const r = find('zones', m);
      if (!r) { console.warn(`Full report, 3.3: ${m} is missing from zone_profile.csv`); continue; }
      const top = Math.max(...zones.map(z => r[z]));
      if (!(r.zone_5 >= top)) console.warn(`Full report, 3.3: "${words}" is no longer most common in the hottest zone (zone_profile.csv, ${m}). Update the sentence.`);
    }
  }

  // Day / Night: the page colours, through the moon or sun arc of js/night.js. Always starts in day colours;
  // not kept in the address, and never animated on load.
  function modeSwitch() {
    const buttons = document.querySelectorAll('#mode button'), said = document.getElementById('mode-status');
    const isDark = () => document.documentElement.dataset.theme === 'dark';
    buttons.forEach(b => b.addEventListener('click', () => {
      const dark = b.dataset.mode === 'dark';
      if (window.nightBusy?.() || dark === isDark()) return;
      buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
      const apply = () => { setDark(dark); said.textContent = dark ? 'Night colors.' : 'Day colors.'; };
      if (window.nightShift) window.nightShift(dark, apply); else apply();
    }));
  }

  modeSwitch();
  numbers();
})();
