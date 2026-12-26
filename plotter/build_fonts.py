"""Build installable fonts from the pen instructions in font.js.

    pip install fonttools booleanOperations brotli ttfautohint-py
    python3 plotter/build_fonts.py      (needs node on the PATH)

outlines.mjs does the drawing. This file merges overlaps, fits spacing and kerning by the
white area between letters, writes the font tables and adds hinting.
"""
import json, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from itertools import repeat
from pathlib import Path
from booleanOperations import union
from booleanOperations.booleanGlyph import BooleanGlyph
from fontTools.agl import UV2AGL
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.bezierTools import splitCubicAtT
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.tables.ttProgram import Program
from ttfautohint import ttfautohint

HERE = Path(__file__).parent
VERSION, K = "1.810", 2                                # 2000 units per em
WEIGHTS = {"Ultralight": (100, 10), "Thin": (200, 22), "Light": (300, 42), "Regular": (400, 62), "Medium": (500, 82), "Bold": (700, 110)}
FAMILIES = {"mono": "Gridfluid Mono", "sans": "Gridfluid Sans"}

# ---------- outlines ----------

def merge(contours):
    """One clean outline from overlapping strokes, pinholes filled. Returns pen commands."""
    g = BooleanGlyph(); pen = g.getPen()
    for c in contours:
        pen.moveTo(tuple(v * 10 for v in c[0][:2]))
        for q in c:
            q = [v * 10 for v in q]
            if abs(q[0] - q[6]) + abs(q[1] - q[7]) < .01: continue
            if q[:2] == q[2:4] and q[4:6] == q[6:]: pen.lineTo(tuple(q[6:]))
            else: pen.curveTo(tuple(q[2:4]), tuple(q[4:6]), tuple(q[6:]))
        pen.closePath()
    rec = RecordingPen(); union(g.contours, rec_point := PointToRec(rec)); rec_point.done()
    out, cur = [], []
    for op, a in rec.value:
        if op == "moveTo": cur = []
        cur.append((op, tuple((x / 10, y / 10) for x, y in a)))
        if op == "closePath":
            area = AreaPen(); [getattr(area, o)(*b) for o, b in cur]
            if abs(area.value) > 700: out += tidy(cur)
    return out

class PointToRec:
    """Point pen that forwards to a segment pen."""
    def __init__(self, rec):
        from fontTools.pens.pointPen import PointToSegmentPen
        self.p = PointToSegmentPen(rec); self.beginPath = self.p.beginPath; self.endPath = self.p.endPath; self.addPoint = self.p.addPoint
    def done(self): pass

def tidy(cmds):
    """Drop slivers and points in the middle of straight lines."""
    pts, start = [], cmds[0][1][0]
    segs, at = [], start
    for op, a in cmds[1:]:
        if op == "closePath": a = (start,)
        if abs(a[-1][0] - at[0]) + abs(a[-1][1] - at[1]) < .3:
            if len(a) == 1 or op == "closePath": continue
        segs.append([at, *a]); at = a[-1]
    out = []
    for s in segs:
        if out: s[0] = out[-1][-1]
        if len(s) == 2 and out and len(out[-1]) == 2:
            (x0, y0), (x1, y1), (x2, y2) = out[-1][0], s[0], s[1]
            L = ((x2 - x0) ** 2 + (y2 - y0) ** 2) ** .5
            if L and abs((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)) / L < .08: out[-1][1] = s[1]; continue
        out.append(s)
    r = [("moveTo", (out[0][0],))]
    r += [("lineTo" if len(s) == 2 else "curveTo", tuple(s[1:])) for s in out]
    return r + [("closePath", ())]

def shift(cmds, dx): return [(o, tuple((x + dx, y) for x, y in a)) for o, a in cmds]

# ---------- spacing and kerning by white area ----------

STEP, LO, HI = 20, -300, 840          # must reach below the tails, or letters collide down there unseen

def profile(cmds):
    """Leftmost and rightmost ink at each height."""
    rows = [[None, None] for _ in range((HI - LO) // STEP + 1)]
    def hit(p, q):
        n = max(1, int(abs(q[1] - p[1]) / 5) + 1)
        for i in range(n + 1):
            x, y = p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n; r = round((y - LO) / STEP)
            if 0 <= r < len(rows):
                a = rows[r]; a[0] = x if a[0] is None else min(a[0], x); a[1] = x if a[1] is None else max(a[1], x)
    at = None
    for op, a in cmds:
        if op == "curveTo":
            p = (at, *a); prev = at
            for i in range(1, 17):
                t = i / 16; u = 1 - t; q = tuple(u**3 * p[0][k] + 3*u*u*t * p[1][k] + 3*u*t*t * p[2][k] + t**3 * p[3][k] for k in (0, 1)); hit(prev, q); prev = q
        elif op == "lineTo": hit(at, a[0])
        if a: at = a[-1]
    return rows

AIR = 9                                                # extra room on each side of every letter: the overall looseness of the Sans
CAP = 130                                              # white deeper than this stops counting
def full(cmds):
    global HI
    old = HI; HI = 1300; r = profile(cmds); HI = old; return r
def rows_for(*chars): return (0, 500) if any(c.islower() for c in chars) else (0, 700)
def depths(prof, side, zone, edge):
    out = []
    for r in range((zone[0] - LO) // STEP, (zone[1] - LO) // STEP + 1):
        v = prof[r][side]; out.append(CAP if v is None else min(CAP, abs(v - edge)))
    return out

def bearings(ch, prof, w, alt=False):
    if len(ch) == 2:      # a joined pair starts like its first letter and ends like its second
        (lo, hi, l, _), r = bearings("n", prof, w), JOINS[ch]; return lo, hi, r[0], r[1]
    xs = [v for r in prof for v in r if v is not None]; lo, hi = min(xs), max(xs)
    if ch == "j": lo = min(r[0] for r in prof[-LO // STEP:(500 - LO) // STEP] if r[0] is not None)      # the tail hangs under its neighbour
    room = (106 if ch.isupper() else 90 if ch in "ijlı" else 80) - (w - 62) * .28; room += AIR; zone = rows_for(ch) if ch.isalpha() else (0, 500) if alt else (0, 700)      # a hanging figure is spaced where the lowercase is
    side = lambda s, e: max(room - (.74 if ch.isupper() else .9) * sum(d := depths(prof, s, zone, e)) / len(d), (62 if ch in "EFZ" and s else 36 if ch == "e" else 32 if ch.isupper() else 25) + AIR if ch.isalpha() else 34 if ch in "0123456789$€£¥¢%#&@+=/\\" else 52)
    more = lambda big, small: 11 if ch in big else 7 if ch in small else -14 if ch == 'l' else 0      # round sides stand on their own spacing, not on kerning
    return lo, hi, side(0, lo) + (11 if ch == 'a' else 0) + more('OCGQ', 'ocdegq'), side(1, hi) - (17 if ch == 'c' else 0) + more('OQD', 'obpe')      # c's open side holds white of its own

TRIM = {}                                               # what area alone gets wrong, by the shapes that meet: + opens a pair, - closes it
for left, right, by in (("nmhuaiobpdqgecs", "vy", -20), ("nmhuaiobpdqgec", "w", -13), ("vyw", "oecdqgnmupr", -17), ("AL", "vyw", -30), ("Z", "oecdqgu", -16), ("X", "vyw", -14),
                        ("AL", "TVWY", -20), ("TVWYP", "AJ", -20), ("Z", "OCGQ", -14), ("X", "OCGQ", -10), ("AKLRX", "AZX", 20), ("TVYW", "TVYW", -8), ("FEZ", "TVWYXZJ", -14), ("KX", "aszx", 14), ("CSB", "asz", 8), ("nmhuaidqgobpecsl", "a", 18), ("K", "bhijklmnprz", 14), ("E", "oecdqg", -10)):
    TRIM |= {x + y: by for x in left for y in right}
JOINS = {}                                              # filled per weight: outer bearings of tt, ff and ft
RISE = 85
BASELINE = 29                                           # the pen line runs along 0, so its lower edge is lifted on to the baseline
LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
PUNCT = ".,:;-–—‘’“”'\"/()[]{}?!«»‹›"

def seat(art, ch, deep=150):
    """How far to slide a fixed width letter so the white on its left and right look equal. Deep gaps count only so far, and part of the vote goes to the nearest points."""
    lo, hi = rows_for(ch); rows = [r for r in profile(art)[(lo - LO) // STEP:(hi - LO) // STEP + 1] if r[0] is not None]
    left = sum(min(l, deep) for l, _ in rows) / len(rows); right = sum(min(600 - r, deep) for _, r in rows) / len(rows)
    near, far = min(l for l, _ in rows), min(600 - r for _, r in rows)
    move = ((.7 * right + .3 * far) - (.7 * left + .3 * near)) * .5 * .8
    return round(max(26 - near, min(far - 26, move))) if near + far > 52 else 0

def kerning(prof, adv, w, figures=()):
    """White area of each pair against the nn / HH / Hn rhythm. Keeps a minimum gap."""
    def white(a, b, k=0):
        zone = rows_for(a, b) if a.isalpha() and b.isalpha() else (0, 700)
        g = []
        for r in range((zone[0] - LO) // STEP, (zone[1] - LO) // STEP + 1):
            R, L = prof[a][r][1], prof[b][r][0]
            d = min(CAP, adv[a] - R if R is not None else CAP) + min(CAP, L if L is not None else CAP); g.append(min(d, 2 * CAP))
        return sum(g) / len(g) + k
    def gap(a, b):
        best = 999
        for i in range(len(prof[a])):
            if prof[a][i][1] is None: continue
            for j in range(max(0, i - 4), min(len(prof[b]), i + 5)):
                if prof[b][j][0] is not None: best = min(best, ((adv[a] - prof[a][i][1] + prof[b][j][0]) ** 2 + ((i - j) * STEP) ** 2) ** .5 if adv[a] - prof[a][i][1] + prof[b][j][0] > 0 else -1)
        return best
    def overlap(a, b):
        return max(prof[a][i][1] - adv[a] - prof[b][j][0] for i in range(len(prof[a])) if prof[a][i][1] is not None
                   for j in range(max(0, i - 4), min(len(prof[b]), i + 5)) if prof[b][j][0] is not None)
    ref = {("l", "l"): white("n", "n"), ("u", "u"): white("H", "H"), ("u", "l"): (white("H", "H") + white("n", "n")) / 2}
    ref[("l", "u")] = ref[("u", "l")]; floor = 60 - (w - 62) * .25; out = {}
    kind = lambda c: "u" if c.isupper() or not c.isalpha() else "l"
    for a in LETTERS + PUNCT:
        for b in LETTERS + PUNCT:
            if not (a.isalpha() or b.isalpha()): continue
            slim = (w - 62) * .25; near = gap(a, b)
            if a.isalpha() and b.isalpha():
                # The eye judges a pair by the white between and by the closest point, so both count. Every pair is brought
                # to the balance of nn, HH or Hn, but never closer than `least`
                low = a.islower() and b.islower(); r0 = ref[kind(a), kind(b)]; off = r0 - (.75 * white(a, b) + .25 * min(max(near, 0), 260))
                least = (88 if a in 'ilnmhudajqg' and b in 'tf' else 66 if a == 'r' and b in 'nmuirpkhlb' else 44 if a == 'r' else 66 if b in 'tf' and a not in 'tfkvwxyz' else 64 if a in 'vwy' and b in 'aoecdqg' or b in 'vwy' and a in 'oebp' else 54 if a in 'tfk' or b in 'tfvwy' else 66) if low else 72 if a in 'TFEZLYV' and b in 'TYVWZ' else 78 if a.isupper() and b.isupper() else 58
                if a in 'TYVWKFP' and b.islower() or a + b in ('AY', 'YA', 'AV', 'VA', 'AT', 'TA', 'LT', 'LY', 'LV', 'LW', 'PA', 'FA'): off -= 24      # an open cap leaves white the profile stops counting
                least += 1.6 * AIR; off += TRIM.get(a + b, 0)
                k = (1.4 if off < 0 else .8) * off
                if near >= 0: k = max(k, least - slim - near) if k < 0 else k
                if 0 <= near < least - slim: k = max(k, least - slim - near)
                # r is all air under a short arm. The letter after it tucks in, and the letter before comes a touch closer
                if low and near > 0:
                    if a == 'r': k = least - slim - near if b in 'nmuirpkhlb' else max(min(k, 0) - 30, least - slim - near)
                    elif b == 'r': k -= 10
                if a == 'f' and b in 'lihkbj': k = max(k, (90 if b == 'l' else 78) - slim - near)      # a hook beside a tall stem
                k = max(-140, min(40, k))
            else:
                k = min(1.15 * (ref[kind(a), kind(b)] - white(a, b)) * .8, 0)
                if k < 0: k = min(0, max(k, floor - near))
                k = max(-130, k)
            if b == 'j': k = max(k, floor - 12 + overlap(a, b) if gap(a, b) < 0 else min(120, floor - 12 - gap(a, b)))      # its tail must clear whatever it hangs under
            if abs(k) >= 10: out[a, b] = round(k)
    for p, v in {'41': -34, '47': -46, '71': -26, '74': -20, '14': -12, '17': -8, '77': -20, '11': -12}.items(): out[p[0], p[1]] = v
    for a in figures:
        if (k := floor - 12 + overlap(a, 'j') if gap(a, 'j') < 0 else floor - 12 - gap(a, 'j')) >= 10: out[a, 'j'] = round(min(120, k))      # j hangs under figures too
    return out

def guard(pairs, chars, bases, prof2, adv, names, least):
    """Any pair with an accent in it that still comes too close is opened on its own."""
    import numpy as np
    key = lambda b: {'ı': 'i', 'ȷ': 'j', 'ď': 'd', 'ľ': 'l', 'ť': 't', 'Ľ': 'L'}.get(b, b); C = [(c, key(b)) for c, b in zip(chars, bases) if c.isalpha() and c < '\u0250']; plain = {c for c, b in C if c == b and c.isascii()}
    R = np.array([[adv[c] - r[1] if r[1] is not None else 999 for r in prof2[c]] for c, _ in C], float); L = np.array([[r[0] if r[0] is not None else 999 for r in prof2[c]] for c, _ in C], float); out = []
    for i, (a, ka) in enumerate(C):
        near = np.full(len(C), 9e9)
        for s in (-2, -1, 0, 1, 2): q = np.roll(L, s, 1); near = np.minimum(near, (R[i][None] + q).min(1))
        for j, (b, kb) in enumerate(C):
            if a in plain and b in plain: continue
            k = pairs.get((ka, kb), 0); g = near[j] + k
            if g < least: out.append((names[a], names[b], round(k + least - g)))
    return out

def kern_feature(pairs, chars, bases, names, joins):
    fam, end = {}, {}
    for t, c in joins.items(): fam.setdefault(t[0], []); end.setdefault((1, t[0]), []).append(names[c]); end.setdefault((0, t[1]), []).append(names[c])
    for c, b in zip(chars, bases): fam.setdefault({"ı": "i", "ȷ": "j", "ď": "ď", "ľ": "ľ"}.get(b, b), []).append(names[c]) if b not in "ďľťĽđħŧ" else end.setdefault((1, dict(zip("ďľťĽđħŧ", "dltLdht"))[b]), []).append(names[c])
    row = lambda c, s: tuple(pairs.get((c, o) if s == 0 else (o, c), 0) for o in LETTERS + PUNCT)
    groups = [{}, {}]
    for s in (0, 1):
        for c in LETTERS + PUNCT:
            if any(row(c, s)): groups[s].setdefault(row(c, s), []).append(c)
    fea, tag = [], [{}, {}]
    for s in (0, 1):
        for i, cs in enumerate(groups[s].values()):
            t = f"@{'LR'[s]}{i}"; tag[s][cs[0]] = t
            fea.append(f"{t} = [{' '.join(n for c in cs for n in fam[c] + end.get((s, c), []))}];")
    fea.append("feature kern {")
    fea.append(f"  enum pos space [{' '.join(fam['j'])}] {100 * K};")      # and it must not eat the word space
    fea += [f"  enum pos {names[a]} [{' '.join(fam['j'])}] {k * K};" for (a, b), k in pairs.items() if a not in LETTERS + PUNCT]
    for a, ta in tag[0].items():
        for b, tb in tag[1].items():
            if pairs.get((a, b)): fea.append(f"  pos {ta} {tb} {pairs[a, b] * K};")
    return "\n".join(fea + ["} kern;"])

# ---------- the font file ----------

def build(font, sets):
    chars, bases = font["chars"], font["bases"]; alike = dict(zip(chars, font["alike"]))      # which letter an alternate stands in for
    cut, style, w = font["cut"], font["style"], font["w"]; family, wght = FAMILIES[cut], WEIGHTS[style][0]
    names = {c: UV2AGL.get(ord(c), ("uni%04X" if ord(c) < 0x10000 else "u%X") % ord(c)) for c in chars}
    art = {c: merge(g) for c, g in zip(chars, font["glyphs"])}; adv = {c: 600 for c in chars}; space = 600; fea = ""; tab = {}
    if cut == "mono":                                   # every letter and figure sits where the white on its two sides balances, not where its edges centre
        lean = {b: seat(art[b], b) for b in set(bases) if b in art and b < "\u0250" and b.isalnum()}
        art = {c: shift(art[c], lean.get(b, 0)) for c, b in zip(chars, bases)}
    if cut == "sans":
        prof, place = {}, {}
        for t in sets["join"]: p = {c: bearings(c, profile(art[c]), w) for c in t}; JOINS[t] = p[t[0]][2], p[t[1]][3]
        for c, b in zip(chars, bases):
            if c == b: lo, hi, l, r = bearings(alike[c], profile(art[c]), w, c != alike[c]); place[c] = (l - lo, round(hi - lo + l + r))
        fig = round(max(place[c][1] for c in "023456789"))           # tabular figures share one width, so columns line up
        tab = {names[c] + ".tf": (shift(art[c], place[c][0] + (fig - place[c][1]) / 2), fig) for c in ["\ue001", *"0123456789", *sets["hang"].values()]}
        maths = [c for c in "+−=×÷±<>≤≥≠" if c in place]; mw = max(place[c][1] for c in maths)      # signs share one width too
        for c in maths: place[c] = (place[c][0] + (mw - place[c][1]) / 2, mw)
        for c, b in zip(chars, bases): dx, adv[c] = place[b]; art[c] = shift(art[c], dx); prof[c] = profile(art[c]); xs = [v for r in full(art[c]) for v in r if v is not None] if c != b and b in 'ıȷIl' else []; room = max(0, 16 - min(r[0] for r in full(art[c])[(500 - LO) // STEP:] if r[0] is not None), max(xs) + 16 - adv[c]) if xs else 0; art[c] = shift(art[c], room); adv[c] += 2 * room; prof[c] = profile(art[c])
        space = 272; pairs = kerning(prof, adv, w, [*"0123456789", *sets["hang"].values()]); near = [{'a': 'q'}.get(alike[b], alike[b]) for b in bases]      # an alternate kerns like the letter it stands in for, and a one-stroke a like q
        extra_k = guard(pairs, chars, bases, {c: full(art[c]) for c in chars if c.isalpha() and c < '\u0250'}, adv, names, 34 - (w - 62) * .1)
        fea = kern_feature(pairs, chars, [n if b != alike[b] else b for n, b in zip(near, bases)], names, sets["join"]).replace('  enum pos space', ''.join(f'  pos {a} {b} {k * K};\n' for a, b, k in extra_k) + '  enum pos space', 1) + "\nfeature tnum {\n" + "\n".join(f"  sub {n[:-3]} by {n};" for n in tab if n[:-3] not in {names[z] for z in sets["hang"].values()} | {names["\ue001"]}) + "\n} tnum;"
        fea += "\nfeature liga {\n" + "\n".join(f"  sub {t[0]} {t[1]} by {names[z]};" for t, z in sets["join"].items()) + "\n} liga;"
    # dashes and guillemets sit at lowercase height; the case feature lifts them for capitals
    tall = {names[c] + ".case": ([(o, tuple((x, y + RISE) for x, y in a)) for o, a in art[c]], adv[c]) for c in "-–—«»‹›" if c in art}
    clock = {"colon.time": (shift(art[":"], 0), adv[":"])}; clock = {n: ([(o, tuple((x, y + 100) for x, y in a)) for o, a in g], v) for n, (g, v) in clock.items()} if cut == "sans" else {}
    if clock: d = " ".join(names[z] + t for z in "0123456789" for t in ("", ".tf")); fea += f"\n@digit = [{d}];\nfeature calt {{\n  sub @digit colon' @digit by colon.time;\n}} calt;"      # 14:10
    extra = tab | tall | clock; fea += "\nfeature case {\n" + "\n".join(f"  sub {n[:-5]} by {n};" for n in tall) + "\n} case;"
    for tag, label, subs in (("ss01", "Alternate ampersand", sets["alt"]), ("ss02", "Circled", sets["circled"]), ("ss03", "Boxed", sets["boxed"]), ("ss04", "Clear I and l", sets["clear"]), *([("ss05", "One stroke", sets["stroke"])] if cut == "sans" else [])):
        fea += f"\nfeature {tag} {{\n  featureNames {{ name \"{label}\"; }};\n" + "\n".join(f"  sub {names[a]} by {names[z]};" for a, z in subs.items()) + f"\n}} {tag};"
    if cut == "sans":
        fea += "\nfeature onum {\n" + "\n".join(f"  sub {names[a]}{t} by {names[z]}{t};" for t in ("", ".tf") for a, z in sets["hang"].items()) + "\n} onum;"
        fea += f"\nfeature cpsp {{\n  pos [{' '.join(names[c] for c in chars if c.isupper() and names[c][:3] != 'uni')}] <{20 * K} 0 {40 * K} 0>;\n}} cpsp;"      # air for headings in capitals
        z, y = names["0"], names["\ue001"]; fea += f"\nfeature zero {{\n  sub {z} by {y};\n  sub {z}.tf by {y}.tf;\n}} zero;"
    def tt(cmds, up=BASELINE):
        pen = TTGlyphPen(None); q = Cu2QuPen(pen, .3, reverse_direction=True)
        at = None
        for op, a in cmds:
            grid = {(round(x * K), round(y * K)) for x, y in a} | ({at} if at else set())
            if op in ("lineTo", "curveTo") and len(grid) == 1: continue          # nothing left of it on the grid
            getattr(q, op)(*[(x * K, (y + up) * K) for x, y in a])
            if a: at = (round(a[-1][0] * K), round(a[-1][1] * K))
        return pen.glyph(round=lambda v: int(v + .5 if v >= 0 else v - .5))
    box = [("moveTo", ((100, 0),)), ("lineTo", ((100, 700),)), ("lineTo", ((500, 700),)), ("lineTo", ((500, 0),)), ("closePath", ()),
           ("moveTo", ((140, 40),)), ("lineTo", ((460, 40),)), ("lineTo", ((460, 660),)), ("lineTo", ((140, 660),)), ("closePath", ())]
    glyphs = {".notdef": tt(box, 0), "space": TTGlyphPen(None).glyph(), **{names[c]: tt(art[c]) for c in chars}, **{n: tt(a) for n, (a, _) in extra.items()}}
    width = {".notdef": 600, "space": space, **{names[c]: adv[c] for c in chars}, **{n: w_ for n, (_, w_) in extra.items()}}
    fb = FontBuilder(1000 * K, isTTF=True)
    fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap({ord(c): n for c, n in names.items()} | {0x20: "space", 0xA0: "space"}); fb.setupGlyf(glyphs)
    tbl = fb.font["glyf"]; fb.setupHorizontalMetrics({n: (width[n] * K, getattr(tbl[n], "xMin", 0) or 0) for n in glyphs})
    asc, desc = 1020 * K, -260 * K; fb.setupHorizontalHeader(ascent=asc, descent=desc, lineGap=0)
    top, low = 1250 * K, 320 * K      # stacked accents stand above the line. Every style clips at the same height, clear of the tallest
    linked = style in ("Regular", "Bold"); ps = f"{family.replace(' ', '')}-{style}"
    name = {"familyName": family if linked else f"{family} {style}", "styleName": style if linked else "Regular", "uniqueFontIdentifier": f"{VERSION};{ps}",
            "fullName": f"{family} {style}", "psName": ps, "version": f"Version {VERSION}"}
    if not linked: name |= {"typographicFamily": family, "typographicSubfamily": style}
    fb.setupNameTable(name, mac=False)
    fb.setupOS2(version=4, usWeightClass=wght, sTypoAscender=asc, sTypoDescender=desc, sTypoLineGap=0, usWinAscent=top, usWinDescent=low, sxHeight=558 * K, sCapHeight=758 * K,
                fsSelection=(0x20 if style == "Bold" else 0x40) | 0x80, fsType=0, achVendID="NONE", xAvgCharWidth=round(sum(width.values()) / len(width)) * K)
    os2 = fb.font["OS/2"]; os2.panose.bFamilyType, os2.panose.bProportion = 2, 9 if cut == "mono" else 0; os2.recalcUnicodeRanges(fb.font); os2.recalcCodePageRanges(fb.font); fb.font['head'].flags |= 8; fb.font['head'].fontRevision = float(VERSION)
    fb.setupPost(isFixedPitch=int(cut == "mono"), underlinePosition=-150 * K, underlineThickness=62 * K); fb.font["head"].macStyle = int(style == "Bold")
    if fea: addOpenTypeFeaturesFromString(fb.font, fea)
    out = HERE / "fonts" / family.replace(" ", ""); out.mkdir(parents=True, exist_ok=True); path = out / f"{ps}.ttf"
    fb.save(path)
    if w >= 40: path.write_bytes(ttfautohint(in_buffer=path.read_bytes(), no_info=True, hinting_range_min=8, hinting_range_max=60, hinting_limit=200))
    else:                                               # Ultralight and Thin are finer than a pixel at small sizes: snapping only makes letters uneven, so they ship smooth and unhinted
        f = TTFont(path); f["gasp"] = g = newTable("gasp"); g.version, g.gaspRange = 1, {65535: 15}
        f["prep"] = q = newTable("prep"); q.program = Program(); q.program.fromBytecode(b"\xb8\x01\xff\x85\xb0\x04\x8d"); f["maxp"].maxStackElements = max(f["maxp"].maxStackElements, 1); f.save(path)      # keeps a line finer than a pixel from breaking up
    f = TTFont(path); f.flavor = "woff2"; f.save(path.with_suffix(".woff2")); t = f["glyf"]
    ys = [v for n in glyphs if n != "space" for v in (t[n].yMin, t[n].yMax)]
    print(f"{family} {style}: {len(glyphs)} glyphs, height {min(ys)//K} to {max(ys)//K}, hinted {'fpgm' in f}, kerning {str(len(pairs)) + ' pairs' if cut == 'sans' else 'none (fixed width)'}, O has {len(t['O'].coordinates)} points")
    return pairs if cut == 'sans' else None

if __name__ == "__main__":
    js = subprocess.run(["node", "outlines.mjs", json.dumps({s: v[1] for s, v in WEIGHTS.items()})], cwd=HERE, capture_output=True, text=True)
    if js.returncode: raise SystemExit(js.stderr)
    data = json.loads(js.stdout)
    if sys.argv[1:]: data["fonts"] = [f for f in data["fonts"] if f["style"] in sys.argv[1:]]      # e.g. build_fonts.py Regular Bold
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 1)) as pool:       # leave one core free
        for font, k in zip(data["fonts"], pool.map(build, data["fonts"], repeat(data))):
            if k and font["style"] == "Regular": print("  ", {a + b: k.get((a, b), 0) for a, b in ("AV", "To", "Ty", "Wa", "LT", "PA", "rn", "nn", "oo", "no", "HH", "HO", "OO", "ov", "vo", "f’", "T.", "ry")})
