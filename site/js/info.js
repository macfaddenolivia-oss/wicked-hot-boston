/* Small "what is this?" dialogs. Any button with data-info="key" opens the matching entry.
   The dialog closes with its ✕ button, Esc or a click outside, and focus goes back to the button. */
'use strict';

const INFO = {
  tract: {
    title: 'What is a census tract?',
    text: ['Census tracts are small neighborhood-sized areas drawn by the U.S. Census Bureau to report population data. Boston has 207 tracts; most have a few thousand residents. This site analyzes the 190 tracts with at least 500 residents and enough heat-map coverage.'],
    link: ['methods.html#h-tract', 'More in Methods and data →']
  },
  fifths: {
    title: 'What are poverty fifths?',
    text: ['We ranked the 190 tracts by the share of residents living below the federal poverty line and split them into five equal groups of 38 tracts. The 1st fifth has the lowest poverty (about 1–6% of residents), the 5th the highest (about 29–59%).'],
    link: ['methods.html#h-fifths', 'More in Methods and data →']
  },
  zones: {
    title: 'What are heat zones?',
    text: ['Heat zones split the 190 analyzed census tracts into five equal groups, or fifths, by heat-island intensity: how much warmer each tract was than a rural reference during a hot week in July 2019. Zone 1 is the coolest fifth and zone 5 the hottest.'],
    link: ['methods.html#h-heat', 'More in Methods and data →']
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
