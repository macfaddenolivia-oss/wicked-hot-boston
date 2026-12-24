# Wicked Hot: How Heat Shapes Safety in Boston

A public website on how heat in Boston relates to who lives in the hottest places and to violence and disorder reported
to police. It shows citywide associations between daily temperature and Boston Police incident reports and gunfire data
from June 2015 to December 2025, along with maps of the city's heat zones, heat-island cores, land cover and access to
cooling spaces. It was made for the BARI Insight-to-Impact Summit (April 9, 2027) by Olivia Macfadden, PhD student in
environmental epidemiology, Northeastern University. The site shows citywide associations only. It must not be used to
target neighborhoods or people for policing or enforcement.

**Live site:** <https://macfaddenolivia-oss.github.io/wicked-hot-boston/>

## Contents

- `site/`: the website (plain HTML, CSS and JavaScript, no build step). `site/data/` holds the exported summary results
  the site reads. No incident-level data are included.
- `rmd/`: the R Markdown analysis files, and `rmd/README_run_order.md` with the full run order.

## Viewing the site locally

```sh
cd site
python3 -m http.server
```

Then open http://localhost:8000/.

## Running the analysis

The raw and cleaned data (`data/raw/`, `data/clean/`) are not in this repository. Download them from the sources listed
on the site's Methods and data page and in `rmd/README_run_order.md`. Package versions are recorded with `renv`.

Knit the files in `rmd/` in the order given in `rmd/README_run_order.md`. The numbering is historical, so the order is
not strictly numeric. In short:

1. Heat and 911 checks: `01`, `02` (`02b` is a one-off check), `03`, `03b`.
2. Weather: `05`, `05b`, `05c`.
3. Incidents and land use: `06a`, `04`, `04b`, `04c`.
4. Models: `06b`, `06c`, `06d`, `06e`, `06f`, `06g`, `06h`, `06i`, `06k`, `06l`.
5. Land cover, extras and sensitivity: `08`, `08b`, `09`, `10`, `11`, `12`.
6. Site exports, last: `07` (before `07b` and `07d`), then `07b`, `07c`, `07d`, `07e`, `07f`, `07g`, `07h`.

The `07` files write to `data/site/`. Copy those files into `site/data/` to update the website.

## License

The site's own text, charts and data downloads are © 2026 Olivia Macfadden, licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source data remain under their providers' own terms of use.
Bundled third-party code and fonts keep their own licenses: MapLibre GL JS (BSD, `site/assets/maplibre/LICENSE.txt`),
D3 (ISC, `site/assets/d3/LICENSE.txt`), and Archivo Black and Inter (SIL Open Font License, `site/assets/fonts/`).

## Contact

Olivia Macfadden, Northeastern University. See the [Contact section](https://macfaddenolivia-oss.github.io/wicked-hot-boston/how-this-was-made.html#h-contact) of the site.
