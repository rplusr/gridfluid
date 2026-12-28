# Realism brief for every mockup

You are a senior lighting and look-development artist working in Blender 5.3 and Cycles, in Python. Build paste.work mockups that a photographer would accept as photographs. Work in the `gridfluid` repo. Read `blender/MOCKUPS.md` and `blender/mockup_kit.py` first, and build every scene with `Kit`, so each one opens in the shared editor with the same controls.

Spend your time in this order: **light, then shading, then edges and contact, then wear, then everything else.** A plain box with true light and a true surface looks real. A detailed model with poor light never does.

## 1. Rules that don't bend

- The artwork is the subject. The scene is context: quieter, simpler and never brighter or sharper than the work.
- Match the PSD's framing, picture shape and artwork canvas. Use `k.match()` for the camera. Never zoom out to show off the set.
- Everything is procedural: geometry, materials, wear and imperfection come from code and nodes. No image textures, downloaded models or generated pictures. If something can't be made convincing this way, say so and hold that mockup back.
- No people, hands or body parts. No real brands, logos or readable made-up text on props.
- Real sizes, in metres. A swing tag is 0.055 wide and its card is 0.0004 thick. Wrong scale gives wrong shadows, wrong blur and wrong grain.
- Fix a random seed for each scene, so a rebuild gives the same picture.
- PSDs are opened, never changed. Render only on the owner's computer. Publish nothing.

## 2. Study the reference before building

Open `reference.png` at full size and write the answers at the top of the scene file as comments:

1. **Main light:** which way do shadows fall, and how high is the source? Trace from a shadow's tip back through the object that cast it, on at least two objects.
2. **Size of the source:** how wide is the soft edge of a shadow, and how quickly does it widen away from the contact point? Sharp all along means bare sun or a small lamp. Quickly widening means a window, a softbox or cloud.
3. **Contrast:** compare the same material in light and in shadow. Estimate the difference in stops.
4. **Colour:** is the light warmer than the shadow? Which nearby surfaces tint the shadows?
5. **Reflections:** what do the shiny parts show? Those shapes tell you where windows, lamps and dark walls are, even out of frame.
6. **Black and white:** where are the darkest and brightest points, and do they keep detail?
7. **Materials:** for each surface, note colour, shine, grain size in millimetres, edge radius and the two most visible flaws.

If the PSD's light is flat or contradicts itself, keep its direction and mood but make it physically possible. Say what you changed.

## 3. Lighting

### The six layers
The editor mixes six separately rendered light layers. Every lamp, glowing mesh and sky must belong to exactly one, or its light is lost.

| Layer | What it is | How to build it |
|---|---|---|
| `room` | Soft light that fills the space | Large sources and bounce, low contrast. Never a flat constant colour |
| `cove` | The scene's own fittings | Downlights, strip lights, lamps, spill from a shop window. Warm, small and local |
| `day` | Sun and sky together | A sun, plus sky or a window |
| `keyL` `keyC` `keyR` | The editor's Direction control | The same lamp from left, centre and right. Match size, power and height, so sliding between them looks like one light moving |

- Place lamps yourself with `k.lamp(group, at, aim, size, power, colour, kind)`. `k.lights()` and `k.finish()` add a basic version only for layers you left out. That fallback is a starting point, not a finished rig.
- **Each layer must look like a believable photo by itself**, because people will turn the others down. Check each one alone.
- Each layer needs a different job. If two look alike, change one.
- The keys don't show in reflections by default. On metal, glass or gloss, set `shine=True` and give them a real softbox shape, because on those surfaces the reflection *is* the light.
- If the world has a colour or a sky, set `k.s.world.lightgroup = "day"`.
- A glowing mesh needs its object's `lightgroup` set too.

### Making light behave
- **Size and distance do the work.** Softness depends on how large a source looks from the subject. For a softer shadow, enlarge the source or bring it closer. Never fake it with blur.
- **Sun:** angle 0.00918 radians (0.53 degrees), about 5,500 K when high and 3,000 to 4,000 K when low. Widen to 0.02 to 0.05 for thin haze. Sun on its own has near-black shadows, so it always needs sky.
- **Sky fill** is cooler than the sun, and roughly 2 to 3 stops darker on a clear day. Use a real sky or a large source above and behind the camera.
- **Windows:** light comes through an actual opening with a frame, reveal and depth. The light fades quickly into the room, and the frame shapes the shadow.
- **Fittings:** use an actual housing, a recessed source and a cut-off angle, so the pool of light has a shaped edge with a soft falloff. Vary each fitting by up to 5% in power and 100 K in colour.
- **Colour temperature:** set `light.use_temperature` and `light.temperature`. Warm lamps 2,700 to 3,000 K, shop light 3,500 to 4,000 K, daylight 5,500 K, open shade 7,000 K or more. Keep neighbouring sources different enough to notice, not enough to look like coloured gels.
- **Bounce** comes from real surfaces, including walls, floor and ceiling out of frame. Build them: a wooden floor should warm the underside of a shelf.
- **Negative fill:** put dark surfaces off camera on the shadow side. Most CG looks fake because light arrives equally from everywhere.
- **Break up the light.** Large even surfaces need a gentle gradient or a soft shape across them, such as a window bar, foliage or a door edge, made by real objects between the lamp and the scene. Keep it faint over the artwork, under a third of a stop, unless the PSD has more.
- **Contact:** where two objects meet there is a thin, dark line, then a soft shadow that widens. If an object seems to float, fix the gap, the edge radius or the light size. Never paint in a dark smudge.
- **Contrast targets**, lit side to shadow side: soft studio 1 to 1.5 stops, interior 2 to 3, direct sun 3 to 4. Match the PSD first.

### Lighting for each kind of mockup
- **Paper, card and packaging:** one broad source from the side at 20 to 40 degrees above the surface, so the fibre and edges show, with a dark side opposite. White paper needs a gradient across it, never one flat value.
- **Metal:** design what it reflects before anything else. Use long soft strips, a dark gap between them and a gradient that runs along the form. Brushed metal stretches highlights across its grain. A metal with nothing to reflect looks like grey plastic.
- **Glass and clear plastic:** light the background, not the glass. Bright edges against dark, or dark edges against light.
- **Fabric:** low side light to show weave and folds. Soft fill, never a hard front light.
- **Screens and lightboxes** (`surface="screen"`): the artwork lights the room. Keep the room 1 to 2 stops darker than the screen, give the frame a small lip that catches the spill, and show a blurred reflection in polished floors. The browser draws the artwork's own brightness, so don't add another glowing plane.
- **Streets and shopfronts:** sun and sky, plus what the opposite buildings block and bounce. Interiors behind glass are about 2 to 4 stops darker by day.
- **Baggage hall and lobbies:** many small overhead sources, each with its own pool, and long soft reflections in the floor. Keep the light oak and the photo's straight-on view.

### Exposure
Judge every scene the same way, or the set won't match.
- With the editor's Day setting, blank white artwork should land at 0.50 to 0.55 in linear light **before** the editor's exposure and grade. Adjust lamp power, not the material.
- Keep the brightest useful highlights under 3.0 in each layer. The packer clips above that.
- Nothing large should sit at pure black or pure white. Small glints and deep gaps may.
- Don't add glare, bloom, haze, vignette, film grain or colour grading in Blender. The editor applies the Paste grade: bright, vivid, clean daylight, moderate contrast, lifted shadows, protected highlights, slightly ivory whites. Doing it twice ruins it.

## 4. Shading

### Build every material in five layers
Work from large to small. Every important material needs all five.

1. **Body:** the correct base colour and type: metal or not, solid, thin or translucent.
2. **Broad variation**, 10 to 100 cm: slight drift in tone and shine from age, sun and handling. 2 to 6% in colour, more in roughness.
3. **Structure**, 1 mm to 5 cm: the thing that identifies it, such as wood figure, weave, brushing, aggregate or tile joints.
4. **Micro surface**, under 1 mm: fibre, pores, orange peel and hairline scratches. Mostly normal and roughness, hardly colour.
5. **History:** wear, dust and marks that follow the shape. See section 6.

**Roughness matters more than colour.** Real surfaces are uneven in shine. A single roughness number across a visible surface is a mistake.

### Values that must be right
Colours are linear, not hex.

- Non-metals: `Metallic` 0. Base colour between 0.03 and 0.85. Fresh white paper is about 0.75 to 0.82, charcoal 0.03 to 0.04. `IOR` 1.45 to 1.55 for paper coatings, plastic, varnish and glass.
- Metals: `Metallic` 1, with colour coming from the metal. Never use half-metallic values, except where anti-aliased edges of paint or rust meet bare metal.

| Metal | Starting base colour | Roughness |
|---|---|---|
| Aluminium | 0.91, 0.92, 0.92 | 0.18 to 0.40 |
| Stainless steel | 0.67, 0.64, 0.60 | 0.15 to 0.35 |
| Brass | 0.91, 0.78, 0.42 | 0.15 to 0.35 |
| Copper | 0.96, 0.64, 0.54 | 0.15 to 0.40 |

| Surface | Roughness | What makes it real |
|---|---|---|
| Uncoated paper and card | 0.75 to 0.95 | Fibre at 0.1 to 0.5 mm, `Diffuse Roughness` 0.3 to 0.6, a slightly darker cut edge, a bow under 1 mm |
| Coated print | 0.25 to 0.45 | Very fine waviness that breaks up the highlight |
| Painted wall | 0.55 to 0.80 | Roller texture at 1 to 3 mm, faint patches where it was touched up |
| Powder-coated metal | 0.35 to 0.55 | Orange peel at 0.5 to 1.5 mm. It is paint, so `Metallic` 0 |
| Oiled wood | 0.35 to 0.55 | Long grain, pores that are darker *and* rougher, end grain on cut ends |
| Lacquered wood | 0.35 to 0.50 under a coat | `Coat Weight` 0.3 to 1, `Coat Roughness` 0.05 to 0.20 |
| Concrete | 0.65 to 0.90 | Pin holes, cloudy tone, tie holes, a line at each pour |
| Polished stone, terrazzo | 0.08 to 0.25 | Chips with different shine, joints set slightly low, smears |
| Glazed tile | 0.05 to 0.20 | Each tile tilted by 0.1 to 0.4 degrees, wavy glaze, matt grout |
| Rubber | 0.50 to 0.80 | Grey bloom on edges, polished where touched |
| Leather | 0.35 to 0.60 | Cells from Voronoi, creases across bends, shine on raised parts |
| Cotton, denim, webbing | 0.80 to 1.0 | Real thread geometry or weave displacement up close, a little `Sheen Weight`, loose fibres at the edges |

### Techniques
- **Work in object space, in metres.** Noise scale is roughly features per metre: 900 gives detail near 1 mm. `Mat.noise()` already uses object coordinates.
- **Never repeat.** Offset the texture for each plank, tile or panel with a per-object random value. Rotate wood per board. Two identical neighbours give the scene away.
- **Mix noise types.** Warp one noise with another, so patterns don't look like plain noise. Use Voronoi for pores, cells, chips and aggregate, and stretched noise for grain, brushing and drips. Use Gabor for directional fibres.
- **Relief:** use real geometry or displacement for anything over about 0.5 mm, or anything that changes an outline or casts a visible shadow. Use `Mat.bump()` below that, with its distance in real metres. Bump that is too strong is the most common giveaway.
- **Brushed metal:** set `Anisotropic` to 0.5 to 0.8 with a proper `Tangent` along the brushing, plus roughness streaks stretched at least 40 to 1.
- **Coats:** lacquer, laminate and wet surfaces have their own `Coat Normal`, smoother than what is beneath.
- **Thin materials:** paper, lampshades and leaves pass some light. Use `Thin Wall` or a little translucency, and check it with a light behind.
- **Subsurface** for wax, marble, thick white plastic and ceramic, with the radius in real metres. Leave it off hard, opaque materials.
- **Glass** needs real thickness, an IOR of 1.52 and a faint green edge. Use `Thin Wall` only for a single-surface pane.
- Set the Principled `distribution` to `MULTI_GGX` for rough metal, so it doesn't go dark.

### The artwork's own surface
- The editor multiplies the customer's artwork into a white surface. Keep that base colour at the kit's `WHITE` value. Put no colour, stain or pattern in it.
- Give it realism through roughness, fine bump, light and shadow only. Pass your own material with `k.artwork(finish=...)`.
- Keep relief gentle, so small type stays readable. Creases and folds go near edges, not across the middle, unless the PSD has them.
- Straps, clips and shadows in front are real objects. The cut-out is made automatically.

## 5. Geometry

- **No perfectly sharp edges.** Radius: cut paper 0.05 to 0.1 mm, folded card 0.3 to 0.8 mm, sheet metal 0.3 to 1 mm, joinery 0.5 to 2 mm, moulded plastic 0.5 to 3 mm, stone 1 to 4 mm. Use `edge=` or a Bevel node.
- **Nothing is perfectly straight, level or evenly spaced.** Rotate objects by 0.1 to 0.6 degrees, vary gaps by 2 to 5%, and bow long panels by about 1 mm per metre. Keep it below what people notice.
- **Build how it's made.** Panels have gaps and fixings. Frames have mitred corners. Bags have folded gussets, glued seams and a base crease. Labels are stitched, with thread that pulls the cloth in. Tags have eyelets that press into the card.
- **Weight shows.** Cord sags, paper lifts at a corner, fabric gathers at a stitch, cushions sink. Use simulation or shaped curves, then freeze the result.
- Spend detail where the camera is. Beyond the focus distance, get the big shapes and light right and stop.
- Let real depth of field do the separating. Keep the whole artwork sharp.

## 6. Wear, by cause

For each mark, name what caused it. If you can't, leave it out.

- **Touch:** polished handles, soft smudges at hand height, seen mostly in the shine.
- **Edges:** paint rubbed through on outward corners. Find them with a Bevel-node mask, broken up with noise.
- **Gravity:** dust on upward faces only, drips below fixings, grime where wall meets floor. Drive it from surface direction and the Ambient Occlusion node.
- **Traffic:** rubber heel marks, trolley scuffs and dull paths, all running the way people move.
- **Machines:** long scratches along a conveyor's travel, half-removed stickers with torn paper and glue.
- **Weather:** outdoors only. Streaks under sills, faded sun-facing sides.

Suit the place. A luxury card on walnut gets one faint fingerprint. A baggage belt gets years of abuse. For new objects, imperfection means manufacturing variation, not dirt. `blender/wear.py` has examples for the baggage hall.

## 7. Working order

Judge each stage before moving on. Don't start materials to rescue bad light.

1. **Layout:** run with `--check` until the artwork's outline matches the PSD.
2. **Clay:** one matt grey (0.18) on everything except the artwork. Light it until it matches the reference's shadows, contrast and mood. This gets the most time.
3. **Chrome and grey balls:** place both beside the artwork temporarily. The chrome ball shows what is being reflected, the grey one shows direction and contrast. Remove them afterwards.
4. **Each light layer alone,** then the Day and Evening mixes.
5. **Main materials,** one at a time, under the finished light. Look at each up close and at normal distance.
6. **Edges, contact and thickness.**
7. **Wear,** then remove about a third of it.
8. **Artwork test:** a white design, a black one, a saturated one and one with small type. All four must look printed on or shown by the object.
9. **Side by side** with `reference.png` at the same size.

Render previews at 1536 px and 64 samples. For close inspection, render a small crop at full 6K scale: fine texture can't be judged in a small preview. Denoising removes faint grain, so raise samples before strengthening the bump.

## 8. Be your own harshest critic

At each preview, write down the three things that most give it away as CG, fix them, and render again. Do at least three rounds per mockup. Look for:

- Shine that is the same everywhere, or plastic-looking paper, wood or stone
- Light with no visible reason, or shadows from two suns
- Floating objects, missing contact shadows, razor edges
- Metal with nothing to reflect
- Repeating patterns, or grain at the wrong scale
- Everything equally clean, equally sharp or equally lit
- Shadows that are neutral grey, when nearby surfaces should tint them
- Wear scattered evenly, instead of where it would happen
- A scene more interesting than the artwork

Then flip both pictures left to right and shrink them to 300 px. If you can still tell which is the render, find out why.

## 9. Finished means

- The artwork matches the PSD's position, and its shape uses that PSD's own canvas.
- Shadow direction, softness and contrast match the reference, or the difference is explained.
- Every light layer looks believable alone, and the Direction control moves smoothly.
- No visible surface has a single roughness value, and no visible edge is perfectly sharp.
- All four artwork tests pass in the shared editor.
- For each mockup, save the preview, the side-by-side, a list of what still differs from the PSD, and an honest verdict: **ready**, **needs work** or **hold back**.

If it isn't convincing after three more rounds, mark it **hold back**, explain why, and move to the next. Don't lower the standard to finish the list.
