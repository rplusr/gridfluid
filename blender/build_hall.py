"""Baggage hall for Blender Cycles: imports the shared geometry, then adds real materials, light and a modelled tree.

  blender -b -P blender/build_hall.py -- --out hall.blend            build the .blend
  ... -- --out hall.blend --render photo --size 1600 --samples 160   and render a view
Also works with the `bpy` package: python blender/build_hall.py --out hall.blend
"""
import argparse
import json
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(HERE, "..", "unreal", "BaggageHall", "SourceArt")
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
ap = argparse.ArgumentParser()
ap.add_argument("--out"); ap.add_argument("--render", default=""); ap.add_argument("--dir", default=".")
ap.add_argument("--size", type=int, default=1600); ap.add_argument("--samples", type=int, default=160)
a = ap.parse_args(argv)
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ART, "baggage-hall.glb"))
scene = bpy.context.scene
OBJ = {o.name.replace("SM_", ""): o for o in scene.objects if o.type == "MESH"}


class Mat:
    """Small helper so node graphs read as one line per idea."""
    def __init__(self, name, **inputs):
        self.m = OBJ[name].data.materials[0] if name in OBJ else bpy.data.materials.new(name)
        self.image = next((n.image for n in self.m.node_tree.nodes if n.type == "TEX_IMAGE"), None) if self.m.node_tree else None
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")
        self.b = self.t.nodes.new("ShaderNodeBsdfPrincipled")
        self.link(self.b.outputs[0], self.out.inputs[0])
        for k, v in inputs.items():
            self.set(k.replace("_", " "), v)

    def link(self, x, y): self.t.links.new(x, y)

    def set(self, socket, v):
        s = self.b.inputs[socket]
        if isinstance(v, bpy.types.NodeSocket): self.link(v, s)
        else: s.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and s.type == "RGBA" else v

    def node(self, kind, *ins, out=0, **props):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in props.items(): setattr(n, k, v)
        for i, v in enumerate(ins):
            if v is None: continue
            if isinstance(v, bpy.types.NodeSocket): self.link(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[out]

    def math(self, op, *ins): return self.node("Math", *ins, operation=op)
    def pos(self): return self.node("NewGeometry", out="Position")
    def noise(self, vec, scale, detail=4, stretch=None):
        if stretch: vec = self.node("Mapping", vec, None, None, stretch)
        return self.node("TexNoise", vec, None, scale, detail)
    def ramp(self, v, lo, hi, a=0.0, b=1.0): return self.node("MapRange", v, lo, hi, a, b)
    def mix(self, f, c1, c2):
        n = self.t.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"
        for s, v in zip((n.inputs[0], n.inputs[6], n.inputs[7]), (f, c1, c2)):
            if isinstance(v, bpy.types.NodeSocket): self.link(v, s)
            else: s.default_value = (*v, 1) if isinstance(v, tuple) else v
        return n.outputs[2]
    def bump(self, height, dist, strength=1.0, bevel=0.0):
        n = self.t.nodes.new("ShaderNodeBump")
        n.inputs["Strength"].default_value = strength; n.inputs["Distance"].default_value = dist
        if height is not None: self.link(height, n.inputs["Height"])
        if bevel: self.link(self.node("Bevel", bevel, samples=4), n.inputs["Normal"])
        self.set("Normal", n.outputs[0])
    def emit(self, strength, colour=(1, 1, 1), camera=None):
        """Light from an image or a colour. `camera` caps how bright it looks directly, so lamps don't clip to flat white."""
        self.set("Base Color", (0.01, 0.01, 0.01))
        c = self.node("TexImage", image=self.image) if self.image else None
        self.set("Emission Color", c if c else colour)
        if camera is None: self.set("Emission Strength", strength)
        else: self.set("Emission Strength", self.ramp(self.node("LightPath", out="Is Camera Ray"), 0, 1, strength, camera))
    def one_sided(self):
        """See-through from outside, for camera rays only, so the cutaway view works."""
        f = self.math("MULTIPLY", self.node("NewGeometry", out="Backfacing"), self.node("LightPath", out="Is Camera Ray"))
        s = self.t.nodes.new("ShaderNodeMixShader"); src = self.out.inputs[0].links[0].from_socket
        self.link(f, s.inputs[0]); self.link(src, s.inputs[1]); self.link(self.node("BsdfTransparent"), s.inputs[2]); self.link(s.outputs[0], self.out.inputs[0])


# ------------------------------------------------------------------ materials
m = Mat("Steel", Metallic=1.0, Anisotropic=0.75)
uv, p = m.node("UVMap"), m.pos()
grain = m.noise(uv, 9, 3, (1, 90, 1))              # brushed along its length
smudge = m.noise(p, 2.3, 6)
m.set("Base Color", m.mix(m.ramp(smudge, .35, .7), (.47, .465, .455), (.40, .395, .385)))
m.set("Roughness", m.math("ADD", m.ramp(grain, .3, .7, .12, .24), m.ramp(smudge, .4, .85, 0, .07)))
m.set("Tangent", m.node("Tangent", direction_type="UV_MAP"))
m.bump(m.math("ADD", m.math("MULTIPLY", grain, .015), m.noise(p, 1.6, 1)), .006, .5, .004)

m = Mat("Rubber", Specular_IOR_Level=.45); p = m.pos(); wear = m.noise(p, 5, 8)
m.set("Base Color", m.mix(m.ramp(wear, .4, .75), (.012, .012, .014), (.042, .038, .038)))
m.set("Roughness", m.ramp(wear, .3, .75, .33, .62)); m.bump(m.noise(p, 260, 2), .0006, .5, .004)
Mat("BeltBed", Base_Color=(.006, .006, .007), Roughness=.8)
m = Mat("Black", Base_Color=(.008, .008, .009), Roughness=.38); m.bump(None, .001, 0, .006)

m = Mat("Ledge", Roughness=.95, Sheen_Weight=.12); p = m.pos(); f = m.noise(p, 380, 3)
m.set("Base Color", m.mix(m.ramp(f, .35, .65), (.007, .006, .007), (.03, .026, .027))); m.bump(f, .004, .8)

# Terrazzo tiles: 0.6 m grid with thin joints and one wide expansion joint each way, lined up with the photo.
m = Mat("Floor"); p = m.pos()
xyz = m.t.nodes.new("ShaderNodeSeparateXYZ"); m.link(p, xyz.inputs[0])
gx = m.math("DIVIDE", m.math("SUBTRACT", xyz.outputs[0], .364), .6); gy = m.math("DIVIDE", m.math("SUBTRACT", xyz.outputs[1], 3.26), .6)
thin = m.math("MINIMUM", m.math("PINGPONG", gx, .5), m.math("PINGPONG", gy, .5))
wide = m.math("MINIMUM", m.math("ABSOLUTE", gx), m.math("ABSOLUTE", gy))
joint = m.math("MAXIMUM", m.math("LESS_THAN", thin, .0042), m.math("LESS_THAN", wide, .0105))
cell = m.t.nodes.new("ShaderNodeCombineXYZ"); m.link(m.math("FLOOR", gx), cell.inputs[0]); m.link(m.math("FLOOR", gy), cell.inputs[1])
tint = m.node("TexWhiteNoise", cell.outputs[0])
chips = m.node("TexVoronoi", p, None, 210); fine = m.noise(p, 420, 2); dirt = m.noise(p, 1.1, 7)
stone = m.mix(m.ramp(tint, 0, 1), (.38, .345, .305), (.41, .375, .335))
stone = m.mix(m.ramp(chips, .12, .3, .5, 0), stone, (.56, .53, .49)); stone = m.mix(m.ramp(fine, .56, .68, 0, .55), stone, (.2, .175, .15))
stone = m.mix(m.ramp(dirt, .4, .9, 0, .18), stone, (.24, .215, .19))
m.set("Base Color", m.mix(joint, stone, (.035, .031, .028)))
scuff = m.noise(p, 7, 9)
m.set("Roughness", m.math("ADD", m.math("ADD", m.ramp(dirt, .2, .85, .085, .15), m.ramp(scuff, .5, .85, 0, .06)), m.math("MULTIPLY", joint, .5)))
m.bump(m.math("SUBTRACT", m.math("MULTIPLY", m.noise(m.node("VectorMath", p, m.node("VectorMath", cell.outputs[0], (13.7, 7.1, 0), operation="MULTIPLY"), operation="ADD"), 1.4, 0), .35), joint), .0016, .6)

m = Mat("Wall", Roughness=.75); p = m.pos()
m.set("Base Color", m.mix(m.ramp(m.noise(p, .7, 5), .35, .7), (.50, .515, .54), (.46, .475, .50))); m.bump(m.noise(p, 90, 3), .0006, .4); m.one_sided()
m = Mat("Ceiling", Roughness=.9)
m.set("Base Color", m.mix(.2, m.node("TexImage", image=m.image), (.4, .4, .4))); m.one_sided()
m = Mat("SlotDark", Base_Color=(.004, .004, .005), Roughness=.7); m.one_sided()
m = Mat("LampTrim", Base_Color=(.45, .45, .46), Metallic=1.0, Roughness=.3); m.one_sided()
m = Mat("Downlight"); m.emit(6, (1, .95, .87), 3); m.one_sided()
m = Mat("CoveLight"); m.emit(7, (1, .82, .6), 1.6); m.one_sided()
Mat("Billboard", Roughness=.35).emit(1.15)
Mat("Screen", Roughness=.12).emit(1.0)
for n in ("SafetySign", "StopSign"):
    m = Mat(n, Roughness=.42); m.set("Base Color", m.node("TexImage", image=m.image))
Mat("Red", Base_Color=(.5, .012, .02), Roughness=.25, Coat_Weight=.5)
Mat("StopButton", Base_Color=(.55, .3, .02), Roughness=.35)
m = Mat("Gold", Base_Color=(.62, .40, .13), Metallic=1.0); m.set("Roughness", m.ramp(m.noise(m.pos(), 12, 5), .3, .7, .2, .38)); m.bump(None, .001, 0, .004)
Mat("Pearl", Base_Color=(.72, .69, .68), Roughness=.16, Coat_Weight=.7)
Mat("FairyLights").emit(7, (1, .72, .36))
Mat("TreeCore", Base_Color=(.006, .010, .007), Roughness=1.0)
for n in ("Pearl", "Gold", "FairyLights"):
    OBJ[n].data.polygons.foreach_set("use_smooth", [n != "Gold"] * len(OBJ[n].data.polygons))

# ------------------------------------------------------------------ tree: branches of bent, creased leaves
bpy.data.objects.remove(OBJ.pop("Needles"))
leaf = Mat("Leaf", Roughness=.5, Specular_IOR_Level=.4, Subsurface_Weight=.05)
r = leaf.node("ObjectInfo", out="Random"); n = leaf.noise(leaf.node("NewGeometry", out="Position"), 14, 2)
leaf.set("Base Color", leaf.mix(leaf.ramp(n, .35, .65), leaf.mix(r, (.018, .038, .024), (.05, .075, .05)), (.10, .125, .095)))
twig = Mat("Twig", Base_Color=(.05, .03, .018), Roughness=.9)

def branch(i):
    V, F, mats = [], [], []
    length = .36
    def tube(p0, p1, r0):
        k = len(V)
        for q, rr in ((p0, r0), (p1, r0 * .4)):
            for c in range(4): V.append(q + Vector((0, math.cos(c * 1.571) * rr, math.sin(c * 1.571) * rr)))
        for c in range(4): F.append((k + c, k + (c + 1) % 4, k + 4 + (c + 1) % 4, k + 4 + c)); mats.append(1)
    spine = lambda t: Vector((t * length, 0, -.05 * t * t))
    tube(spine(0), spine(1), .004)
    for j in range(74):
        t = .1 + .92 * rnd.random(); L = rnd.uniform(.065, .125) * (1.1 - .35 * t); w = L * rnd.uniform(.10, .15)
        rot = Euler((rnd.uniform(0, 6.28), rnd.uniform(-.25, .25), 0)).to_matrix() @ Euler((0, 0, rnd.uniform(.35, 1.0))).to_matrix()
        k, droop = len(V), rnd.uniform(.06, .3)
        for s, wide in ((0, .15), (.35, 1), (.7, .75), (1, .04)):
            for side in (-1, 0, 1):
                V.append(spine(min(t, 1)) + rot @ Vector((s * L, side * w * wide, (abs(side) * .35 * w * wide) - droop * L * s * s)))
        for s in range(3):
            for c in range(2): F.append((k + s * 3 + c, k + s * 3 + c + 1, k + s * 3 + c + 4, k + s * 3 + c + 3)); mats.append(0)
    me = bpy.data.meshes.new("Branch%d" % i); me.from_pydata(V, [], F); me.materials.append(leaf.m); me.materials.append(twig.m)
    me.polygons.foreach_set("material_index", mats); me.polygons.foreach_set("use_smooth", [True] * len(F)); me.update()
    return me

variants = [branch(i) for i in range(6)]
tree = bpy.data.collections.new("Tree"); scene.collection.children.link(tree)
base = Vector((-4.68, 11.35, .575))
COUNT = 760
for i in range(COUNT):
    t = ((i + .5) / COUNT) ** 1.45                       # denser towards the wide base
    radius = .6 * (1 - t) ** .86 + .03; ang = i * 2.39996 + rnd.uniform(-.3, .3)
    o = bpy.data.objects.new("Branch", variants[i % 6]); tree.objects.link(o)
    size = rnd.uniform(.72, 1.0) * (.55 + .45 * (1 - t))
    inner = max(0, radius - .27 * size)
    o.matrix_world = Matrix.Translation(base + Vector((math.cos(ang) * inner, math.sin(ang) * inner, .24 + t * 2.42))) @ \
        Euler((rnd.uniform(-.5, .5), .28 - 1.15 * t ** 2 + rnd.uniform(-.25, .25), ang), "XYZ").to_matrix().to_4x4() @ Matrix.Scale(size, 4)

# ------------------------------------------------------------------ light
def lamp(kind, name, loc, target, watts, colour, **props):
    d = bpy.data.lights.new(name, kind); d.energy = watts; d.color = colour
    for k, v in props.items(): setattr(d, k, v)
    o = bpy.data.objects.new(name, d); scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False
    return o

for x in (-5.77, -3.83, -.24, 1.7, 5.23, 7.17):
    for y in (8.9, 5.3, 1.7, -1.9):
        lamp("SPOT", "Downlight", (x, y, 4.27), (x, y, 0), 95, (1, .90, .76), spot_size=1.5, spot_blend=.9, shadow_soft_size=.08)
# Cool daylight from the glazed side of the terminal, behind the photographer.
day = lamp("AREA", "Daylight", (1, -8.5, 2.3), (1, 6, 1.2), 1100, (.84, .91, 1), shape="RECTANGLE", size=22, size_y=3.4)
day.visible_camera = True  # it is the window itself, so frame it
bars = [((-10 + i * 2.2, -8.44, 2.3), (.07, .1, 3.5)) for i in range(11)] + [((1, -8.44, z), (22.2, .12, .09)) for z in (.58, 3.1, 4.02)]
for at, dims in bars:
    bpy.ops.mesh.primitive_cube_add(size=1, location=at); o = bpy.context.object
    o.name = "Mullion"; o.scale = dims; o.data.materials.append(OBJ["Black"].data.materials[0])
# The rest of the terminal's ambient light. Kept out of reflections so the floor only mirrors real things.
for name, z, to, watts in (("Fill down", 4.2, 0, 900), ("Fill up", .7, 5, 850)):
    o = lamp("AREA", name, (.5, 3.5, z), (.5, 3.5, to), watts, (.95, .97, 1), shape="RECTANGLE", size=26, size_y=14); o.visible_glossy = False
scene.world = bpy.data.worlds.new("World"); scene.world.color = (.012, .013, .015)

# ------------------------------------------------------------------ cameras
VIEWS = json.load(open(os.path.join(ART, "views.json")))
b = lambda v: Vector((v[0], -v[2], v[1]))  # y-up metres to Blender's z-up
for i, v in enumerate(VIEWS):
    c = bpy.data.cameras.new(v["name"]); o = bpy.data.objects.new("%d %s" % (i + 1, v["name"]), c); scene.collection.objects.link(o)
    o.location = b(v["pos"]); c.sensor_width = 36; c.clip_start = .05; o["view"] = v["id"]
    if v.get("photo"): o.rotation_euler = (math.radians(90 + v["pitch"]), 0, math.radians(v["yaw"])); c.lens = 36 * 1387 / 2000
    else: o.rotation_euler = (b(v["at"]) - b(v["pos"])).to_track_quat("-Z", "Y").to_euler(); c.lens = 27 / (2 * math.tan(math.radians(v["fov"]) / 2))
    marker = scene.timeline_markers.new(v["name"], frame=i + 1); marker.camera = o  # frames 1-7 switch camera
    if i == 0: scene.camera = o
scene.frame_start, scene.frame_end = 1, len(VIEWS)

# ------------------------------------------------------------------ render settings
R, C = scene.render, scene.cycles
R.engine = "CYCLES"; R.resolution_x, R.resolution_y = a.size, a.size * 3 // 4; R.image_settings.file_format = "PNG"
C.samples = a.samples; C.use_adaptive_sampling = True; C.adaptive_threshold = .02
C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"
C.max_bounces = 8; C.diffuse_bounces = 4; C.glossy_bounces = 4; C.sample_clamp_indirect = 6; C.caustics_reflective = C.caustics_refractive = False
R.use_persistent_data = True
scene.view_settings.view_transform = "Khronos PBR Neutral"; scene.view_settings.exposure = 0

if a.out:
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.out), compress=True)
for want in filter(None, a.render.split(",")):
    i = next(i for i, v in enumerate(VIEWS) if v["id"] == want)
    scene.frame_set(i + 1); scene.camera = next(o for o in scene.objects if o.get("view") == want)
    R.filepath = os.path.join(os.path.abspath(a.dir), want + ".png"); bpy.ops.render.render(write_still=True)
