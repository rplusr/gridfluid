"""Reads PSD mockups and writes what a 3D rebuild needs: a flat picture to compare with, and each artwork's place, shape and size.

  python -I blender/psd_reference.py <a PSD, or a folder of them> <output folder>      needs: psd-tools pillow numpy
Nothing is changed or uploaded. Each PSD gets <output>/<name>/reference.json and reference.png. A problem with one file never stops the rest.
"""
import json
import os
import re
import sys

SMALL = ("shadow", "light", "texture", "background", "overlay", "logo", "watermark")      # smart objects that usually aren't the artwork


def corners(so):
    """The smart object's four corners in PSD pixels, clockwise from its own top left. Includes perspective."""
    cfg = getattr(getattr(so, "_config", None), "data", None)
    for key in (b"nonAffineTransform", b"Trnf"):
        try: v = [float(x) for x in cfg[key]]
        except (KeyError, TypeError, ValueError): continue
        if len(v) == 8: return [v[i:i + 2] for i in range(0, 8, 2)]
    v = so.transform_box
    return [[float(v[i]), float(v[i + 1])] for i in range(0, 8, 2)] if v is not None and len(v) == 8 else None


def canvas(so):
    """The artwork's own size in pixels: from the file inside, or else from the placed size Photoshop stores."""
    try:
        with so.open(external_dir=os.devnull) as f:
            if so.is_psd():
                from psd_tools import PSDImage
                p = PSDImage.open(f); return [p.width, p.height]
            from PIL import Image
            with Image.open(f) as im: return list(im.size)
    except Exception: pass
    try: size = so._config.data[b"Sz  "]; return [round(float(size[b"Wdth"])), round(float(size[b"Hght"]))]
    except Exception: return None


def area(q): return abs(sum(q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1] for i in range(4))) / 2


def walk(layers, path=(), shown=True):
    for l in layers:
        on = shown and l.visible
        yield l, path, on
        if l.is_group(): yield from walk(l, path + (l.name,), on)


def describe(psd):
    W, H = psd.width, psd.height; found, notes = [], []
    for l, path, on in walk(psd):
        if l.kind != "smartobject" or not on: continue
        so = l.smart_object; q = corners(so); size = canvas(so)
        if not q or not size: notes.append("Couldn't measure the smart object \"%s\"." % l.name); continue
        warp = getattr(so, "warp", None); bent = False
        try: bent = bool(warp) and str(getattr(warp[b"warpStyle"], "enum", warp[b"warpStyle"])).strip("b'") not in ("warpNone",)
        except Exception: bent = False
        found.append(dict(layer="/".join((*path, l.name)), id=getattr(so, "unique_id", None), size=size, bent=bent, quad=[[round(x / W, 6), round(y / H, 6)] for x, y in q], share=round(area(q) / (W * H), 4)))
    likely = [f for f in found if not any(w in f["layer"].lower() for w in SMALL)] or found
    likely.sort(key=lambda f: -f["share"])
    # Layers that point at the same file inside the PSD show the same artwork.
    arts = {}
    for f in likely: arts.setdefault(f["id"] or f["layer"], []).append(f)
    if not likely: notes.append("No smart object found, so the artwork has to be measured by hand.")
    if len(arts) > 1: notes.append("%d different artworks. The largest is treated as the main one." % len(arts))
    if any(f["bent"] for f in likely): notes.append("The artwork is warped, so the surface is curved.")
    return dict(size=[W, H], artworks=[dict(canvas=v[0]["size"], surfaces=v) for v in arts.values()], notes=notes)


def main(src, out):
    from psd_tools import PSDImage
    files = [src] if os.path.isfile(src) else sorted(os.path.join(d, f) for d, _, fs in os.walk(src) for f in fs if f.lower().endswith((".psd", ".psb")) and not f.startswith("._"))
    done, used = [], set()
    for path in files:
        name = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(os.path.basename(path))[0].lower()).strip("-") or "mockup"; k, base = 2, name
        while name in used: name = "%s-%d" % (base, k); k += 1
        used.add(name)
        try:
            psd = PSDImage.open(path); d = dict(name=name, file=os.path.basename(path), **describe(psd)); os.makedirs(os.path.join(out, name), exist_ok=True)
            im = psd.topil() if psd.has_preview() else None
            if im is None: im = psd.composite(); d["notes"].append("Saved without a preview, so the reference picture is an approximation.")
            im = im.convert("RGB"); im.thumbnail((3072, 3072)); im.save(os.path.join(out, name, "reference.png"))
            json.dump(d, open(os.path.join(out, name, "reference.json"), "w"), indent=1)
            print("%-40s %s" % (name, "; ".join(["%d x %d" % tuple(a["canvas"]) for a in d["artworks"]] + d["notes"])), flush=True); done.append(d)
        except Exception as e:
            print("%-40s SKIPPED: %s: %s" % (name, type(e).__name__, e), flush=True); done.append(dict(name=name, file=os.path.basename(path), error=str(e)))
    os.makedirs(out, exist_ok=True); json.dump([{k: v for k, v in d.items() if k != "size"} for d in done], open(os.path.join(out, "index.json"), "w"), indent=1)
    print("%d read, %d skipped" % (sum("error" not in d for d in done), sum("error" in d for d in done)))


if __name__ == "__main__": main(*sys.argv[1:3])
