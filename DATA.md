# From the catalog to the comb

## Where the measurements came from

Earthquake records courtesy of the [U.S. Geological Survey, Hawaiian Volcano Observatory](https://earthquake.usgs.gov/data/comcat/contributor/hvo/). The [Hawaiian Volcano Observatory network record](https://doi.org/10.7914/SN/HV) describes the contributor. Webnomous chose the music, rounded the values and built the instrument independently.

The [USGS catalog query](https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-06-01&endtime=2025-07-01&catalog=hv&eventtype=earthquake&maxmagnitude=2.49&reviewstatus=reviewed&orderby=time-asc) selects reviewed earthquakes in the HV catalog with a magnitude of at most 2.49. Our archived response, accessed December 15, 2026, contains 74 records with times in June 2025 UTC. The selection omits larger events, other catalogs and automatic reports. Catalog values can change after additional review. The music does not reproduce measured seismic waves or indicate an earthquake risk.

Each row in [june.json](data/june.json) holds the USGS ID, Unix time in milliseconds, longitude, latitude, catalog depth in km, magnitude and magnitude type. Coordinates are rounded to five decimal places and depth to two. The original value is kept when the catalog reports a negative depth. Tap a marker and open the score panel for the link to that event.

The outline in [island.json](data/island.json) comes from the [1:10 million land layer](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson) by [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/). Only the Hawaiʻi Island exterior ring remains. The 121 points are rounded to five decimal places. The screen uses a local equirectangular projection. The shore glow and diagonal hatching are decorative.

## Rebuild the snapshot

Save the linked catalog and land responses as two GeoJSON files. From the project directory, run

```sh
python3 tools/catalog.py events.geojson land.geojson
```

The original files had these SHA-256 checksums.

| File | SHA-256 |
|---|---|
| USGS response | `321b8c31d09a0da4ae0a10bb673bff6653b3bc69a518dca5d0c0adf1f81d2bd0` |
| Natural Earth land | `1ac90796408bc6ad6911d69448485d3c4dbf2190370080368a09976e1c9f7416` |

A fresh catalog query contains a new generation timestamp, so the full response checksum will differ. Compare the compact files and review any catalog changes. Playback and tests always use the checked-in snapshot and require no catalog connection.

## Map a record to paper

- **Time.** The default roll has 120 positions. Each represents a six-hour window. West-to-east and shallow-to-deep use evenly spaced positions by rank.
- **Pitch.** The default inverts depth. Longitude rises toward the east. Magnitude rises with reported size. Each option maps its observed range onto a pentatonic subset or the full diatonic comb.
- **Touch.** Magnitude also changes the pluck strength. Longitude controls stereo position. These are artistic choices. The sounds are created by a bank of decaying oscillators and a brief strike.
- **Spacing.** No neighboring lanes punch at the same instant. At most three tines pluck together. The same tine gets a gap of at least two steps. Collisions move to the nearest available position, looking ahead first on a tie. The original event time stays visible. The CSV records the position offset.
- **Paper.** Six sections of 168 mm make a 1,008 mm roll before the ends are joined. The five glue tabs overlap the next section and add no length. Four blank lead positions and two trailing positions surround the 120 playable steps. Sections start at A. The center of each hole is measured from the section’s upper left corner. CSV positions always use low C on the bottom. For a flipped strip, use 41 minus the CSV y value.

The drawing uses a 41 mm strip, two-millimeter spacing between lanes, a 6.5 mm end margin, an eight-millimeter step and two-millimeter circles. The dimensions follow [Darren Embry’s published measurements](https://github.com/dse/music-box-paper) and [a second 15-note reference](https://apps.junho85.pe.kr/music-box-strip/). The program draws its own template. Verify the gauge and orientation on your own mechanism first. We have checked the digital geometry only.
