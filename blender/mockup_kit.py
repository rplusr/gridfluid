"""The shared base for every mockup scene, so they all get the same light, controls, framing checks and export.

A scene file describes only what is in the picture:

    from mockup_kit import Kit
    k = Kit("Shop poster", surface="print")       # "screen" for anything that glows
    k.artwork(width=.6)                             # metres. Its shape comes from the PSD's artwork size
    k.match()                                       # puts the camera where the PSD's camera was
    wall = k.box("Wall", (0, .03, 0), (4, .05, 3), k.mat("Plaster", colour=(.6, .58, .55), rough=.8))
    k.lights(sun=(-2, -3, 3))
    k.finish()

  python blender/scenes/<scene>.py --ref refs/<name> --check            layout only, no rendering
  python blender/scenes/<scene>.py --ref refs/<name> --dir passes/<name>     on the owner's computer
World: metres, Z up. The artwork stands upright at the origin and faces -Y unless artwork(at=, turn=, tilt=) says otherwise.
"""
import argparse
import json
import math
import os
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

MAIN = ("room", "cove", "day", "keyL", "keyC", "keyR")
WHITE = .8      # printed artwork is rendered as this white; the editor divides by it


def grid(w, h):
    """Sixteen lights in the arrangement whose cells are closest to square."""
    return min(((16, 1), (8, 2), (4, 4), (2, 8), (1, 16)), key=lambda g: abs(math.log((w / g[0]) / (h / g[1]))))


def solve(quad, aspect, lens=None, hw=1.0):
    """Camera from one flat rectangle. quad: picture corners (0-1) clockwise from top left. aspect: the rectangle's width / height.
    hw: picture height / width. Returns (4x4 camera matrix in artwork units, lens in mm, error as a share of the picture's width)."""
    src = np.array([(-.5, .5 / aspect), (.5, .5 / aspect), (.5, -.5 / aspect), (-.5, -.5 / aspect)]); dst = np.array([(u - .5, (.5 - v) * hw) for u, v in quad])
    A = []
    for (a, b), (x, y) in zip(src, dst): A += [[a, b, 1, 0, 0, 0, -x * a, -x * b, -x], [0, 0, 0, a, b, 1, -y * a, -y * b, -y]]
    H0 = np.linalg.svd(np.array(A))[2][-1].reshape(3, 3)

    def at(mm):
        f = mm / 36; H = np.diag([1 / f, 1 / f, 1]) @ H0
        if H[2, 2] < 0: H = -H
        H[2] *= -1                                          # Blender's camera looks down its own -Z
        s = (np.linalg.norm(H[:, 0]) + np.linalg.norm(H[:, 1])) / 2; H = H / s
        u, _, vt = np.linalg.svd(np.column_stack([H[:, 0], H[:, 1], np.cross(H[:, 0], H[:, 1])])); R = u @ np.diag([1, 1, np.linalg.det(u @ vt)]) @ vt; t = H[:, 2]
        p = (R[:, :2] @ src.T).T + t; q = -p[:, :2] / p[:, 2:] * f; e = float(np.sqrt(((q - dst) ** 2).sum(1).mean()))
        M = np.eye(4); M[:3, :3] = R; M[:3, 3] = t; return np.linalg.inv(M), mm, e
    if lens: return at(lens)
    tries = [at(m) for m in np.geomspace(14, 300, 240)]; best = min(tries, key=lambda r: r[2])
    fine = min((at(m) for m in np.geomspace(best[1] / 1.03, best[1] * 1.03, 120)), key=lambda r: r[2])
    # Seen straight on, every lens fits equally well. Then use an ordinary one.
    normal = at(50); return normal if normal[2] - fine[2] < 4e-4 else fine


class Mat:
    """A Principled material with short helpers. Colours are linear."""
    def __init__(self, name, colour=(.5, .5, .5), rough=.5, metal=0.0, **more):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree
        self.b = next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED"); self.out = next(n for n in self.t.nodes if n.type == "OUTPUT_MATERIAL")
        self.set("Base Color", colour); self.set("Roughness", rough); self.set("Metallic", metal)
        for k, v in more.items(): self.set(k.replace("_", " "), v)

    def set(self, socket, v):
        s = self.b.inputs[socket]
        if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
        else: s.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and s.type == "RGBA" else v

    def node(self, kind, *ins, out=0, **props):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in props.items(): setattr(n, k, v)
        for i, v in enumerate(ins):
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, n.inputs[i])
            elif v is not None: n.inputs[i].default_value = v
        return n.outputs[out]

    def coords(self, space="Object"): return self.node("TexCoord", out=space)
    def noise(self, scale, detail=5, stretch=(1, 1, 1), at=None): return self.node("TexNoise", self.node("Mapping", at or self.coords(), None, None, stretch), None, scale, detail)
    def ramp(self, v, lo, hi, a, b): return self.node("MapRange", v, lo, hi, a, b)
    def mix(self, f, c1, c2):
        n = self.t.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"
        for s, v in zip((n.inputs[0], n.inputs[6], n.inputs[7]), (f, c1, c2)):
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
            else: s.default_value = (*v, 1) if isinstance(v, tuple) else v
        return n.outputs[2]
    def bump(self, height, distance, strength=.6):
        n = self.t.nodes.new("ShaderNodeBump"); n.inputs["Strength"].default_value = strength; n.inputs["Distance"].default_value = distance
        self.t.links.new(height, n.inputs["Height"])
        old = self.b.inputs["Normal"].links
        if old: self.t.links.new(old[0].from_socket, n.inputs["Normal"])
        self.set("Normal", n.outputs[0]); return self
    def vary(self, scale=3, amount=.12):
        """Uneven tone and shine, so nothing looks factory clean."""
        n = self.noise(scale, 7); s = self.b.inputs; c = tuple(s["Base Color"].default_value[:3]); r = s["Roughness"].default_value
        if not s["Base Color"].links: self.set("Base Color", self.mix(self.ramp(n, .3, .7, 0, 1), tuple(x * (1 - amount) for x in c), tuple(min(1, x * (1 + amount)) for x in c)))
        if not s["Roughness"].links: self.set("Roughness", self.ramp(n, .3, .75, max(.02, r * (1 - amount)), min(1, r * (1 + amount * 1.5))))
        return self
    def scan(self, folder, scale=1.0, box=.25):
        """Scanned maps from the open library: colour, roughness and normal files in one folder. scale is the real width in metres."""
        v = self.node("Mapping", self.coords(), None, None, (1 / scale,) * 3)
        def tex(words, data):
            f = next((f for f in sorted(os.listdir(folder)) if any(w in f.lower() for w in words) and f.lower().endswith((".jpg", ".png", ".exr"))), None)
            if not f: return None
            im = bpy.data.images.load(os.path.join(os.path.abspath(folder), f), check_existing=True); im.colorspace_settings.name = "Non-Color" if data else "sRGB"
            return self.node("TexImage", v, image=im, projection="BOX", projection_blend=box)
        c, r, n = tex(("_diff", "color", "albedo", "basecolor"), 0), tex(("rough",), 1), tex(("nor_gl", "normalgl"), 1)
        if not c: raise FileNotFoundError("No colour map in " + folder)
        self.set("Base Color", c)
        if r: self.set("Roughness", r)
        if n: self.set("Normal", self.node("NormalMap", None, n))
        return self


class Kit:
    def __init__(self, name, surface="print", argv=None):
        ap = argparse.ArgumentParser(); ap.add_argument("--ref", required=True); ap.add_argument("--dir", default=""); ap.add_argument("--size", type=int, default=6144)
        ap.add_argument("--samples", type=int, default=256); ap.add_argument("--check", action="store_true"); ap.add_argument("--prepare", action="store_true", help="set everything up but stop before rendering"); ap.add_argument("--save", default=""); ap.add_argument("--tiles", default="3x2"); ap.add_argument("--device", choices=("auto", "cpu"), default="auto")
        self.a = ap.parse_args(sys.argv[1:] if argv is None else argv); self.name, self.surface = name, surface
        self.ref = json.load(open(os.path.join(self.a.ref, "reference.json"))); self.dir = os.path.abspath(self.a.dir or os.path.join("passes", self.ref["name"])); os.makedirs(self.dir, exist_ok=True)
        if not self.ref["artworks"]: sys.exit("This PSD has no measured artwork. Add its corners and size to reference.json first.")
        self.main = self.ref["artworks"][0]; self.canvas = self.main["canvas"]; self.boards, self.cam, self.lit = [], None, set(); W, H = self.ref["size"]; self.hw = H / W
        bpy.ops.wm.read_factory_settings(use_empty=True); self.s = bpy.context.scene; self.s.render.engine = "CYCLES"; self.vl = self.s.view_layers[0]
        self.s.world = self.s.world or bpy.data.worlds.new("World"); self.s.world.color = (0, 0, 0)

    # ---------------------------------------------------------------- building
    mat = staticmethod(lambda *a, **k: Mat(*a, **k))
    def add(self, name, mesh, mat=None, at=(0, 0, 0), rot=(0, 0, 0)):
        o = bpy.data.objects.new(name, mesh); self.s.collection.objects.link(o); o.location = at; o.rotation_euler = Euler([math.radians(r) for r in rot])
        if mat: mesh.materials.append(mat.m)
        return o
    def soften(self, o, width, segments=3):
        if width: m = o.modifiers.new("Edges", "BEVEL"); m.width = width; m.segments = segments; m.limit_method = "ANGLE"; o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons)); o.modifiers.new("Normals", "WEIGHTED_NORMAL")
        return o
    def box(self, name, at, dims, mat, edge=.002, rot=(0, 0, 0)):
        x, y, z = (d / 2 for d in dims); v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
        me = bpy.data.meshes.new(name); me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.update()
        return self.soften(self.add(name, me, mat, at, rot), min(edge, min(dims) * .45))
    def tube(self, name, points, radius, mat, closed=False):
        """A bent bar, cable or cord through the points."""
        c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = radius; c.bevel_resolution = 6; c.resolution_u = 16; s = c.splines.new("BEZIER"); s.bezier_points.add(len(points) - 1); s.use_cyclic_u = closed
        for p, q in zip(s.bezier_points, points): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
        o = bpy.data.objects.new(name, c); self.s.collection.objects.link(o); c.materials.append(mat.m); return o
    def lathe(self, name, profile, mat, at=(0, 0, 0), rot=(0, 0, 0), steps=96):
        """A turned shape from (radius, height) points: cups, vases, handles, lamps."""
        me = bpy.data.meshes.new(name); n = len(profile); v = [(r * math.cos(t), r * math.sin(t), z) for t in (2 * math.pi * i / steps for i in range(steps)) for r, z in profile]
        me.from_pydata(v, [], [(i * n + j, (i + 1) % steps * n + j, (i + 1) % steps * n + j + 1, i * n + j + 1) for i in range(steps) for j in range(n - 1)]); me.update(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        return self.add(name, me, mat, at, rot)

    def artwork(self, width, at=(0, 0, 0), turn=0, tilt=0, roll=0, corner=0.0, hole=None, finish=None, thick=0.0, back=None):
        """The surface that shows the artwork. hole: (across, down, radius) with across and down 0-1. Call again for a second surface with the same artwork."""
        w = width; h = w * self.canvas[1] / self.canvas[0]; r = min(corner, w / 2, h / 2); i = len(self.boards)
        if i == 2: sys.exit("The editor supports one artwork on up to two surfaces.")
        M = Matrix.Translation(at) @ Euler((math.radians(90 + tilt), 0, math.radians(turn)), "XYZ").to_matrix().to_4x4() @ Matrix.Rotation(math.radians(roll), 4, "Z")
        c = bpy.data.curves.new("Artwork", "CURVE"); c.dimensions = "2D"; c.fill_mode = "FRONT" if not thick else "BOTH"
        def ring(pts): s = c.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_cyclic_u = True; [setattr(p, "co", (x, y, 0, 1)) for p, (x, y) in zip(s.points, pts)]
        arc = lambda cx, cy, a0: [(cx + r * math.cos(a0 + k * math.pi / 32), cy + r * math.sin(a0 + k * math.pi / 32)) for k in range(17)] if r else [(cx, cy)]
        x, y = w / 2 - r, h / 2 - r; ring(arc(x, y, 0) + arc(-x, y, math.pi / 2) + arc(-x, -y, math.pi) + arc(x, -y, 1.5 * math.pi))
        if hole: hx, hy, hr = (hole[0] - .5) * w, (.5 - hole[1]) * h, hole[2]; ring([(hx + hr * math.cos(t), hy + hr * math.sin(t)) for t in (-k * math.pi / 32 for k in range(64))])
        c.extrude = 0; m = finish or Mat("Artwork", (WHITE,) * 3, .55); self.set_mask(m)
        if self.surface == "screen": m.set("Base Color", (0, 0, 0)); m.set("Specular IOR Level", .2)
        elif not m.b.inputs["Base Color"].links: m.set("Base Color", (WHITE,) * 3)
        c.materials.append(m.m); o = bpy.data.objects.new("Artwork", c); self.s.collection.objects.link(o); o.matrix_world = M
        if thick:      # the card behind the artwork
            c2 = c.copy(); c2.fill_mode = "BOTH"; c2.extrude = thick / 2; c2.materials.clear(); c2.materials.append((back or Mat("Card", (.75,) * 3, .6)).m)
            b = bpy.data.objects.new("Card", c2); self.s.collection.objects.link(b); b.matrix_world = M @ Matrix.Translation((0, 0, -thick / 2 - 2e-5 - w * 1e-5))
        self.boards.append(dict(M=M, w=w, h=h, corners=[M @ Vector((a * w / 2, b * h / 2, 0)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]))
        if self.surface == "screen":
            e = Mat("Artwork light", (0, 0, 0)); e.set("Specular IOR Level", 0); e.set("Emission Color", (1, 1, 1)); e.set("Emission Strength", e.ramp(e.node("LightPath", out="Is Camera Ray"), 0, 1, 1.15, 0)); self.set_mask(e)
            cols, rows = grid(w, h)
            for n in range(16):
                a, b = n % cols, n // cols; x0, y1 = -w / 2 + a * w / cols, h / 2 - b * h / rows; me = bpy.data.meshes.new("Tile"); me.from_pydata([(x0, y1 - h / rows, 0), (x0 + w / cols, y1 - h / rows, 0), (x0 + w / cols, y1, 0), (x0, y1, 0)], [], [(0, 1, 2, 3)])
                t = self.add("Tile", me, e); t.matrix_world = M @ Matrix.Translation((0, 0, .0005)); t.lightgroup = "a%02d" % n
        return o
    def set_mask(self, m): n = m.t.nodes.new("ShaderNodeOutputAOV"); n.aov_name = "artmask"; n.inputs["Value"].default_value = 1

    # ---------------------------------------------------------------- camera
    def match(self, lens=None, fstop=11):
        """Stand where the PSD's camera stood, worked out from the artwork's four corners."""
        q = self.main["surfaces"][0]["quad"]; b = self.boards[0]; C, mm, err = solve(q, b["w"] / b["h"], lens, self.hw)
        S = Matrix.Scale(b["w"], 4); cw = b["M"] @ (S @ Matrix(C.tolist())); R = cw.to_3x3().normalized(); cd = bpy.data.cameras.new("Camera"); cam = self.cam = bpy.data.objects.new("Camera", cd); self.s.collection.objects.link(cam)
        cam.matrix_world = Matrix.LocRotScale(cw.translation, R, None); cd.sensor_fit = "HORIZONTAL"; cd.sensor_width = 36; cd.lens = mm; cd.clip_start = .01; cd.clip_end = 500; self.s.camera = cam
        cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.aperture_blades = 9; k = max(1, min(6144, self.a.size) // 6 * 6); long = k
        W, H = (long, round(long * self.hw / 24) * 24) if self.hw <= 1 else (round(long / self.hw / 24) * 24, long); r = self.s.render; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
        bpy.context.view_layer.update(); mid = sum(b["corners"], Vector()) / 4; cd.dof.focus_distance = max(.02, -(cam.matrix_world.inverted() @ mid).z)
        print("CAMERA %.0f mm, %.2f m away, corners match to %.2f%% of the picture's width" % (mm, (mid - cam.location).length, err * 100), flush=True)
        if err > .01: print("WARNING: the corners don't fit a flat rectangle of this shape. The surface may be curved, or the artwork size may be wrong.", flush=True)
        return cam
    def ray(self, u, v):
        k = 36 / self.cam.data.lens; m = self.cam.matrix_world; return m.translation.copy(), (m.to_3x3() @ Vector(((u - .5) * k, (.5 - v) * k * self.hw, -1))).normalized()
    def on(self, u, v, point=(0, 0, 0), normal=(0, 0, 1)):
        """Where a spot in the reference picture (0-1 across, 0-1 down) lies on a plane. Use it to place props."""
        o, d = self.ray(u, v); n = Vector(normal); k = d.dot(n)
        if abs(k) < 1e-6 or (Vector(point) - o).dot(n) / k <= 0: raise ValueError("(%.2f, %.2f) doesn't land on that plane" % (u, v))
        return o + d * ((Vector(point) - o).dot(n) / k)

    # ---------------------------------------------------------------- light
    def lamp(self, group, at, aim=(0, 0, 0), size=1.0, power=100, colour=(1, 1, 1), kind="AREA", shine=True):
        l = bpy.data.lights.new(group, kind); l.energy = power; l.color = colour; o = bpy.data.objects.new(group, l); self.s.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        if kind == "AREA": l.shape = "DISK"; l.size = size
        elif kind == "SUN": l.angle = size
        else: l.shadow_soft_size = size
        o.visible_glossy = shine; o.visible_camera = False; o.lightgroup = group; self.lit.add(group); return o
    def lights(self, sun=None, sky=(.72, .85, 1), warm=(1, .84, .66), reach=None):
        """The six lights every mockup has, so the editor's Light tab works the same everywhere. Sizes follow the artwork.
        room: soft fill. cove: warm fittings. day: sun and sky. keyL, keyC, keyR: the direction control."""
        b = self.boards[0]; d = reach or 3 * max(b["w"], b["h"]); mid = sum(b["corners"], Vector()) / 4; n = (b["M"].to_3x3() @ Vector((0, 0, 1))).normalized(); up = Vector((0, 0, 1)) if abs(n.z) < .8 else (b["M"].to_3x3() @ Vector((0, 1, 0))).normalized(); side = up.cross(n).normalized()
        p = lambda r, u, f: mid + side * r * d + up * u * d + n * f * d; W = 9 * d * d
        if "room" not in self.lit: self.lamp("room", p(0, 1.1, .9), mid, 2.2 * d, W * 1.6)
        if "cove" not in self.lit: self.lamp("cove", p(.5, 1.0, .5), mid, .5 * d, W * .5, warm)
        if "day" not in self.lit:
            if sun: self.lamp("day", Vector(sun), mid, .009, 3.2, (1, .95, .88), "SUN")
            self.lamp("day", p(-.9, .9, 1.0), mid, 1.8 * d, W * .8, sky)
        for g, r in (("keyL", -1.1), ("keyC", 0), ("keyR", 1.1)):
            if g not in self.lit: self.lamp(g, p(r, .75, .7), mid, .1 * d, W * .9, (1, .97, .92), shine=False)

    # ---------------------------------------------------------------- checking and rendering
    def finish(self):
        if not self.cam: sys.exit("Call match() before finish().")
        if not self.lit.issuperset(MAIN): self.lights()
        bpy.context.view_layer.update(); project = lambda b: [[round(q.x, 5), round(1 - q.y, 5), round(q.z, 4)] for q in (world_to_camera_view(self.s, self.cam, v) for v in b["corners"])]
        v = dict(name="Original", board=project(self.boards[0]))
        if len(self.boards) > 1: v["board2"] = project(self.boards[1])
        json.dump({"original": v}, open(os.path.join(self.dir, "views-original.json"), "w"), indent=1)
        json.dump(dict(name=self.name, artwork=self.canvas, surface=self.surface, grid=list(grid(self.boards[0]["w"], self.boards[0]["h"])), mask=True), open(os.path.join(self.dir, "about.json"), "w"), indent=1)
        if self.a.save: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(self.a.save), compress=True)
        ok = self.check()
        if self.a.check: sys.exit(0 if ok else 1)
        if not ok: sys.exit("Fix the framing before rendering.")
        self.render()

    def check(self, long=420):
        """One ray a pixel: where everything sits, with the artwork in lime and the PSD's own outline in red. This is not a render."""
        w, h = (long, round(long * self.hw)) if self.hw <= 1 else (round(long / self.hw), long); dg = bpy.context.evaluated_depsgraph_get(); px = np.zeros((h, w, 3)); seen = np.zeros((h, w), bool); wall = {}
        for y in range(h):
            for x in range(w):
                o, d = self.ray((x + .5) / w, (y + .5) / h); hit, p, n, _, ob, _ = self.s.ray_cast(dg, o, d)
                if not hit: px[y, x] = .06; continue
                art = ob.name.startswith(("Artwork", "Tile")); seen[y, x] = art; k = wall.setdefault(ob.name, .55 + .45 * (len(wall) * .618 % 1)); px[y, x] = (.83, 1, .31) if art else np.array((.95, 1, 1.05)) * k * (.25 + .7 * abs(n.dot(d)))
        quads = [s["quad"] for s in self.main["surfaces"][:len(self.boards)]]; want = np.zeros((h, w), bool); Y, X = np.mgrid[0:h, 0:w]; X, Y = (X + .5) / w, (Y + .5) / h
        for q in quads:
            sides = [(q[(i + 1) % 4][0] - q[i][0]) * (Y - q[i][1]) - (q[(i + 1) % 4][1] - q[i][1]) * (X - q[i][0]) for i in range(4)]; want |= np.all([s >= 0 for s in sides], 0) | np.all([s <= 0 for s in sides], 0)
            for i in range(4):
                for t in np.linspace(0, 1, 600): a = [q[i][j] + (q[(i + 1) % 4][j] - q[i][j]) * t for j in (0, 1)]; xx, yy = int(a[0] * w), int(a[1] * h); px[yy, xx] = (1, .1, .1) if 0 <= xx < w and 0 <= yy < h else px[min(h - 1, max(0, yy)), min(w - 1, max(0, xx))]
        im = bpy.data.images.new("layout", w, h); full = np.ones((h, w, 4), np.float32); full[..., :3] = px; im.pixels.foreach_set(full[::-1].ravel()); im.filepath_raw = os.path.join(self.dir, "layout.png"); im.file_format = "PNG"; im.save()
        overlap = (seen & want).sum() / max(1, (seen | want).sum()); share = seen.mean()
        print("LAYOUT artwork fills %.0f%% of the picture and overlaps the PSD's by %.0f%%. See %s" % (100 * share, 100 * overlap, os.path.join(self.dir, "layout.png")), flush=True)
        if overlap < .85: print("CHECK: less than 85% overlap. Either something covers the artwork on purpose (a strap, a hand) or the placement is wrong.", flush=True)
        return overlap > .5

    def render(self):
        s, C, R, vl = self.s, self.s.cycles, self.s.render, self.vl; groups = list(MAIN) + (["a%02d" % i for i in range(16)] if self.surface == "screen" else [])
        for g in groups: vl.lightgroups.add(name=g)
        for o in s.objects:
            if o.type == "MESH" and not o.lightgroup: o.lightgroup = ""
        aov = vl.aovs.add(); aov.name = "artmask"; aov.type = "VALUE"
        C.samples = self.a.samples; C.adaptive_threshold = .012; C.use_denoising = False; C.max_bounces = 10; C.sample_clamp_indirect = 6; vl.cycles.denoising_store_passes = True; R.film_transparent = False; R.compositor_device = "CPU"
        print("RENDERING ON", "the processor" if self.a.device == "cpu" else self.gpu(), flush=True)
        tree = bpy.data.node_groups.new("Denoise each light", "CompositorNodeTree"); s.compositing_node_group = tree; layers = tree.nodes.new("CompositorNodeRLayers"); files = tree.nodes.new("CompositorNodeOutputFile")
        files.format.media_type = "MULTI_LAYER_IMAGE"; files.format.color_depth = "16"; files.format.exr_codec = "ZIP"; outs = {o.name: o for o in layers.outputs}
        for g in groups:
            d = tree.nodes.new("CompositorNodeDenoise"); tree.links.new(outs["Combined_" + g], d.inputs["Image"]); tree.links.new(outs["Denoising Albedo"], d.inputs["Albedo"]); tree.links.new(outs["Denoising Normal"], d.inputs["Normal"]); files.file_output_items.new("RGBA", g); tree.links.new(d.outputs[0], files.inputs[g])
        files.file_output_items.new("RGBA", "mask"); tree.links.new(outs["artmask"], files.inputs["mask"]); files.directory = self.dir
        nx, ny = map(int, self.a.tiles.split("x")); W, H = R.resolution_x, R.resolution_y; E = 32
        if self.a.prepare: print("READY %s: %d x %d, %d light layers" % (self.name, W, H, len(groups))); return
        # Finished parts are kept, so a stopped night carries on where it left off.
        for n in range(nx * ny):
            stem = "original.t%d" % n; done = os.path.join(self.dir, stem + ".done")
            if os.path.exists(done): continue
            c, r = n % nx, n // nx; x0, x1 = max(0, c * W // nx - E), min(W, (c + 1) * W // nx + E); y0, y1 = max(0, r * H // ny - E), min(H, (r + 1) * H // ny + E)
            R.use_border = R.use_crop_to_border = True; R.border_min_x, R.border_max_x, R.border_min_y, R.border_max_y = x0 / W, x1 / W, 1 - y1 / H, 1 - y0 / H
            files.file_name = stem; bpy.ops.render.render(write_still=False); json.dump(dict(box=[x0, y0, x1, y1], size=[W, H], tiles=[nx, ny]), open(done, "w")); print("PART %d of %d" % (n + 1, nx * ny), flush=True)

    def gpu(self):
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "METAL", "HIP", "ONEAPI"):
            try: prefs.compute_device_type = kind
            except TypeError: continue
            prefs.refresh_devices(); cards = [d for d in prefs.devices if d.type == kind]
            if cards:
                for d in prefs.devices: d.use = d.type == kind
                self.s.cycles.device = "GPU"; return "%s (%s)" % (cards[0].name, kind)
        return "the processor (no supported graphics card found)"
