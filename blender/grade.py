"""The Paste grade for still images: python3 grade.py in.png out.png [mask.png]

Bright, vivid, clean daylight. Moderate contrast, brighter midtones, gently lifted shadows,
protected highlights, deep blacks. Skin leans peach-gold, reds vermilion, blues cyan, whites
slightly ivory. Vibrance more than saturation. A very subtle vignette. No grain, glow or haze.

White areas of the optional mask (the artwork) keep their own colours. grade() is the same maths
as grade() in public/mockup-studio/studio.js: change both together. The browser version also lifts
exposure by half a stop before its highlight roll-off, so save stills from Blender at +0.5 EV.
"""
import sys
import numpy as np

Y = np.array([.2126, .7152, .0722])


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grade(c):
    """Display-referred sRGB, 0 to 1, shape (..., 3)."""
    t = np.clip(c, 0, 1) ** .84
    c = t + (t * t * (3 - 2 * t) - t) * .24
    l, hi, lo = (c @ Y)[..., None], c.max(-1, keepdims=True), c.min(-1, keepdims=True)
    sat = np.where(hi > 0, (hi - lo) / np.maximum(hi, 1e-6), 0)
    c = l + (c - l) * (1.05 + .24 * (1 - sat) * step(.04, .2, sat))
    r, g, b = (c[..., i:i + 1] for i in range(3))
    red, blue = np.maximum(0, r - np.maximum(g, b)), np.maximum(0, b - np.maximum(r, g))
    red = red * (1 - .85 * np.clip((g - b) / np.maximum(r - b, 1e-4), 0, 1))
    c = c + red * np.array([.03, .10, -.07]) + blue * np.array([-.06, .20, .02])
    l = (c @ Y)[..., None]
    c = c * (1 + (np.array([1.004, .996, .968]) - 1) * step(.55, .95, l))
    return np.clip(c, 0, 1)


def vignette(c):
    """In linear light, before the grade, as the browser version does it."""
    h, w = c.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    d = ((x + .5) / w - .5) ** 2 + ((y + .5) / h - .5) ** 2
    return c * ((1 - d * .16) ** (1 / 2.2))[..., None]


if __name__ == "__main__":
    from PIL import Image
    src = np.asarray(Image.open(sys.argv[1]).convert("RGB")) / 255
    base = vignette(src)
    out = grade(base)
    if len(sys.argv) > 3:
        m = np.asarray(Image.open(sys.argv[3]).convert("L").resize(src.shape[1::-1]))[..., None] / 255
        out = out * (1 - m) + base * m
    Image.fromarray((out * 255 + .5).astype("uint8")).save(sys.argv[2])
