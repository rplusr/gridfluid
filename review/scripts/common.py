"""Shared loading for the review. Nothing here writes to the project.
SRC is the plotter folder under review: set GRIDFLUID_SRC to review another copy. All output is in 1000 per em units."""
import json, os, pickle, re, subprocess, sys, tempfile, shutil
from pathlib import Path
import numpy as np
HERE = Path(__file__).resolve().parent; REVIEW = HERE.parent
SRC = Path(os.environ.get("GRIDFLUID_SRC", REVIEW.parent / "plotter")).resolve()
CACHE = REVIEW / "data" / "cache"; CACHE.mkdir(parents=True, exist_ok=True)
PENS = {"Thin": 22, "Light": 42, "Regular": 62, "Medium": 82, "Bold": 110}; WEIGHTS = list(PENS); CUTS = ("Sans", "Mono")
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

def source():
    """Every glyph of every weight as drawn: weighted strokes before merging, plus the centreline and pen of each stroke.
    A copy of outlines.mjs in a temp folder is instrumented to print the centrelines; the project file is not touched."""
    key = CACHE / f"source-{abs(hash_dir())}.pkl"
    if key.exists(): return pickle.loads(key.read_bytes())
    t = Path(tempfile.mkdtemp()); [shutil.copy(p, t) for p in [*SRC.glob("*.js"), SRC / "outlines.mjs"]]; (t / "package.json").write_text('{"type":"module"}')
    s = (t / "outlines.mjs").read_text()
    s = s.replace("let shape = outline(curves, pen);", "let shape = outline(curves, pen); LOG.push({ pen, f, curves, ring: !!st.ring, raw: shape.map(c => c.map(q => [...q])) });")
    s = s.replace("const weights = JSON.parse", "let LOG = [];\nconst weights = JSON.parse").replace("glyphs: chars.map(c => glyph(c, w, sans))", "glyphs: chars.map(c => { LOG = []; const g = glyph(c, w, sans); return { g, strokes: LOG }; })")
    (t / "outlines.mjs").write_text(s)
    r = subprocess.run(["node", "outlines.mjs", json.dumps(PENS)], cwd=t, capture_output=True, text=True, check=True); shutil.rmtree(t)
    d = {(f["cut"].title(), f["style"]): dict(zip(f["chars"], f["glyphs"])) for f in json.loads(r.stdout)["fonts"]}
    key.write_bytes(pickle.dumps(d)); return d

def hash_dir():
    import zlib
    return zlib.crc32(b"".join(p.read_bytes() for p in sorted([*SRC.glob("*.js"), SRC / "outlines.mjs", SRC / "build_fonts.py"])))

def merged(cut, w):
    """The clean cubic outline the build makes from the strokes, before spacing, lifting and conversion to quadratics."""
    key = CACHE / f"merged-{hash_dir()}-{cut}-{w}.pkl"
    if key.exists(): return pickle.loads(key.read_bytes())
    sys.path.insert(0, str(SRC)); import build_fonts as B
    d = {c: B.merge(g["g"]) for c, g in source()[cut, w].items()}; key.write_bytes(pickle.dumps(d)); return d

def segments(cmds):
    """Contours as lists of numpy segments, 2 points for a line and 4 for a curve."""
    out, at, start = [], None, None
    for op, a in cmds:
        if op == "moveTo": out.append([]); at = start = np.array(a[0], float)
        elif op in ("lineTo", "curveTo"): p = [np.array(v, float) for v in a]; out[-1].append(np.array([at, *p])); at = p[-1]
        elif op == "closePath" and np.hypot(*(at - start)) > 1e-6: out[-1].append(np.array([at, start]))
    return [c for c in out if c]

def path(cut, w): return SRC / "fonts" / f"Gridfluid{cut}" / f"Gridfluid{cut}-{w}.ttf"

def ttf(cut, w):
    from fontTools.ttLib import TTFont
    return TTFont(path(cut, w))

def bez(p, t, d=0):
    """Point or derivative of a line, quadratic or cubic at t."""
    p = np.asarray(p, float); t = np.atleast_1d(t)
    for _ in range(d): p = (len(p) - 1) * np.diff(p, axis=0)
    from math import comb
    n = len(p) - 1
    return sum(comb(n, i) * (1 - t)[:, None] ** (n - i) * t[:, None] ** i * p[i] for i in range(n + 1)) if len(p) else np.zeros((len(t), 2))

def curvature(p, t):
    if len(p) == 2: return np.zeros(len(np.atleast_1d(t)))
    a, b = bez(p, t, 1), bez(p, t, 2); return (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / np.maximum(np.hypot(*a.T), 1e-9) ** 3

def tangent(p, end):
    q = p if not end else p[::-1]
    for v in q[1:]:
        d = v - q[0]
        if np.hypot(*d) > 1e-6: return (d if not end else -d) / np.hypot(*d)
    return np.array([1., 0])

def turn(a, b): return abs(np.degrees(np.arctan2(a[0] * b[1] - a[1] * b[0], a @ b)))

def polygon(contours, n=24):
    """Filled shape (nonzero), for areas and scanlines."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    ps = []
    for c in contours:
        pts = np.vstack([bez(s, np.linspace(0, 1, n if len(s) > 2 else 2))[:-1] for s in c])
        if len(pts) > 2: ps.append(Polygon(pts))
    ps = sorted((p.buffer(0) for p in ps), key=lambda p: -p.area); shape = None
    for p in ps: shape = p if shape is None else (shape.difference(p) if shape.buffer(.5).contains(p) else shape.union(p))
    return shape
def label(c): return c if ord(c) < 0xE000 else f"U+{ord(c):04X}"
