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
ap.add_argument("--views", default="wide,front,belt,corner"); ap.add_argument("--save", default=""); ap.add_argument("--tiles", default="1x1", help="columns x rows; 6K needs 3x2 to fit in 16 GB"); ap.add_argument("--only", default="", help="tile numbers to render"); ap.add_argument("--assets", default="assets", help="folder of downloaded CC0 assets, see blender/ASSETS.md")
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
def scan(m, folder, stem, vec, scale, rot=0):
    """Scanned colour / roughness / normal maps on any coordinates."""
    v = m.t.nodes.new("ShaderNodeMapping"); m.link(vec, v.inputs[0]); v.inputs["Scale"].default_value = scale; v.inputs["Rotation"].default_value = (0, 0, rot)
    def tex(kind, data):
        im = bpy.data.images.load(os.path.join(a.assets, folder, "tex", "%s_%s_2k.jpg" % (stem, kind)), check_existing=True)
        im.colorspace_settings.name = "Non-Color" if data else "sRGB"; return m.node("TexImage", v.outputs[0], image=im)
    orm = m.t.nodes.new("ShaderNodeSeparateColor"); m.link(tex("orm", True), orm.inputs[0])
    return tex("basecolor", False), orm.outputs[1], tex("normal", True)
def tint(m, colour, by): # multiply
    n = m.t.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = "MULTIPLY"; n.inputs[0].default_value = 1
    m.link(colour, n.inputs[6]); m.link(by, n.inputs[7]) if isinstance(by, bpy.types.NodeSocket) else setattr(n.inputs[7], "default_value", (*by, 1)); return n.outputs[2]
def add_normal(m, normal, strength):
    """Put a scanned normal map underneath the existing bump and bevel."""
    b = m.t.nodes.new("ShaderNodeNormalMap"); b.inputs["Strength"].default_value = strength; m.link(normal, b.inputs["Color"]); return b.outputs[0]

oak.set("Base Color", oak.mix(oak.ramp(grain, .3, .7), oak.mix(info, (.30, .165, .08), (.42, .25, .13)), oak.mix(info, (.19, .10, .045), (.27, .15, .07))))
oak.set("Roughness", oak.ramp(grain, .3, .7, .38, .58)); oak.bump(grain, .0012, .5)
sep = oak.t.nodes.new("ShaderNodeSeparateXYZ"); oak.link(p, sep.inputs[0])
flat = oak.node("CombineXYZ", oak.math("ADD", sep.outputs[0], oak.math("MULTIPLY", info, 7.0)), oak.math("ADD", sep.outputs[2], oak.math("MULTIPLY", info, 13.0)))
c, rough, nrm = scan(oak, "oak", "oak-veneer-01", flat, (1 / 1.83, 1 / 1.83, 1))
oak.set("Base Color", tint(oak, c, oak.mix(info, (.62, .55, .50), (.98, .92, .86)))); oak.set("Roughness", rough)

st = Mat("Steel", Metallic=1.0, Anisotropic=.7); uv = st.node("UVMap")   # u is metres / 2, v spans the panel height
c, rough, nrm = scan(st, "steel", "metal009", uv, (2 / .7, .32 / .7, 1))
_, smear, _ = scan(st, "smear", "smear003", uv, (2 / 1.7, .32 / 1.4, 1), 1.571)
st.set("Base Color", tint(st, c, (1.25, 1.24, 1.21))); st.set("Tangent", st.node("Tangent", direction_type="UV_MAP"))
st.set("Roughness", st.math("ADD", st.math("MULTIPLY", rough, .42), st.ramp(smear, .25, .8, -.02, .16))); st.bump(st.noise(st.pos(), 1.6, 1), .005, .5, .004)

fl = OBJ["Floor"].data.materials[0]; ft = fl.node_tree; F = Mat.__new__(Mat); F.t, F.m = ft, fl
F.b = next(n for n in ft.nodes if n.type == "BSDF_PRINCIPLED"); cell = next(n for n in ft.nodes if n.type == "COMBXYZ").outputs[0]
joint = F.b.inputs["Base Color"].links[0].from_node      # existing mix of stone and joints: swap in scanned stone
c, rough, nrm = scan(F, "terrazzo", "terrazzo001", F.node("VectorMath", F.pos(), F.node("VectorMath", cell, (3.7, 5.3, 0), operation="MULTIPLY"), operation="ADD"), (1 / .8, 1 / .8, 1))
shade = F.mix(F.node("TexWhiteNoise", cell), (.60, .555, .50), (.68, .63, .57))
F.link(tint(F, c, shade), joint.inputs[6])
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

# Luggage from the CC0 library.
def load(path, frame=None):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(a.assets, path)); new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.name.startswith("Icosphere")]: new.remove(o); bpy.data.objects.remove(o)
    if frame is not None: scene.frame_set(frame)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in new:
        if o.type != "MESH": continue
        e = o.evaluated_get(dg); me = e.to_mesh(); pts += [e.matrix_world @ v.co for v in me.vertices]; e.to_mesh_clear()
    lo, hi = (Vector([f(q[i] for q in pts) for i in range(3)]) for f in (min, max))
    root = bpy.data.objects.new("Prop", None); scene.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.matrix_world = Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))) @ o.matrix_world; o.parent = root
    return root, new, hi - lo
def recolour(objs, hue=.5, sat=1.0, val=1.0, only="shell"):
    for o in objs:
        if o.type != "MESH" or only not in o.name.lower(): continue
        for slot in o.material_slots:
            m = slot.material = slot.material.copy(); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); k = b.inputs["Base Color"]
            h = nt.nodes.new("ShaderNodeHueSaturation"); h.inputs["Hue"].default_value, h.inputs["Saturation"].default_value, h.inputs["Value"].default_value = hue, sat, val
            if k.links: nt.links.new(k.links[0].from_socket, h.inputs["Color"])
            else: h.inputs["Color"].default_value = k.default_value
            nt.links.new(h.outputs[0], k)
def rest(path, at, turn, flat=True, z=.362, **colour):
    root, objs, size = load(path)
    if colour: recolour(objs, **colour)
    if flat: root.rotation_euler = (math.pi / 2, 0, turn); root.location = (at[0] - math.sin(turn) * size.z / 2, at[1] + math.cos(turn) * size.z / 2, z + size.y / 2)
    else: root.rotation_euler = (0, 0, turn); root.location = (*at, z)
SPIN, CARRY, DUFFEL = "case/spinner-suitcase.glb", "case2/hard-shell-suitcase-02.gltf", "duffel/canvas-duffel/canvas-duffel.glb"
rest(SPIN, (4.27, 7.3), .14); rest(DUFFEL, (4.22, 9.0), 1.25, False)
rest(SPIN, (2.3, 10.63), 1.75, hue=.97, sat=.75, val=1.5); rest(CARRY, (-1.5, 10.66), 1.42); rest(DUFFEL, (-3.42, 8.2), 1.75, False)
rest(SPIN, (-3.42, 6.1), -.2, sat=.12, val=.35); rest(CARRY, (-1.75, 6.75), .5, False, 0)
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
    cd.dof.use_dof = True; cd.dof.aperture_fstop = {"belt": 4.0, "corner": 4.0}.get(key, 11); cd.dof.aperture_blades = 9
    cd.dof.focus_distance = (Vector((.43, Y, 2.085)) - Vector(pos)).length
    scene.camera = cam; bpy.context.view_layer.update()
    project = lambda pts: [[round(q.x, 5), round(1 - q.y, 5), round(q.z, 4)] for q in (world_to_camera_view(scene, cam, Vector(v)) for v in pts)]
    meta[key] = {"name": name, "board": project(board), "small": project(small)}
    json.dump(meta, open(os.path.join(a.dir, "views-%s.json" % a.views.replace(",", "-")), "w"), indent=1)
    # Large sizes are rendered as overlapping tiles (joined by pack_passes.py). Finished tiles are kept, so a stopped run can resume.
    nx, ny = map(int, a.tiles.split("x")); W, H = R.resolution_x, R.resolution_y; EDGE = 32 if nx * ny > 1 else 0
    for n in range(nx * ny):
        if a.only and str(n) not in a.only.split(","): continue
        c, r = n % nx, n // nx; stem = key if nx * ny == 1 else "%s.t%d" % (key, n)
        if nx * ny > 1 and os.path.exists(os.path.join(a.dir, stem + ".done")): continue
        x0, x1 = max(0, c * W // nx - EDGE), min(W, (c + 1) * W // nx + EDGE); y0, y1 = max(0, r * H // ny - EDGE), min(H, (r + 1) * H // ny + EDGE)
        R.use_border = R.use_crop_to_border = nx * ny > 1
        R.border_min_x, R.border_max_x, R.border_min_y, R.border_max_y = x0 / W, x1 / W, 1 - y1 / H, 1 - y0 / H
        files.file_name = stem; R.filepath = os.path.join(os.path.abspath(a.dir), stem + "-beauty.png"); bpy.ops.render.render(write_still=False)
        if nx * ny > 1: json.dump({"box": [x0, y0, x1, y1], "size": [W, H]}, open(os.path.join(a.dir, stem + ".done"), "w"))
        print("PASSES", stem, flush=True)
