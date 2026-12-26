"""Section 3, kerning off. usage: 05_spacing.py Cut Weight"""
from shapes import *
cut, w = sys.argv[1:3]; G = by_char(cut, w); U, L, D = LETTERS[:26], LETTERS[26:52], LETTERS[52:]; bnd = lambda c: G[c]["shape"].bounds
print(f"== {cut} {w}. Edge = nearest ink to the cell side. White = mean over the letter height, open shapes counted 120 deep")
sb = {c: (bnd(c)[0], G[c]["adv"] - bnd(c)[2], side(G[c], "l"), side(G[c], "r"), G[c]["adv"]) for c in LETTERS}
GR = {"caps straight left": ("BDEFHKLMNPRU", 0), "caps straight right": ("HIMNU", 1), "caps round left": ("CGOQ", 0), "caps round right": ("DOQ", 1), "caps bowl right": ("BPRS", 1), "caps diagonal left": ("AVWXY", 0), "caps diagonal right": ("AVWXY", 1), "caps open": ("CEFGKLTZSJ", 1),
      "lc straight left": ("bhiklmnpru", 0), "lc straight right": ("adhilmnqu", 1), "lc round left": ("cdegoq", 0), "lc round right": ("bop", 1), "lc diagonal left": ("vwxy", 0), "lc diagonal right": ("vwxyk", 1), "lc open": ("cefrtsz", 1), "figures left": (D, 0), "figures right": (D, 1)}
for n, (cs, s) in GR.items(): print(f"  {n}: " + "  ".join(f"{c} {sb[c][s]:.0f}({sb[c][s+2]:.0f})" for c in cs))
res = {}
for A, B, ref, nm in ((U, U, ("HH", "HO", "OH", "OO"), "capital pairs"), (L, L, ("nn", "no", "on", "oo"), "lowercase pairs"), (U, L, ("nn", "no", "on", "oo"), "capital then lowercase"), (D, D, ("00", "11", "10"), "figures")):
    r = {p: white(G[p[0]], G[p[1]]) for p in ref}; m = np.mean(list(r.values())); v = {a + b: white(G[a], G[b]) for a in A for b in B}; res[nm] = v; o = sorted(v.items(), key=lambda q: q[1]); d = np.array(list(v.values())) - m
    print(f"  {nm}: reference " + " ".join(f"{p} {q:.0f}" for p, q in r.items()) + f" mean {m:.0f}; all pairs spread sd {d.std():.0f}\n    tightest " + " ".join(f"{p} {q-m:+.0f}({nearest(G[p[0]],G[p[1]]):.0f})" for p, q in o[:16]) + "\n    loosest " + " ".join(f"{p} {q-m:+.0f}({nearest(G[p[0]],G[p[1]]):.0f})" for p, q in o[::-1][:16]))
n, H, o, O = G["n"], G["H"], G["o"], G["O"]; P = PENS[w]
print(f"  rhythm: n counter {bnd('n')[2]-bnd('n')[0]-2*P:.0f}, gap nn {white(n,n):.0f} nearest {nearest(n,n):.0f}; H counter {bnd('H')[2]-bnd('H')[0]-2*P:.0f}, gap HH {white(H,H):.0f} nearest {nearest(H,H):.0f}; gap/counter n {nearest(n,n)/(bnd('n')[2]-bnd('n')[0]-2*P):.2f} H {nearest(H,H)/(bnd('H')[2]-bnd('H')[0]-2*P):.2f}; space {load(cut,w)['space']['adv']:.0f}")
if cut == "Mono": print("  position in the 600 cell, ink centre minus 300 | white left/right:", "  ".join(f"{c} {(bnd(c)[0]+bnd(c)[2])/2-300:+.0f}|{sb[c][2]:.0f}/{sb[c][3]:.0f}" for c in LETTERS))
(REVIEW / "data" / f"spacing-{cut}-{w}.json").write_text(json.dumps(dict(sidebearings=sb, white=res)))
