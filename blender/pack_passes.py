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

def atlas(layers, cols, w, h, name):
    rows = -(-len(layers) // cols); sheet = Image.new("RGB", (cols * w, rows * h)); scales = []
    for i, x in enumerate(layers):
        s = float(min(max(np.percentile(x, 99.9), 1e-3), 3.0)); scales.append(round(s, 5))
        im = Image.fromarray((np.clip(x / s, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8))
        if im.size != (w, h): im = im.resize((w, h), Image.Resampling.BOX)
        sheet.paste(im, (i % cols * w, i // cols * h))
    sheet.save(os.path.join(out, name), quality=90, method=5)
    return scales

os.makedirs(out, exist_ok=True); meta = {"main": MAIN, "art": ART, "views": []}
for key in ("wide", "front", "belt", "corner"):
    if key not in views or not os.path.exists(f"{src}/{key}.exr"): continue
    p = read(f"{src}/{key}.exr"); h, w = p["room"].shape[:2]
    v = dict(id=key, **views[key]); meta["size"] = [w, h]; meta["artSize"] = [w // 2, h // 2]
    v["mainScale"] = atlas([p[g] for g in MAIN], 3, w, h, key + "-light.webp")
    v["artScale"] = atlas([p[g] for g in ART], 5, w // 2, h // 2, key + "-art.webp"); meta["views"].append(v)
json.dump(meta, open(os.path.join(out, "scene.json"), "w"), indent=1)
print(sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) // 1024, "KB")
