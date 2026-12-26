"""Subpixel and 2x rasters. usage: 11_raster_modes.py"""
from common import *
import freetype as ft
from PIL import Image
im = Image.new("RGB", (1700, 1180), "white"); Y = 6
for cut, w in (("Sans", "Regular"), ("Sans", "Bold"), ("Mono", "Regular")):
    for s, mode in ((12, "lcd"), (16, "lcd"), (24, "2x"), (32, "2x")):
        f = ft.Face(str(path(cut, w))); f.set_pixel_sizes(0, s); x, N = 4., 3; L = np.full((int(s * 1.5), 1700 // N, 3), 255, np.uint8)
        for c in "Cottesloe ferry 14:10 BASSENDEAN mirror ß@%&":
            f.load_char(c, (ft.FT_LOAD_TARGET_LCD if mode == "lcd" else ft.FT_LOAD_NO_HINTING) | ft.FT_LOAD_RENDER); b = f.glyph.bitmap
            if b.rows:
                a = np.array(b.buffer, np.uint8).reshape(b.rows, b.pitch); a = a[:, :b.width].reshape(b.rows, -1, 3) if mode == "lcd" else np.repeat(a[:, :b.width, None], 3, 2); X, T = int(round(x)) + f.glyph.bitmap_left, int(s * 1.1) - f.glyph.bitmap_top
                h = min(a.shape[0], L.shape[0] - T); wd = min(a.shape[1], L.shape[1] - X)
                if wd > 0 and h > 0: L[T:T + h, X:X + wd] = np.minimum(L[T:T + h, X:X + wd], 255 - a[:h, :wd])
            x += f.glyph.linearHoriAdvance / 65536
        i = Image.fromarray(L).resize((L.shape[1] * N, L.shape[0] * N), Image.NEAREST); im.paste(i, (0, Y)); Y += i.height
im.save(REVIEW / "proofs" / "6-raster-subpixel-and-2x.png")
