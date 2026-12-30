/* Definitions, each written once here.
   TERMS: technical terms. A <button class="term-btn" data-term="key"> after a term's first use on a page opens a small popover.
   INFO: the map's layers and legend. A button with data-info="key" opens a dialog; it closes with its ✕ button, Esc or a click
   outside, and focus goes back to the button. */
'use strict';

const IN_METHODS = 'More in Methods →', IN_FAQ = 'More in Questions and answers →';
// ask: the button's accessible name. name: the popover's first words. list: optional items after the text.
const TERMS = {
  ci: { ask: 'What is a 95% CI?', name: '95% confidence interval (CI)',
    text: 'The range of values that fit the data reasonably well. A wide interval means more uncertainty.',
    link: ['methods.html#h-terms', IN_METHODS] },
  p: { ask: 'What is a p-value?', name: 'p-value',
    text: 'How surprising the result would be if there were no real change. Smaller values are stronger evidence against no change.',
    link: ['methods.html#h-terms', IN_METHODS] },
  per5: { ask: 'What does “per +5 °F” mean?', name: 'Per +5 °F',
    text: 'Each estimate is the change in incidents for a day that is 5 °F warmer, added up over that day and the next three.',
    link: ['faq.html#q-per5', IN_FAQ] },
  ratio: { ask: 'What is a ratio test?', name: 'Ratio test',
    text: 'A direct comparison of two effects, such as night and daytime. A ratio of 1 means they are the same.',
    link: ['methods.html#h-terms', IN_METHODS] },
  attr: { ask: 'What does “attributable” mean?', name: 'Attributable incidents',
    text: 'The estimated number of incidents that would not have happened if every day above 61 °F, the median daily high, had the rate of a 61 °F day. This assumes that the association reflects an effect of temperature.',
    link: ['methods.html#h-terms', IN_METHODS] },
  design: { ask: 'What is a case-crossover design?', name: 'Case-crossover design',
    text: 'A case-crossover design compares Boston with itself. Each day is compared with other days of the same weekday, in the same month and year.',
    link: ['faq.html#q-design', IN_FAQ] },
  lags: { ask: 'What are lag days?', name: 'Lag days',
    text: 'Heat may matter on the day itself and for a few days after. The results add up the change over the day and the next three days (lags 0–3).',
    link: ['methods.html#h-howcomp', IN_METHODS] },
  hotnight: { ask: 'What are hot nights and heat waves?', name: 'Hot nights and heat waves',
    text: 'Hot nights have a low of 70 °F or more; heat waves are 2 or more days of 90 °F in a row, both in May–September.' },
  gun: { ask: 'What are “all gunfire” and “shooting victims”?', name: 'All gunfire and shooting victims',
    text: 'All gunfire includes shots where no one was hit, with each event counted once. Shooting victims counts police-flagged shootings that are not in the Shots Fired file, an approximation.',
    link: ['methods.html#h-gunfire', IN_METHODS] },
  disorder: { ask: 'What does “disorder” mean?', name: 'Disorder',
    text: 'Disorder means affray, disturbing the peace and disorderly conduct.',
    link: ['methods.html#h-outcomes', IN_METHODS] },
  tract: { ask: 'What is a census tract?', name: 'Census tract',
    text: 'Census tracts are small neighborhood-sized areas drawn by the U.S. Census Bureau to report population data. Boston has 207 tracts; most have a few thousand residents.',
    link: ['methods.html#h-tract', IN_METHODS] },
  fifths: { ask: 'What are poverty fifths?', name: 'Poverty fifths',
    text: 'We ranked the 190 tracts by the share of residents living below the federal poverty line and split them into five equal groups of 38 tracts. The 1st fifth has the lowest poverty, the 5th the highest.',
    link: ['methods.html#h-fifths', IN_METHODS] },
  zones: { ask: 'What are heat zones?', name: 'Heat zones',
    text: 'Heat zones split the 190 analyzed census tracts into five equal groups, or fifths, by heat-island intensity: how much warmer each tract was than a rural reference during a hot week in July 2019. Zone 1 is the coolest fifth and zone 5 the hottest.',
    link: ['methods.html#h-heat', IN_METHODS] },
  core: { ask: 'What is a heat-island core?', name: 'Heat-island core',
    text: 'Heat-island cores are areas of at least 5 hectares in the hottest 10% of Boston’s heat-island index.',
    link: ['methods.html#h-heat', IN_METHODS] },
  uhii: { ask: 'What is the heat-island index?', name: 'Heat-island index',
    text: 'The difference in near-surface air temperature between a city location and a rural reference location.',
    link: ['methods.html#h-heatmaps', IN_METHODS] },
  acs: { ask: 'What is the American Community Survey (ACS)?', name: 'American Community Survey (ACS)',
    text: 'The American Community Survey, a yearly U.S. Census Bureau survey of households. The site uses its five-year estimates for 2020–2024.',
    link: ['methods.html#h-sources', IN_METHODS] },
  // The eight measures in vuln_count (map_vars in rmd/03_heat_zones_vulnerability.Rmd), as labelled on the map
  vuln: { ask: 'What are the eight vulnerability measures?', name: 'Vulnerability measures',
    text: 'How many of eight measures are in Boston’s top fifth:',
    list: ['Aged 65 or older', 'Living alone', 'Below the poverty line', 'No vehicle', 'COPD (chronic obstructive pulmonary disease)',
      'Coronary heart disease', 'Any disability', 'Utility shut-off threat'] }
};

const INFO = {
  tract: {
    title: 'What is a census tract?',
    text: [TERMS.tract.text + ' This site analyzes the 190 tracts with at least 500 residents and enough heat-map coverage.'],
    link: ['methods.html#h-tract', 'More in Methods and data →']
  },
  fifths: {
    title: 'What are poverty fifths?',
    text: ['We ranked the 190 tracts by the share of residents living below the federal poverty line and split them into five equal groups of 38 tracts. The 1st fifth has the lowest poverty (about 1–6% of residents), the 5th the highest (about 29–59%).'],
    link: ['methods.html#h-fifths', 'More in Methods and data →']
  },
  uhii: {
    title: 'What is a heat island?',
    text: ['Built-up areas get hotter than their surroundings: buildings, roads and pavement absorb the sun’s heat and release it slowly, and there are fewer trees and less green space to cool the air. They also stay warmer at night.',
      'On this map, the heat-island layer comes from the City of Boston’s heat model of a hot week in July 2019. The outlined cores are the hottest 10% of the city’s 100 m grid cells, in patches of at least 5 hectares (about 12 acres).'],
    link: ['methods.html#h-heat', 'How we made this map →']
  },
  day: {
    title: 'Day: 3 p.m., July 22, 2019',
    text: ['This layer is the air temperature at 3 p.m. on July 22, 2019, from the City of Boston’s heat model.',
      'The outlined cores are the hottest 10% of the city’s 100 m grid cells at 3 p.m., in patches of at least 5 hectares (about 12 acres).'],
    link: ['methods.html#h-heat', 'How we made this map →']
  },
  night: {
    title: 'Night: 3 a.m., July 22, 2019',
    text: ['This layer is the air temperature at 3 a.m. on July 22, 2019, from the City of Boston’s heat model. At night, built-up areas give back the heat they stored during the day. Downtown is among the warmest areas at 3 a.m.',
      'The outlined cores are the hottest 10% of the city’s 100 m grid cells at 3 a.m., in patches of at least 5 hectares (about 12 acres).'],
    link: ['methods.html#h-heat', 'How we made this map →']
  }
};

const info = (() => {
  const box = document.createElement('dialog');
  box.className = 'info';
  box.setAttribute('aria-labelledby', 'info-title');
  box.innerHTML = '<div class="info-in"><button type="button" class="close" aria-label="Close">✕</button><h2 id="info-title"></h2><div id="info-text"></div></div>';
  document.body.append(box);
  let back = null;
  box.querySelector('.close').addEventListener('click', () => box.close());
  // A click on the backdrop lands on the dialog itself, not on its content
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
  box.addEventListener('close', () => { back?.focus(); back = null; });

  function open(key, from) {
    const e = INFO[key];
    if (!e) return;
    back = from || document.activeElement;
    box.querySelector('h2').textContent = e.title;
    const body = box.querySelector('#info-text');
    body.replaceChildren(...e.text.map(t => Object.assign(document.createElement('p'), { textContent: t })));
    if (e.link) {
      const a = Object.assign(document.createElement('a'), { href: e.link[0], textContent: e.link[1] });
      const p = document.createElement('p');
      p.append(a);
      body.append(p);
    }
    box.showModal();
    box.querySelector('.close').focus();
  }

  // A small "?" button; label says what it explains
  function button(key) {
    const b = document.createElement('button');
    Object.assign(b, { type: 'button', className: 'info-btn', textContent: '?' });
    b.dataset.info = key;
    b.setAttribute('aria-label', INFO[key].title);
    b.setAttribute('aria-haspopup', 'dialog');
    return b;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-info]');
    if (b) { e.preventDefault(); open(b.dataset.info, b); }
  });
  return { open, button };
})();

/* ---------- Term popovers ---------- */
// One popover, moved after the button that opens it, so it is next in the reading and Tab order. It opens with a click, tap, Enter or
// Space and closes with a second one, Esc, a click outside or when Tab leaves it. In the top layer: never cut off by a card.
const terms = (() => {
  const box = Object.assign(document.createElement('span'), { id: 'term-pop', className: 'term-pop' });
  box.setAttribute('role', 'group');
  const top = 'popover' in box;
  if (top) box.popover = 'manual';
  let from = null;

  const mk = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '' });
  function label(b) {
    b.setAttribute('aria-label', TERMS[b.dataset.term].ask);
    b.setAttribute('aria-expanded', 'false');
  }
  // For text written by a script
  function button(key) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'term-btn', textContent: '?' });
    b.dataset.term = key;
    label(b);
    return b;
  }

  // Below the button, or above it if there is more room there; always inside the window
  function place() {
    if (!from?.isConnected) { close(); return; }
    const r = from.getBoundingClientRect(), gap = 8, edge = 12, w = document.documentElement.clientWidth, h = innerHeight;
    if (r.bottom < 0 || r.top > h) { close(); return; }
    const below = h - r.bottom - gap - edge, above = r.top - gap - edge, up = box.offsetHeight > below && above > below;
    box.style.left = Math.max(edge, Math.min(w - edge - box.offsetWidth, r.left + r.width / 2 - box.offsetWidth / 2)) + 'px';
    box.style.top = Math.max(edge, Math.min(h - edge - box.offsetHeight, up ? r.top - gap - box.offsetHeight : r.bottom + gap)) + 'px';
  }
  function close(focus) {
    if (!from) return;
    const b = from;
    from = null;
    b.setAttribute('aria-expanded', 'false');
    b.removeAttribute('aria-controls');
    if (top && box.isConnected && box.matches(':popover-open')) box.hidePopover();
    box.remove();
    removeEventListener('scroll', place, true);
    removeEventListener('resize', place);
    if (focus) b.focus({ preventScroll: true });
  }
  function open(b) {
    close();
    const t = TERMS[b.dataset.term], say = mk('span', '', 'term-say');
    say.setAttribute('role', 'status');
    box.setAttribute('aria-label', t.name);
    box.replaceChildren(say);
    if (t.link && t.link[0].split('#')[0] !== (location.pathname.split('/').pop() || 'index.html')) {
      box.append(Object.assign(mk('a', t.link[1], 'term-more'), { href: t.link[0] }));
    }
    (top ? b : document.body)[top ? 'after' : 'append'](box);
    if (top) box.showPopover();
    // filled once it is on the page, so that screen readers announce it
    say.append(mk('strong', t.name), mk('span', t.text, 'term-text'));
    if (t.list) {
      const ul = mk('ul', '');
      ul.append(...t.list.map(x => mk('li', x)));
      say.append(ul);
    }
    from = b;
    b.setAttribute('aria-expanded', 'true');
    b.setAttribute('aria-controls', box.id);
    place();
    addEventListener('scroll', place, { capture: true, passive: true });
    addEventListener('resize', place);
  }

  document.querySelectorAll('[data-term]').forEach(label);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-term]');
    if (b) { e.preventDefault(); if (from === b) close(true); else open(b); return; }
    // outside: back to the button, unless the click went to another control
    if (from && !box.contains(e.target)) close(!e.target.closest('a, button, input, select, summary, label, [tabindex]'));
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !from) return;
    e.preventDefault();
    e.stopPropagation();
    close(true);
  }, true);
  document.addEventListener('focusin', e => { if (from && e.target !== from && !box.contains(e.target)) close(); });
  addEventListener('beforeprint', () => close());
  return { button };
})();
