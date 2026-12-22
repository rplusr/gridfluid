"""Downloads the approved assets in library.json to this computer. Needs only Python 3.9 or later.

  python3 blender/fetch_assets.py                 everything, about 1.5 GB at 2K
  python3 blender/fetch_assets.py --only textures hdris --res 4k

Files go in assets/library/<group>/<name>/. Finished assets are skipped, so it can be stopped and run again.
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
import shutil
import sys
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
GROUPS = ("models", "textures", "hdris", "surfaces", "people")
ap = argparse.ArgumentParser()
ap.add_argument("--dir", default="assets/library"); ap.add_argument("--res", default="2k", choices=("1k", "2k", "4k", "8k"))
ap.add_argument("--only", nargs="*", default=GROUPS, choices=GROUPS); ap.add_argument("--names", nargs="*", help="only these assets")
a = ap.parse_args()
lib = json.load(open(os.path.join(HERE, "library.json")))


def request(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "mockup-asset-fetch/1.0"}), timeout=60)


def inside(root, name):
    path = os.path.realpath(os.path.join(root, name))
    if os.path.commonpath([os.path.realpath(root), path]) != os.path.realpath(root): raise ValueError("unsafe file name " + name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    return path


def save(url, path, md5=None):
    h = hashlib.md5()
    with request(url) as r, open(path + ".part", "wb") as f:
        size = r.headers.get("Content-Length")
        while chunk := r.read(1 << 20): f.write(chunk); h.update(chunk)
        done = f.tell()
    if (md5 and h.hexdigest() != md5) or (size and int(size) != done):
        os.remove(path + ".part"); raise ValueError("the download was damaged")
    os.replace(path + ".part", path)


def unzip(url, tmp):
    z = os.path.join(tmp, "download.zip"); save(url, z)
    with zipfile.ZipFile(z) as f:
        for i in f.infolist():
            if not i.is_dir():
                with f.open(i) as src, open(inside(tmp, i.filename), "wb") as dst: shutil.copyfileobj(src, dst)
    os.remove(z)


def polyhaven(kind, name, tmp):
    files = json.load(request("https://api.polyhaven.com/files/" + name)); res = lambda d: d[a.res if a.res in d else max(d, key=lambda k: int(k[:-1]))]
    if kind == "hdris":
        f = res(files["hdri"])["hdr"]; save(f["url"], inside(tmp, name + ".hdr"), f["md5"]); return
    f = res(files["gltf"])["gltf"]; save(f["url"], inside(tmp, name + ".gltf"), f["md5"])
    for path, part in f["include"].items(): save(part["url"], inside(tmp, path), part["md5"])


def fetch(kind, name):
    out = os.path.join(a.dir, kind, name)
    if os.path.isdir(out): return kind, name, "already here"
    tmp = out + ".partial"; shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    for attempt in range(3):
        try:
            if kind == "surfaces": source = lib["ambientcg"]; unzip("https://ambientcg.com/get?file=%s_%s-JPG.zip" % (name, a.res.upper()), tmp)
            elif kind == "people": source = lib["makehuman"]; unzip("https://files.makehumancommunity.org/asset_packs/%s/%s_cc0.zip" % (name, name), tmp)
            else: source = lib["polyhaven"]; polyhaven(kind, name, tmp)
            break
        except Exception as e:
            if attempt == 2: shutil.rmtree(tmp, ignore_errors=True); return kind, name, "FAILED: %s" % e
    with open(os.path.join(tmp, "SOURCE.txt"), "w") as f: f.write("%s\n%s\n" % (name, source["licence"]))
    os.rename(tmp, out); return kind, name, "downloaded"


jobs = [(k, n) for s in ("polyhaven", "ambientcg", "makehuman") for k in GROUPS if k in a.only for n in lib[s].get(k, []) if not a.names or n in a.names]
bad = 0
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    for kind, name, result in pool.map(lambda j: fetch(*j), jobs): bad += result.startswith("FAILED"); print("%-9s %-28s %s" % (kind, name, result), flush=True)
sys.exit("%d of %d assets failed. Run it again to retry them." % (bad, len(jobs)) if bad else None)
