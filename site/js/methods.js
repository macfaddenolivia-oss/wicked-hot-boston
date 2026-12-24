/* Methods (methods.html): the table in "Leaving out the COVID-19 pandemic" (#h-covid), built from data/covid_sensitivity.csv.
   Nothing is recomputed: per +5 °F changes are shown as percentages, (RR − 1) × 100; ratio tests as ratios; the extra-incident
   difference as exported. Each cell: estimate (95% CI) and p. A CI that includes no change (1 for ratios, 0 for the difference)
   is marked "no clear change" or "no clear difference". */
'use strict';
// [data-n] numbers on Methods (the "How the comparison works" box): filled from data/ by fillText() in js/data.js
(async () => {
  if (!document.querySelector('[data-n]')) return;
  try { await loadData(['effects']); fillText(); } catch (e) { console.error(e); }
})();
(async () => {
  const box = document.getElementById('covid-table');
  if (!box) return;
  // Column order and headings, by window_key in the file
  const WINDOWS = [['main', 'All days'], ['excl_2020', 'Without 2020'], ['excl_pandemic', 'Without the pandemic period']];
  // Row-group headings, by the file's analysis label (the label itself is shown if it is not listed here)
  const LABELS = {
    'Change per +5 °F, all year': 'Change per +5 °F, all year',
    'Night ÷ daytime, per +5 °F, all year': 'Ratio, night ÷ daytime, per +5 °F, all year',
    'Hot nights (May–Sep): night ÷ daytime': 'Hot nights (low of 70 °F or more), May–September: ratio, night ÷ daytime',
    'Extra aggravated assaults, Q5 − Q1': 'Extra aggravated assaults per 10,000 residents per 100 days 5 °F warmer, highest minus lowest poverty fifth'
  };
  const cell = r => {
    if (!r) return '<td>No estimate</td>';
    const pctScale = r.scale === 'ratio' && !r.analysis.includes('÷');
    const diff = r.scale === 'difference';
    const f = pctScale ? v => bound(change(v)) : v => bound(v, diff ? 2 : 3);
    const est = pctScale ? signed(change(r.estimate)) + '%' : f(r.estimate);
    const nul = diff ? 0 : 1;
    const unclear = r.lo <= nul && r.hi >= nul;
    return `<td>${est} (${f(r.lo)} to ${f(r.hi)})<br><span class="p">${pText(r.p)}${unclear ? (pctScale ? ', no clear change' : ', no clear difference') : ''}</span></td>`;
  };
  try {
    await loadData(['covid']);
    const groups = [...new Set(D.covid.map(r => r.analysis))];
    const body = groups.map(a => {
      const outcomes = [...new Set(D.covid.filter(r => r.analysis === a).map(r => r.outcome))];
      return `<tbody><tr class="grp"><th scope="colgroup" colspan="${WINDOWS.length + 1}">${LABELS[a] || a}</th></tr>` +
        outcomes.map(o => `<tr><th scope="row">${o}</th>${WINDOWS.map(([k]) => cell(D.covid.find(r => r.analysis === a && r.outcome === o && r.window_key === k))).join('')}</tr>`).join('') +
        '</tbody>';
    }).join('');
    box.innerHTML = `<div class="table-scroll" tabindex="0" role="region" aria-label="COVID-19 sensitivity results"><table class="covid-table">
      <caption>Main results with all days, without 2020, and without the pandemic period. Each cell: estimate (95% CI) and p-value.</caption>
      <thead><tr><th scope="col">Result</th>${WINDOWS.map(([, h]) => `<th scope="col">${h}</th>`).join('')}</tr></thead>${body}</table></div>`;
  } catch (e) {
    console.error(e);
    box.textContent = 'The table could not be loaded. The results are in covid_sensitivity.csv (see Download the data).';
  }
})();
