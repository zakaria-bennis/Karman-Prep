# Our own places behind the portals and the quiz

**Nights, mist, size and the last test now follow `PLACES-PHOTO-PASS-2026-12-23.md`.** Where the two differ, that one is right.

The founder, 2026-12-23: "maybe even having new, nicer backgrounds instead of using stock image and video. We
can maybe create even better videos, images, and backgrounds that look just as realistic in our many different
scenes and environments." He approved the marketing site's live 3D valley (`src/lib/valley/`) the same day and
asked for several sessions to make different places at once. The clouds and the lake are approved and in; that
evening he asked for **50 places in all**, each with its day and its night, made overnight. Each session makes **one
family** of five, one after another. The coordinator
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
- **Words stand on it.** `place-stills.mjs` prints how dark the day and how bright the night are behind the cards, and
  says when either is past what the portal's small gray words can stand. Fix it in the picture (light, air, mist), not
  with a white veil.
- **It travels, like a screensaver** (the founder, 2026-12-23: "a little bit of movement through the terrain, very slow
  and not distracting"). `src/lib/places/glide.ts` does it for every place: forward and slightly to a side, 150 seconds
  there and back, starting halfway in on the still. The speed is approved (2026-12-23): do not change it. Your `drift` sets how far it walks: about 1/50 of the distance to
  the nearest thing. Look at the furthest points before you hand over (`place-look.mjs <name> <out> 1200x750 a,1,0
  b,1,38 c,1,112 d,1,188 e,1,338`): no smeared edges on trees or spires, nothing stretched at the sides. Smears mean
  a smaller `drift`. On top of that, one thing in the place itself moves, slowly: water, mist, cloud, grass, snow.
- Always moving, slowly; nothing flashes. `time` grows for hours: no jump, no reset, no dissolve.
- Night is a photograph taken by moonlight: colours stay, darks are dark. Nothing neon, no lens flare, no four-pointed stars.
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
   (A family's second place and later skip this step.)
2. **Finished:** the four still pictures
   (`node scripts/dev/place-stills.mjs <name>`; the portals show them until the place is drawn), a private live page
   (`scripts/dev/place-page.mjs`, tested with `?soft`), updated pictures, `npx tsc --noEmit`, eslint and prettier clean.
   Push, and message the coordinator with the link, what is strong, and what still gives it away.
3. **No pull request, merge or deploy, and nothing behind the portals.** The coordinator does that after the founder's yes.

If a place will not look real, say so plainly: the filmed clip stays until ours is as good.

## Fifty places, nine families

Each place must be **a different place**, not the last one recoloured: other land, other plants, other water, another
time of day and weather, and another way of standing in it (on the shore, high up, under trees, low in the grass). A
student should be able to say which one they are in. The words below say what it is; how it looks is yours.

| Family, branch | The places, in order |
| --- | --- |
| Lakes, `claude/place-lake` | `lake` (in). `fjord`, `crater-lake`, `meadow-tarn`, `glacier-lagoon`, `island-lake` |
| Heights, `claude/place-clouds` | `clouds` (in). `pale-towers` (the Dolomites), `lone-volcano`, `glacier-valley`, `blue-ridges`, `sharp-peak` (the Matterhorn) |
| Woods, `claude/place-forest` | `forest`. `redwoods`, `autumn-wood`, `snow-pines`, `fern-gully`, `moss-wood` |
| Canyons, `claude/place-river` | `river`. `great-canyon`, `river-bend`, `slot-canyon`, `zion-valley`, `canyon-pool` |
| Coasts, `claude/place-coast` | `coast`. `white-beach`, `black-sand`, `sea-stacks`, `glow-lagoon` (living light in the water at night; the founder asked for it), `green-headland` |
| Deserts, `claude/places-deserts` | `dunes`, `red-buttes`, `white-sands`, `desert-bloom`, `red-arches` |
| Open land, `claude/places-meadows` | `flower-meadow`, `green-hills`, `highlands`, `savanna`, `golden-steppe` |
| Winter, `claude/places-winter` | `frozen-lake`, `snowfield`, `winter-valley`, `arctic-bay`, `frost-meadow` |
| Small waters, `claude/places-streams` | `forest-stream`, `reed-pond`, `waterfall-pool`, `boulder-creek`, `autumn-brook` |

A place that cannot be made real with the free scans there are is **swapped** for another in the same family; say
which and why. Fewer places that pass are worth more than all of them half real.

## Working through a night

- **One place at a time, to the end, pushed**, then the next. Nobody answers questions overnight: decide, and say what
  you decided. The founder's one rule for the machine: **keep 20% of its memory free**. One render at a time; check
  `free -m` before a full-size one, and lower its size or its scatter if it would not fit.
- **Build the family's kit on the first place** (land, ground, plants, sky as functions with settings), so the next
  four are mostly choices and looking. Put it in `scripts/dev/<family>-kit.py`. Borrow from finished places: measured
  land and its materials from `lake-land.py`, `lake-scene.py` and `clouds-land.py`, a filmed water from
  `river-film.py`.
- Measured land from anywhere on Earth is free (AWS Terrain Tiles; USGS 10 m and finer in the United States). Real
  shapes are the quickest way to a place that is both true and different. A photographed sky or far view from Poly
  Haven is welcome; a whole place that is only a photograph is not: he wants our own.
- **Fresh eyes before you call one finished.** Give one helper agent only the two stills and this question: "Photograph
  or computer picture? Name the three things that give it away." Fix what it names, once or twice, then move on.
- Time: about 90 minutes a place. After two hours, push the best version, note what is wrong, and go on.
- Message the coordinator once per finished place, in five lines at most. The live page is made **once per family**,
  with all of its places on it, at the end.
- Never commit `__pycache__`.
