"""Regenerate the compact snapshots from two public files. Optional and offline.

Download the USGS response and Natural Earth land GeoJSON linked in DATA.md.
Run python3 tools/catalog.py path/to/earthquakes.geojson path/to/land.geojson
A revised catalog should be inspected before replacing the published snapshot.
"""
from pathlib import Path
import datetime
import json
import sys

out = Path(__file__).resolve().parent.parent / "data"
day0 = datetime.datetime(2025, 6, 1, tzinfo=datetime.timezone.utc).timestamp() * 1000
day30 = day0 + 30 * 86_400_000

def store(name, items):
    text = "[\n" + ",\n".join("  " + json.dumps(a, ensure_ascii=False) for a in items) + "\n]\n"
    (out / name).write_text(text, encoding="utf-8")

def main(events, land):
    notes = []
    for feature in json.loads(Path(events).read_text())["features"]:
        item = feature["properties"]
        if not day0 <= item["time"] < day30:
            continue
        assert item["type"] == "earthquake" and item["status"] == "reviewed"
        assert item["net"] == "hv" and item["mag"] < 2.5
        lon, lat, depth = feature["geometry"]["coordinates"]
        notes.append([feature["id"], item["time"], round(lon, 5), round(lat, 5),
                      round(depth, 2), item["mag"], item["magType"]])
    notes.sort(key=lambda event: (event[1], event[0]))
    assert len({row[0] for row in notes}) == len(notes) == 74
    islands = []
    for feature in json.loads(Path(land).read_text())["features"]:
        g = feature["geometry"]
        polygons = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        for polygon in polygons:
            outer = polygon[0]
            lons, lats = zip(*outer)
            if (-156.4 < min(lons) < -155.95 and -155.1 < max(lons) < -154.7
                    and 18.7 < min(lats) < 19.2 and 19.9 < max(lats) < 20.4):
                islands.append([[round(x, 5), round(y, 5)] for x, y in outer])
    assert len(islands) == 1 and islands[0][0] == islands[0][-1]
    store("june.json", notes)
    store("island.json", islands[0])
    print(len(notes), "reviewed events,", len(islands[0]), "points on the coast")

if __name__ == "__main__":
    main(*sys.argv[1:])
