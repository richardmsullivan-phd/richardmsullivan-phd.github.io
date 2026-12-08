# Website artwork

The homepage map in `artwork/atlantic_tracks.svg` shows 156 observed North Atlantic IBTrACS hurricane tracks (2005–2024) on simplified Natural Earth coastlines. Orange marks the 33 storms that made at least one tropical-phase Atlantic landfall at major-hurricane intensity. The interactive layer in `hurricane-map.js` joins the orange paths to `artwork/storm-details.json` by IBTrACS storm ID.

The popup pairs the UTC date with wind at the strongest qualifying landfall (the earliest if tied), and lists peak tropical Atlantic wind separately. The landfall entries use `USA_RECORD=L` and `USA_WIND >= 96 kt` from `Ibtracs_2025.mat`. If the map data change, update the storm-details file and homepage caption together. The original SVG is the fallback without JavaScript.

The three research illustrations are schematic and use a 360 × 190 viewBox. Colors and line weights live in the SVGs.

The ENSO controls use the August–October [NOAA CPC Oceanic Niño Index (ERSSTv6)](https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso/oni/v6/) value for each season in `artwork/enso-seasons.json`. This is a single-season grouping (≥ +0.5 °C for El Niño, ≤ −0.5 °C for La Niña, otherwise neutral), not an official episode classification. Selecting no phases shows all 156 tracks.
