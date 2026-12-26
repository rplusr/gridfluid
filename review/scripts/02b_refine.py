"""Second look at section 1 with the intended round ends and counted dots taken out. usage: 02b_refine.py Cut Weight"""
from common import *
from shapely.geometry import Point
cut, w = sys.argv[1:3]; M = merged(cut, w); S = source()[cut, w]; print(f"== {cut} {w}")
f = ttf(cut, w); g = f["glyf"]; cm = f.getBestCmap()
from fontTools.pens.areaPen import AreaPen
ap = AreaPen(); f.getGlyphSet()["H"].draw(ap); print("  direction: signed area of H", ap.value, "(TrueType wants negative, clockwise)")
main = [c for c in M if c in LETTERS + "&?!@#%$£€ßẞðþæœÆŒøØłŁ§¶~{}*" or ord(c) >= 0xE000 and len(c) == 1 and ord(c) < 0xE00F or 0xE400 <= ord(c) < 0xE410]
jump, brk, crumb, comb = [], [], [], []
for ch in main:
    pen = S[ch]["strokes"][0]["pen"]
    for c in segments(M[ch]):
        for i, s in enumerate(c):
            t = c[(i + 1) % len(c)]; T = turn(tangent(s, 1), tangent(t, 0)); L = np.hypot(*(s[-1] - s[0]))
            if L < 3: crumb.append((label(ch), round(float(L), 2), [round(float(v)) for v in s[0]]))
            if .5 < T < 25: brk.append((label(ch), round(float(T), 1), [round(float(v)) for v in s[-1]]))
            if T < .5:
                a, b = curvature(s, [1.])[0], curvature(t, [0.])[0]
                if max(abs(a), abs(b)) * pen / 2 < .8 and abs(a - b) * 1000 > .5: jump.append((label(ch), round(float(abs(a - b)) * 1000, 2), [round(float(v)) for v in s[-1]]))
for n, v in (("curvature jumps in the body of a stroke (1/1000 units)", jump), ("tangent breaks", brk), ("crumbs under 3 units", crumb)):
    d = {}; [d.setdefault(r[0], []).append(r[1:]) for r in v]; print(f"  {n}: {len(v)} in {len(d)} glyphs:", " | ".join(f"{k} x{len(q)} max {max(q)[0]} at {max(q)[1]}" for k, q in list(d.items())[:26]))
# thickness, leaving out dots and places where a stroke lies over itself
lo = {}
for ch in main:
    for st in S[ch]["strokes"]:
        if st["ring"]: continue
        e = polygon([[np.array(q).reshape(4, 2) for q in c] for c in st["raw"]], 40).boundary
        for c in st["curves"]:
            for p in bez(np.array(c).reshape(4, 2), np.linspace(0, 1, 13)): d = 2 * e.distance(Point(p)) / st["pen"]; lo[ch] = min(lo.get(ch, 9), d)
v = sorted(lo.items(), key=lambda r: r[1])[:4]; print("  thinnest place on any stroke, as a share of its pen:", [(label(a), round(b, 3)) for a, b in v])
# centreline: how the drawn curves tighten. Ratio of the tightest bend to the median bend in each curved letter
for ch in "OCGDQUPRBSJocebdpqgnhmuarsftjy0235689":
    k, at = [], []
    for st in S[ch]["strokes"]:
        for c in st["curves"]:
            c = np.array(c).reshape(4, 2)
            if np.hypot(*(c[3] - c[0])) > 1: q = np.abs(curvature(c, np.linspace(.01, .99, 21))); k += [*q]; at += [*bez(c, np.linspace(.01, .99, 21))]
    k = np.array(k) * 1000; m = np.median(k[k > .3]) if (k > .3).any() else 1; i = int(k.argmax()); comb.append(f"{ch} {k[i]:.1f}/{m:.1f} at {at[i][0]:.0f},{at[i][1]:.0f}")
print("  tightest bend / median bend (1/1000):", "  ".join(comb))
