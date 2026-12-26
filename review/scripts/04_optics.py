"""Section 2. usage: 04_optics.py Cut Weight"""
from shapes import *
cut, w = sys.argv[1:3]; G = by_char(cut, w); P = PENS[w]; S = source()[cut, w]; R = {}
base, xh, cap = G["H"]["shape"].bounds[1], G["x"]["shape"].bounds[3], G["H"]["shape"].bounds[3]
b = {c: G[c]["shape"].bounds for c in G if G[c]["shape"] is not None}
print(f"== {cut} {w}: baseline {base} x {xh} cap {cap}")
print("  overshoot low/high:", "  ".join(f"{c} {base-b[c][1]:.0f}/{b[c][3]-(xh if c in 'oceasgnmruvwxzbdpqh' else cap):.0f}" for c in "OCGQSUJ0368952AVWMNoceasgnmruvwxzbdpq"))
def runs(c, x=None, y=None):
    l = LineString([(x, -400), (x, 1300)]) if x is not None else LineString([(-100, y), (1400, y)]); r = G[c]["shape"].intersection(l); return sorted(((g.bounds[1], g.bounds[3]) if x is not None else (g.bounds[0], g.bounds[2])) for g in getattr(r, "geoms", [r]) if not g.is_empty)
mid = lambda c, f=.5: b[c][0] + (b[c][2] - b[c][0]) * f
def waist(c, f, tall): 
    r = runs(c, x=mid(c, f)); lo, hi = base, tall; q = [(p + s) / 2 for p, s in r]; inner = [v for v in q if lo + .22 * (hi - lo) < v < hi - .22 * (hi - lo)]; return round((inner[0] - lo) / (hi - lo) * 100, 1) if inner else None
print("  crossbar or waist as % of height:", {c: waist(c, f, t) for c, f, t in [("A", .5, cap), ("B", .3, cap), ("E", .5, cap), ("F", .5, cap), ("G", .7, cap), ("H", .5, cap), ("P", .4, cap), ("R", .4, cap), ("S", .5, cap), ("3", .5, cap), ("8", .5, cap), ("e", .5, xh), ("s", .5, xh), ("a", .45, xh)]})
def bowls(c, tall):
    p = G[c]["prof"]; m = (base + tall) / 2; W = lambda ys: max(p[y][1] - p[y][0] for y in p if ys(y)); R_ = lambda ys: max(p[y][1] for y in p if ys(y)); t, l = (lambda y: y > m + 40), (lambda y: y < m - 40); return f"{W(t):.0f}/{W(l):.0f} right edge {R_(t):.0f}/{R_(l):.0f}"
print("  upper/lower bowl width:", {c: bowls(c, t) for c, t in (("B", cap), ("S", cap), ("s", xh), ("3", cap), ("8", cap))})
width = lambda c: b[c][2] - b[c][0]
for g in ("noaesucdbpqhgvxyzkrtfmw", "HOESRCGDQUBPNTAVXYZKLFJMW", "0123456789"): print("  ink width:", "  ".join(f"{c} {width(c):.0f}" for c in g))
den = {c: G[c]["shape"].area / (width(c) * (b[c][3] - b[c][1])) * 100 for c in LETTERS + "&@%#$§ßæœÆŒ"}
for g, r in (("abcdeghkmnopqrsuvwxyzßæœ", "n"), ("ABCDEFGHJKLMNOPQRSTUVWXYZÆŒ", "H"), ("0123456789&@%#$§", "0")):
    m = np.median([den[c] for c in g]); print(f"  ink share of own box, median {m:.0f}%:", "  ".join(f"{c} {den[c]:.0f}" for c in sorted(g, key=lambda c: -den[c])))
dots = {}
for c in "ij.:;!?ä÷…":
    q = [p for p in getattr(G[c]["shape"], "geoms", [G[c]["shape"]]) if abs((p.bounds[2] - p.bounds[0]) - (p.bounds[3] - p.bounds[1])) < 12 and p.area < 40000]; q and dots.setdefault(c, " ".join(f"{p.bounds[2]-p.bounds[0]:.0f}@{p.bounds[1]:.0f}" for p in q))
print("  dots diameter@bottom:", dots)
# terminals: which way each open stroke leaves, from the centreline
T = {}
for c in "acefgjrstyJSCG23569":
    for i, st in enumerate(S[c]["strokes"]):
        if st["ring"]: continue
        q = [np.array(v).reshape(4, 2) for v in st["curves"]]; T.setdefault(c, []).append([round(float(np.degrees(np.arctan2(*(t[::-1])))) % 360) for t in (-tangent(q[0], 0), tangent(q[-1], 1))])
print("  direction each stroke end points (degrees, 0 right, 90 up):", T)
# one number for each quarter curve: handle length over radius that would give the same corner. A circle is 0.552, higher is squarer
def quads(c):
    out = []
    for st in S[c]["strokes"]:
        p = np.vstack([bez(np.array(v).reshape(4, 2), np.linspace(0, 1, 60)) for v in st["curves"]]); d = np.diff(p, axis=0); keep = np.hypot(*d.T) > 1e-3; a = np.degrees(np.arctan2(d[keep][:, 1], d[keep][:, 0])) % 90; p = p[:-1][keep]; i = 0
        if np.hypot(*(p[0] - p[-1])) < 60 and st["ring"] or np.hypot(*(p[0] - p[-1])) < .1: p = np.vstack([p, p]); a = np.r_[a, a]; d = np.vstack([d[keep]] * 2); keep = np.ones(len(d), bool)
        ax = np.minimum(a, 90 - a) < 1.6
        while i < len(ax):
            if not ax[i]:
                j = i
                while j < len(ax) and not ax[j]: j += 1
                if i > 0 and j < len(ax):
                    A, B = p[i - 1], p[j]; r = abs(B - A); D0, D1 = d[keep][i - 1], d[keep][min(j, len(ax) - 1)]
                    if min(r) > 60 and abs(D0 @ D1) < .3 * np.hypot(*D0) * np.hypot(*D1):
                        O = np.array([A[0], B[1]]) if abs(D0[0]) > abs(D0[1]) else np.array([B[0], A[1]]); uv = abs(p[i:j] - O) / r; n = int(np.argmin(abs(uv[:, 0] - uv[:, 1]))); s = uv[n].mean(); out.append((round(float(8 * s - 4) / 3, 2), int(r[0]), int(r[1])))
                i = j
            i += 1
    return list(dict.fromkeys(out))
print("  equivalent handle/radius per quarter (k, rx, ry):"); [print("    ", c, quads(c)) for c in "OCGDQUPRBJocebdpqnhmuagrftj0623589"]
