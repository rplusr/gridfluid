"""Self-review of the built fonts: python3 plotter/review.py
Measures what a proof shows the eye: width classes, evenness of grey, spacing rhythm."""
from pathlib import Path
from statistics import mean, pstdev
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont
LC, UC = "abcdefghijklmnopqrstuvwxyz", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
CLASSES = {"round caps": "OCGQ", "square caps": "HNUDT", "diagonal caps": "AVXY", "narrow caps": "BEFLPRSKZ", "round lower": "oce", "bowls": "bdpqg", "arches": "nhu", "diagonals": "vxyz", "figures": "023456789"}
for path in sorted(Path(__file__).parent.glob("fonts/*/*.ttf")):
    if not any(w in path.name for w in ("Regular", "Bold")): continue
    f = TTFont(path); gs, cm, up = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm / 1000
    def m(c):
        a, b = AreaPen(gs), BoundsPen(gs); gs[cm[ord(c)]].draw(a); gs[cm[ord(c)]].draw(b); return abs(a.value) / up**2, [v / up for v in b.bounds], gs[cm[ord(c)]].width / up
    print(f"\n{path.stem}")
    for k, cs in CLASSES.items():
        w = [m(c)[1][2] - m(c)[1][0] for c in cs]; print(f"  {k:14}" + "  ".join(f"{c} {x:.0f}" for c, x in zip(cs, w)) + f"   spread {100 * (max(w) - min(w)) / mean(w):.0f}%")
    for name, cs, h in (("lower grey", LC, 500), ("caps grey", UC, 700)):
        g = {c: m(c)[0] / (m(c)[2] * h) for c in cs}; a = mean(g.values()); out = sorted((c for c in cs if abs(g[c] / a - 1) > .2), key=lambda c: g[c])
        print(f"  {name}: {a:.3f}, varies {100 * pstdev(g.values()) / a:.0f}%, outliers " + (" ".join(f"{c}{100 * (g[c] / a - 1):+.0f}%" for c in out) or "none"))
