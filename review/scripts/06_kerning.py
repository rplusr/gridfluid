"""Section 4: values, evenness after kerning, contradictions, collisions of every pair. usage: 06_kerning.py Cut Weight"""
from shapes import *
import uharfbuzz as hb
from shapely.strtree import STRtree
cut, w = sys.argv[1:3]; A = load(cut, w); G = by_char(cut, w); f = ttf(cut, w); pairs, classes = {}, []
if "GPOS" in f:
    for lk in f["GPOS"].table.LookupList.Lookup:
        for t in lk.SubTable:
            t = getattr(t, "ExtSubTable", t)
            if t.LookupType != 2: continue
            if t.Format == 1:
                for a, ps in zip(t.Coverage.glyphs, t.PairSet):
                    for p in ps.PairValueRecord: pairs.setdefault((a, p.SecondGlyph), p.Value1.XAdvance / 2 if p.Value1 else 0)
            else:
                c1, c2 = {}, {}; [c1.setdefault(t.ClassDef1.classDefs.get(g, 0), []).append(g) for g in t.Coverage.glyphs]; [c2.setdefault(k, []).append(g) for g, k in t.ClassDef2.classDefs.items()]; classes.append((len(c1), len(c2)))
                for i, r in enumerate(t.Class1Record):
                    for j, s in enumerate(r.Class2Record):
                        v = s.Value1.XAdvance / 2 if s.Value1 and getattr(s.Value1, "XAdvance", 0) else 0
                        for a in c1.get(i, []):
                            for b in c2.get(j, []): pairs.setdefault((a, b), v)
nm = {g["ch"]: n for n, g in A.items() if g["ch"]}; K = lambda p: pairs.get((nm[p[0]], nm[p[1]]), 0)
v = [q for q in pairs.values() if q]; print(f"== {cut} {w}: class subtables {classes}, {len(v)} glyph pairs with a value, range {min(v, default=0)} to {max(v, default=0)}; under 5 units (redundant) {sum(abs(q) < 5 for q in v)}")
T = "To Ta Te Ya Yo Wa We Va Av AV AY AT LT LY L’ P. F, r, r. y, w. f) f’ Kw ry ra ro re rn rr fa fo ff fi fl ft tt AA AZ TA VA WA LV OA AO DA Tr Ty Ev Zo Eu Xo Ko ko vo ov xo ey yo 11 17 74 14 41 “A A” L- T- -T".split()
m = {"U": np.mean([white(G[p[0]], G[p[1]], K(p)) for p in ("HH", "HO", "OH", "OO")]), "l": np.mean([white(G[p[0]], G[p[1]], K(p)) for p in ("nn", "no", "on", "oo")])}
print("  test pairs, kern | white against reference | nearest:", "  ".join(f"{p} {K(p):.0f}|{white(G[p[0]],G[p[1]],K(p)) - m['U' if p[0].isupper() and p[1].isupper() else 'l']:+.0f}|{nearest(G[p[0]],G[p[1]],K(p)):.0f}" for p in T))
if cut == "Sans":
    for X, Y, r, n in ((LETTERS[:26],) * 2 + ("U", "capitals"), (LETTERS[26:52],) * 2 + ("l", "lowercase"), (LETTERS[:26], LETTERS[26:52], "l", "capital then lowercase")):
        o = sorted(((white(G[a], G[b], K(a + b)) - m[r], a + b) for a in X for b in Y)); d = np.array([q[0] for q in o]); print(f"  after kerning, {n}: sd {d.std():.0f}; tightest " + " ".join(f"{p} {q:+.0f}" for q, p in o[:12]) + " | loosest " + " ".join(f"{p} {q:+.0f}" for q, p in o[::-1][:12]))
# does an accented letter kern like its base
import unicodedata as U
bad = []
for c, n in nm.items():
    d = U.normalize("NFD", c)
    if len(d) > 1 and d[0] in nm:
        for x in "TVYAovnHO.":
            for p, q in ((c + x, d[0] + x), (x + c, x + d[0])):
                if K(p) != K(q): bad.append((p, K(p), q, K(q)))
print("  accented letters that kern unlike their base:", len(bad), bad[:12])
# all pairs, by distance, only where the shapes can come near
N = [n for n, g in A.items() if g["shape"] is not None and g["ch"] and ord(g["ch"]) < 0xE000 and not 0x2100 < ord(g["ch"]) < 0x2BFF and ord(g["ch"]) < 0x1F000]; lim = .45 * PENS[w]; hits = []
B = {n: A[n]["shape"].simplify(.4) for n in N}; tree = STRtree([B[n] for n in N])
from shapely import distance
import shapely
for a in N:
    ks = {}
    for i, b in enumerate(N): ks.setdefault(pairs.get((a, b), 0), []).append(i)
    for k, ix in ks.items():
        s = affinity.translate(B[a], -(A[a]["adv"] + k), 0); near = set(tree.query(s, "dwithin", lim)) & set(ix)
        for i in near: hits.append((round(shapely.distance(s, B[N[i]]), 1), a, N[i]))
hits.sort(); touch = [h for h in hits if h[0] <= 0]; print(f"  collision scan, {len(N)**2} pairs: touching {len(touch)}, nearer than {lim:.0f}: {len(hits)}"); uniq = {}; [uniq.setdefault((h[1][:1] if len(h[1]) < 1 else h[1], ), []).append(h) for h in hits]
print("    ", " ".join(f"{A[a]['ch']}{A[b]['ch']} {d}" for d, a, b in hits[:60]))
(REVIEW / "data" / f"kerning-{cut}-{w}.json").write_text(json.dumps(dict(pairs={f"{a} {b}": v for (a, b), v in pairs.items() if v and len(A[a]['ch'] or 'xx') == 1 and (A[a]['ch'] or '') in LETTERS and (A[b]['ch'] or '?') in LETTERS + ".,-’"}, hits=hits)))
