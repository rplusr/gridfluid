"""Stroke thickness along each centreline, round ends, and curve models. usage: 03_stroke.py Cut Weight"""
from common import *
from shapely.geometry import Point, LineString, Polygon
cut, w = sys.argv[1:3]; S = source()[cut, w]; rows = []; ends = []
for ch, g in S.items():
    lo, hi, tot = 9e9, 0, []
    for st in g["strokes"]:
        shape = polygon([[np.array(q).reshape(4, 2) for q in c] for c in st["raw"]], 40)
        if shape is None or shape.is_empty: continue
        edge = shape.boundary; pen = st["pen"]; cs = [np.array(c).reshape(4, 2) for c in st["curves"]]
        for c in cs:
            for p in bez(c, np.linspace(.02, .98, 15)):
                d = 2 * edge.distance(Point(p)); tot.append(d / pen); lo = min(lo, d / pen); hi = max(hi, d / pen)
        if not st["ring"] and np.hypot(*(cs[0][0] - cs[-1][3])) > .01:                    # open stroke: the end must be a half circle, tangent to its sides
            for P, T in ((cs[0][0], -tangent(cs[0], 0)), (cs[-1][3], tangent(cs[-1], 1))):
                a = np.arctan2(T[1], T[0]); r = []
                for t in np.linspace(-85, 85, 9):
                    v = np.array([np.cos(a + np.radians(t)), np.sin(a + np.radians(t))]); x = LineString([P + v * .01, P + v * pen * 3]).intersection(edge)
                    if not x.is_empty: r.append(min(np.hypot(*(np.array(q.coords[0]) - P)) for q in getattr(x, "geoms", [x])) / (pen / 2))
                ends.append((label(ch), round(min(r, default=0), 3), round(max(r, default=0), 3)))
    if tot: rows.append((label(ch), round(lo, 3), round(hi, 3), round(float(np.mean(tot)), 4), g["strokes"][0]["pen"], g["strokes"][0]["f"]))
bad = [r for r in rows if r[1] < .98 or r[2] > 1.02]; be = [e for e in ends if e[1] < .98 or e[2] > 1.02]
print(f"== {cut} {w}: {len(rows)} glyphs, thickness off by over 2%: {len(bad)}; ends {len(ends)}, not a true half circle: {len(be)}; vertical squash {rows[0][5]:.3f}")
print("  thickness:", sorted(bad, key=lambda r: r[1] if r[1] < .98 else 2 - r[2])[:14]); print("  ends:", sorted(be, key=lambda r: min(r[1], 2 - r[2]))[:14])
pens = {}; [pens.setdefault(round(r[4], 1), []).append(r[0]) for r in rows if len(r[0]) == 1 and r[0] in LETTERS]; print("  pen per letter:", {k: "".join(v) for k, v in sorted(pens.items())})
(REVIEW / "data" / f"stroke-{cut}-{w}.json").write_text(json.dumps(dict(thickness=rows, ends=ends), ensure_ascii=False))
