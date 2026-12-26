"""Metrics for every weight, and whether the built fonts match a clean rebuild. usage: 01_setup.py [rebuilt fonts folder]"""
from common import *
from fontTools.pens.recordingPen import RecordingPen
out = []
for cut in CUTS:
    for w in WEIGHTS:
        f = ttf(cut, w); u = f["head"].unitsPerEm; k = 1000 / u; g = f["glyf"]; c = f.getBestCmap(); o = f["OS/2"]; h = f["hhea"]
        b = lambda ch: g[c[ord(ch)]]; Y = lambda ch, e: getattr(b(ch), e) * k
        m = merged(cut, w); P = {ch: polygon(segments(m[ch])) for ch in "HnoOi"}
        from shapely.geometry import LineString
        def stem(ch, y): x = P[ch].intersection(LineString([(-500, y), (1500, y)])); x = list(getattr(x, "geoms", [x]))[0]; return x.bounds[2] - x.bounds[0]
        def bar(ch, x): x = P[ch].intersection(LineString([(x, -500), (x, 1500)])); x = list(getattr(x, "geoms", [x]))[0]; return x.bounds[3] - x.bounds[1]
        dot = sorted(P["i"].geoms, key=lambda p: -p.bounds[1])[0].bounds
        row = dict(font=f"{cut} {w}", version=f["name"].getDebugName(5), upm=u, cap=Y("H", "yMax"), x=Y("x", "yMax"), asc=Y("h", "yMax"), desc=Y("p", "yMin"), hhea=[h.ascent * k, h.descent * k], win=[o.usWinAscent * k, o.usWinDescent * k], sx=o.sxHeight * k, sc=o.sCapHeight * k,
            baseH=Y("H", "yMin"), over_o=[Y("o", "yMin") - Y("x", "yMin"), Y("o", "yMax") - Y("x", "yMax")], over_O=[Y("O", "yMin") - Y("H", "yMin"), Y("O", "yMax") - Y("H", "yMax")],
            H_stem=round(stem("H", 150), 1), n_stem=round(stem("n", 100), 1), O_side=round(stem("O", 350), 1), O_top=round(bar("O", 300), 1), o_side=round(stem("o", 250), 1), o_top=round(bar("o", 300), 1), H_bar=round(bar("H", 300), 1),
            terminal=[source()[cut, w]["H"]["strokes"][0]["pen"] / 2, round(source()[cut, w]["H"]["strokes"][0]["pen"] / 2 * source()[cut, w]["H"]["strokes"][0]["f"], 1)], dot=[round(dot[2] - dot[0], 1), round(dot[3] - dot[1], 1)], glyphs=len(f.getGlyphOrder()))
        if sys.argv[1:]:
            from fontTools.ttLib import TTFont
            r = TTFont(Path(sys.argv[1]) / f"Gridfluid{cut}" / path(cut, w).name); bad = 0
            for n in set(f.getGlyphOrder()) | set(r.getGlyphOrder()):
                if n not in f["hmtx"].metrics or n not in r["hmtx"].metrics or f["hmtx"][n] != r["hmtx"][n] or f["glyf"][n].numberOfContours != r["glyf"][n].numberOfContours or (f["glyf"][n].numberOfContours > 0 and list(f["glyf"][n].coordinates) != list(r["glyf"][n].coordinates)): bad += 1
            row["differs_from_rebuild"] = bad; row["gpos_same"] = ("GPOS" not in f and "GPOS" not in r) or f.getTableData("GPOS") == r.getTableData("GPOS")
        wf = TTFont(path(cut, w).with_suffix(".woff2")) if sys.argv[1:] else None
        if wf: row["woff2_same"] = all(list(wf["glyf"][n].coordinates) == list(f["glyf"][n].coordinates) for n in f.getGlyphOrder() if f["glyf"][n].numberOfContours > 0)
        out.append(row); print(row)
(REVIEW / "data" / "setup.json").write_text(json.dumps(out, indent=1, default=float))
