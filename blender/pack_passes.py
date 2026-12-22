"""Packs the per-light EXRs into two WebP atlases per view, plus scene.json, for the browser studio.
  python blender/pack_passes.py <passes dir> <output dir>        needs: OpenEXR numpy pillow
"""
import glob
import json
import os
import sys

import numpy as np
import OpenEXR
from PIL import Image

src, out = sys.argv[1:3]
MAIN = ["room", "cove", "day", "keyL", "keyC", "keyR"]
ART = ["a%02d" % i for i in range(16)] + ["screen"]
views = {}
for f in glob.glob(src + "/views-*.json"): views.update(json.load(open(f)))

def read(path):
    ch = {}
    for part in OpenEXR.File(path, separate_channels=True).parts:
        for name, c in part.channels.items(): ch[name if "." in name and not name.startswith("RGBA") else part.name() + "." + name] = np.asarray(c.pixels, np.float32)
    get = lambda g: np.stack([next(v for k, v in ch.items() if k.split(".")[-2:] == [g, c] or k == f"{g}.{c}") for c in "RGB"], -1)
    return {g: np.nan_to_num(np.maximum(get(g), 0)) for g in MAIN + ART}

def atlas(layers, cols, w, h, name, fixed=None, quality=90):
    rows = -(-len(layers) // cols); sheet = Image.new("RGB", (cols * w, rows * h)); scales = []
    for i, x in enumerate(layers):
        s = fixed[i] if fixed else float(min(max(np.percentile(x, 99.9), 1e-3), 3.0)); scales.append(round(s, 5))
        im = Image.fromarray((np.clip(x / s, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8))
        if im.size != (w, h): im = im.resize((w, h), Image.Resampling.BOX)
        sheet.paste(im, (i % cols * w, i // cols * h))
    sheet.save(os.path.join(out, name), quality=quality, method=4)
    return scales

PW, PH, AW, AH = 1536, 1152, 1024, 768          # what the page shows; saving uses the 6K parts
def tiled(key):
    """Join the overlapping tiles of a large render. Returns small copies of every layer plus the full-size room lights."""
    marks = sorted(glob.glob(f"{src}/{key}.t*.done"), key=lambda f: int(f.split(".t")[-1][:-5])); hi = {}; small = {}
    if not marks: return None
    for n, f in enumerate(marks):
        t = json.load(open(f)); x0, y0, x1, y1 = t["box"]; W, H = t["size"]; nx, ny = 3, 2; assert len(marks) == nx * ny, key + " is not finished"
        cx, cy, tw, th = n % nx * W // nx, n // nx * H // ny, W // nx, H // ny; p = read(f[:-5] + ".exr")
        for g, a in p.items():
            a = a[cy - y0:cy - y0 + th, cx - x0:cx - x0 + tw]; w, h = (PW, PH) if g in MAIN else (AW, AH)
            if g in MAIN: hi.setdefault(g, []).append(a.astype(np.float16))
            q = small.setdefault(g, np.zeros((h, w, 3), np.float32)); sw, sh = w // nx, h // ny
            q[n // nx * sh:(n // nx + 1) * sh, n % nx * sw:(n % nx + 1) * sw] = np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[..., c], np.float32)).resize((sw, sh), Image.Resampling.BOX)) for c in range(3)], -1)
    return small, hi, W, H

os.makedirs(out, exist_ok=True); meta = {"main": MAIN, "art": ART, "views": []}
if os.path.exists(out + "/scene.json"):      # keep the settings the editor needs: title, artwork size and times of day
    meta = {**{k: v for k, v in json.load(open(out + "/scene.json")).items() if k in ("name", "artwork", "moods")}, **meta}
for key in ("original", "front", "left", "right", "close"):
    big = tiled(key) if key in views else None
    if big:
        small, hi, W, H = big; v = dict(id=key, **views[key]); meta.update(size=[PW, PH], artSize=[AW, AH], hi={"tiles": [3, 2], "size": [W, H]}); os.makedirs(out + "/6k", exist_ok=True)
        v["mainScale"] = atlas([small[g] for g in MAIN], 3, PW, PH, key + "-light.webp"); v["artScale"] = atlas([small[g] for g in ART], 5, AW, AH, key + "-art.webp")
        for n in range(6): atlas([hi[g][n].astype(np.float32) for g in MAIN], 3, W // 3, H // 2, f"6k/{key}-{n}.webp", v["mainScale"], 84)
        meta["views"].append(v); print(key, flush=True); continue
    if key not in views or not os.path.exists(f"{src}/{key}.exr"): continue
    p = read(f"{src}/{key}.exr"); h, w = p["room"].shape[:2]
    v = dict(id=key, **views[key]); meta["size"] = [w, h]; meta["artSize"] = [w // 2, h // 2]
    v["mainScale"] = atlas([p[g] for g in MAIN], 3, w, h, key + "-light.webp")
    v["artScale"] = atlas([p[g] for g in ART], 5, w // 2, h // 2, key + "-art.webp"); meta["views"].append(v)
json.dump(meta, open(os.path.join(out, "scene.json"), "w"), indent=1)
print(sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out) if os.path.isfile(os.path.join(out, f))) // 1024, "KB")
