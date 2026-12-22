"""Overnight run on the owner's own computer: checks, renders and packs every scene that has a reference.

  python blender/render_all.py --refs refs --out packed [--only name,name] [--samples 256] [--check]
Each scene is blender/scenes/<name>.py and its reference is refs/<name>/. A scene that fails is reported and skipped, never hidden.
Run it again after an interruption: finished parts are kept. Nothing is uploaded.
"""
import argparse
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(); ap.add_argument("--refs", default="refs"); ap.add_argument("--out", default="packed"); ap.add_argument("--work", default="passes"); ap.add_argument("--only", default=""); ap.add_argument("--samples", default="256"); ap.add_argument("--size", default="6144"); ap.add_argument("--check", action="store_true")
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); report = []
names = [n for n in a.only.split(",") if n] or sorted(n for n in os.listdir(a.refs) if os.path.exists(os.path.join(a.refs, n, "reference.json")))
for n in names:
    scene = os.path.join(HERE, "scenes", n + ".py"); began = time.time(); row = dict(name=n); report.append(row)
    def run(*cmd):
        with open(os.path.join(a.out, n + ".log"), "a") as log: return subprocess.run([sys.executable, *cmd], stdout=log, stderr=subprocess.STDOUT).returncode
    if not os.path.exists(scene): row["result"] = "no 3D scene yet"
    elif run(scene, "--ref", os.path.join(a.refs, n), "--dir", os.path.join(a.work, n), "--samples", a.samples, "--size", a.size, *(["--check"] if a.check else [])): row["result"] = "stopped: see the log"
    elif a.check: row["result"] = "layout matches"
    else: row["result"] = "stopped while packing: see the log" if run(os.path.join(HERE, "pack_passes.py"), os.path.join(a.work, n), os.path.join(a.out, n)) else "done"
    row["minutes"] = round((time.time() - began) / 60, 1); print("%-40s %s (%.1f min)" % (n, row["result"], row["minutes"]), flush=True)
    json.dump(report, open(os.path.join(a.out, "report.json"), "w"), indent=1)
bad = [r for r in report if r["result"] not in ("done", "layout matches")]; print("%d finished, %d need attention" % (len(report) - len(bad), len(bad))); sys.exit(bool(bad))
