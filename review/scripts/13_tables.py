"""Sidebearing table for all weights and the kerning classes of a font set. usage: 13_tables.py  (GRIDFLUID_SRC picks the set)"""
from shapes import *
for w in ("Regular", "Bold"):
    f = ttf("Sans", w); L = next(getattr(t, "ExtSubTable", t) for l in f["GPOS"].table.LookupList.Lookup for t in l.SubTable if getattr(getattr(t, "ExtSubTable", t), "Format", 0) == 2); inv = {n: chr(c) for c, n in f.getBestCmap().items()}
    A, B = {}, {}; [A.setdefault(L.ClassDef1.classDefs.get(g, 0), []).append(g) for g in L.Coverage.glyphs]; [B.setdefault(k, []).append(g) for g, k in L.ClassDef2.classDefs.items()]
    nm = lambda gs: "".join(sorted(inv.get(g, "") for g in gs if len(inv.get(g, "")) and (inv[g] in LETTERS or inv[g] in ".,:;-–—‘’“”'\"/()[]{}?!«»‹›")))
    with open(REVIEW / "data" / f"kern-classes-{w}.txt", "w") as o:
        for i, r in enumerate(L.Class1Record):
            v = [f"{nm(B.get(j, []))} {int(s.Value1.XAdvance / 2)}" for j, s in enumerate(r.Class2Record) if s.Value1 and getattr(s.Value1, "XAdvance", 0) and nm(B.get(j, []))]
            if v and nm(A.get(i, [])): print(f"[{nm(A[i])}]  " + "  |  ".join(v), file=o)
with open(REVIEW / "data" / "sidebearings-proposed.csv", "w") as o:
    ws = ("Regular", "Bold"); print("cut,glyph," + ",".join(f"{w} left,{w} right,{w} advance" for w in ws), file=o)
    for cut in CUTS:
        G = {w: by_char(cut, w) for w in ws}
        for c in LETTERS + "ïîĩīĭï": print(cut, c, *[v for w in ws for v in (f"{G[w][c]['shape'].bounds[0]:.0f}", f"{G[w][c]['adv'] - G[w][c]['shape'].bounds[2]:.0f}", f"{G[w][c]['adv']:.0f}")], sep=",", file=o)
