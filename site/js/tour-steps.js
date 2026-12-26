/* Presenter tour: the steps, in order. Edit this file to reorder, cut or add steps; js/tour.js does the rest.
   Start the tour with ?tour in the address (or ?tour=5 to start at step 5), or press T on any page.
   Next: → Space PageDown Enter. Back: ← PageUp. Exit: Esc.

   Each step can have:
     page       the page it is on, e.g. 'map.html' (required)
     scroll     where to scroll: a CSS selector, or 'top' (default: the first thing in highlight)
     highlight  what gets a soft outline: a selector, a list of selectors (outlined together), or null for none
     dim        true to also dim the rest of the page softly
     set        switches to set, all through the site's own controls:
                  type      Charts by incident type: incident type, as on its buttons, e.g. 'Aggravated assault'
                  view      Charts by incident type: time of day: 'all' (All day) or 'night'
                  mapMode   Map view: 'layers', 'swipe' (Day vs night) or 'thermometer'
                  mapLayer  Map layer, by its id in js/map.js, e.g. 'heat_zone', 'uhii_mean', 'ta_3am_mean',
                            'pct_canopy', 'pct_building', 'pct_imperv' (the last three are "What's on the ground")
                  measure   Thermometer: 'Daytime maximum' or 'Night minimum'
                  temp      Thermometer reading in °F, for the measure in effect at that step
                  story     Story card, by its data-step in story.html: 'intro', 'day', 'night', 'cores', 'canopy',
                            'zones', 'theory', 'curve', 'sunmoon', 'future', 'policy', 'explore'
   A switch set on a step stays set on the following steps on the same page. Going back restores what the page
   showed at the earlier step. */
window.TOUR_STEPS = [
  // Home: the title
  { page: 'index.html', scroll: 'top', highlight: '#h-title' },

  // Story: the title card, "A hot week in Boston"
  { page: 'story.html', set: { story: 'intro' }, highlight: '#story-title' },

  // Story: the 3 a.m. card, "3 a.m.: the heat lingers" (the page turns dark as it scrolls in)
  { page: 'story.html', set: { story: 'night' }, highlight: '.sm-card[data-step="night"]' },

  // Main takeaways 1.1: the main result, aggravated assault per +5 °F, and "1 in 18" (the temperature curve is just below)
  { page: 'main-findings.html', highlight: ['#f-assault .f-text', '#v-assault'] },

  // Charts by incident type: switched to Night, the night vs daytime result (Main takeaways 2.2), aggravated assault
  { page: 'heat-and-violence.html', set: { type: 'Aggravated assault', view: 'night' }, highlight: 'section[aria-labelledby="h-timing"]' },

  // Main takeaways 3.3: "Who bears the extra incidents?"
  { page: 'main-findings.html', highlight: '#f-extra' },

  // Map: the heat-zone layer (use 'uhii_mean' for the heat-island index instead)
  { page: 'map.html', set: { mapMode: 'layers', mapLayer: 'heat_zone' }, scroll: '.map-layout', highlight: '.map-wrap' },

  // Map: "What's on the ground", % tree canopy
  { page: 'map.html', set: { mapLayer: 'pct_canopy' }, scroll: '.map-layout', highlight: '.map-wrap' },

  // Map: the thermometer on a hot day (92 °F high at Logan), beside the citywide change
  { page: 'map.html', set: { mapMode: 'thermometer', measure: 'Daytime maximum', temp: 92 }, scroll: '.map-layout', highlight: ['.therm', '.city'] },

  // Map: the thermometer switched to Night minimum, a hot night (72 °F low)
  { page: 'map.html', set: { measure: 'Night minimum', temp: 72 }, scroll: '.map-layout', highlight: ['.therm', '.city'] },

  // Main takeaways 4.2: the tree canopy card
  { page: 'main-findings.html', highlight: '#f-canopy' },

  // For policymakers: "Actions at a glance"
  { page: 'policymakers.html', highlight: '#takeaways' },

  // Methods and data: the study design, "How days are compared"
  { page: 'methods.html', highlight: 'section[aria-labelledby="h-design"]' },

  // Back to Home
  { page: 'index.html', scroll: 'top', highlight: null }
];
