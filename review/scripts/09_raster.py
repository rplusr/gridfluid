"""Section 6. FreeType greyscale at 9 to 24 px, hinted and unhinted, enlarged. usage: 09_raster.py Cut Weight"""
from common import *
import freetype as ft
from PIL import Image, ImageDraw
cut, w = sys.argv[1:3]; txt = "HOEBS nobadgemrtvyxs 0368"; sizes = (9, 11, 12, 14, 16, 18, 24); rows = []; N = 4
MODES = (("ttfautohint", ft.FT_LOAD_TARGET_NORMAL | ft.FT_LOAD_NO_AUTOHINT, 35), ("unhinted", ft.FT_LOAD_NO_HINTING, 40), ("light auto", ft.FT_LOAD_TARGET_LIGHT | ft.FT_LOAD_FORCE_AUTOHINT, 40))
im = Image.new("L", (1700, sum(int(s * 1.5) * N * 3 + 22 for s in sizes)), 255); d = ImageDraw.Draw(im); Y = 0; rep = []
for s in sizes:
    d.text((2, Y), f"{s} px: ttfautohint, unhinted, FreeType light", fill=0); Y += 18
    for nm, fl, _ in MODES:
        f = ft.Face(str(path(cut, w))); f.set_pixel_sizes(0, s); x = 2.0; line = Image.new("L", (1700 // N, int(s * 1.5)), 255); hs = {}; base = int(s * 1.1)
        for c in txt:
            f.load_char(c, fl | ft.FT_LOAD_RENDER); b = f.glyph.bitmap; a = np.array(b.buffer, np.uint8).reshape(b.rows, b.pitch)[:, :b.width] if b.rows else None
            if a is not None: line.paste(Image.fromarray(255 - a), (int(round(x)) + f.glyph.bitmap_left, base - f.glyph.bitmap_top), Image.fromarray(a)); f.load_char(c, fl); bb = f.glyph.outline.get_bbox(); hs[c] = (bb.yMin / 64, bb.yMax / 64)
            x += f.glyph.linearHoriAdvance / 65536
        im.paste(line.resize((line.width * N, line.height * N), Image.NEAREST), (0, Y)); Y += line.height * N
        if nm == "ttfautohint": rep.append(f"  {s}px x-height tops: " + " ".join(f"{c}{hs[c][1]:.2f}" for c in "noaesvx") + " | caps: " + " ".join(f"{c}{hs[c][1]:.2f}" for c in "HOEBS") + " | base: " + " ".join(f"{c}{hs[c][0]:.2f}" for c in "noasHO"))
    Y += 4
im.save(REVIEW / "proofs" / f"6-raster-{cut}-{w}.png"); print(f"== {cut} {w}"); print("\n".join(rep))
