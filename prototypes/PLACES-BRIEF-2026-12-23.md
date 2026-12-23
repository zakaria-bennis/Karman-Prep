# Our own places behind the portals and the quiz

The founder, 2026-12-23: "maybe even having new, nicer backgrounds instead of using stock image and video. We
can maybe create even better videos, images, and backgrounds that look just as realistic in our many different
scenes and environments." He approved the marketing site's live 3D valley (`src/lib/valley/`) the same day and
asked for several sessions to make different places at once. Each session makes **one place**. The coordinator
(the session "GENERAL") checks each one and shows it to him. Nothing goes behind the portals until he says yes.

**Rewritten the same afternoon.** The first looks (land, trees and rock invented in code) were rejected: "it
looked like it was made from Play-Doh or plastic. I cannot have that. I need it to look hyperrealistic." He then
approved the forest made the way below, and asked for all five.

## The method: a rendered photograph that lives

1. **Real things only.** Scanned trees, plants, rocks, cliffs and ground, photographed skies, measured land.
   Nothing that a viewer can recognise may be a shape invented in code. Poly Haven and ambientCG are allowed on
   this environment's network (both CC0). Elevation: AWS Terrain Tiles and US Geological Survey, public domain.
2. **True light.** Build the scene in Blender (`bpy`, Cycles) and render it twice with the same camera: day and
   night. Every point's position is written too.
3. **Alive on the device.** `src/lib/places/plate.ts` draws the picture, drifts the view inside its own depth, and
   runs two small GLSL functions of yours: `stir` (wind in near leaves, ripples in water) and `live` (mist, foam,
   glints). It is cheap: one flat picture.

The forest is the worked example. Read it first, in this order: `scripts/dev/forest-scene.py`,
`scripts/dev/places/` (assets, scene_kit, plate), `src/lib/places/plate.ts`, `src/lib/places/forest/scene.ts`,
then its pictures in `prototypes/places/forest/`.

## The bar

**A stranger must take the still for a photograph.** Look at every render at full size and ask what gives it away
first; fix that; look again.

- Real scale: check against the asset's true size. Break up repeats: turn, scale, mix kinds, vary the ground.
- Close things need the close version of a model (LOD0) and 2k or 4k textures; far things need neither.
- Rock and ground: scanned models, or scanned textures with displacement. Never a noise texture as a surface.
- Water: Cycles glass or a glossy surface with fine real-looking waves, a true bed below it, reflections of the
  real scene. In `live` and `stir`, move the reflection; do not paint new water over it.
- One clear subject, one strong light direction, near, middle and far, air between them.
- **Calm in the middle:** cards cover the centre. Interest at the top, the sides and the bottom. On a tall phone
  the picture is cropped to its middle third, and that crop must hold up too.
- Always moving, slowly; nothing flashes. `time` grows for hours: no jump, no reset, no dissolve.
- Night is a real night: dark, blue, readable. Nothing neon, no outer space, no lens flare, no four-pointed stars.
- No AI-generated pictures. Nothing man-made, no people, no words. Free only.

## Working

- Python: `uv venv --python 3.13 <folder>`, then `uv pip install bpy numpy scipy pillow OpenEXR`. Keep assets out of
  the repository (`export PLACE_ASSETS=<folder in your scratchpad>`).
- Test at 768 x 480 and 16 samples (about half a minute). Compose there. Render full size (1920 x 1200, 40 to 96
  samples) only when the composition is right, in the background.
- `node scripts/dev/place-look.mjs <name> <folder> 960x600 night,0 day,1 later,0,60` draws it as the site will.
  Look at 390x844 and 1920x900 too, and at a run of moments half a second apart.
- **Water close to the eye** (surf, a fast river) needs real motion: `src/lib/places/loop.ts` plays a film of the
  water alone through your mask. Up to 1.2 MB for each light, on top of the 2.5 MB; only the light in use is played.
- **Delete your first version** (old scene, shaders, bake script and files) in the same change.
- **Only your own files:** `src/lib/places/<name>/`, `public/places/<name>/`, `scripts/dev/<name>-*`,
  `prototypes/places/<name>/`. If a shared file needs a change, tell the coordinator.
- `public/places/<name>/`: 2.5 MB at most, with a `CREDITS.md` naming every asset and its licence. Files under 700
  lines.

## Handing it over

1. **First look:** one honest small render, as soon as the composition stands. Save `night.jpg` and `day.jpg` in
   `prototypes/places/<name>/`, push, message the coordinator, and **keep going without waiting**.
2. **Finished:** the four still pictures
   (`node scripts/dev/place-stills.mjs <name>`; the portals show them until the place is drawn), a private live page
   (`scripts/dev/place-page.mjs`, tested with `?soft`), updated pictures, `npx tsc --noEmit`, eslint and prettier clean.
   Push, and message the coordinator with the link, what is strong, and what still gives it away.
3. **No pull request, merge or deploy, and nothing behind the portals.** The coordinator does that after the founder's yes.

If a place will not look real, say so plainly: the filmed clip stays until ours is as good.

## The places

| Name | Night (dark mode) | Day (light mode) | Start from | Replaces |
| --- | --- | --- | --- | --- |
| `lake` | Still alpine lake, soft northern lights in the sky and the water | The same lake, clear and turquoise in the morning | Your measured Tetons; scanned boulders, pebbles, firs and pines on the near shore; rock and snow textures by slope | Both alpine lakes, last light, blue hour, aurora |
| `river` | River in a deep gorge at dusk, last sun on one wall | Clear green water, warm rock | `namaqualand_cliff_*`, `rock_face_*`, `mountainside`, boulders, river pebbles, ferns, shrubs | River gorge, turquoise river |
| `forest` | Evergreen hills by moonlight, mist between them | The same hills on a misty morning | Done once: see its session | Autumn forest |
| `coast` | Sea cliffs at sunset, long slow swell | Bright blue water, surf on dark rock | `coastal_cliff_*`, `coast_line_*`, `coast_rocks_*`, `coast_land_rocks_*`, grasses | Tropical coast |
| `clouds` | Above a sea of clouds by moonlight, the Milky Way soft and far | The same clouds at early sunrise | Measured high peaks (Alps, Tetons or Cascades) with scanned rock and snow; a true volume of cloud in Cycles | Dusk sky, Milky Way |
