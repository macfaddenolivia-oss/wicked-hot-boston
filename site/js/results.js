/* Charts by incident type (heat-and-violence.html). Loading and number formats are in data.js.
   Main takeaways (js/findings.js) and the story (js/story.js) also load this file to reuse some of its charts. */
'use strict';

const C = { teal: ALL, orange: DAY, blue: NIGHT, violet: 'var(--c-violet)' };
const OUTCOMES = ['Aggravated assault', 'Simple assault', 'Robbery', 'Disorder', 'Vandalism', 'Threats', 'All gunfire', 'Shooting victims'];
// The gunfire outcomes (06l) are missing from some files; their charts say so instead of hiding the row
const GUNFIRE = ['All gunfire', 'Shooting victims'];
const slug = o => o.toLowerCase().replace(/ /g, '-');
// The incident-type buttons on Charts by incident type, in labelled groups (every outcome appears once; names as in OUTCOMES)
const TYPE_GROUPS = [
  ['Violence', ['Aggravated assault', 'Simple assault', 'Robbery', 'Threats']],
  ['Gunfire', ['All gunfire', 'Shooting victims']],
  ['Other', ['Disorder', 'Vandalism']]
];
// The page-wide choices. type and view are kept in the URL (?type=shooting-victims&view=night).
const state = { type: OUTCOMES[0], view: 'all', timing: 'hours', extreme: 'hot_day', pov: 'Daily max, all year' };
const night = () => state.view === 'night';
const NO_EST = 'No estimate';
const noEst = o => GUNFIRE.includes(o) ? 'Not available for gunfire' : NO_EST;
const noChart = o => GUNFIRE.includes(o) ? 'Not available for gunfire.' : `${NO_EST} for ${o.toLowerCase()} in the data for this chart.`;
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
/* ---------- Shared chart parts ---------- */

// Tick labels for percentage changes; zero is labeled "No change" on every chart, as on Home
const pctTick = t => t === 0 ? 'No change' : (t > 0 ? '+' : '−') + Math.abs(t) + '%';

const SHAPES = [d3.symbolCircle, d3.symbolSquare, d3.symbolDiamond];
const symbol = i => d3.symbol(SHAPES[i], i === 0 ? 80 : 72)();
const symbolBig = i => d3.symbol(SHAPES[i], i === 0 ? 150 : 135)();   // the chosen incident type
// Which colour a mark is drawn in, for its 3:1 opacity floor in style.css (.plot .mk.c-…)
const COLOUR_KEY = { [ALL]: 'teal', [DAY]: 'orange', [NIGHT]: 'blue', 'var(--c-violet)': 'violet', 'var(--mid)': 'mid' };

function legend(series) {
  const ul = el('ul', null, 'key');
  series.forEach(s => {
    const li = el('li');
    const svg = d3.select(li).append('svg').attr('width', 24).attr('height', 14).attr('aria-hidden', 'true');
    svg.append('line').attr('x1', 0).attr('x2', 24).attr('y1', 7).attr('y2', 7).attr('stroke', s.colour).attr('stroke-width', 2);
    svg.append('path').attr('d', symbol(s.shape)).attr('transform', 'translate(12,7)').attr('fill', s.colour);
    li.append(el('span', s.label));
    ul.append(li);
  });
  return ul;
}

function tooltip(plot) {
  const tip = el('div', null, 'chart-tip');
  tip.hidden = true;
  plot.append(tip);
  return {
    hide() { tip.hidden = true; },
    show(title, items, x, y, foot) {
      tip.replaceChildren(el('b', title), ...items.map(({ e, colour, label }) => {
        const row = el('div'), key = el('i'), body = el('section');
        key.style.color = colour;
        body.append(el('strong', est(e)), el('span', ` (95% CI ${ci(e)})`), el('br'),
          el('span', [label, pText(e.p), e.note].filter(Boolean).join(' · ')));
        row.append(key, body);
        return row;
      }));
      if (foot) tip.append(el('p', foot));
      tip.hidden = false;
      const w = plot.clientWidth;
      tip.style.left = Math.max(0, Math.min(x + 14, w - tip.offsetWidth)) + 'px';
      tip.style.top = y + 'px';
    }
  };
}

function table(caption, head, rows) {
  const details = el('details'), wrap = el('div', null, 'table-scroll'), t = el('table'), tr = el('tr'), body = el('tbody');
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', caption);
  head.forEach(h => { const th = el('th', h); th.scope = 'col'; tr.append(th); });
  rows.forEach(r => { const x = el('tr'); r.forEach(c => x.append(el('td', c))); body.append(x); });
  const thead = el('thead');
  thead.append(tr);
  t.append(el('caption', caption), thead, body);
  wrap.append(t);
  details.append(el('summary', 'View as a table'), wrap);
  return details;
}

// Redraws only what sits in the figure, and keeps an open table open.
function fill(fig, caption, parts) {
  const open = fig.querySelector('details')?.open;
  fig.replaceChildren(el('figcaption', caption), ...parts);
  if (open) fig.querySelector('details').open = true;
}

function onResize(plot, draw) {
  let last = plot.clientWidth;
  if (last) draw(last);   // draw at once, so the page keeps its height when the charts change
  new ResizeObserver(() => {
    const w = plot.clientWidth;
    if (w && w !== last) { last = w; draw(w); }
  }).observe(plot);
}

// Phones: keeps a chart label inside the chart. One that would run past the right (or left) edge is anchored to that edge instead.
function keepIn(sel, width) {
  if (width >= NARROW) return;
  sel.each(function () {
    const b = this.getBBox();
    if (b.x + b.width > width) d3.select(this).attr('x', width - 1).attr('text-anchor', 'end');
    else if (b.x < 0) d3.select(this).attr('x', 0).attr('text-anchor', 'start');
  });
}
const NARROW = 520;
// Fewer axis labels where they would touch (phones); never fewer than two, and zero always keeps its label
function thin(ticks, x, width) {
  if (width >= NARROW || ticks.length < 3 || x(ticks[1]) - x(ticks[0]) >= 56) return ticks;
  const step = ticks[1] - ticks[0], fewer = ticks.filter(t => Math.round(t / step) % 2 === 0);
  return fewer.length > 1 ? fewer : ticks;
}

function keyboard(svg, move, hide) {
  svg.attr('tabindex', 0).on('keydown', ev => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
    if (step) { ev.preventDefault(); move(step); }
    if (ev.key === 'Escape') hide();
  }).on('blur', hide);
}

/* ---------- Estimates with confidence intervals ---------- */

// rows: [{ name, items: [estimate per series], test }]; extent: values the axis must cover
// test: optional ratio of two series; testLabel says which
// chosen: name of the row to highlight. A series with dim: true is drawn fainter (night view).
// valueHead: the table's heading for the estimates (default 'Change')
function dotPlot(fig, { caption, series, rows, extent, axis, rowHead, extra, testLabel, noP, chosen, valueHead = 'Change' }) {
  if (!rows.length) { fill(fig, caption, [el('p', noChart(state.type), 'none')]); return; }
  const none = r => r.missing || NO_EST;
  const plot = el('div', null, 'plot'), live = el('p', null, 'sr');
  live.setAttribute('aria-live', 'polite');
  const gaps = r => r.items.map((e, i) => e ? '' : [series.length > 1 && series[i].label, none(r)].filter(Boolean).join(': ')).filter(Boolean).join('; ');
  const foot = r => gaps(r) || r.test ? [gaps(r), r.test && ratioFoot(r)].filter(Boolean).join('. ') : '';
  const ratioFoot = r => r.test ? `${testLabel}: ${ratioText(r.test)}` : '';
  const items = r => r.items.map((e, i) => e && { e, colour: series[i].colour, label: series.length > 1 ? series[i].label : '' }).filter(Boolean);

  const parts = series.length > 1 ? [legend(series)] : [];
  const anyGray = rows.some(r => r.items.some(e => e && !clear(e)));
  parts.push(plot, ...(anyGray ? [el('p', 'Gray marks: no clear change (the 95% CI includes zero).', 'note')] : []), live, table(caption, [rowHead, 'Group', valueHead, '95% CI', 'p-value', ...(extra ? [extra] : [])]
    .filter(h => !(h === 'p-value' && (extra || noP))),
    rows.flatMap(r => [...r.items.map((e, i) => !e ? [r.name, series[i].label, none(r), ''] : [r.name, series[i].label, est(e), ci(e), ...(extra ? [e.note] : noP ? [] : [pText(e.p).replace('p = ', '').replace('p ', '')])]),
      r.test && [r.name, testLabel, r.test.ratio.toFixed(3), ratioCI(r.test), pText(r.test.p).replace('p = ', '').replace('p ', '')]].filter(Boolean))));
  fill(fig, caption, parts);

  onResize(plot, width => {
    plot.replaceChildren();
    // Ratio tests sit in a column on wide screens and under each row on narrow ones
    const tests = !!testLabel, wide = width >= 760;
    const under = tests && !wide ? 22 : 0;
    const markH = Math.max(34, 14 + series.length * 14), rowH = markH + under;
    const m = { top: tests ? 28 : 8, right: tests && wide ? 262 : 12, bottom: 48, left: 132 };
    const h = m.top + rows.length * rowH + m.bottom;
    const x = d3.scaleLinear(d3.extent([0, ...extent]), [m.left + 8, width - m.right - 8]);
    // Leave room for the labels on narrow screens; zero always keeps its label
    let ticks = x.ticks(7);
    while (ticks.length > 3 && x(ticks[1]) - x(ticks[0]) < 60) { const step = ticks[1] - ticks[0]; ticks = ticks.filter(t => Math.round(t / step) % 2 === 0); }
    ticks = thin(ticks, x, width);
    const svg = d3.select(plot).append('svg').attr('viewBox', `0 0 ${width} ${h}`).attr('height', h)
      .attr('role', 'img').attr('aria-label', caption + (anyGray ? '. Gray marks: the interval includes no change' : '') + '. Use the up and down arrow keys to read each row, or open the table below.');
    const bottom = h - m.bottom;

    const bands = svg.append('g').selectAll('rect').data(rows).join('rect').attr('class', r => r.name === chosen ? 'band sel' : 'band')
      .attr('x', 0).attr('width', width).attr('y', (r, i) => m.top + i * rowH).attr('height', rowH);
    const grid = svg.append('g').attr('class', 'grid').style('pointer-events', 'none').selectAll('g')
      .data(ticks).join('g').attr('transform', t => `translate(${x(t)},0)`);
    grid.append('line').attr('y1', m.top).attr('y2', bottom);
    grid.append('text').attr('y', bottom + 18).attr('text-anchor', 'middle').text(valueHead === 'Change' ? pctTick : t => bound(t, 0) + '%');   // a share axis has no signs
    svg.append('line').attr('class', 'zero').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.top).attr('y2', bottom);
    svg.append('text').attr('x', (m.left + width - m.right) / 2).attr('y', h - 8).attr('text-anchor', 'middle').text(axis).call(keepIn, width);

    const g = svg.append('g').style('pointer-events', 'none').selectAll('g').data(rows).join('g').attr('class', r => r.name === chosen ? 'row-sel' : null)
      .attr('transform', (r, i) => `translate(0,${m.top + i * rowH + markH / 2})`);
    g.append('text').attr('class', r => r.name === chosen ? 'name chosen' : 'name').attr('dy', '.35em').text(r => r.name);
    g.filter(r => r.items.every(e => !e)).append('text').attr('x', x(0) + 8).attr('dy', '.35em').text(none).call(keepIn, width);
    // Fainter marks (types not chosen; the dimmed series in the night view) never go below 3:1 against the panel: style.css
    // gives each colour its own floor (.plot .mk). Estimates whose 95% CI includes no change are gray; the chosen type is
    // shown by a thicker line and a larger, outlined symbol rather than by colour.
    const strength = (r, s) => Math.max(.5, (chosen && r.name !== chosen ? .7 : 1) * (s.dim ? .6 : 1));
    const markColour = (r, s, i) => clear(r.items[i]) ? s.colour : 'var(--mid)';
    series.forEach((s, i) => {
      const has = g.filter(r => r.items[i]);
      const sel = r => !!chosen && r.name === chosen;
      const mark = has.append('g').attr('class', r => `mk c-${COLOUR_KEY[markColour(r, s, i)] || 'mid'}${sel(r) ? ' mk-sel' : ''}`)
        .style('--o', r => strength(r, s)).attr('transform', `translate(0,${(i - (series.length - 1) / 2) * 13})`);
      mark.append('line').attr('x1', r => x(r.items[i].lo)).attr('x2', r => x(r.items[i].hi)).attr('stroke', r => markColour(r, s, i)).attr('stroke-width', r => sel(r) ? 3 : 2);
      mark.append('path').attr('d', r => sel(r) ? symbolBig(s.shape) : symbol(s.shape)).attr('transform', r => `translate(${x(r.items[i].v)},0)`)
        .attr('fill', r => markColour(r, s, i)).attr('stroke', r => sel(r) ? 'var(--ink)' : 'var(--panel)').attr('stroke-width', r => sel(r) ? 1.5 : 1);
    });

    if (tests) {
      const tx = wide ? width - m.right + 14 : 0;
      svg.append('text').attr('class', 'name').attr('x', tx).attr('y', 14).attr('font-weight', 600).text(testLabel + (wide ? ' (95% CI)' : ', under each row'));
      g.filter(r => r.test).append('text').attr('x', tx).attr('y', wide ? 0 : markH / 2 + 8).attr('dy', '.35em')
        .text(r => `${r.test.ratio.toFixed(3)} (${ratioCI(r.test)}), ${pText(r.test.p)}`);
    }

    const tip = tooltip(plot);
    let at = -1;
    const hide = () => { at = -1; bands.classed('on', false); tip.hide(); };
    const focus = (i, px) => {
      at = i;
      bands.classed('on', (r, j) => j === i);
      tip.show(rows[i].name, items(rows[i]), px, m.top + (i + 1) * rowH + 4, foot(rows[i]));
    };
    bands.on('pointermove pointerdown', (ev, r) => focus(rows.indexOf(r), d3.pointer(ev, svg.node())[0])).on('pointerleave', hide);
    keyboard(svg, step => {
      focus(Math.max(0, Math.min(rows.length - 1, at + step)), m.left);
      live.textContent = rows[at].name + ': ' + items(rows[at]).map(({ e, label }) =>
        [label, est(e), '95% CI ' + ci(e), pText(e.p), e.note].filter(Boolean).join(', ')).concat(foot(rows[at]) || []).join('; ');
    }, hide);
  });
}

/* ---------- Temperature curve ---------- */

const HOT_DAY = 90;   // the definition used in the analysis

function curvePlot(fig, outcome) {
  const data = D.curve.filter(r => r.outcome === outcome && has(r.rr)).map(r => ({ t: r.temp_f, ref: r.rr === 1 && r.lo === 1 && r.hi === 1, ...fromRR(r) }));
  const caption = `${outcome}: change compared with a 61 °F day, by daily high temperature`;
  if (!data.length) { fill(fig, caption, [el('p', noChart(outcome), 'none')]); return; }
  const plot = el('div', null, 'plot'), read = el('p', null, 'readout');
  read.setAttribute('aria-live', 'polite');
  fill(fig, caption, [read, plot, table(caption, ['Daily high', 'Change', '95% CI', 'Note'], data.map(d => [d.t + ' °F', est(d), ci(d), d.t >= FEW_DAYS_FROM ? FEW_DAYS_LABEL : ''])),
    el('p', 'Move along the curve, or use the arrow keys. The vertical scale changes between incident types. The curve data do not include p-values.', 'note')]);
  let at = data.findIndex(d => d.t === HOT_DAY);

  onResize(plot, width => {
    plot.replaceChildren();
    const two = width < 400;   // the "few days" label takes two lines on phones
    const h = 400, m = { top: two ? 62 : 46, right: 14, bottom: 48, left: 74 }, bottom = h - m.bottom;
    const x = d3.scaleLinear(d3.extent(data, d => d.t), [m.left, width - m.right]);
    const y = d3.scaleLinear([d3.min(data, d => d.lo), d3.max(data, d => d.hi)], [bottom, m.top]).nice();
    const svg = d3.select(plot).append('svg').attr('viewBox', `0 0 ${width} ${h}`).attr('height', h)
      .attr('role', 'img').attr('aria-label', caption + '. Days of 90 °F or more are shaded as hot days. From 95 °F the line is dashed and hatched: few days; wide uncertainty. Use the left and right arrow keys to read each temperature, or open the table below.');
    // hot-days shading; in dark mode style.css makes it a faint warm tint, so the curve and its band stay clear on top
    svg.append('rect').attr('class', 'hot-days').attr('x', x(HOT_DAY)).attr('width', x.range()[1] - x(HOT_DAY)).attr('y', m.top).attr('height', bottom - m.top).attr('fill', HEAT[1]).attr('fill-opacity', .35);
    svg.append('text').attr('x', width - m.right).attr('y', m.top - 9).attr('text-anchor', 'end').attr('class', 'name hot-label').text(width < 520 ? 'Hot days' : 'Hot days: 90 °F or more');
    const grid = svg.append('g').attr('class', 'grid').selectAll('g').data(y.ticks(6)).join('g').attr('transform', t => `translate(0,${y(t)})`);
    grid.append('line').attr('x1', m.left).attr('x2', width - m.right);
    grid.append('text').attr('x', m.left - 8).attr('dy', '.35em').attr('text-anchor', 'end').text(pctTick);
    svg.append('g').selectAll('text').data(x.ticks(width < 520 ? 5 : 9).filter((t, i) => width >= 300 || i % 2 === 0)).join('text')
      .attr('x', x).attr('y', bottom + 18).attr('text-anchor', 'middle').text(t => t + ' °F');
    svg.append('text').attr('x', (m.left + width - m.right) / 2).attr('y', h - 8).attr('text-anchor', 'middle').text('Daily high temperature');
    // From 95 °F there are few days: hatched band and lighter, dashed line. The values are unchanged.
    const sure = data.filter(d => d.t <= FEW_DAYS_FROM), few = data.filter(d => d.t >= FEW_DAYS_FROM);
    const area = d3.area(d => x(d.t), d => y(d.lo), d => y(d.hi)), line = d3.line(d => x(d.t), d => y(d.v));
    svg.append('defs').html('<pattern id="curve-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--panel)" fill-opacity=".6"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--mid)" stroke-width="1.6"/></pattern>');
    svg.append('path').attr('fill', ALL).attr('fill-opacity', .22).attr('d', area(sure));
    // The band's edges at 3:1 against the panel (a darker fill would hide the curve inside it): style.css .ci-edge
    for (const k of ['lo', 'hi']) svg.append('path').attr('class', 'ci-edge mk c-teal').attr('d', d3.line(d => x(d.t), d => y(d[k]))(sure));
    svg.append('path').attr('fill', 'url(#curve-hatch)').attr('d', area(few));
    const fewText = svg.append('text').attr('x', width - m.right).attr('y', 14).attr('text-anchor', 'end').attr('class', 'name');
    if (two) [`Hatched, ${FEW_DAYS_FROM} °F and above: `, FEW_DAYS_LABEL].forEach((t, i) => fewText.append('tspan').attr('x', width - m.right).attr('dy', i ? 16 : 0).text(t));
    else fewText.text(`Hatched, ${FEW_DAYS_FROM} °F and above: ${FEW_DAYS_LABEL}`);
    svg.append('line').attr('class', 'zero').attr('x1', m.left).attr('x2', width - m.right).attr('y1', y(0)).attr('y2', y(0));
    const ref = data.find(d => d.ref);
    if (ref) {
      svg.append('line').attr('x1', x(ref.t)).attr('x2', x(ref.t)).attr('y1', m.top).attr('y2', bottom).attr('stroke', 'var(--mid)').attr('stroke-dasharray', '3 4');
      svg.append('text').attr('x', x(ref.t)).attr('y', m.top - 9).attr('text-anchor', 'middle').attr('class', 'vs-label').text(`${width < 520 ? "vs" : "Compared with"} ${ref.t} °F`);
    }
    if (width < NARROW) {   // phones: the "vs 61 °F" label moves left if it would touch "Hot days"
      const hot = svg.select('.hot-label').node(), vs = svg.select('.vs-label').node();
      if (vs) { const over = vs.getBBox().x + vs.getBBox().width + 10 - hot.getBBox().x; if (over > 0) vs.setAttribute('x', x(ref.t) - over); }
    }
    svg.append('path').attr('fill', 'none').attr('stroke', ALL).attr('stroke-width', 2.5).attr('d', line(sure));
    svg.append('path').attr('class', 'mk c-teal').style('--o', .75).attr('fill', 'none').attr('stroke', ALL).attr('stroke-width', 2).attr('stroke-dasharray', '5 3').attr('d', line(few));

    const cross = svg.append('g');
    cross.append('line').attr('y1', m.top).attr('y2', bottom).attr('stroke', 'var(--ink)');
    const whisker = cross.append('line').attr('stroke', ALL).attr('stroke-width', 4);
    const dot = cross.append('circle').attr('r', 6).attr('fill', ALL).attr('stroke', 'var(--panel)').attr('stroke-width', 2);
    const focus = i => {
      at = i;
      const d = data[i];
      cross.attr('transform', `translate(${x(d.t)},0)`);
      whisker.attr('y1', y(d.lo)).attr('y2', y(d.hi));
      dot.attr('cy', y(d.v));
      read.replaceChildren(el('strong', `${d.t} °F day: ${d.ref ? 'comparison day' : est(d)}`), el('span', d.ref ? '' : ` (95% CI ${ci(d)})${d.t >= FEW_DAYS_FROM ? ', ' + FEW_DAYS_LABEL : ''}`));
    };
    svg.append('rect').attr('x', m.left).attr('y', m.top).attr('width', width - m.left - m.right).attr('height', bottom - m.top)
      .attr('fill', 'transparent')
      .on('pointermove pointerdown', ev => focus(d3.bisector(d => d.t).center(data, x.invert(d3.pointer(ev, svg.node())[0]))));
    keyboard(svg, step => focus(Math.max(0, Math.min(data.length - 1, at + step))), () => {});
    focus(at);
  });
}

/* ---------- Controls ---------- */

function controls(fig) {
  const box = el('div', null, 'chart-controls');
  fig.before(box);
  return box;
}

function radios(box, name, title, options, onChange) {
  const set = el('fieldset');
  set.append(el('legend', title));
  options.forEach(([value, label], i) => {
    const l = el('label'), input = el('input');
    Object.assign(input, { type: 'radio', name, value, checked: i === 0 });
    input.addEventListener('change', () => onChange(value));
    l.append(input, ' ' + label);
    set.append(l);
  });
  box.append(set);
}

const pick = (name, value) => { document.querySelector(`input[name="${name}"][value="${value}"]`).checked = true; };

/* ---------- The page ---------- */

const span = list => list.filter(Boolean).flatMap(e => [e.lo, e.hi]);
const $fig = id => document.getElementById('fig-' + id);
// In the night view, the night estimates stand out and the others are drawn fainter
const nightly = series => night() ? series.map(s => ({ ...s, dim: s.label !== 'Night' })) : series;
// Charts with no night-only version say so in the night view
const allHours = id => { if (night()) $fig(id).append(el('p', 'This chart covers all hours of the day. The data have no night-only version.', 'note')); };
const PER5 = 'Change in incidents per +5 °F';

// fig and chosen: Main takeaways draws the same chart in its own figure, with no type highlighted
function drawPer5(fig = $fig('per5'), chosen = state.type) {
  const series = [
    { key: 'Main (linear, lags 0–3)', label: 'All year', colour: C.teal, shape: 0 },
    { key: 'Warm season only (May–Sep)', label: 'May–September only', colour: C.violet, shape: 1 }
  ];
  dotPlot(fig, {
    chosen,
    caption: 'Change in reported incidents for each 5 °F rise in daily high temperature, with 95% confidence intervals',
    series, axis: PER5, rowHead: 'Incident type', extent: span(D.effects.map(r => fromRR(r))),
    rows: OUTCOMES.map(o => ({ name: o, missing: noEst(o), items: series.map(s => fromRR(find('effects', s.key, o))) }))
  });
  if (fig === $fig('per5')) allHours('per5');
}

function drawTiming() {
  const v = state.timing;
  const views = {
    hours: [{ key: 'Daytime (06-17)', label: 'Daytime', colour: C.orange, shape: 0 }, { key: 'Night (18-05)', label: 'Night', colour: C.blue, shape: 1 }],
    days: [{ key: 'Weekdays', label: 'Weekdays', colour: C.teal, shape: 0 }, { key: 'Weekends', label: 'Weekends', colour: C.violet, shape: 1 }]
  };
  const test = { hours: ['Night (18-05) vs Daytime (06-17)', 'Ratio, night ÷ daytime'], days: ['Weekends vs Weekdays', 'Ratio, weekend ÷ weekday'] };
  const shown = D.timing.filter(r => Object.values(views).flat().some(s => s.key === r.subset));
  dotPlot($fig('timing'), {
    chosen: state.type,
    caption: `Change per +5 °F, ${v === 'hours' ? 'daytime and night' : 'weekdays and weekends'}, all year, with 95% confidence intervals`,
    series: v === 'hours' ? nightly(views.hours) : views.days, testLabel: test[v][1], axis: PER5, rowHead: 'Incident type', extent: span(shown.map(r => fromRR(r))),
    rows: OUTCOMES.map(o => ({ name: o, missing: noEst(o), items: views[v].map(s => fromRR(find('timing', s.key, o))),
      test: find('comparisons', test[v][0], 'per5F', o) }))
  });
}

const EXTREMES = {
  hot_day: 'Hot days (high of 90 °F or more)', heatwave: 'Heat waves (2 or more days of 90 °F in a row)',
  hot_night: 'Hot nights (low of 70 °F or more)', hot_day_and_night: 'Hot day and hot night together'
};

function drawExtremes() {
  const x = state.extreme;
  const all = { label: 'All hours', colour: C.teal, shape: 0 };
  const split = [{ key: 'Daytime (06-17)', label: 'Daytime', colour: C.orange, shape: 1 }, { key: 'Night (18-05)', label: 'Night', colour: C.blue, shape: 2 }];
  const both = D.dayNight.some(r => r.exposure === x), series = both ? nightly([all, ...split]) : [all];
  dotPlot($fig('extremes'), {
    chosen: state.type,
    caption: `${EXTREMES[x]}: change compared with other May–September days, with 95% confidence intervals`,
    series, extent: span([...D.extremes, ...D.dayNight].map(r => fromRR(r))), testLabel: both ? 'Ratio, night ÷ daytime' : '', axis: 'Change in incidents', rowHead: 'Incident type',
    rows: OUTCOMES.map(o => {
      const r = find('extremes', x, o);
      return { name: o, missing: noEst(o), items: series.map(s => s.key ? fromRR(find('dayNight', s.key, x, o)) : fromRR(r, r && `${r.exposed_days} such days`)),
        test: find('comparisons', 'Night vs daytime', x, o) };
    })
  });
  if (!both) $fig('extremes').append(el('p', 'Daytime and night results are not available for this option.', 'note'));
}

// Hot nights and heat waves side by side, on one scale
function drawDayNight() {
  const kinds = { hot_night: 'Hot nights (low of 70 °F or more)', heatwave: 'Heat waves (2 or more days of 90 °F in a row)' };
  const series = [{ key: 'Daytime (06-17)', label: 'Daytime', colour: C.orange, shape: 0 }, { key: 'Night (18-05)', label: 'Night', colour: C.blue, shape: 1 }];
  const extent = span(D.dayNight.filter(r => r.exposure in kinds).map(r => fromRR(r)));
  for (const x in kinds) {
    dotPlot($fig('dn-' + x), {
      chosen: state.type,
      caption: `${kinds[x]}: daytime and night, with 95% confidence intervals`,
      series: nightly(series), extent, axis: 'Change in incidents', rowHead: 'Incident type', testLabel: 'Ratio, night ÷ daytime',
      rows: OUTCOMES.map(o => ({ name: o, missing: noEst(o), items: series.map(s => fromRR(find('dayNight', s.key, x, o))), test: find('comparisons', 'Night vs daytime', x, o) }))
    });
  }
}

// Small multiples: one panel per day, all on the same scale
function drawLags() {
  const names = ['Same day', '1 day later', '2 days later', '3 days later'];
  const fig = $fig('lags'), caption = `${state.type}: change on each day, for a very warm day compared with a 61 °F day, with 95% confidence intervals`;
  const data = D.lags.filter(r => r.outcome === state.type).map(r => ({ name: names[r.lag], ...fromRR(r) })).filter(d => has(d.v));
  if (!data.length) { fill(fig, caption, [el('p', noChart(state.type), 'none')]); allHours('lags'); return; }
  const [lo, hi] = d3.extent([0, ...data.flatMap(d => [d.lo, d.hi])]);
  const grid = el('div', null, 'multiples');
  data.forEach((d, i) => {
    const cell = el('div', null, 'panel' + (clear(d) ? '' : ' unclear'));
    cell.append(el('h3', d.name));
    const w = 120, h = 140, y = d3.scaleLinear([lo, hi], [h - 10, 10]).nice();
    const svg = d3.select(cell).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('aria-hidden', 'true');
    svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(4)).join('line').attr('x1', 0).attr('x2', w).attr('y1', y).attr('y2', y);
    if (i === 0) svg.append('g').attr('class', 'grid').selectAll('text').data(y.ticks(4)).join('text').attr('x', 2).attr('y', t => y(t) - 3)
      .text(pctTick);
    svg.append('line').attr('class', 'zero').attr('x1', 0).attr('x2', w).attr('y1', y(0)).attr('y2', y(0));
    const colour = clear(d) ? ALL : 'var(--mid)';
    svg.append('line').attr('x1', w / 2).attr('x2', w / 2).attr('y1', y(d.lo)).attr('y2', y(d.hi)).attr('stroke', colour).attr('stroke-width', 3).attr('stroke-linecap', 'round');
    svg.append('circle').attr('cx', w / 2).attr('cy', y(d.v)).attr('r', 6).attr('fill', colour).attr('stroke', 'var(--panel)').attr('stroke-width', 2);
    cell.append(el('p', est(d), 'v'), el('p', `95% CI ${ci(d)}`, 'ci'));
    if (!clear(d)) cell.append(el('p', 'No clear change', 'tag'));
    grid.append(cell);
  });
  fill(fig, caption, [grid, table(caption, ['Day', 'Change', '95% CI'], data.map(d => [d.name, est(d), ci(d)])),
    el('p', 'The lag estimates have confidence intervals but no p-values. Gray marks: the interval includes no change.', 'note')]);
  allHours('lags');
}

// A clear result: its 95% CI does not include no change
const clear = e => e.lo > 0 || e.hi < 0;

// A one-line dot and whisker on a given scale, for the big figures
function whisker(box, e, extent, colour) {
  const w = 320, h = 30, x = d3.scaleLinear(d3.extent([0, ...extent]), [8, w - 8]);
  const svg = d3.select(box).append('svg').attr('class', 'whisker').attr('viewBox', `0 0 ${w} ${h}`).attr('aria-hidden', 'true');
  svg.append('line').attr('class', 'zero').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 2).attr('y2', h - 2);
  const right = x(0) > w - 64;   // near the right edge the label sits to the left of the line
  svg.append('text').attr('class', 'tick').attr('x', right ? x(0) - 4 : x(0) + 4).attr('y', h - 3).attr('text-anchor', right ? 'end' : 'start').text('No change');
  svg.append('line').attr('x1', x(e.lo)).attr('x2', x(e.hi)).attr('y1', h / 2).attr('y2', h / 2).attr('stroke', colour).attr('stroke-width', 3).attr('stroke-linecap', 'round');
  svg.append('circle').attr('cx', x(e.v)).attr('cy', h / 2).attr('r', 6).attr('fill', colour).attr('stroke', 'var(--panel)').attr('stroke-width', 2);
}

// "+5 °F → +X%" for the chosen type, on one scale for all types
function drawHero5() {
  const box = document.getElementById('hero5'), o = state.type;
  const e = fromRR(find('effects', 'Main (linear, lags 0–3)', o));
  box.replaceChildren();
  if (!e) { box.append(el('p', noChart(o), 'none')); return; }
  const eq = el('p', null, 'eq' + (clear(e) ? '' : ' unclear'));
  const arrow = el('span', ' → ', 'arrow');
  arrow.setAttribute('aria-hidden', 'true');
  eq.append(el('span', '+5 °F', 'from'), arrow, el('span', 'is associated with ', 'sr'), el('strong', est(e)));
  // the first uses on this page of three terms explained in js/info.js
  const what = el('p', `${o}, `, 'what'), line = el('p', null, 'ci');
  const withTerm = (text, key) => { const s = el('span', text, 'term'); s.append(terms.button(key)); return s; };
  what.append(withTerm('per +5 °F', 'per5'), ' in the daily high, all year');
  line.append(withTerm('95% CI', 'ci'), ` ${ci(e)}, `, withTerm(pText(e.p), 'p'), clear(e) ? '' : '. No clear change');
  box.append(eq, what, line);
  whisker(box, e, span(D.effects.filter(r => r.check === 'Main (linear, lags 0–3)').map(r => fromRR(r))), clear(e) ? ALL : 'var(--mid)');
  const other = night()
    ? ['At night (6 p.m. – 6 a.m.)', fromRR(find('timing', 'Night (18-05)', o))]
    : ['Within May–September only', fromRR(find('effects', 'Warm season only (May–Sep)', o))];
  if (other[1]) box.append(el('p', `${other[0]}: ${est(other[1])} (95% CI ${ci(other[1])}, ${pText(other[1].p)})${clear(other[1]) ? '' : ', not clear'}`, 'also'));
}

// Hot nights: daytime and night side by side, for the chosen type
function drawSunMoon() {
  const fig = document.getElementById('sunmoon'), o = state.type, x = 'hot_night';
  const d = fromRR(find('dayNight', 'Daytime (06-17)', x, o)), n = fromRR(find('dayNight', 'Night (18-05)', x, o));
  const t = find('comparisons', 'Night vs daytime', x, o);
  const caption = `${o} on hot nights (low of 70 °F or more), May–September: change compared with other summer days`;
  if (!d || !n) { fig.replaceChildren(el('figcaption', caption), el('p', noChart(o), 'none')); return; }
  const extent = [d.lo, d.hi, n.lo, n.hi];
  const half = (cls, title, e, colour, icon) => {
    const h = el('div', null, 'half ' + cls + (clear(e) ? '' : ' unclear'));
    if (cls === 'night') h.dataset.theme = 'dark';
    const head = el('h3');
    head.innerHTML = icon;
    head.append(title);
    h.append(head, el('p', est(e), 'v'), el('p', `95% CI ${ci(e)}, ${pText(e.p)}`, 'ci'));
    whisker(h, e, extent, clear(e) ? colour : 'var(--mid)');
    h.append(el('p', clear(e) ? (e.v > 0 ? 'Higher than on other summer days' : 'Lower than on other summer days') : 'No clear difference from other summer days', 'tag'));
    return h;
  };
  const SUN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>';
  const MOON = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  const split = el('div', null, 'split');
  split.append(half('day', 'Daytime, 6 a.m. – 6 p.m.', d, DAY, SUN), half('night', 'Night, 6 p.m. – 6 a.m.', n, NIGHT, MOON));
  const sure = t && (t.lo > 1 || t.hi < 1);
  const badge = el('p', null, 'badge' + (sure ? '' : ' unclear'));
  if (t) badge.append(el('strong', sure ? (t.ratio > 1 ? 'Larger effect at night' : 'Larger effect in the daytime') : 'No clear difference between night and daytime'),
    el('span', ` Ratio, night ÷ daytime: ${ratioText(t)}`));
  fig.replaceChildren(el('figcaption', caption), split, badge);
}

function drawAttributable() {
  const series = [
    { key: 'total', label: 'All days above 61 °F', colour: C.teal, shape: 0 },
    { key: 'moderate', label: 'Moderately warm days (up to 85 °F)', colour: C.orange, shape: 1 },
    { key: 'extreme', label: 'Hottest tenth of days (above 85 °F)', colour: C.violet, shape: 2 }
  ];
  dotPlot($fig('attr'), {
    chosen: state.type,
    caption: 'Share of reported incidents attributable to days above 61 °F, June 2015 to December 2025, with 95% confidence intervals',
    series, axis: 'Share of all incidents of that type', rowHead: 'Incident type', extra: 'Incidents (95% CI) of total', valueHead: 'Share attributable',
    extent: span(D.attributable.map(fromAF)),
    rows: OUTCOMES.map(o => ({ name: o, missing: noEst(o), items: series.map(s => fromAF(find('attributable', o, s.key))) }))
  });
  $fig('attr').append(el('p', 'The attributable estimates have confidence intervals but no p-values.', 'note'));
  allHours('attr');
}

const POV = { all: 'Daily max, all year', night: 'Daily min, May–Sep' };

function drawPoverty() {
  const names = { 1: '1 (lowest poverty)', 5: '5 (highest)' };
  const rows = D.poverty.filter(r => r.exposure === state.pov);
  dotPlot($fig('pov'), {
    caption: `${state.type}: change per +5 °F in the ${state.pov === POV.all ? 'daily high, all year' : 'nightly low, May–September'}, by poverty fifth, with 95% confidence intervals`,
    series: [{ label: 'Citywide fifth', colour: C.teal, shape: 0 }], axis: PER5, rowHead: 'Poverty fifth',
    extent: span(rows.map(r => fromRR(r))),
    rows: rows.filter(r => r.outcome === state.type).map(r => ({ name: names[r.poverty_quintile] || r.poverty_quintile, items: [fromRR(r)] }))
  });
  if (night()) $fig('pov').append(el('p', state.pov === POV.night
    ? 'This chart uses the nightly low temperature. It counts incidents at all hours.' : 'This chart uses the daily high temperature and counts incidents at all hours.', 'note'));
}

/* ---------- Extra incidents by poverty fifth ---------- */

// Extra incidents per 10,000 residents per 100 days 5 °F warmer (extra_by_poverty_fifth.csv), with 95% CIs.
// Grey marks: the interval includes no change. Daily high, all year only; no gunfire rows.
const EXTRA_AXIS = 'Extra incidents per 10,000 residents per 100 days 5 °F warmer';
const num2 = v => (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v).toFixed(2);
const ci2 = e => `${bound(e.lo, 2)} to ${bound(e.hi, 2)}`;

function drawExtra() {
  const fig = $fig('extra');
  if (!fig) return;
  const names = { 1: '1 (lowest poverty)', 5: '5 (highest)' };
  const caption = `${state.type}: extra incidents per 10,000 residents per 100 days that are 5 °F warmer, by poverty fifth, with 95% confidence intervals`;
  const rows = D.extra.filter(r => r.outcome === state.type).sort((a, b) => a.poverty_fifth - b.poverty_fifth)
    .map(r => ({ name: names[r.poverty_fifth] || String(r.poverty_fifth), e: { v: r.extra, lo: r.extra_lo, hi: r.extra_hi }, r }));
  if (!rows.length) { fill(fig, caption, [el('p', noChart(state.type), 'none')]); return; }
  const d = D.extraDiff.find(r => r.outcome === state.type), t = D.povTests.find(r => r.outcome === state.type);
  const pct = v => signed(v) + '%';
  const diffText = d && `Highest minus lowest poverty fifth: ${num2(d.diff)} (95% CI ${bound(d.lo, 2)} to ${bound(d.hi, 2)}), ${pText(d.p)}`
    + (clear({ lo: d.lo, hi: d.hi }) ? '' : '. No clear difference');
  const testText = t && `Tests across the five fifths, percentage scale: heterogeneity ${pText(t.heterogeneity_p)}; trend per fifth ${t.trend_ratio.toFixed(3)} (95% CI ${t.trend_lo.toFixed(3)} to ${t.trend_hi.toFixed(3)}), ${pText(t.trend_p)}.`;
  const plot = el('div', null, 'plot'), live = el('p', null, 'sr');
  live.setAttribute('aria-live', 'polite');
  const say = row => `${row.name}: ${num2(row.e.v)} (95% CI ${ci2(row.e)})${clear(row.e) ? '' : ', no clear change'}`;
  const tbl = table(caption, ['Poverty fifth', 'Extra incidents', '95% CI', 'Change per +5 °F', '95% CI', 'Simultaneous 95% band'],
    rows.map(({ name, e, r }) => [name, num2(e.v) + (clear(e) ? '' : ' (no clear change)'), ci2(e), pct(r.pct), `${bound(r.pct_lo)} to ${bound(r.pct_hi)}`, `${bound(r.band_lo)} to ${bound(r.band_hi)}`]));
  tbl.querySelector('.table-scroll').after(el('p', 'The simultaneous band covers all five fifths at once, so it is wider than each 95% CI. The fifth-by-fifth estimates have no p-values; the tests below compare the fifths.', 'note'));
  const parts = [plot, el('p', 'Gray marks: no clear change (the 95% CI includes zero).', 'note'), live];
  if (diffText) parts.push(el('p', diffText, 'ci' + (clear({ lo: d.lo, hi: d.hi }) ? '' : ' unclear')));
  parts.push(tbl);
  if (testText) parts.push(el('p', testText, 'note'));
  if (night()) parts.push(el('p', 'This chart uses the daily high temperature and counts incidents at all hours.', 'note'));
  fill(fig, caption, parts);

  onResize(plot, width => {
    plot.replaceChildren();
    const rowH = 34, m = { top: 8, right: width < 520 ? 12 : 130, bottom: 48, left: 132 };
    const h = m.top + rows.length * rowH + m.bottom, bottom = h - m.bottom;
    const ext = d3.extent([0, ...rows.flatMap(r => [r.e.lo, r.e.hi])]);
    const x = d3.scaleLinear(ext, [m.left + 8, width - m.right - 8]).nice();
    let ticks = x.ticks(6);
    while (ticks.length > 3 && x(ticks[1]) - x(ticks[0]) < 60) { const step = ticks[1] - ticks[0]; ticks = ticks.filter(v => Math.round(v / step) % 2 === 0); }
    ticks = thin(ticks, x, width);
    const svg = d3.select(plot).append('svg').attr('viewBox', `0 0 ${width} ${h}`).attr('height', h)
      .attr('role', 'img').attr('aria-label', caption + '. Gray marks: the interval includes no change. Use the up and down arrow keys to read each row, or open the table below.');
    const bands = svg.append('g').selectAll('rect').data(rows).join('rect').attr('class', 'band')
      .attr('x', 0).attr('width', width).attr('y', (r, i) => m.top + i * rowH).attr('height', rowH);
    const grid = svg.append('g').attr('class', 'grid').style('pointer-events', 'none').selectAll('g').data(ticks).join('g').attr('transform', v => `translate(${x(v)},0)`);
    grid.append('line').attr('y1', m.top).attr('y2', bottom);
    grid.append('text').attr('y', bottom + 18).attr('text-anchor', 'middle').text(v => v === 0 ? 'No change' : num2(v).replace(/\.?0+$/, ''));
    svg.append('line').attr('class', 'zero').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.top).attr('y2', bottom);
    svg.append('text').attr('x', (m.left + width - m.right) / 2).attr('y', h - 8).attr('text-anchor', 'middle').text(width < 520 ? 'Extra incidents per 10,000 residents' : EXTRA_AXIS).call(keepIn, width);
    const g = svg.append('g').style('pointer-events', 'none').selectAll('g').data(rows).join('g')
      .attr('transform', (r, i) => `translate(0,${m.top + i * rowH + rowH / 2})`);
    g.append('text').attr('class', 'name').attr('dy', '.35em').text(r => r.name);
    const colour = r => clear(r.e) ? ALL : 'var(--mid)';
    g.append('line').attr('x1', r => x(r.e.lo)).attr('x2', r => x(r.e.hi)).attr('stroke', colour).attr('stroke-width', 2);
    g.append('path').attr('d', symbol(0)).attr('transform', r => `translate(${x(r.e.v)},0)`).attr('fill', colour).attr('stroke', 'var(--panel)').attr('stroke-width', 1);
    if (width >= 520) g.filter(r => !clear(r.e)).append('text').attr('class', 'name').attr('x', width - m.right + 10).attr('dy', '.35em')
      .attr('fill', 'var(--ink-2)').text('no clear change');
    const tip = el('div', null, 'chart-tip');
    tip.hidden = true;
    plot.append(tip);
    let at = -1;
    const hide = () => { at = -1; bands.classed('on', false); tip.hidden = true; };
    const focus = (i, px) => {
      at = i;
      const r = rows[i];
      bands.classed('on', (_, j) => j === i);
      tip.replaceChildren(el('b', 'Poverty fifth ' + r.name), el('p', `${num2(r.e.v)} (95% CI ${ci2(r.e)})${clear(r.e) ? '' : '. No clear change'}`),
        el('p', `Change per +5 °F: ${pct(r.r.pct)} (95% CI ${bound(r.r.pct_lo)} to ${bound(r.r.pct_hi)})`));
      if (diffText) tip.append(el('p', diffText));
      tip.hidden = false;
      tip.style.left = Math.max(0, Math.min(px + 14, plot.clientWidth - tip.offsetWidth)) + 'px';
      tip.style.top = (m.top + (i + 1) * rowH + 4) + 'px';
    };
    bands.on('pointermove pointerdown', (ev, r) => focus(rows.indexOf(r), d3.pointer(ev, svg.node())[0])).on('pointerleave', hide);
    keyboard(svg, step => { focus(Math.max(0, Math.min(rows.length - 1, at + step)), m.left); live.textContent = say(rows[at]); }, hide);
  });
}

function drawAll() {
  drawHero5();
  drawPer5();
  curvePlot($fig('curve'), state.type);
  allHours('curve');
  drawLags();
  drawTiming();
  drawSunMoon();
  drawDayNight();
  drawExtremes();
  drawAttributable();
  drawPoverty();
  drawExtra();
}

function saveURL() {
  const q = new URLSearchParams(location.search);
  if (state.type === OUTCOMES[0]) q.delete('type'); else q.set('type', slug(state.type));
  if (night()) q.set('view', 'night'); else q.delete('view');
  history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash);
}

function showChoices() {
  document.querySelectorAll('#type [role="radio"]').forEach(b => {
    const on = b.dataset.type === state.type;
    b.setAttribute('aria-checked', on);
    b.tabIndex = on ? 0 : -1;
  });
  const now = document.querySelector('.type-now');
  if (now) now.textContent = state.type;
  document.querySelectorAll('#view button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === state.view));
  setDark(night());
}

function setPageView(v) {
  state.view = v;
  // Night shows the nightly low in the poverty chart, and night against daytime in the timing chart
  state.pov = night() ? POV.night : POV.all;
  state.timing = 'hours';
}

// The incident-type radio group: one button per outcome, in TYPE_GROUPS. Click, or arrow keys / Home / End to move and choose.
function typeButtons(type, choose) {
  TYPE_GROUPS.forEach(([name, list]) => {
    const g = document.createElement('div');
    g.className = 'type-group';
    const label = document.createElement('span');
    label.className = 'type-group-label';
    label.setAttribute('aria-hidden', 'true');
    label.textContent = name;
    const seg = document.createElement('div');
    seg.className = 'seg';
    list.forEach(o => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.tabIndex = -1;
      b.dataset.type = o;
      b.textContent = o;
      b.addEventListener('click', () => choose(o));
      seg.append(b);
    });
    g.append(label, seg);
    type.append(g);
  });
  type.addEventListener('keydown', e => {
    const all = [...type.querySelectorAll('[role="radio"]')], i = all.indexOf(document.activeElement);
    if (i < 0) return;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const b = all[(to + all.length) % all.length];
    b.focus();
    choose(b.dataset.type);
  });
}

// Phones (820 px and narrower; 2026-12-30): a button naming the chosen type opens the same radio buttons in a panel below the bar,
// so every type can be seen at once (hidden by CSS on wider screens: .type-btn). A tap on a type, Esc or a tap outside closes it.
function typeMenu(type) {
  const bar = type.closest('.switch'), b = document.createElement('button');
  b.type = 'button';
  b.className = 'type-btn';
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', 'type');
  b.innerHTML = '<span class="sr">Type of incident: </span><span class="type-now"></span><svg class="caret" viewBox="0 0 10 6" aria-hidden="true" focusable="false"><path d="M1 1l4 4 4-4"/></svg>';
  type.before(b);
  const open = () => b.getAttribute('aria-expanded') === 'true';
  const set = (on, back) => {
    b.setAttribute('aria-expanded', String(on));
    bar.classList.toggle('type-open', on);
    if (back) b.focus({ preventScroll: true });
  };
  b.addEventListener('click', () => set(!open()));
  type.addEventListener('click', e => { if (open() && e.target.closest('[role="radio"]')) set(false, true); });
  bar.addEventListener('keydown', e => { if (e.key === 'Escape' && open()) { e.stopPropagation(); set(false, true); } });
  bar.addEventListener('focusout', e => { if (open() && e.relatedTarget && !bar.contains(e.relatedTarget)) set(false); });
  document.addEventListener('pointerdown', e => { if (open() && !bar.contains(e.target)) set(false); });
}

function startSwitch() {
  const q = new URLSearchParams(location.search), type = document.getElementById('type'), said = document.getElementById('switch-status');
  // Links from before the gunfire outcomes (?type=shootings) open on All gunfire
  const asked = q.get('type') === 'shootings' ? 'all-gunfire' : q.get('type');
  state.type = OUTCOMES.find(o => slug(o) === asked) || OUTCOMES[0];
  if (q.get('view') === 'night') setPageView('night');
  typeMenu(type);
  typeButtons(type, o => {
    if (o === state.type) return;
    state.type = o;
    showChoices();
    saveURL();
    drawAll();
    said.textContent = `The charts now show ${state.type.toLowerCase()}.`;
  });
  showChoices();
  if (asked !== q.get('type')) saveURL();
  document.querySelectorAll('#view button').forEach(b => b.addEventListener('click', () => {
    const apply = () => {
      setPageView(b.dataset.view);
      showChoices();
      saveURL();
      pick('pov', state.pov);
      pick('timing', state.timing);
      drawAll();
      said.textContent = night() ? 'Night view: night estimates are highlighted.' : 'All day view.';
    };
    // A change between day and night goes with the moon or sun arc (js/night.js): the charts switch at its halfway point.
    // The pressed button shows the choice at once.
    // Clicks while the arc is still crossing are ignored, so two changes never overlap.
    if (window.nightBusy?.()) return;
    if (!window.nightShift || (b.dataset.view === 'night') === night()) { apply(); return; }
    document.querySelectorAll('#view button').forEach(x => x.setAttribute('aria-pressed', x === b));
    // the text that can change between the views is hidden during the cross-fade and shows its new value at the end;
    // the page's blocks slide to their new place when notes appear or disappear above them
    window.nightShift(b.dataset.view === 'night', apply, null, {
      readouts: ['#hero5 > *', 'figure > figcaption', 'figure > p.note'],
      blocks: ['main > :not(section, .switch)', 'main > section > :not(.pair)', 'main .pair > *']
    });
  }));
}

async function start() {
  try {
    startSwitch();
    await loadData(['effects', 'curve', 'timing', 'extremes', 'dayNight', 'attributable', 'poverty', 'comparisons', 'islands', 'lags', 'extra', 'extraDiff', 'povTests']);
    fillText();
    radios(controls($fig('timing')), 'timing', 'Compare', [['hours', 'Daytime and night'], ['days', 'Weekdays and weekends']], v => { state.timing = v; drawTiming(); });
    radios(controls($fig('extremes')), 'extreme', 'Type of extreme heat', Object.entries(EXTREMES), v => { state.extreme = v; drawExtremes(); });
    radios(controls($fig('pov')), 'pov', 'Temperature', [[POV.all, 'Daily high, all year'], [POV.night, 'Nightly low, May–September']], v => { state.pov = v; drawPoverty(); });
    pick('pov', state.pov);
    drawAll();
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  } catch (e) {
    console.error(e);
    document.getElementById('load-error').hidden = false;
  }
}

// Only on Charts by incident type (the page with the incident-type switch, #type). The story (story.html) loads this file
// to reuse curvePlot and drawSunMoon, and Main takeaways to reuse curvePlot, drawPer5 and drawExtra.
if (document.getElementById('type')) start();
