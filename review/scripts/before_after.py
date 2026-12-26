"""Before and after, from two sets of built fonts. usage: before_after.py name AFTER_FONTS 'cut|weight|big glyphs|words' ..."""
from common import *
FA = Path(sys.argv[2]); WN = dict(zip(WEIGHTS, (100, 300, 400, 500, 700))); css = "".join(f"@font-face{{font-family:{t}{c};font-weight:{WN[w]};src:url('file://{d}/Gridfluid{c}/Gridfluid{c}-{w}.ttf')}}" for t, d in (("B", SRC / "fonts"), ("A", FA)) for c in CUTS for w in WEIGHTS)
h = ""
for r in sys.argv[3:]:
    c, w, big, words = r.split("|"); st = lambda t, s: f"font-family:{t}{c};font-weight:{WN[w]};font-size:{s}px;line-height:1.3;white-space:pre"
    h += "<div style='display:grid;grid-template-columns:1fr 1fr;gap:30px;border-top:1px solid #ccc;padding:10px 0'>" + "".join(f"<div><small>{l}, {c} {w}</small><div style=\"{st(t, 190)}\">{big}</div><div style=\"{st(t, 46)};white-space:normal\">{words}</div><div style=\"{st(t, 18)};white-space:normal\">{words}</div></div>" for l, t in (("before", "B"), ("after", "A"))) + "</div>"
p = CACHE / f"{sys.argv[1]}.html"; p.write_text(f"<meta charset=utf8><style>{css}body{{margin:26px;background:#fafaf7;color:#111}}small{{font:12px monospace;color:#d40}}</style>{h}")
subprocess.run(["node", str(HERE / "shot.cjs"), str(p), str(REVIEW / "proofs" / f"{sys.argv[1]}.png"), "1700"], check=True)
