"""How far the tail of e reaches, and options for a longer one, set in words. usage: 12_e_tail.py AFTER_SRC"""
import common as C, numpy as np, shutil, tempfile, os
from common import *
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
AF = Path(sys.argv[1]); OPT = {"now": None, "A longer": "C ${c + 76} 0 ${c + 158} 26 ${c + 214} 86", "B longer and flatter": "C ${c + 98} 0 ${c + 184} 14 ${c + 232} 62", "C longest": "C ${c + 100} 0 ${c + 196} 22 ${c + 244} 84"}
sys.path.insert(0, str(SRC)); import build_fonts as B
G = {w: by for w in ("Regular", "Bold") for by in [None]}; FD = CACHE / "etail"; FD.mkdir(exist_ok=True); css = h = ""
for i, (n, code) in enumerate(OPT.items()):
    t = Path(tempfile.mkdtemp()); [shutil.copy(p, t) for p in [*AF.glob("*.js"), AF / "outlines.mjs"]]; (t / "package.json").write_text('{"type":"module"}'); s = (t / "rules.js").read_text(); old = "V ${c} 0 ${to(c, 0, r, 250)}`;"
    j = s.index("g.e = `"); k = s.index(old, j); 
    if code: s = s[:k] + "V ${c} 0 " + code + "`;" + s[k + len(old):]
    (t / "rules.js").write_text(s); r = json.loads(subprocess.run(["node", "outlines.mjs", json.dumps({"Regular": 62, "Bold": 110})], cwd=t, capture_output=True, text=True, check=True).stdout)
    for f in r["fonts"]:
        if f["cut"] != "sans": continue
        m = B.merge(f["glyphs"][f["chars"].index("e")]); F = TTFont(AF / "fonts/GridfluidSans" / f"GridfluidSans-{f['style']}.ttf"); x0 = F["glyf"]["e"].xMin / 2 - min(p[0] for c in segments(m) for q in c for p in q); pen = TTGlyphPen(None); q = Cu2QuPen(pen, .3)
        for op, a in m: getattr(q, op)(*[((x + x0) * 2, (y + 29) * 2) for x, y in a])
        g = pen.glyph(round=round); g.recalcBounds(F["glyf"]); F["glyf"]["e"] = g; F["hmtx"]["e"] = (F["hmtx"]["e"][0], F["glyf"]["e"].xMin); F.save(FD / f"{i}-{f['style']}.ttf"); css += f"@font-face{{font-family:E{i}{f['style']};src:url('file://{FD}/{i}-{f['style']}.ttf')}}"
        P = polygon(segments(m)); b = P.bounds; low = P.intersection(__import__('shapely').box(0, -50, 900, 190)).bounds; print(n, f["style"], "bowl right", round(b[2]), "tail reaches", round(low[2]), "short by", round(b[2] - low[2]), "| tail as share of width", round((low[2] - b[0]) / (b[2] - b[0]), 3))
    h += f"<div style='border-top:1px solid #ccc;padding:8px 0'><small>{n}</small><div style='display:grid;grid-template-columns:1fr 1fr;gap:20px'>" + "".join(f"<div style='font-family:E{i}{s}'><span style='font-size:170px;line-height:1.1'>ecoe</span><div style='font-size:44px'>Cottesloe ferry leaves edge</div><div style='font-size:18px'>Cottesloe ferry leaves the corner, ferry edge, Geelong</div></div>" for s in ("Regular", "Bold")) + "</div></div>"
p = CACHE / "etail.html"; p.write_text(f"<meta charset=utf8><style>{css}body{{margin:26px;background:#fafaf7}}small{{font:12px monospace;color:#d40}}</style>{h}"); subprocess.run(["node", str(HERE / "shot.cjs"), str(p), str(REVIEW / "proofs/2-e-tail-options.png"), "1500"], check=True)
