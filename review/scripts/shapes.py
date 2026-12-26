"""Final glyph shapes from the shipped TrueType files, with spacing. White measured by scanline."""
from common import *
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import LineString
from shapely import affinity
STEP = 10
def load(cut, w):
    key = CACHE / f"shapes-{hash_dir()}-{cut}-{w}.pkl"
    if key.exists(): return pickle.loads(key.read_bytes())
    f = ttf(cut, w); k = 1000 / f["head"].unitsPerEm; gs = f.getGlyphSet(); cm = {}; [cm.setdefault(n, chr(c)) for c, n in f.getBestCmap().items()]; out = {}
    for n in f.getGlyphOrder():
        rp = DecomposingRecordingPen(gs); gs[n].draw(rp); cs = []
        for op, a in rp.value:
            if op == "moveTo": cs.append([]); at = st = np.array(a[0], float) * k
            elif op == "lineTo": q = np.array(a[0], float) * k; cs[-1].append(np.array([at, q])); at = q
            elif op == "qCurveTo":
                pts = [np.array(p, float) * k for p in a if p is not None]
                if a[-1] is None: pts += [(pts[0] + pts[-1]) / 2]; at = st = pts[-1]
                for i in range(len(pts) - 1): e = pts[i + 1] if i == len(pts) - 2 else (pts[i] + pts[i + 1]) / 2; cs[-1].append(np.array([at, pts[i], e])); at = e
            elif op == "closePath" and np.hypot(*(at - st)) > 1e-6: cs[-1].append(np.array([at, st]))
        out[n] = dict(ch=cm.get(n), adv=f["hmtx"][n][0] * k, shape=polygon(cs, 9) if cs else None)
        s = out[n]["shape"]; L = {}
        if s is not None and not s.is_empty:
            x0, y0, x1, y1 = s.bounds
            for y in range(-320, 1240, STEP):
                x = s.intersection(LineString([(x0 - 5, y), (x1 + 5, y)])) if y0 <= y <= y1 else None
                if x is not None and not x.is_empty: L[y] = (x.bounds[0], x.bounds[2])
        out[n]["prof"] = L
    key.write_bytes(pickle.dumps(out)); return out
def by_char(cut, w): return {g["ch"]: g for g in load(cut, w).values() if g["ch"]}
# zones, in shipped coordinates (baseline at 0 in Regular, x-height 558, caps 758)
def zone(ch): return (10, 740) if ch.isupper() or ch.isdigit() else (10, 540)
def white(a, b, k=0, cap=120, near=False):
    """Mean white between two glyphs over the band they share. Beyond the furthest edge of each letter, white counts only to `cap` deep."""
    lo, hi = max(zone(a["ch"])[0], zone(b["ch"])[0]), min(zone(a["ch"])[1], zone(b["ch"])[1]); ys = range(lo, hi + 1, STEP); A, B = a["prof"], b["prof"]
    ra = [a["adv"] - A[y][1] if y in A else None for y in ys]; lb = [B[y][0] if y in B else None for y in ys]
    if all(v is None for v in ra) or all(v is None for v in lb): return float('nan')      # a thin dash can fall between two samples
    ma, mb = min(v for v in ra if v is not None), min(v for v in lb if v is not None)
    return float(np.mean([min(ma + cap, ma + cap if u is None else u) + min(mb + cap, mb + cap if v is None else v) for u, v in zip(ra, lb)])) + k
def nearest(a, b, k=0): return a["shape"].distance(affinity.translate(b["shape"], a["adv"] + k, 0))
def side(g, which, cap=120):
    lo, hi = zone(g["ch"]); P = g["prof"]; v = [(P[y][0] if which == "l" else g["adv"] - P[y][1]) if y in P else None for y in range(lo, hi + 1, STEP)]; m = min(q for q in v if q is not None); return float(np.mean([m + cap if q is None else min(q, m + cap) for q in v]))
