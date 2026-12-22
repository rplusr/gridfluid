"""Draws years of use: scuffs, scratches, grime and torn labels. Everything is generated, so there is nothing to license.

  python blender/wear.py <folder>
Writes belt.png and floor.png (seen from above, in metres, see AREA) and label-*.png with transparency.
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AREA = {"belt": (-4.3, .6, 5.1, 11.6), "floor": (-3.0, -.6, 3.8, 10.2)}   # x0, y0, x1, y1
MM = 1.25                                                                  # one pixel
LEFT, RIGHT, FAR, INNER = -2.8, 3.6, 10.0, .6                              # inside face of the carousel, as in scene.js
rng = np.random.default_rng(5)
U = rng.uniform


def fbm(h, w, cells, octaves=5):
    """Cloudy noise, 0 to 1."""
    out = np.zeros((h, w), np.float32); amp = 1
    for o in range(octaves):
        n = cells * 2 ** o; g = rng.random((max(2, int(n * h / max(h, w)) + 2), max(2, int(n * w / max(h, w)) + 2))).astype(np.float32)
        out += amp * np.asarray(Image.fromarray(g).resize((w, h), Image.Resampling.BICUBIC)); amp *= .5
    lo, hi = np.percentile(out, (1, 99)); return np.clip((out - lo) / (hi - lo), 0, 1)


class Sheet:
    def __init__(self, area):
        self.x0, self.y0, self.x1, self.y1 = area; self.w, self.h = (round((b - a) * 1000 / MM) for a, b in ((self.x0, self.x1), (self.y0, self.y1)))
        self.ch = [np.zeros((self.h, self.w), np.float32) for _ in range(3)]
    def px(self, p): return (np.asarray(p, float) - (self.x0, self.y0)) * (1000 / MM) * (1, -1) + (0, self.h)
    def smear(self, c, pts, width, strength, streaks=14, soft=.7, gaps=.35):
        """One rubbed mark: many fine parallel streaks that start and stop, fading at both ends."""
        q = self.px(pts); lo = np.floor(q.min(0) - width / MM - 6).astype(int); hi = np.ceil(q.max(0) + width / MM + 6).astype(int)
        lo = np.maximum(lo, 0); hi = np.minimum(hi, (self.w, self.h)); size = hi - lo
        if (size < 3).any(): return
        d = np.gradient(q, axis=0); n = np.stack([-d[:, 1], d[:, 0]], 1); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-6; m = len(q)
        im = Image.new("L", tuple(size)); g = ImageDraw.Draw(im); fade = np.sin(np.linspace(.12, math.pi - .12, m)) ** .7
        for k in range(streaks):
            off = (k / max(1, streaks - 1) - .5) * width / MM; line = q + n * off - lo; on = U(.25, 1); wob = np.interp(np.arange(m), np.linspace(0, m, 7), U(0, 1, 7))
            lw = max(1, round(width / MM / streaks * 1.5))
            for i in range(m - 1):
                v = on * fade[i] * (wob[i] > gaps) * U(.7, 1)
                if v > .03: g.line([tuple(line[i]), tuple(line[i + 1])], fill=int(255 * v), width=lw)
        a = np.asarray(im.filter(ImageFilter.GaussianBlur(soft)), np.float32) / 255 * strength
        s = np.s_[lo[1]:hi[1], lo[0]:hi[0]]; self.ch[c][s] = 1 - (1 - self.ch[c][s]) * (1 - np.clip(a, 0, 1))
    def blot(self, c, at, r, strength, rough=.35):
        """A gum spot or drip with an uneven edge."""
        cx, cy = self.px(at); t = np.linspace(0, 2 * math.pi, 40); k = r / MM * (1 + rough * np.interp(t, np.linspace(0, 2 * math.pi, 9), np.r_[(e := U(-1, 1, 8)), e[0]]))
        R = int(r / MM * 2 + 8); im = Image.new("L", (2 * R, 2 * R)); ImageDraw.Draw(im).polygon([(R + a * math.cos(b), R + a * math.sin(b)) for a, b in zip(k, t)], fill=255)
        a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1)), np.float32) / 255 * strength; x, y = int(cx) - R, int(cy) - R
        if x < 0 or y < 0 or x + 2 * R > self.w or y + 2 * R > self.h: return
        s = np.s_[y:y + 2 * R, x:x + 2 * R]; self.ch[c][s] = np.maximum(self.ch[c][s], a)
    def save(self, path): Image.fromarray((np.clip(np.stack(self.ch, -1), 0, 1) * 255).astype(np.uint8)).save(path)


# distance along the carousel and outwards from its inside face -> plan position
STRAIGHT, BACK, Y0 = FAR - INNER - .6, RIGHT - LEFT - 2 * INNER, .6
def along(s, d):
    r = INNER + d; arc = math.pi / 2 * (INNER + .63); s = np.asarray(s, float); out = np.empty(s.shape + (2,)); d = np.broadcast_to(d, s.shape); r = INNER + d
    a = s < STRAIGHT; out[a] = np.stack([LEFT - d[a], Y0 + s[a]], -1)
    b = (s >= STRAIGHT) & (s < STRAIGHT + arc); t = math.pi - (s[b] - STRAIGHT) / arc * math.pi / 2; out[b] = np.stack([LEFT + INNER + r[b] * np.cos(t), FAR - INNER + r[b] * np.sin(t)], -1)
    s2 = s - STRAIGHT - arc; c = (s2 >= 0) & (s2 < BACK); out[c] = np.stack([LEFT + INNER + s2[c], FAR + d[c]], -1)
    s3 = s2 - BACK; e = (s3 >= 0) & (s3 < arc); t = math.pi / 2 - s3[e] / arc * math.pi / 2; out[e] = np.stack([RIGHT - INNER + r[e] * np.cos(t), FAR - INNER + r[e] * np.sin(t)], -1)
    f = s3 >= arc; out[f] = np.stack([RIGHT + d[f], FAR - INNER - (s3[f] - arc)], -1); return out
TOTAL = 2 * STRAIGHT + BACK + math.pi * (INNER + .63)


def belt():
    """R: pale scratches and dust. G: dark rubbed rubber. B: old glue."""
    S = Sheet(AREA["belt"])
    for _ in range(2600):                                    # fine scratches, mostly along the direction of travel
        s0, d0, l = U(0, TOTAL), U(.05, 1.2), U(.03, .5) ** 1.3; n = max(6, int(l * 60)); drift = rng.normal(0, .05) * l * 2
        S.smear(0, along(np.linspace(s0, s0 + l, n), np.linspace(d0, d0 + drift, n)), U(.8, 2.4), U(.18, .75) ** 1.4, 1, .45, U(0, .35))
    for _ in range(260):                                     # cases dragged off sideways
        s0, d0, l = U(0, TOTAL), U(.1, .8), U(.12, .5); n = 26; S.smear(0, along(np.linspace(s0, s0 + rng.normal(0, .16), n), np.linspace(d0, max(.02, d0 - l), n)), U(3, 16), U(.18, .5), int(U(3, 9)), .6, .4)
    for _ in range(150):                                     # broad scuffs from wheels and corners
        s0, d0, l = U(0, TOTAL), U(.1, 1.1), U(.08, .4); n = 24; S.smear(0, along(np.linspace(s0, s0 + l, n), d0 + rng.normal(0, .02) * np.linspace(0, 1, n)), U(14, 40), U(.1, .28), 22, 1.2, .3)
    for _ in range(140):
        s0, d0, l = U(0, TOTAL), U(.1, 1.1), U(.05, .3); n = 20; S.smear(1, along(np.linspace(s0, s0 + l, n), np.full(n, d0)), U(8, 34), U(.3, .8), 16, 1, .3)
    for _ in range(46): S.blot(2, along(np.array([U(0, TOTAL)]), U(.15, 1.1))[0], U(6, 26), U(.3, .7), .6)
    S.ch[0] = np.clip(S.ch[0] + .13 * fbm(S.h, S.w, 26) ** 3, 0, 1); return S


def floor():
    """R: black shoe rubber. G: ground-in dirt. B: dried drips and dull patches."""
    S = Sheet(AREA["floor"]); W, L_ = (LEFT + .1, RIGHT - .1), (.2, FAR - .1)
    def edge():                                              # people stand where they wait: near the belt
        k = rng.integers(3); d = abs(rng.normal(0, .55)) + .12
        return ((LEFT + d, U(*L_)), (RIGHT - d, U(*L_)), (U(*W), FAR - d))[k]
    def arc(x, y, l, turn, bend, n=22):
        t = np.linspace(-.5, .5, n); a = turn + bend * t; dx, dy = np.cos(a), np.sin(a); p = np.stack([np.cumsum(dx), np.cumsum(dy)], 1) * l / n; return p - p.mean(0) + (x, y)
    for i in range(420):                                     # heel and toe scuffs
        x, y = edge() if i % 3 else (U(*W), U(*L_)); a = U(0, 6.3); l = U(.03, .17); w = U(3, 15); k = U(.18, .85) ** 1.3
        S.smear(0, arc(x, y, l, a, rng.normal(0, .9)), w, k, max(3, int(w * .8)), .8, U(.15, .5))
        if U(0, 1) < .25: S.smear(0, arc(x + U(-.05, .05), y + U(-.05, .05), l * .7, a + U(-.2, .2), rng.normal(0, .7)), w * .7, k * .7, 6, .8, .4)
    for _ in range(16):                                      # trolley and case wheels: long pairs of lines
        x, y = U(*W), U(1, 8.5); l = U(.8, 3.2); a = U(0, 6.3); b = rng.normal(0, .7); gap = U(.16, .42); k = U(.12, .32); c = arc(x, y, l, a, b, 90)
        for side in (-1, 1): S.smear(0, c + side * gap / 2 * np.array([-math.sin(a), math.cos(a)]), U(4, 10), k, 4, 1, U(.2, .5))
    for _ in range(12):                                      # a skid, where something heavy was turned
        x, y = edge(); S.smear(0, arc(x, y, U(.18, .4), U(0, 6.3), U(1, 2.6), 40), U(18, 34), U(.25, .5), 18, 1, .35)
    for _ in range(70): S.blot(1, edge(), U(5, 13), U(.35, .75), .3)   # old gum
    for _ in range(26):
        x, y = U(*W), U(*L_)
        for _ in range(rng.integers(1, 7)): S.blot(2, (x + rng.normal(0, .07), y + rng.normal(0, .07)), U(3, 18), U(.35, .9), .25)
    yy, xx = np.mgrid[0:S.h, 0:S.w].astype(np.float32) * MM / 1000; xx += S.x0; yy = S.y1 - yy
    near = np.minimum(np.minimum(xx - LEFT, RIGHT - xx), FAR - yy); cloud = fbm(S.h, S.w, 14, 6)
    S.ch[1] = np.clip(np.maximum(S.ch[1], np.exp(-np.clip(near, 0, 9) / .035) * (.45 + .5 * cloud)) + .3 * np.exp(-np.clip(near, 0, 9) / .5) * cloud ** 1.5 + .2 * np.clip(cloud - .55, 0, 1), 0, 1)
    return S


# ------------------------------------------------------------------ labels
def font(size, bold=True): return ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSans-%s.ttf" % ("Bold" if bold else "Regular"), size)
def bars(g, x, y, w, h, seed):
    r = np.random.default_rng(seed); end = x + w
    while x < end: b = int(r.integers(2, 9)); g.rectangle([x, y, min(x + b, end), y + h], fill=(18, 18, 20)); x += b + int(r.integers(2, 9))
def tag():
    im = Image.new("RGB", (1500, 270), (238, 237, 232)); g = ImageDraw.Draw(im); g.rectangle([0, 0, 46, 270], fill=(52, 120, 84)); g.rectangle([1454, 0, 1500, 270], fill=(52, 120, 84))
    bars(g, 90, 34, 520, 200, 3); g.text((660, 14), "BAY 4", font=font(130), fill=(20, 20, 22)); g.text((664, 160), "0042 817 336", font=font(58, False), fill=(20, 20, 22)); bars(g, 1110, 34, 300, 200, 9); return im
def notice(words, bg, fg, size=(900, 420), pt=170):
    im = Image.new("RGB", size, bg); g = ImageDraw.Draw(im); g.rectangle([22, 22, size[0] - 22, size[1] - 22], outline=fg, width=12); g.text((size[0] / 2, size[1] / 2), words, font=font(pt), fill=fg, anchor="mm", align="center"); return im
def dot():
    im = Image.new("RGB", (560, 560), (226, 194, 40)); g = ImageDraw.Draw(im); g.text((280, 235), "OK", font=font(230), fill=(24, 24, 24), anchor="mm"); g.text((280, 400), "CHECKED", font=font(74), fill=(24, 24, 24), anchor="mm"); return im
def barcode():
    im = Image.new("RGB", (640, 330), (240, 239, 235)); g = ImageDraw.Draw(im); bars(g, 50, 36, 540, 180, 21); g.text((320, 268), "336 0042 817", font=font(56, False), fill=(20, 20, 22), anchor="mm"); return im

def decay(im, age, circle=False):
    """Ink rubs off first, then the paper tears away to white fibre, then only grey glue is left."""
    w, h = im.size; a = np.asarray(im, np.float32) / 255; n = .6 * fbm(h, w, 5, 6) + .4 * fbm(h, w, 26, 3)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); e = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / min(w, h)
    if circle: e = .5 - np.hypot(x - w / 2, y - h / 2) / w
    v = n + np.clip(e * 3.4, 0, .42) - .42; cut = np.quantile(v, age); step = lambda t, s=.012: np.clip((v - t) / s, 0, 1)
    ink, paper = step(cut + .07), step(cut); streak = np.asarray(Image.fromarray(rng.random((h, max(2, w // 40))).astype(np.float32)).resize((w, h), Image.Resampling.BICUBIC))
    ink *= 1 - .55 * np.clip((streak - .62) * 5, 0, 1); fibre = .80 - .1 * fbm(h, w, 90, 3)
    dirt = fbm(h, w, 7, 5)[..., None]; c = a * ink[..., None] + (fibre * (1 - ink))[..., None] * (1, .985, .95); c = c * (1 - .42 * dirt ** 1.6 * (1, 1.03, 1.1)); c = c * paper[..., None] + np.array([.33, .315, .29]) * (1 - paper)[..., None]
    glue = np.clip((n - .25) * 1.4, 0, .5) * np.clip(e * 60, 0, 1); alpha = np.maximum(paper, glue) * np.clip(e * w / 4, 0, 1)
    return Image.fromarray((np.clip(np.dstack([c, alpha]), 0, 1) * 255).astype(np.uint8), "RGBA")


if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    belt().save(out + "/belt.png"); floor().save(out + "/floor.png")
    red = (196, 44, 34); white = (240, 238, 232)
    for name, im, age, c in (("tag-a", tag(), .30, 0), ("tag-b", tag(), .62, 0), ("tag-new", tag(), .015, 0), ("fragile-a", notice("FRAGILE", red, white), .28, 0), ("fragile-b", notice("FRAGILE", red, white), .66, 0),
                             ("heavy", notice("HEAVY\n28 kg", (232, 120, 30), (22, 22, 22), (640, 560), 150), .34, 0), ("ok-a", dot(), .22, 1), ("ok-b", dot(), .58, 1), ("code-a", barcode(), .25, 0), ("code-b", barcode(), .6, 0), ("code-c", barcode(), .8, 0)):
        decay(im, age, bool(c)).save(f"{out}/label-{name}.png")
