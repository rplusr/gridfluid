# Rebuilding PSD mockups in 3D

PSDs are only the reference. Each one becomes its own 3D scene, rendered on the owner's computer, and opens in the shared editor.

## Set up once (Mac, Python 3.13)

    python3.13 -m venv .venv && .venv/bin/pip install -r blender/requirements.txt

## For each batch

1. **Read the PSDs.** Files are opened, never changed.

       .venv/bin/python blender/psd_reference.py "/Volumes/T7 Shield/Paste.Work/PSD" refs

   Every PSD gets its flat picture, its artwork's own canvas size and its artwork's position. `refs/index.json` lists all of them with notes.
2. **Sort.** Group the ones that share a room, object or material. Leave out hands, people and anything that wouldn't look real, and say why.
3. **Build.** Follow [REALISM.md](REALISM.md) for light, materials and wear. One file per mockup, `blender/scenes/<name>.py`, using the same name as the folder in `refs`. Start from `example_swing_tag.py`. `mockup_kit.py` puts the camera where the PSD's camera was; `k.on(across, down, point, normal)` turns a spot in the PSD into a place in the scene.
4. **Check the layout.** No rendering. Lime is the artwork, red is where the PSD has it.

       .venv/bin/python blender/render_all.py --check

5. **Preview, then compare with `reference.png`.** Get the owner's approval before a final render.

       .venv/bin/python blender/render_all.py --size 1536 --samples 64 --work previews --out previews-packed

6. **Final render overnight, 6K.** Finished parts are kept if it stops.

       caffeinate -i .venv/bin/python blender/render_all.py

7. Copy `packed/<name>` to `public/mockup/scenes/<name>` in the site repo. It stays a draft until the owner approves it.

## What the editor supports

- Any artwork canvas and any picture shape, one flat artwork surface, or two showing the same artwork.
- `surface="screen"` for things that glow, `"print"` for everything lit by the room.
- Not yet: different artwork on two sides of one object, and artwork on strongly curved surfaces. `psd_reference.py` flags both.
