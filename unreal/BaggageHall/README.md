# Baggage hall for Unreal

Open `BaggageHall.uproject` in Unreal Engine 5.5 or later. On first launch it imports the model, places lights and
cameras, and saves the level. A newer engine will offer to convert the project: accept.

- **Playing:** `1` to `7` glide between views. `F` releases the camera so you can fly with WASD and the mouse.
- **Editing:** use the **Baggage hall** menu to jump the viewport to a view, or to rebuild the level.

Switching runs through editor Python, so it works in Play-in-Editor, not in a packaged build.

The geometry comes from `public/baggage-hall/scene.js`. After changing it, run `npm run dev`, then
`node scripts/export-hall-glb.mjs`, and choose **Rebuild level**. Rebuilding replaces only actors tagged `BaggageHall`.
