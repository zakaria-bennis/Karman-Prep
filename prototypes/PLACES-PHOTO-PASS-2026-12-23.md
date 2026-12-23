# The photograph pass: every place, as if a real camera took it

The founder, 2026-12-23, after living with the places: "These backgrounds sometimes look not realistic. I want you to
go through each one of these and do iterations that make it look hyper-realistic, like it was shot on a real camera.
Feel free to download and install any assets you need online, whether it be textures or anything … Can even be
reference pictures if you want. Nothing is off the table."

This replaces the night, mist and size rules in `PLACES-BRIEF-2026-12-23.md`. The rest of that guide stands: our own
places and never a stock photo as the place itself, real scans only, the approved speed, calm behind the cards.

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
- `scene_kit.render(..., clear=True)` leaves the sky out of the night, and `PLACE_STARS="<panorama>:<turn>:<lift>"`
  lays a photographed one behind the land, clean at every leaf.
- `src/lib/places/plate.ts`: `airlight(light, dir, far, clear, glow)` is the only haze. With `"camera": 2` the picture
  goes through the new response, lens and sensor.
- `highlands` has been through it, as an example: `src/lib/places/highlands/scene.ts`.

If your family has its own finishing script (`deserts-plate.py`, `lakes-plate.py`, `meadows-plate.py`,
`streams-plate.py`, the woods' air): take the blue tint, the drawn stars and the drawn haze out of it, and use the shared
ones. Delete what is no longer used.

## The standard

- **Render 2560 x 1600.** At least 192 samples, more where it is dark or leafy. One render at a time; 20% of memory free.
- **Night:** `by_moon` colours. A moon lamp hard enough to cast crisp shadows. Stars from a real photograph: Poly Haven
  `rogland_moonlit_night`, `rogland_clear_night`, `qwantani_night`, `aarfontein_night`, or ambientCG `NightSkyHDRI001`
  to `016` (16k for sharp stars; ask its API for the download link), a different part of the sky for every place. The
  Milky Way in a few places, not all. A dusk or a sunset stays a dusk. The land must read: lift the moon, not the tint.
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
- **Trees:** never speckle. A slope is either wooded, with crowns touching and shade between them, or bare with a few.
  Three or more kinds, all ages, leaning, some dead.
- **Water:** dark where it reflects dark, a true mirror far off, ripples of mixed sizes with calm lanes between them.
  Foam is torn lace, never white paint.
- **Size:** 4 MB a place with all its files; what one visit loads stays under 2.6 MB on a laptop and 1.6 MB on a phone.

## How to iterate, for every place

1. Find three or four real photographs of the same kind of place in the same light, one of them by moonlight. Pexels is in
   reach (`https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?w=1600`; find the numbers by searching the web
   for "pexels <place>"). For looking only: never in the repository, never on the site, never copied into a texture.
2. Put yours beside them at the same size. Write down the three things that differ most. Fix those. Look again.
3. **The blind test.** Mix your still with five real photographs, numbered, no names. Give a fresh helper only the pictures
   and this: "Some of these are photographs and some may be computer pictures. For each: which, how sure from 0 to
   100, and the one thing that decided it." By day and by night.
4. It passes when the helper calls yours a photograph, or is less than 60 sure that it is not. Otherwise fix what it named
   and go again. Four rounds at most; then push the best, and say plainly what still gives it away.
5. Say every result as it was, the failed rounds too.

Go **worst first**. Push each place as it passes and say so in two lines: rounds, the last verdict, what is weakest.
Someone else joins it to the site. No pull request, no merge, no deploy.

## My notes on each, looked at full size

**Canyons** (`claude/place-river`)
- `river-bend`: the worst of all. Melted clay. Real Horseshoe Bend: hard ledges, dark varnish streaks, thin beds, a dark
  green to navy river. The water is far too turquoise. Rebuild the rock.
- `canyon-pool`: rock like plastic, a swimming-pool colour, a gray veil over the right half, two stones poking in.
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
