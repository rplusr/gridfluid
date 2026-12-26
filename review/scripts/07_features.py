"""Section 5. usage: 07_features.py Cut Weight. Shapes each feature with HarfBuzz and measures ligatures and accents."""
from shapes import *
import uharfbuzz as hb, unicodedata as U
cut, w = sys.argv[1:3]; f = ttf(cut, w); face = hb.Face(path(cut, w).read_bytes()); font = hb.Font(face); A = load(cut, w); G = by_char(cut, w); order = f.getGlyphOrder()
def shape(t, **ft):
    b = hb.Buffer(); b.add_str(t); b.guess_segment_properties(); hb.shape(font, b, ft); return [order[i.codepoint] for i in b.glyph_infos], [p.x_advance / 2 for p in b.glyph_positions]
print(f"== {cut} {w}"); tags = sorted({r.FeatureTag for r in f["GSUB"].table.FeatureList.FeatureRecord}) if "GSUB" in f else []; gp = sorted({r.FeatureTag for r in f["GPOS"].table.FeatureList.FeatureRecord}) if "GPOS" in f else []; print("  GSUB", tags, "GPOS", gp, "GDEF" in f)
for t in tags:
    n = []; [n.append((r.Feature)) for r in f["GSUB"].table.FeatureList.FeatureRecord if r.FeatureTag == t]; subs = {}
    for i in {i for x in n for i in x.LookupListIndex}:
        for s in f["GSUB"].table.LookupList.Lookup[i].SubTable:
            s = getattr(s, "ExtSubTable", s)
            if hasattr(s, "mapping"): subs.update(s.mapping)
            if hasattr(s, "ligatures"): subs.update({(a, *l.Component): l.LigGlyph for a, ls in s.ligatures.items() for l in ls})
    ok = bad = 0; cm = {n: chr(c) for c, n in f.getBestCmap().items()}
    for a, z in subs.items():
        t_ = "".join(cm.get(x, "") for x in (a if isinstance(a, tuple) else (a,)))
        if len(t_) != (len(a) if isinstance(a, tuple) else 1): continue
        got = shape(t_, **{t: True, **({"tnum": True} if False else {})})[0]; ok += got == [z]; bad += got != [z]
    print(f"  {t}: {len(subs)} substitutions, {ok} confirmed in HarfBuzz, {bad} not" + ("" if not bad else " " + str([a for a in subs][:3])))
for t in ("tt", "ff", "ft", "fi", "fl", "ffi", "ffl", "fj", "tf", "ti", "fff", "ttt"): print("   ", t, shape(t))
print("    14:10", shape("14:10")[0], "| combining e+acute", shape("e\u0301")[0], "| i+acute", shape("i\u0301")[0])
P = PENS[w]
def stems(n, y): r = A[n]["shape"].intersection(LineString([(-50, y), (1500, y)])); return [round((q.bounds[0] + q.bounds[2]) / 2) for q in sorted(getattr(r, "geoms", [r]), key=lambda q: q.bounds[0])]
nn = A["n"]["adv"] - (stems("n", 200)[-1] - stems("n", 200)[0]); print(f"  n stem to stem inside {stems('n',200)[-1]-stems('n',200)[0]}, across a gap {nn:.0f}")
for lig in ("tt", "ff", "ft"):
    g, adv = shape(lig, liga=True, clig=True)
    if len(g) == 1: s = stems(g[0], 300); a, b = lig; g2, ad = shape(lig, liga=False); sep = ad[0] + stems(g2[1], 300)[0] - stems(g2[0], 300)[0]; print(f"  {lig}: ligature stem to stem {s[-1]-s[0]}, separate letters {sep:.0f}, ligature width {adv[0]:.0f} against {sum(ad):.0f}")
# accents: gap to the letter, off centre, collisions, dots left behind
rows = []
for c, g in G.items():
    d = U.normalize("NFD", c)
    if len(d) < 2 or d[0] not in G or g["shape"] is None: continue
    ps = list(getattr(g["shape"], "geoms", [g["shape"]])); h = G[d[0] if d[0] not in "ij" else {"i": "ı", "j": "ȷ"}.get(d[0]) if {"i": "ı", "j": "ȷ"}.get(d[0]) in G else d[0]]["shape"].bounds; top = h[3]
    up = [p for p in ps if p.bounds[1] > top - 25 and p.centroid.y > top]
    if up: x0, x1 = min(p.bounds[0] for p in up), max(p.bounds[2] for p in up); body = [p for p in ps if p not in up]; bx = (min(p.bounds[0] for p in body), max(p.bounds[2] for p in body)); gap = min(p.distance(q) for p in up for q in body); near = min([p.distance(q) for i, p in enumerate(up) for q in up[i + 1:]], default=99); rows.append((c, round(gap), round((x0 + x1) / 2 - sum(bx) / 2), round(max(p.bounds[3] for p in up)), round(near), len(up)))
    elif not set(d[1:]) & set("\u0327\u0328\u0326\u0323\u0338\u031b"): rows.append((c, 0, 0, round(g["shape"].bounds[3]), 0, 0))
print("  accents not separate from the letter:", "".join(r[0] for r in rows if r[5] == 0)); rows = [r for r in rows if r[5]]
print("  smallest gap to letter:", sorted(rows, key=lambda r: r[1])[:14], "\n  largest gap:", sorted(rows, key=lambda r: -r[1])[:8], "\n  furthest off centre:", sorted(rows, key=lambda r: -abs(r[2]))[:18], "\n  marks nearest each other (parts touching show as one):", sorted(rows, key=lambda r: r[4])[:12], "\n  highest:", sorted(rows, key=lambda r: -r[3])[:4])
