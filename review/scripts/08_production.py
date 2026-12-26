"""Section 7: compatibility between weights, in-betweens, names and metrics. usage: 08_production.py Cut"""
from shapes import *
cut = sys.argv[1]; T = {w: ttf(cut, w) for w in WEIGHTS}; print(f"== {cut}")
for w, f in T.items():
    o, h, n = f["OS/2"], f["hhea"], f["name"]; ys = [(f["glyf"][g].yMin, f["glyf"][g].yMax) for g in f.getGlyphOrder() if f["glyf"][g].numberOfContours]
    print(f"  {w}: class {o.usWeightClass} fsSelection {o.fsSelection:010b} macStyle {f['head'].macStyle} hhea {h.ascent}/{h.descent}/{h.lineGap} typo {o.sTypoAscender}/{o.sTypoDescender}/{o.sTypoLineGap} win {o.usWinAscent}/{o.usWinDescent} ink {min(y[0] for y in ys)}..{max(y[1] for y in ys)} names", {i: n.getDebugName(i) for i in (1, 2, 4, 6, 16, 17)}, "tables", [t for t in ("fvar", "STAT", "gasp", "prep", "fpgm", "cvt ", "GDEF", "GPOS", "kern", "CFF ") if t in f], "fixed", f["post"].isFixedPitch, "bits", len(f.getGlyphOrder()))
    if w == "Regular": print("   gasp", f["gasp"].gaspRange if "gasp" in f else None, "prep bytes", len(f["prep"].program.getBytecode()) if "prep" in f else 0, "cvt", len(f["cvt "].values) if "cvt " in f else 0)
# compatibility on the merged cubics
M = {w: merged(cut, w) for w in WEIGHTS}; S = source(); a = {}; same = ns = 0
sig = lambda c: [[op for op, _ in c]]
def struct(c): r = []; [r.append(1) if op == "moveTo" else r.__setitem__(-1, r[-1] + 1) for op, _ in c]; return r
bad = [c for c in M["Thin"] if len({str([op for op, _ in M[w][c]]) for w in WEIGHTS}) > 1]; badc = [c for c in M["Thin"] if len({sum(op == 'moveTo' for op, _ in M[w][c]) for w in WEIGHTS}) > 1]
sk = [c for c in M["Thin"] if len({str([len(s["curves"]) for s in S[cut, w][c]["strokes"]]) for w in WEIGHTS}) > 1]
print(f"  merged outlines with different point structure between weights: {len(bad)} of {len(M['Thin'])} glyphs, different number of contours: {len(badc)} {''.join(label(c) for c in badc[:40])}\n  centrelines with different structure: {len(sk)} {' '.join(label(c) for c in sk[:40])}")
print("  basic letters incompatible:", "".join(c for c in LETTERS if c in bad))
