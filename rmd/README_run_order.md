# Wicked Hot – how to reproduce the analysis

Project root: the folder that contains `rmd/`. Each file sets `root.dir = ".."`, so
paths are relative to the project root.

All analysis is in R Markdown files in `rmd/`. Each file reads from
`data/raw/` (never changed) and earlier outputs in `data/clean/`, and writes
its own outputs to one folder under `data/clean/` (or `data/site/` for the
website exports). Knit them in the order below; a file only needs re-knitting
if something it reads has changed.

## Packages

Package versions are recorded with `renv` (see the end of this file).
Main packages: `sf`, `terra`, `exactextractr`, `fixest`, `dlnm`, `gnm`,
`mvtnorm`, `dplyr`, `tidyr`, `readr`, `ggplot2`, `tigris`, `knitr`, `rmarkdown`.

## Raw data (`data/raw/`)

| Folder | What | Source |
| --- | --- | --- |
| `heat/heatplan_2019/` | Heat Plan rasters (3 pm, 3 am, UHII), July 2019 model week | Boston Heat Maps 2 ArcGIS project package |
| `tracts/` | 2010 and 2020 census tract boundaries for Boston | Analyze Boston |
| `places/` | CDC PLACES census tract data, 2025 release | CDC |
| `911/` | BARI 911 ecometrics (tracts; blocks in `911/blocks/`) | BARI |
| `weather/` | Logan (USW00014739) daily; inland stations; Logan hourly; PRISM 800 m daily | NOAA, Iowa Environmental Mesonet, PRISM |
| `lodes/` | Workplace jobs by census block (LODES WAC) | US Census Bureau |
| `crime/` | Boston Police incident reports and offence code list | Analyze Boston |
| `shots_fired/` | Shots Fired (BRIC) | Analyze Boston |
| `neighborhoods/` | Neighbourhood boundaries approximated by 2020 census tracts | Analyze Boston |
| `canopy/` | Canopy Change Assessment 2014–2019 and 2019–2024 (unzipped) | Analyze Boston |

## Run order

| Step | File | What it does | Main inputs | Writes to |
| --- | --- | --- | --- | --- |
| 1 | `01_heat_rasters` | Checks Heat Plan rasters; tract heat summaries | raw heat, tracts | `clean/heat` |
| 2 | `02_911_checks` | Checks BARI 911 ecometrics | raw 911, `clean/heat` | `clean/911` |
| – | `02b_911_alignment_check` | One-off check of the 2010–2022 911 files (no outputs) | raw 911 | – |
| 3 | `03_heat_zones_vulnerability` | Heat zones (UHII fifths); who lives in them (ACS, PLACES) | `clean/heat`, `clean/911`, PLACES, tracts | `clean/zones` |
| 4 | `03b_heat_island_polygons` | Heat-island cores and heat classes from the 100 m rasters | `clean/heat`, `clean/zones` | `clean/heat/polygons` |
| 5 | `05_monthly_temperature` | Builds Logan daily weather; monthly 911 models | raw Logan, `clean/911`, `clean/zones` | `clean/weather`, `clean/monthly_temperature` |
| 6 | `05b_logan_hourly_humidity` | Daily heat index and dew point | raw hourly, `clean/weather` | `clean/weather` |
| 7 | `05c_prism_tract_temperature` | PRISM daily temperature per tract | raw PRISM, tracts, `clean/zones` | `clean/weather` |
| 8 | `06a_crime_checks` | Cleans and checks police incidents; assigns tracts and heat | raw crime, `clean/heat`, `clean/zones` | `clean/crime` |
| 9 | `04_summer_excess` | Summer rise in 911 calls by tract heat | `clean/911`, `clean/zones` | `clean/summer_excess` |
| 10 | `04b_block_summer_excess` | Same by census block | raw 911 blocks, `clean/heat` | `clean/summer_excess_blocks` |
| 11 | `04c_landuse_adjustment` | Job and residential density; land-use robustness | LODES, tracts, `clean/crime`, `clean/weather`, `clean/zones` | `clean/landuse` |
| 12 | `06b_daily_heat_crime` | Main citywide daily models (DLNM, lags 0–3), curves, sensitivity, attributable | `clean/crime`, `clean/weather` | `clean/daily` |
| 13 | `06c_summer_heatwaves_hot_nights` | Hot days, heat waves, hot nights; night vs day | `clean/daily`, `clean/weather` | `clean/daily/summer` |
| 14 | `06d_day_night_by_place` | Day-to-night shift by place | `clean/crime`, `clean/weather` | `clean/daily/day_night_place` |
| 15 | `06e_heat_island_rates_and_pooled_test` | Heat-island rates and pooled test | `clean/crime`, `clean/daily`, `clean/heat/polygons` | `clean/daily/heat_island_tests` |
| 16 | `06f_inland_stations` | Robustness: inland stations | raw inland, `clean/daily` | `clean/weather`, `clean/daily/inland_stations` |
| 17 | `06g_tract_temperature_effects` | Tract × day models with PRISM | `clean/crime`, `clean/weather`, `clean/landuse` | `clean/daily/tract_prism` |
| 18 | `06h_ses_effect_modification` | Heat effect by poverty and other SES measures | `clean/crime`, `clean/landuse`, `clean/zones` | `clean/daily/ses_modification` |
| 19 | `06i_night_day_by_temperature_source` | Night vs day with Logan, inland and PRISM | `clean/daily`, `clean/weather` | `clean/daily/night_day_sources` |
| 20 | `06k_shots_fired_checks` | Shots Fired checks and matching | raw Shots Fired, `clean/crime` | `clean/shots_fired` |
| 21 | `06l_gunfire_heat` | Gunfire outcomes (shots fired, shooting victims, all gunfire) | raw Shots Fired, `clean/crime`, `clean/weather` | `clean/daily/gunfire` |
| 22 | `08_density_landcover` | Density by heat zone and density checks; 2024 land cover | raw canopy, `clean/landuse`, `clean/crime`, `06h` output | `clean/landcover`, `clean/daily/density_modification` |
| 23 | `08b_landcover_2019_raster` | 2019 land cover on 2020 tracts from the raster; validated on 2024 | raw canopy rasters, tracts, `clean/landuse` | `clean/landcover` |
| 24 | `09_modification_extras` | Extra incidents by poverty fifth, tests, bands, canopy modifier, Choi comparison | `clean/crime`, `clean/landcover`, `clean/landuse`, `clean/daily`, `clean/daily/gunfire` | `clean/daily/modification_extra` |
| 24b | `10_covid_sensitivity` | Headline results re-fitted leaving out 2020 and the pandemic period (Mar 10, 2020 – Jun 15, 2021); checks the main models reproduce | `clean/daily`, `clean/daily/gunfire`, `clean/crime`, `clean/landuse`, `clean/zones`, `clean/landcover`, `clean/weather` | `clean/daily/covid_sensitivity` |
| 24c | `11_future_summers` | What-if scenario: Heat Plan projected hot days × today's hot-day effects | `raw/heat_plan/heat_plan_projections.csv`, `clean/daily`, `clean/daily/summer`, `clean/daily/gunfire`, `clean/weather` | `clean/future` |
| 24d | `12_cooling_access` | Distance from residents (2020 blocks) to 2026 cooling centers, BCYF centers, pools and libraries, by heat zone and poverty fifth; cooling-center hours | `raw/cooling`, `raw/tracts`, `clean/zones`, `clean/landcover` (tigris blocks) | `clean/cooling` |
| 25 | `07_export_site_data` | Main website data (must run before 07b and 07d) | most `clean/` outputs | `data/site` |
| 26 | `07b_thermometer_export` | Thermometer map and poverty-fifth layer | `clean/weather`, `clean/landuse`, `data/site/tracts.geojson` | `data/site` |
| 27 | `07c_day_cores_and_neighborhoods` | 3 pm cores and neighbourhood names | `clean/heat`, raw neighbourhoods | `data/site` |
| 28 | `07d_landcover_export` | Land cover and density for the site | `clean/landcover`, `data/site/tracts.geojson` | `data/site` |
| 29 | `07e_equity_canopy_export` | Extra incidents, canopy and Choi comparison for the site | `clean/daily/modification_extra` | `data/site` |
| 30 | `07f_covid_export` | COVID-19 sensitivity results for the site | `clean/daily/covid_sensitivity` | `data/site` |
| 31 | `07g_cooling_export` | Cooling access results and cooling-space locations for the site | `clean/cooling` | `data/site` |
| 32 | `07h_threshold_export` | 90 °F and 80 °F threshold-day results for the site | `clean/daily/summer`, `clean/daily/gunfire`, `clean/future` | `data/site` |

The numbering is historical, so the run order is not strictly numeric:
`05` builds the weather file that `04c` and all `06` files need, `06a` builds
the incident file that `04c` uses, and the `07` exports run last.

After knitting the `07` files, the website (`site/`) is updated by copying the
new `data/site/` files into `site/data/` (done by Claude Code in this project).

## Recording package versions (renv)

Done once, in the RStudio Console, with the project root as the working
directory:

```r
install.packages("renv")
renv::init()
```

`renv::init()` finds the packages used in `rmd/`, records their versions in
`renv.lock`, and sets up a project library. After adding or updating a
package later, run `renv::snapshot()`. To rebuild the same package versions
on another computer, open the project and run `renv::restore()`. To stop
using renv for this project, run `renv::deactivate()`.
