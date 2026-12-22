"""Builds the baggage hall level, then lets you switch perspective.

In the editor: the "Baggage hall" menu.  While playing: keys 1-7, and F to fly from where you are.
Rebuild from the Python console with:  import baggage_hall; baggage_hall.build()
"""
import json
import math
import os

import unreal

ROOT = "/Game/BaggageHall"
LEVEL = ROOT + "/Hall"
ART = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), "SourceArt")
KEYS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven"]

with open(os.path.join(ART, "views.json"), encoding="utf-8") as f:
    VIEWS = json.load(f)


def ue(x, y, z):
    """Scene metres (y up, -z forward) to Unreal centimetres, matching the glTF importer."""
    return unreal.Vector(x * 100, z * 100, y * 100)


def pose(view):
    x, y, z = view["pos"]
    if "at" in view:
        target = view["at"]
    else:
        yaw, pitch = math.radians(view["yaw"]), math.radians(view["pitch"])
        target = [x - math.sin(yaw) * math.cos(pitch), y + math.sin(pitch), z - math.cos(yaw) * math.cos(pitch)]
    eye = ue(x, y, z)
    return eye, unreal.MathLibrary.find_look_at_rotation(eye, ue(*target))


def horizontal_fov(view):
    if view.get("photo"):
        return 71.6  # 24 mm equivalent, as measured from the photo
    return math.degrees(2 * math.atan(math.tan(math.radians(view["fov"]) / 2) * 16 / 9))


# ---------------------------------------------------------------- building the level

def build():
    levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    assets = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

    task = unreal.AssetImportTask()
    for key, value in dict(filename=os.path.join(ART, "baggage-hall.glb"), destination_path=ROOT + "/Imported",
                           automated=True, replace_existing=True, save=True).items():
        task.set_editor_property(key, value)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    meshes = [a for a in map(assets.load_asset, assets.list_assets(ROOT + "/Imported", recursive=True))
              if isinstance(a, unreal.StaticMesh)]
    if not meshes:
        raise RuntimeError("The glTF import produced no meshes. Check the Output Log for Interchange errors.")

    if assets.does_asset_exist(LEVEL):
        levels.load_level(LEVEL)
        for actor in actors.get_all_level_actors():
            if actor.actor_has_tag("BaggageHall"):
                actors.destroy_actor(actor)
    else:
        levels.new_level(LEVEL)

    def keep(actor, label, folder):
        actor.set_actor_label(label)
        actor.set_folder_path("BaggageHall/" + folder)
        actor.set_editor_property("tags", ["BaggageHall"] + [str(t) for t in actor.tags])
        return actor

    zero = unreal.Rotator()
    for mesh in meshes:  # transforms are baked into the meshes, so everything sits at the origin
        keep(actors.spawn_actor_from_object(mesh, unreal.Vector(), zero), mesh.get_name(), "Set")

    def light(kind, component, label, at, to, colour, lumens, **props):
        start = ue(*at)
        actor = actors.spawn_actor_from_class(kind, start, unreal.MathLibrary.find_look_at_rotation(start, ue(*to)))
        c = actor.get_component_by_class(component)
        c.set_mobility(unreal.ComponentMobility.MOVABLE)
        c.set_editor_property("intensity_units", unreal.LightUnits.LUMENS)
        c.set_editor_property("intensity", lumens)
        c.set_light_color(unreal.LinearColor(*colour, 1.0))
        for key, value in props.items():
            c.set_editor_property(key, value)
        keep(actor, label, "Lights")

    # Levels are tuned to a fixed exposure where a value of 1 is paper white.
    rect, spot = (unreal.RectLight, unreal.RectLightComponent), (unreal.SpotLight, unreal.SpotLightComponent)
    light(*rect, "Billboard glow", (.43, 2.08, -12.2), (.43, 2.08, 0), (1, .72, .4), 34,
          source_width=900.0, source_height=212.0, attenuation_radius=1500.0)
    light(*rect, "Cove", (.5, 4.25, -12.1), (.5, 0, -12.38), (1, .86, .66), 60,
          source_width=3300.0, source_height=8.0, attenuation_radius=700.0)
    for i, x in enumerate((-10.3, -4.8, .73, 6.2, 11.7)):
        light(*rect, "Fill %d" % (i + 1), (x, 4.2, -2), (x, 0, -2.001), (.94, .96, 1), 240,
              source_width=300.0, source_height=300.0, attenuation_radius=2200.0, cast_shadows=False)
    for z in (-8.9, -5.3, -1.7):
        for x in (-5.77, -3.83, -.24, 1.7, 5.23, 7.17):
            light(*spot, "Downlight", (x, 4.26, z), (x, 0, z - .001), (1, .93, .84), 30,
                  inner_cone_angle=18.0, outer_cone_angle=48.0, attenuation_radius=700.0)

    volume = keep(actors.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(), zero), "Look", "Lights")
    volume.set_editor_property("unbound", True)
    look = volume.get_editor_property("settings")
    for key, value in dict(auto_exposure_method=unreal.AutoExposureMethod.AEM_MANUAL, auto_exposure_bias=0.0,
                           auto_exposure_apply_physical_camera_exposure=False, bloom_intensity=.35,
                           vignette_intensity=.25, motion_blur_amount=0.0).items():
        look.set_editor_property("override_" + key, True)
        look.set_editor_property(key, value)
    volume.set_editor_property("settings", look)

    for i, view in enumerate(VIEWS):
        eye, facing = pose(view)
        cam = keep(actors.spawn_actor_from_class(unreal.CameraActor, eye, facing), "%d %s" % (i + 1, view["name"]), "Cameras")
        cam.set_editor_property("tags", ["BaggageHall", "View%d" % (i + 1)])
        lens = cam.get_component_by_class(unreal.CameraComponent)
        lens.set_editor_property("field_of_view", horizontal_fov(view))
        lens.set_editor_property("constrain_aspect_ratio", False)
    eye, facing = pose(VIEWS[0])
    keep(actors.spawn_actor_from_class(unreal.PlayerStart, eye, unreal.Rotator(roll=0, pitch=0, yaw=facing.yaw)), "Start", "Cameras")

    levels.save_current_level()
    assets.save_directory(ROOT)
    show(0)
    unreal.log("Baggage hall ready: %d meshes, %d cameras. Press Play, then 1-%d." % (len(meshes), len(VIEWS), len(VIEWS)))


# ---------------------------------------------------------------- switching perspective

def show(index):
    """Move the editor viewport to a view."""
    unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).set_level_viewport_camera_info(*pose(VIEWS[index]))


def _key(name):
    key = unreal.Key()
    key.import_text(name)
    return key


_state = {"tick": None, "down": set(), "world": None, "wait": 0}


def _play_tick(_delta):
    if _state["wait"]:  # first launch: give the editor a moment, then build once
        _state["wait"] -= 1
        if not _state["wait"]:
            build()
        return
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
    if not world:
        _state["world"] = None
        return
    player = unreal.GameplayStatics.get_player_controller(world, 0)
    if not player:
        return

    def cut_to(i, seconds):
        found = unreal.GameplayStatics.get_all_actors_with_tag(world, "View%d" % (i + 1))
        if found:
            player.set_view_target_with_blend(found[0], seconds, unreal.ViewTargetBlendFunction.VT_BLEND_CUBIC)

    if _state["world"] != world.get_path_name():
        _state["world"] = world.get_path_name()
        _state["down"].clear()
        cut_to(0, 0.0)
    for name, key in _state["keys"].items():
        held = player.is_input_key_down(key)
        if held and name not in _state["down"]:
            _state["down"].add(name)
            pawn = player.get_controlled_pawn()
            if name != "F":
                cut_to(KEYS.index(name), 1.4)
            elif pawn:
                camera = unreal.GameplayStatics.get_player_camera_manager(world, 0)
                pawn.set_actor_location(camera.get_camera_location(), False, True)
                player.set_control_rotation(camera.get_camera_rotation())
                player.set_view_target_with_blend(pawn, 0.0)
        elif not held:
            _state["down"].discard(name)


def _menu():
    menus = unreal.ToolMenus.get()
    menu = menus.extend_menu("LevelEditor.MainMenu").add_sub_menu("BaggageHall", "", "BaggageHall", "Baggage hall")
    commands = [(v["name"], "show(%d)" % i) for i, v in enumerate(VIEWS)] + [("Rebuild level", "build()")]
    for i, (label, call) in enumerate(commands):
        entry = unreal.ToolMenuEntry(name="BaggageHall%d" % i, type=unreal.MultiBlockType.MENU_ENTRY)
        entry.set_label(label)
        entry.set_string_command(unreal.ToolMenuStringCommandType.PYTHON, "", "import baggage_hall; baggage_hall." + call)
        menu.add_menu_entry("Views", entry)
    menus.refresh_all_widgets()


def start():
    _state["keys"] = {name: _key(name) for name in KEYS[:len(VIEWS)] + ["F"]}
    _menu()
    if not os.path.exists(os.path.join(ART, "..", "Content", "BaggageHall", "Hall.umap")):
        _state["wait"] = 120
    if _state["tick"] is None:
        _state["tick"] = unreal.register_slate_post_tick_callback(_play_tick)
