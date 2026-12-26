"""Large glyphs with nodes, handles and curvature combs. usage: proof_nodes.py out.png Cut Weight chars [cols] [plain|comb|nodes]"""
from common import *
import html
out, cut, w, chars = sys.argv[1:5]; cols = int(sys.argv[5]) if len(sys.argv) > 5 else 8; mode = sys.argv[6] if len(sys.argv) > 6 else "comb"
M = merged(cut, w); W, H = 860, 1240; b = []
for i, ch in enumerate(chars):
    cs = segments(M[ch]); x0, y0 = i % cols * W + 130, i // cols * H + 860; d = ""; e = ""
    for c in cs:
        d += f"M{c[0][0][0]:.2f} {c[0][0][1]:.2f}" + "".join(("L" if len(s) == 2 else "C") + " ".join(f"{v[0]:.2f} {v[1]:.2f}" for v in s[1:]) for s in c) + "Z"
        for s in c:
            if mode == "comb" and len(s) > 2:
                t = np.linspace(0, 1, 14); P, T, k = bez(s, t), bez(s, t, 1), curvature(s, t); N = np.c_[T[:, 1], -T[:, 0]] / np.hypot(*T.T)[:, None]; Q = P + N * np.clip(k, -.03, .03)[:, None] * 6000
                e += "".join(f"<path d='M{p[0]:.1f} {p[1]:.1f}L{q[0]:.1f} {q[1]:.1f}' stroke='#f40' stroke-width='1.6'/>" for p, q in zip(P, Q)) + "<path fill='none' stroke='#f40' stroke-width='2.4' d='M" + "L".join(f"{q[0]:.1f} {q[1]:.1f}" for q in Q) + "'/>"
            if mode == "nodes":
                if len(s) > 2: e += f"<path d='M{s[0][0]} {s[0][1]}L{s[1][0]} {s[1][1]}M{s[3][0]} {s[3][1]}L{s[2][0]} {s[2][1]}' stroke='#06f' stroke-width='2'/>" + "".join(f"<circle cx='{q[0]}' cy='{q[1]}' r='5' fill='#06f'/>" for q in s[1:3])
                e += f"<rect x='{s[0][0]-7}' y='{s[0][1]-7}' width='14' height='14' fill='#f40'/>"
    b.append(f"<g transform='translate({x0} {y0}) scale(1 -1)'><path d='{d}' fill='{'#111' if mode == 'plain' else '#ccc'}'/>{e}</g>")
rows = -(-len(chars) // cols); h = HERE / "_tmp.html"; h = REVIEW / "data" / "cache" / (Path(out).stem + ".html")
h.write_text(f"<body style='margin:0;background:#fafaf7'><svg width=1700 height={int(1700 * rows * H / (cols * W))} viewBox='0 0 {cols*W} {rows*H}'>{''.join(b)}</svg>")
subprocess.run(["node", str(HERE / "shot.cjs"), str(h), str(REVIEW / "proofs" / out)], check=True)
