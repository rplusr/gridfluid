"""Turns the hall into an unbranded mockup scene and renders every light as its own layer.

  python blender/mockup_passes.py --dir out --size 1280 --samples 96 [--views wide,front,belt,corner]
The browser studio (public/mockup-studio) mixes these layers back together, so light stays editable after rendering.
Each view becomes one EXR per light. Run blender/pack_passes.py afterwards.
"""
import argparse
import json
import math
import os
import random
import runpy
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
ap = argparse.ArgumentParser()
ap.add_argument("--dir", default="passes"); ap.add_argument("--size", type=int, default=1280); ap.add_argument("--samples", type=int, default=96)
ap.add_argument("--views", default="wide,front,belt,corner"); ap.add_argument("--save", default="")
a = ap.parse_args(argv)
sys.argv = [sys.argv[0]]
base = runpy.run_path(os.path.join(HERE, "build_hall.py"))
Mat, OBJ, lamp = base["Mat"], base["OBJ"], base["lamp"]
scene, rnd = bpy.context.scene, random.Random(11)
COLS, ROWS = 8, 2

# ------------------------------------------------------------------ remove branding and the seasonal tree
for o in list(bpy.data.collections["Tree"].objects): bpy.data.objects.remove(o)
for n in ("Billboard", "Screen", "Gold", "Pearl", "FairyLights", "TreeCore", "SafetySign", "StopSign"):
    bpy.data.objects.remove(OBJ[n])
for im in list(bpy.data.images):
    if im.users == 0: bpy.data.images.remove(im)

def cube(name, at, dims, mat, bevel=0.0, segments=3, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name
    o.data.transform(Matrix.Diagonal((*dims, 1))); o.location = at; o.data.materials.append(mat)
    if bevel:
        m = o.modifiers.new("Bevel", "BEVEL"); m.width = bevel; m.segments = segments
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons)); o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    if parent: o.parent = parent
    return o

def disc(name, at, r, h, mat):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=40, location=at); o = bpy.context.object
    o.name = name; o.data.materials.append(mat); m = o.modifiers.new("Bevel", "BEVEL"); m.width = min(r, h) * .3; m.segments = 2
    return o

# Oak battens replace the plain wall: a different room, and lots of fine shadow for the light to work on.
oak = Mat("Oak", Coat_Weight=.08); p = oak.pos(); info = oak.node("ObjectInfo", out="Random")
grain = oak.noise(oak.node("VectorMath", p, oak.node("CombineXYZ", info, info, info), operation="ADD"), 9, 6, (7, 7, .55))
oak.set("Base Color", oak.mix(oak.ramp(grain, .3, .7), oak.mix(info, (.30, .165, .08), (.42, .25, .13)), oak.mix(info, (.19, .10, .045), (.27, .15, .07))))
oak.set("Roughness", oak.ramp(grain, .3, .7, .38, .58)); oak.bump(grain, .0012, .5)
back = Mat("Backing", Base_Color=(.018, .015, .013), Roughness=.95)
cube("Backing", (.5, 12.37, 2.43), (34, .03, 3.7), back.m)
master = cube("Batten", (0, 0, 0), (.072, .055, 3.42), oak.m, .004, 2)
for i in range(286):
    o = bpy.data.objects.new("Batten", master.data); scene.collection.objects.link(o)
    o.location = (-16.4 + i * .118, 12.325, 2.30)
    for m in master.modifiers: k = o.modifiers.new(m.name, m.type); [setattr(k, q, getattr(m, q)) for q in ("width", "segments") if hasattr(m, q)]
bpy.data.objects.remove(master)

# Ceiling fittings.
white, metal, dark = Mat("Fitting", Base_Color=(.62, .62, .6), Roughness=.45), OBJ["Steel"].data.materials[0], OBJ["Black"].data.materials[0]
for x in (-6.9, -2.05, 3.45, 8.95):
    for y in (10.9, 7.1, 3.4):
        disc("Sprinkler plate", (x, y, 4.293), .04, .012, white.m); disc("Sprinkler", (x, y, 4.27), .011, .05, metal)
for x, y in ((-3.1, 9.9), (2.6, 6.2), (4.4, 10.6)): disc("Smoke detector", (x, y, 4.28), .06, .04, white.m)
for x, y in ((-1.4, 8.1), (6.9, 9.7)):
    disc("Camera base", (x, y, 4.28), .075, .04, white.m)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.055, location=(x, y, 4.255)); bpy.context.object.data.materials.append(dark); bpy.ops.object.shade_smooth()

# Finger marks and scuffs on the floor, as faint changes in shine rather than colour.
fm = OBJ["Floor"].data.materials[0]; nt = fm.node_tree; bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
old = bsdf.inputs["Roughness"].links[0].from_socket; geo = nt.nodes.new("ShaderNodeNewGeometry")
mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.2, 22, 1); mp.inputs["Rotation"].default_value = (0, 0, .5)
sn = nt.nodes.new("ShaderNodeTexNoise"); sn.inputs["Scale"].default_value = 2.2; sn.inputs["Detail"].default_value = 8
mr = nt.nodes.new("ShaderNodeMapRange"); [setattr(mr.inputs[i], "default_value", v) for i, v in ((1, .62), (2, .78), (3, 0), (4, .10))]
ad = nt.nodes.new("ShaderNodeMath")
for x, y in ((geo.outputs[0], mp.inputs[0]), (mp.outputs[0], sn.inputs[0]), (sn.outputs[0], mr.inputs[0]), (mr.outputs[0], ad.inputs[0]), (old, ad.inputs[1]), (ad.outputs[0], bsdf.inputs["Roughness"])): nt.links.new(x, y)

# Suitcases on the belt.
def shell(name, colour, rough):
    m = Mat(name, Base_Color=colour, Coat_Weight=.25, Coat_Roughness=.2); n = m.noise(m.pos(), 11, 8)
    m.set("Roughness", m.ramp(n, .35, .75, rough, rough + .22)); m.bump(m.noise(m.pos(), 420, 2), .0004, .5); return m.m
rubber, alloy = OBJ["Rubber"].data.materials[0], OBJ["LampTrim"].data.materials[0]
def suitcase(at, turn, size, mat, lean=0):
    w, h, d = size; e = bpy.data.objects.new("Suitcase", None); scene.collection.objects.link(e)
    for s in (-1, 1): cube("Half", (0, 0, s * d * .249), (w, h, d * .494), mat, .03, 6, e)
    cube("Zip", (0, 0, 0), (w * .985, h * .985, d * .05), rubber, .008, 2, e)
    for s in (-1, 1):
        for i in range(9): cube("Rib", ((i - 4) * w * .092, 0, s * (d * .5 + .001)), (w * .04, h * .8, .012), mat, .005, 2, e)
    for sx in (-1, 1):
        for sz in (-1, 1): cube("Wheel", (sx * w * .4, -h * .5 - .025, sz * d * .34), (.028, .055, .05), rubber, .012, 3, e)
        cube("Corner", (sx * w * .47, h * .47, 0), (.03, .03, d * .93), rubber, .012, 3, e)
    cube("Grip", (0, h * .5 + .032, 0), (.15, .018, .026), rubber, .008, 3, e)
    for sx in (-1, 1): cube("Grip end", (sx * .07, h * .5 + .015, 0), (.018, .04, .024), rubber, .006, 2, e)
    cube("Side grip", (w * .5 + .028, 0, 0), (.018, .15, .026), rubber, .008, 3, e)
    cube("Lock", (w * .5 + .003, h * .22, 0), (.012, .07, .045), alloy, .004, 2, e)
    e.location = (*at, .362 + d / 2); e.rotation_euler = (0, lean, turn)
sage, sand, ink = shell("Sage", (.13, .19, .155), .28), shell("Sand", (.55, .46, .35), .3), shell("Ink", (.018, .022, .035), .25)
suitcase((4.27, 7.0), .12, (.46, .68, .27), sage); suitcase((2.35, 10.63), 1.75, (.42, .60, .24), sand)
suitcase((-1.55, 10.66), 1.42, (.48, .72, .29), ink); suitcase((-3.42, 6.5), -.18, (.42, .62, .24), sand)

# Generic signage.
def text(body, at, rot, size, mat, width):
    c = bpy.data.curves.new("Sign", "FONT"); c.body = body; c.size = size; c.align_x = "CENTER"; c.align_y = "CENTER"; c.materials.append(mat)
    o = bpy.data.objects.new("Sign", c); scene.collection.objects.link(o); o.location = at; o.rotation_euler = rot
paint = Mat("Lettering", Base_Color=(.7, .7, .68), Roughness=.5).m
up = math.pi / 2
for at, rz, nrm in (((-.37, 9.994, .215), 0, (0, -1)), ((-2.794, 7.65, .215), up, (1, 0)), ((3.594, 7.55, .215), -up, (-1, 0))):
    o = cube("Sign plate", at, (2.4, .003, .12), dark, .001, 1); o.rotation_euler = (0, 0, rz)
    text("Please keep hands and children clear of the belt", (at[0] + nrm[0] * .003, at[1] + nrm[1] * .003, at[2]), (up, 0, rz), .078, paint, 2.2)

# ------------------------------------------------------------------ lights, each in its own group
vl = bpy.context.view_layer
GROUPS = ["room", "cove", "day", "keyL", "keyC", "keyR", "screen"] + ["a%02d" % i for i in range(COLS * ROWS)]
for g in GROUPS: vl.lightgroups.add().name = g
for o in scene.objects:
    if o.type == "LIGHT": o.lightgroup = "day" if o.name == "Daylight" else "room"
OBJ["CoveLight"].lightgroup = "cove"; OBJ["Downlight"].lightgroup = "room"
scene.world.color = (0, 0, 0)
scene.timeline_markers.clear()  # markers would override the camera
Mat("CoveLight").emit(20, (1, .80, .56), 2.2)
for g, x in (("keyL", -8.5), ("keyC", .4), ("keyR", 9.3)):
    o = lamp("SPOT", g, (x, 2.2 if g != "keyC" else -1.5, 4.1), (.4, 9.6, .5), 3200 if g == "keyC" else 7500, (1, .96, .9), spot_size=1.35, spot_blend=.8, shadow_soft_size=.16)
    o.lightgroup = g; o.visible_glossy = False

def panel(name, group, corners):
    """A white light source that is black to the camera; the browser draws the artwork there."""
    me = bpy.data.meshes.new(name); me.from_pydata(corners, [], [(0, 1, 2, 3)]); o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    me.materials.append(emitter.m); o.lightgroup = group; return o
emitter = Mat("Artwork light", Base_Color=(0, 0, 0), Specular_IOR_Level=0); emitter.emit(1.15, (1, 1, 1), 0)
X0, X1, Z0, Z1, Y = .43 - 4.51, .43 + 4.51, 2.085 - 1.07, 2.085 + 1.07, 12.274
for i in range(COLS * ROWS):
    c, r = i % COLS, i // COLS; w, h = (X1 - X0) / COLS, (Z1 - Z0) / ROWS
    x, z = X0 + c * w, Z1 - r * h  # row 0 is the top
    panel("Tile", "a%02d" % i, [(x, Y, z - h), (x + w, Y, z - h), (x + w, Y, z), (x, Y, z)])
board = [(X0, Y, Z1), (X1, Y, Z1), (X1, Y, Z0), (X0, Y, Z0)]
ang = math.pi / 2 - .12; ux, uy = math.cos(ang), math.sin(ang); cx, cy = -6.13, 9.63      # matches the small screen in scene.js
small = [Vector((cx - s * 1.09 * ux, cy + s * 1.09 * uy, z)) for s, z in ((-1, 1.815), (1, 1.815), (1, .725), (-1, .725))]
nrm = Vector((uy, ux, 0)); small = [v + nrm * .002 for v in small]
panel("Small", "screen", [tuple(small[i]) for i in (3, 2, 1, 0)])

# ------------------------------------------------------------------ four angles
VIEWS = {"wide": ("Wide", (0, 0, 1.7), None, 25), "front": ("Front", (.42, 4.6, 1.6), (.43, 12.3, 1.86), 29),
         "belt": ("On the belt", (4.25, 3.1, .92), (2.55, 11.6, 1.32), 29), "corner": ("Corner", (7.7, 1.9, 3.35), (-1.3, 10.6, 1.05), 28)}
R, C = scene.render, scene.cycles
R.compositor_device = "CPU"
R.resolution_x, R.resolution_y = a.size, a.size * 3 // 4; C.samples = a.samples; C.adaptive_threshold = .015; C.use_denoising = False
for passname in ("denoising_store_passes",): setattr(vl.cycles, passname, True)
tree = bpy.data.node_groups.new("Denoise each light", "CompositorNodeTree"); scene.compositing_node_group = tree
layers = tree.nodes.new("CompositorNodeRLayers"); files = tree.nodes.new("CompositorNodeOutputFile")
files.format.media_type = "MULTI_LAYER_IMAGE"; files.format.color_depth = "16"; files.format.exr_codec = "ZIP"
outs = {o.name: o for o in layers.outputs}
for g in GROUPS:
    d = tree.nodes.new("CompositorNodeDenoise"); tree.links.new(outs["Combined_" + g], d.inputs["Image"])
    tree.links.new(outs["Denoising Albedo"], d.inputs["Albedo"]); tree.links.new(outs["Denoising Normal"], d.inputs["Normal"])
    files.file_output_items.new("RGBA", g); tree.links.new(d.outputs[0], files.inputs[g])
os.makedirs(a.dir, exist_ok=True); files.directory = os.path.abspath(a.dir)
if a.save: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.save), compress=True)

meta = {}
for key in a.views.split(","):
    name, pos, at, lens = VIEWS[key]
    cd = bpy.data.cameras.new(name); cam = bpy.data.objects.new("Mockup " + name, cd); scene.collection.objects.link(cam)
    cam.location = pos; cd.lens = lens; cd.sensor_width = 36; cd.clip_start = .05
    cam.rotation_euler = (math.radians(85.96), 0, math.radians(.54)) if at is None else (Vector(at) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    # Focus on the billboard; only the closer angles are shallow enough to notice, so artwork is always sharp.
    cd.dof.use_dof = True; cd.dof.aperture_fstop = {"belt": .8, "corner": 1.0}.get(key, 2.8); cd.dof.aperture_blades = 9
    cd.dof.focus_distance = (Vector((.43, Y, 2.085)) - Vector(pos)).length
    scene.camera = cam; bpy.context.view_layer.update()
    project = lambda pts: [[round(q.x, 5), round(1 - q.y, 5), round(q.z, 4)] for q in (world_to_camera_view(scene, cam, Vector(v)) for v in pts)]
    meta[key] = {"name": name, "board": project(board), "small": project(small)}
    json.dump(meta, open(os.path.join(a.dir, "views-%s.json" % a.views.replace(",", "-")), "w"), indent=1)
    files.file_name = key; R.filepath = os.path.join(os.path.abspath(a.dir), key + "-beauty.png"); bpy.ops.render.render(write_still=False)
    print("PASSES", key, flush=True)
