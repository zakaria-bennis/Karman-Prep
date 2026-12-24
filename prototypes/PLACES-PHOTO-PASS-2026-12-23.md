# The photograph pass: every place, as if a real camera took it

The founder, 2026-12-23, after living with the places: "These backgrounds sometimes look not realistic. I want you to
go through each one of these and do iterations that make it look hyper-realistic, like it was shot on a real camera.
Feel free to download and install any assets you need online, whether it be textures or anything … Can even be
reference pictures if you want. Nothing is off the table."

This replaces the night, mist and size rules in `PLACES-BRIEF-2026-12-23.md`. The rest of that guide stands: our own
places and never a stock photo as the place itself, real scans only, the approved speed, calm behind the cards.


## Alive like a video

The founder, 2026-12-24, 07:16 UTC: "levels of motion and detail, so they don't look like still images and are almost like
videos ... snow falling or clouds moving, or flowing water, like a waterfall or a pool or a lake ... really subtle ... loops very
nicely ... it's calming."

Measure it: `node scripts/dev/place-motion.mjs <name>` holds the camera still and says how much of the picture has visibly changed after
1, 4 and 8 seconds. On December 24 the sky stood still in all 27 rebuilt places (0%).

- **The sky** is done once, for every place (`src/lib/places/sky.ts`). By day its real clouds sail past behind the land. Give a cloudy
  place its strip after its last render: `python scripts/dev/places/sky.py <name> <hdri>` (add `night` for a dusk with clouds),
  then take the stills. It finds the angle by itself ("alike" should be .9 or more). A clear sky needs no strip. A night without one is a
  night of stars: they flicker, and thin cloud passes before them. The old to-and-fro (`skyDrift`, `cloudward`, `sky()`) is gone:
  take it out of your scenes.
- **The land and the water** are yours. After 8 seconds at least **20% of the picture by day and 12% by night** has changed, sky
  included, by at least two things that really move there. If there is water in the picture, all of it lives.
- **Only what that weather would do, and calmly**: one breeze, from one side, for clouds, grass, water and snow together. Nothing flies at
  the student, nothing flashes, nothing crosses the middle fast.
- **No seams**: what is drawn runs for hours without a repeat; a film's end runs into its beginning (`loop.ts`).
- **The first moment is the still**: what falls or drifts is already there at time 0.

Learned on the first day of it:

- **Water that already shows ripples is pushed very little** (a point or two on the screen) and the light does the moving; more turns
  it to marble. Waves shorter than about 7 points break it into grains. A river slides over a bed that stays.
- **Lay no pattern on the distances themselves**: they go in steps, and it comes out in blocks. Lay it on a level plane.
- Ready to use: `ripple()` and `alive()` (`lake/water.ts`), `SNOWFALL`, `PLUME` and `CLOUD_SHADOW` (`winter.ts`), `running()`,
  `drifting()` and `smoking()` for sand (`deserts-kit.ts`), `wander()` for beams and mist in a wood (`woods.ts`).
- A flat photographed sky: `scripts/dev/lakes-clouds.py` bends it round the horizon for `sky.py`.
- **Look at it close up, a second apart, at 1440 x 900.** The meter only says that something moves, not that it looks real.

What fits, by family: snow falling in two or three depths, snow blown off a crest (winter); sand smoking off a dune's edge, grass on the
wind, heat over hot ground (deserts); ripples and moving reflections, low mist, a fish's ring now and then (lakes); surf that comes and
goes, foam that dissolves (coasts); leaves that stir, a few falling, dust and seeds in a sunbeam, fireflies on a warm night (woods, small
waters, open land); mist that rises in a valley, shadows of clouds over the land (heights, canyons).

## What gave them away

All 42 were laid beside real photographs. The same few things, over and over:

1. **Nights were a gray day tinted navy.** Our own shared rule did it. A photograph by moonlight keeps the colour of
   everything (sand stays tan, moss stays green), with crisp shadows, near-black darks and stars of many sizes.
2. **White haze laid over the picture.** Take it off and most places already look twice as real. Real air is clear
   near you and only builds over kilometres, bluish, never a white smear with an edge.
3. **The denoiser rubbed out the grain** of rock, bark, sand and grass, so they look painted or melted.
4. **A flat gray film curve,** and no lens at all.
5. **1920 dots wide,** stretched on every good screen.
6. **Generic rock textures on measured land,** so real mountains look like clay.

## What is already done for you (merge `claude/sleepy-knuth-s5t3cm` first)

- `scripts/dev/places/camera.py`: the camera. `by_moon`, `night_sky`, `develop`, and `read`, which gives the grain back.
- `scripts/dev/places/plate.py` uses it, writes `-small` pictures for phones, and marks `plate.json` with `"camera": 2`.
- `scene_kit.render(..., clear=True)` leaves the sky out of the night, and
  `PLACE_STARS="<latitude>:<facing>:<sidereal hour>[:<moonlit>[:<moon>]]"` lays the stars that really stand over that place
  behind the land (83,000 of them, measured by the Hipparcos satellite), in air lit blue by the moon.
- `src/lib/places/plate.ts`: `airlight(light, dir, far, clear, glow)` is the only haze. With `"camera": 2` the picture
  goes through the new response, lens and sensor.
- `highlands` has been through it, as an example of the light only: `src/lib/places/highlands/scene.ts`. It failed the blind
  test twice over (95 and 97 sure), and this is what gave it away. Look for the same in yours.
  1. **Rock with bumps of one size.** Real rock is a few big forms, buttresses and gullies running top to bottom, with small
     detail inside the large and smooth faces beside broken ones. Never one displacement at one scale.
  2. **The middle distance.** Crisp blades of grass, then at once a smooth painted slope. Tufts, stones and stream cuts must get
     smaller step by step, all the way out.
  3. **The line where rock meets grass.** Fans of broken stone and loose boulders below, grass climbing the ledges above.
     Never a fade.
  4. **One plant, repeated.** The same starburst tuft, evenly spaced clumps of one purple.
  5. **A black sky over lit ground.** By moonlight the sky is a deep blue, as bright as the land or brighter, and moonlight on
     rock is neutral, its shade blue, never lavender. The camera does this now.

If your family has its own finishing script (`deserts-plate.py`, `lakes-plate.py`, `meadows-plate.py`,
`streams-plate.py`, the woods' air): take the blue tint, the drawn stars and the drawn haze out of it, and use the shared
ones. Delete what is no longer used.

## The standard

- **Render 2560 x 1600.** At least 192 samples, more where it is dark or leafy. One render at a time; 20% of memory free.
- **Night:** `by_moon` colours. A moon lamp hard enough to cast crisp shadows, and `moon` in `PLACE_STARS` on the same side.
  Stars from `PLACE_STARS` only. Give the place's true latitude and the way the view faces; choose the hour for a good part
  of the sky, a different one for each place. The land stands a little darker than the sky, with real blacks under trees.
  Never use ambientCG's `NightSkyHDRI`: up close it is painted, its stars are little worms. A dusk stays a dusk.
- **Air:** `airlight` only. Mist only where a photographer would really meet it (a pond at dawn, a redwood morning),
  low, thin, soft on every side, never across the near ground and never cut off in a line.
- **Contrast:** real darks under trees, in cracks, below rocks. `place-stills.mjs` still has the last word behind the
  cards: day's darkest twentieth at least 0.055, night's brightest at most 0.42. Open the shade with light, not haze.
- **Colour:** quieter than you think. Lakes and rivers are darker and less turquoise than ours. No two trees, stones or
  tufts the same green or gray.
- **Rock and land:** edges that are sharp where rock is sharp. If the measured land is smooth (1 m surveys round off every
  cliff), break it with scanned cliffs, real displacement at several sizes, layers that follow the real beds, stains
  and fallen stones. If aerial photographs of the place are within reach, its true colours come from them.
  Finer land is in reach and free: 1 m laser surveys of the United States (`prd-tnm.s3.amazonaws.com`, under
  `StagedProducts/Elevation/1m/Projects/`), and 2 m ArcticDEM and REMA for the far north and south
  (`pgc-opendata-dems.s3.us-west-2.amazonaws.com`, CC BY 4.0, needs a credit). `survey()` in the winter branch's
  `scripts/dev/winter-land.py` fetches both.
  True colours too, for any place on Earth: Sentinel-2, 10 m, free ("contains modified Copernicus Sentinel data", needs a
  credit). `meadows-truth.py` on the open-land branch lays them on the land, takes the old sunlight out and finds real woods
  by infrared. New Zealand gives photographs from the air and laser scans with the treetops (LINZ, CC BY 4.0):
  `lakes_survey.py` on the lakes' branch.
  In the United States there are photographs from the air, 0.3 to 1 m, with every bush in them (allowed by the founder on
  December 23): `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage`. Slow: tiles of
  1500 dots at most, one at a time, and try again when it times out. Public domain; credit "NAIP and orthoimagery, USDA and
  U.S. Geological Survey". That day's sun is baked in: soften its shadows, and leave walls to scanned rock.
- **Trees:** never speckle. A slope is either wooded, with crowns touching and shade between them, or bare with a few.
  Three or more kinds, all ages, leaning, some dead.
- **Water:** dark where it reflects dark, a true mirror far off, ripples of mixed sizes with calm lanes between them.
  Foam is torn lace, never white paint.
- **Size:** 5.5 MB a place with all its files; what one visit loads stays under 2.6 MB on a laptop and 1.6 MB on a phone.

## The camera changed on December 23, 23:20 UTC

A blind test let the lagoon's ice, rock and water pass by night and failed it on the sky alone: too even, with even dots. The
shared `night_sky` now has thin haze in long bands, more glow on the moon's side and a brighter foot; and the noise in
`plate.ts` has no pattern in it (the old one wove a faint diagonal cloth over every dark sky) and matches a real photograph's
strength. Merge `claude/sleepy-knuth-s5t3cm`, run `plate.py` again for the night, and make the stills again. No new render is
needed. A photograph of a real night sky is still welcome where it fits the place.

**The stars changed once more at 23:52 UTC (December 23).** Measured against real night photographs: the bright ones now
reach white (the night picture keeps more room for them, `top` 1.0), they are as sharp as a lens draws them, less gray, and
the faint ones are more. Same step: merge, `plate.py` for the night, stills.

**Merge again if you took it before 23:50 UTC:** the haze had a short straight edge where its pattern began again (found by
the coasts' session). If you already made a night with it, run `plate.py` for that night once more.

## Credits: name every source

`src/lib/places/credits.ts` lets a place name several (`survey` for its land, `also` for the rest): laser survey, `glo30`,
`sentinel`, `naip`, `scotland`. The test reads your `CREDITS.md` and fails when one is missing. Keep the wording of the
sources exactly as in golden-steppe's and highlands' files.

## Still water that mirrors: the coasts' recipe

The best water we have is black-sand's (`scripts/dev/black-sand-scene.py`, "the skin of water", with `coasts_sea.py` and
`coasts_land.py`, on `claude/place-coast`):

1. One mesh from the camera's side: rows evenly spaced by angle, down to 0.004 degrees below the horizon.
2. Move it with `coasts_sea.surface`, never a bump map: hundreds of real wave lengths, `wind=0.00055` and swells of 1 to 2 mm
   for a near mirror.
3. A "gust" field from 0.05 to 2.2 scales the ripples in patches: calm lanes beside breaths of wind.
4. Waves too small for the mesh become roughness (`coasts_sea.unseen`), times 0.75, at least 0.012.
5. Principled: transmission 1, IOR 1.333, over a dark bed.
6. At night `coasts_land.stars()` lights the scene with the same `night_sky` that `plate.py` lays in, so the stars mirror
   themselves.
7. The wet shore is dark and nearly matte (roughness 0.38, specular 0.16), not shiny.

## Traps the families have found

- Merge `claude/sleepy-knuth-s5t3cm` right before every `plate.py`: the camera still gets better.
- `depth.webp` is 1920 wide: `texelFetch` on `uDepth` needs `textureSize(uDepth, 0)`, never `uPlate`.
- Take the same scanned tree once and share that one copy between all woods: fetching it again for every wood loads it anew
  each time (the fjord fell from 11.7 to 7.5 GB).
- Copies of a scan that carries a modifier ("Auto Smooth") are each built anew and eat all the memory. Clear the modifiers first.
- A survey file that covers part of its tile gets stretched if you read past its edge: clip the window to the file's bounds, then
  check the shape against the satellite picture.
- A coarse copy of the land that throws the shadows pokes through and makes saw teeth: leave out of it what the picture shows
  (`canyons_rock.shadow()`).
- Poly Haven's firs are bare for half their trunk, and all alike: `wild()` and `varied()` in `heights-kit.py` clothe and vary them.
- `Truth.unlit()` needs 2 to 4 GB: never beside a render.

## The founder's bar, December 23, evening

He saw the new snowfield and the glacier lagoon, both far better than before, and was asked whether they look real enough:
**"Not yet, keep going."** So much better is not done. The far land convinces nearly every time now; what fails is what is
near: ice, snow, foam, shores, the first 200 metres, and anything of one size or one softness.

**So the near surfaces may be made from photographs.** The founder was asked: "May we use real photos as the surface of nearby
snow, ice, water and ground?", only up close, never the whole picture, free ones only, nothing by an AI, credited. His answer,
December 23: **"Yes, use real photos."** Film makers do it this way: your own shapes, a real photograph laid over them from the
camera's side.

- Use a photograph's licence as it is: CC0, public domain or the Pexels licence (free to use and to change, never handed on
  as it is). Nothing made by an AI. Name the photographer and the number in `CREDITS.md`; the photograph itself stays out of
  the repository.
- Good for: broken ice, wind-cut snow, sea and river foam, wet sand, scree, bark and moss close by, and skies with real clouds
  at full sharpness (our panoramas are soft at this width).
- **The open sea may be all film.** Asked, with its picture: "May the open sea be all real film, with a photographed sky?" The
  founder, December 24: **"Use the film sea"**. That is a yes for `ocean-swell` alone; any other place asks again.
- **Moving water may come from real film.** Asked: "May the moving water also come from real, free film clips?", only the
  water itself, flowing through our own rocks and banks. The founder, December 23: **"Yes, use real film."** Clips from a
  camera that stands still, seen from about our height, lit from our side; played as a loop without a jump or a dissolve
  (`plate.ts`, `water`: `water-day.mp4`, `water-night.mp4`), at the clip's own speed. No people, boats or marks in it.
- Not for: the whole picture, the mountain, or the view. The place stays ours, in three dimensions, and it must still move.
- The light has to agree: choose photographs lit from the same side, or in flat light, and take the baked light out.
- By night the same surface goes through `by_moon`.
- Haze made inside Blender with an emission shader: set `material.cycles.emission_sampling = "NONE"`, or every triangle
  counts as a lamp (the winter valley fell from over 13 GB to 6.7 GB).
  A film has **one key frame, at its start** (x264: `keyint=infinite:scenecut=0`): a second one makes the whole water
  twitch once in every round. The end and the beginning must be the same picture, moving the same way.

## How to iterate, for every place

1. Find three or four real photographs of the same kind of place in the same light, one of them by moonlight. Pexels is in
   reach (`https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?w=1600`; find the numbers by searching the web
   for "pexels <place>"). As a reference it is for looking
   only: never in the repository, never the place itself.
2. Put yours beside them at the same size. Write down the three things that differ most. Fix those. Look again.
3. **The blind test.** Mix your still with five real photographs, numbered, no names. Give a fresh helper only the pictures
   and this: "Some of these are photographs and some may be computer pictures. For each: which, how sure from 0 to
   100, and the one thing that decided it." By day and by night. Never a photograph of the same place in the set, nor a view cut from a
   panorama (one was called a computer picture, 86 sure): real photographs as they came from a camera, and say
   that knowing a place must not count: a helper who knows Glen Coe is surer of the real one, and so of yours.
   **At least two of the five show the same subject** (icebergs beside an iceberg): the blue iceberg was called a photograph
   four times out of four, then a computer picture by two fresh helpers who saw it beside real ice (December 24).
4. It passes when the helper calls yours a photograph, or is less than 60 sure that it is not. **Two different helpers have to
   agree**, each with its own set (December 24: the lagoon's night got one yes, then one no). Otherwise fix what it named
   and go again. **There is no last round**, but there are two passes (December 24): first every place of yours is
   rebuilt once, at most three rounds each, and pushed as soon as it is clearly better than the one on the site; then go
   round again, the closest first, until each passes, by day and by night. A draft at small size before every full render.
   `CREDITS.md` and `scene.ts` go in the same push as the picture they belong to, never before it.
5. Say every result as it was, the failed rounds too.

Go **worst first**. Push each place as it passes and say so in two lines: rounds, the last verdict, what is weakest.
Someone else joins it to the site. No pull request, no merge, no deploy.

## My notes on each, looked at full size

**Canyons** (`claude/place-river`)
- `river-bend`: the worst of all. Melted clay. Real Horseshoe Bend: hard ledges, dark varnish streaks, thin beds, a dark
  green to navy river. The water is far too turquoise. Rebuild the rock.
- `canyon-pool`: rock like plastic, a swimming-pool colour, a gray veil over the right half, two stones poking in. (Replaced by `cenote`.)
- `zion-valley`: the cliff is melted; real Navajo sandstone has straight joints, streaks and sharp corners. Veil on the
  right bank.
- `river`: the water is one even sparkle; the bush repeats. `great-canyon`: near; the red rock in front is soft.
- `slot-canyon`: passes for me by day. New camera, and lift its night.

**Lakes** (`claude/place-lake`)
- `fjord`: the left slope is speckle; the cloud band is a smear. Without the haze it is already close.
- `crater-lake`: the island and rim are speckled; the water is one flat blue. `glacier-lagoon`: the ice looks cut out and pasted, and
  the slopes are smooth black. Real bergs are dirty, cracked, undercut, wet at the waterline.
- `lake`: a black band at the far shore, folds like cloth in the mountains, too green. `meadow-tarn`: near; the
  mist and the shapes on the meadow. `island-lake`: near; the mist is a drawn line.

**Heights** (`claude/place-clouds`)
- `granite-dome`: plaster, with the same tree on every ledge. Real Half Dome has water streaks, sheets and cracks.
- `sharp-peak`: soft like wax, and an empty sky in steps. `pale-towers`: rock too soft, one even gray. `lone-volcano`: soft, and
  yellow haze. `blue-ridges`: good; the sky has steps. `clouds`: near; more depth in the shadows between the tops.
- `green-headland`: its night is one of the best. Day: foam and the near slope, as you know.

**Coasts** (`claude/place-coast`)
- `sea-stacks`: a gray wall for a sky, and waves in ruled lines. `coast`: day is near, the cliff is a little soft; dusk passes.
- `glow-lagoon`: the day water and sand look laid on; at night the light is a neon tube: it should break up, brighter in the
  curl of the wave, faint in the wash. `white-beach`: day is near; night needs the new sky. `black-sand`: straight to this standard.

**Deserts** (`claude/places-deserts`)
- `red-buttes`: the bushes stand in rows, all one size. `dunes`: the shadow has the edge of an egg. `white-sands`: near.
  `desert-bloom`: near; the hill is flat. `red-arches`: near; the roof of the arch is smooth. All five nights: navy.

**Open land** (`claude/places-meadows`)
- `highlands`: done here from its old files; render it again at full size with real edges. `flower-meadow`: near, the best of
  the days. `green-hills`: speckled bushes. `savanna`: near; the tree is an olive, find or shape an acacia. `golden-steppe`:
  the mountains are paper; grass passes.

**Winter** (`claude/places-winter`)
- `snowfield`: two smooth cones and purple snow. `frost-meadow`: the white flower spikes look like plastic. `arctic-bay`: near;
  the snow is too smooth. `winter-valley`: near; every tree is the same. `frozen-lake`: near. Snow at night is gray-blue, not navy.

**Small waters** (`claude/places-streams`)
- `forest-stream`: the water was a ribbon of cloth; your new one is not looked at yet. `boulder-creek`: the same.
- `waterfall-pool`: the wall is dark and soft, the fall a little like hair. `reed-pond` and `autumn-brook`: near; new camera and night.

**Woods** (`claude/place-forest`)
- `redwoods`: bark too even, fog like a curtain. `forest`: near. `fern-gully`, `moss-wood`, `autumn-wood`, `snow-pines`: finish them straight
  to this standard, not the old one.

## Colour (founder, 2026-12-24)

"I just feel like it will be a lot better if there were a lot more vibrant ones. Right now, it's a lot of muted colors."
Measured: our days had a middle colourfulness of 12, real landscape photographs 16.5, their upper quarter 23.

- Give each place its most colourful real hour, season and sky: last sun, a storm that has just cleared, peak bloom, peak
  autumn, turquoise water. No gray sky, and no gray veil over the land.
- Never push the colour in the picture itself: the shared camera does that for all of them, and it would double.
- He was shown two strengths and picked the stronger ("Boldest", 2026-12-24). It lives in one file now,
  `src/lib/places/camera.ts`: pale colours come out about two and a half times as strong, strong ones less. Merge
  `claude/sleepy-knuth-s5t3cm`, then judge and test only the page's own stills (`place-stills.mjs`), never a raw render.
- Red rock under full sun can burn out in it. Where the reds lose their layers, calm that one place in its own `scene.ts`,
  as `river-bend` does, and leave the camera alone.

## Small notes

- A helper in the blind test can read this repository's own notes, which speak of scenes and renders. Tell it that the set
  holds photographs from real cameras too and that nothing in the project says which; keep their scores beside ours.
- The test is fair: with an untouched frame of a real film in our picture's place, a helper was 6 sure that it was made by a
  computer (coasts, December 24). Once a helper has decided, it lists real foam and sand as signs too, so trust the signs that
  come back from several helpers.
- Tools to borrow: `calmed()` in `src/lib/places/heights.ts` (takes the heat out of red light by day); `deserts-crests.py`
  (mends dune crests), `deserts-ripples.py` (ripples grown on the sand's own shape) and `PLACE_CALM` in `deserts-plate.py`
  (takes colour back in the picture before the strong camera), all in `scripts/dev/`.
- What brought the dunes' night to 62 and 72 (December 24): one large plain shape, hard moonlight, few things to get wrong.
- `thin()` in `scripts/dev/heights_trees.py` makes a far tree three to five times lighter.

## The founder's page

The founder watches the rebuilt places on one private page, playing live, with how many are done and left. After each
place that is joined: change `prototypes/places-board.json` (its two scores; what is being rebuilt now), run
`node scripts/dev/places-board.mjs <folder>`, and publish `index.html`, `scenes.js`, both `tiles-*.webp` and the new
place's own files over the page that is there.
