"""Point, handle, smoothness and topology checks. usage: 02_geometry.py Cut Weight. Checks the merged cubics and the shipped TrueType outline."""
from common import *
from collections import defaultdict
cut, w = sys.argv[1:3]; F = defaultdict(list); f = ttf(cut, w); k = 1000 / f["head"].unitsPerEm; gl = f["glyf"]; cm = f.getBestCmap()
def audit(name, cs, kind):
    for ci, c in enumerate(cs):
        n = len(c)
        for i, s in enumerate(c):
            A, B = s[0], s[-1]; L = np.hypot(*(B - A)); add = lambda t, v, at=A: F[kind + t].append((name, round(float(v), 3), [round(float(x), 1) for x in at]))
            if L < 1e-6: add("duplicate point", 0)
            elif L < 3: add("tiny segment (under 3)", L)
            if len(s) > 2:
                h = [np.hypot(*(s[1] - A)), np.hypot(*(B - s[-2]))]
                if kind == "cubic: ":
                    for v, at in zip(h, (A, B)):
                        if v < 1e-6: add("zero handle", v, at)
                        elif v < 1: add("near-zero handle (under 1)", v, at)
                    # handles must not pass the point where their directions meet
                    a, b = tangent(s, 0), -tangent(s, 1); D = a[0] * b[1] - a[1] * b[0]
                    if abs(D) > .02:
                        r = B - A; u = (r[0] * b[1] - r[1] * b[0]) / D; v = (r[0] * a[1] - r[1] * a[0]) / D
                        if u > 0 and v > 0 and (h[0] > u * 1.02 + .3 or h[1] > v * 1.02 + .3): add("handles cross", max(h[0] / u, h[1] / v))
                    # inflection inside a segment
                    q = curvature(s, np.linspace(.03, .97, 40)); 
                    if q.min() < -2e-5 and q.max() > 2e-5: add("inflection inside a segment", q.max() - q.min())
                    for v, at, d in ((h[0], A, s[1] - A), (h[1], B, B - s[-2])):
                        g = min(abs(np.degrees(np.arctan2(d[1], d[0])) % 90), 90 - abs(np.degrees(np.arctan2(d[1], d[0])) % 90)) if v > 1 else 0
                        if .05 < g < 2: add("handle almost but not axis aligned", g, at)
                P = bez(s, np.linspace(0, 1, 33)); lo, hi = np.minimum(A, B), np.maximum(A, B); m = max((lo - P.min(0)).max(), (P.max(0) - hi).max())
                if m > .5: add("missing extreme point", m)
            s2 = c[(i + 1) % n]; a, b = tangent(s, 1), tangent(s2, 0); T = turn(a, b)
            if .5 < T < 25: add("tangent break 0.5 to 25 deg", T, B)
            if len(s) == 2 and len(s2) == 2 and T < .05: add("redundant point on a line", T, B)
            if kind == "cubic: " and T < .5:
                x, y = curvature(s, [1.])[0] * 1000, curvature(s2, [0.])[0] * 1000
                if abs(x - y) > max(.4, .1 * max(abs(x), abs(y))): add("curvature jump at a smooth point", abs(x - y), B)
                if x * y < 0 and min(abs(x), abs(y)) > .4: add("curvature flips sign at a point", abs(x - y), B)
for ch, cmds in merged(cut, w).items(): audit(label(ch), segments(cmds), "cubic: ")
from shapely.geometry import Polygon
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
for n in f.getGlyphOrder():
    g = gl[n]
    if g.numberOfContours <= 0: continue
    rp = RecordingPen(); f.getGlyphSet()[n].draw(rp); cs, at, st = [], None, None
    for op, a in rp.value:
        if op == "moveTo": cs.append([]); at = st = np.array(a[0], float) * k
        elif op == "lineTo": q = np.array(a[0], float) * k; cs[-1].append(np.array([at, q])); at = q
        elif op == "qCurveTo":
            pts = [np.array(p, float) * k for p in a if p is not None]
            if a[-1] is None: pts = pts + [(pts[0] + pts[-1]) / 2]; at = st = pts[-1]
            for i in range(len(pts) - 1): e = pts[i + 1] if i == len(pts) - 2 else (pts[i] + pts[i + 1]) / 2; cs[-1].append(np.array([at, pts[i], e])); at = e
        elif op == "closePath" and np.hypot(*(at - st)) > 1e-6: cs[-1].append(np.array([at, st]))
        elif op == "endPath": F["ttf: open path"].append((n, 0, []))
    audit(n, cs, "ttf: ")
    # direction and self-intersection
    ps = [Polygon(np.vstack([bez(s, np.linspace(0, 1, 12 if len(s) > 2 else 2))[:-1] for s in c])) for c in cs]
    for i, p in enumerate(ps):
        if not p.is_valid: F["ttf: self-intersection"].append((n, 0, []))
        depth = sum(q.is_valid and p.is_valid and q is not p and q.contains(p.representative_point()) and q.area > p.area for q in ps); want = depth % 2 == 1      # TrueType: outer clockwise
        if p.exterior.is_ccw != want: F["ttf: wrong direction"].append((n, depth, []))
        if p.area < 120: F["ttf: speck or pinhole contour"].append((n, round(p.area, 1), [round(v) for v in p.centroid.coords[0]]))
        for q in ps[i + 1:]:
            if p.is_valid and q.is_valid and p.boundary.intersects(q.boundary): F["ttf: contours touch or overlap"].append((n, 0, []))
(REVIEW / "data" / f"geometry-{cut}-{w}.json").write_text(json.dumps(F, indent=0, ensure_ascii=False))
print(f"== {cut} {w}")
for t in sorted(F): v = sorted(F[t], key=lambda r: -r[1]); print(f"  {t}: {len(v)} in {len({r[0] for r in v})} glyphs; ", "; ".join(f"{r[0]} {r[1]} {r[2]}" for r in v[:6]))
