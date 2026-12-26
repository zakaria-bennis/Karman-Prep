# The white chalk desert: waiting for the founder

The White Desert near Farafra, western Egypt, from seventeen metres up. By day a low sun, cream and apricot, high cirrus over a white
pavement with ochre sand blown between. In the evening the ground lies in blue shade, the last apricot light is on the rocks, and the clouds
are rose. The wide valley's edge on the horizon is the true one (NASA SRTM). The rocks are ours: what is left of one pile of level
beds, each with its own joints, with the relief of scanned cliffs pressed in (`scripts/dev/deserts-chalk.py`).

One full drawing of each light: 19 minutes for the day, 20 for the evening, 9 GB of memory. **It passes every check, the blind test too,
the evening exactly on its limit.**

## The checks

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **88 and 88** | **88 and 88** |
| Moving after 8 s (at least 20%, 12%) | 34% (sky 48, land 29) | 22% (sky 60, land 8) |
| Behind the cards, laptop (day at least .055, evening at most .42) | .216 | .208 |
| Behind the cards, phone | .208 | .248 |

- Files: 3.92 MB in all (5.5). One visit 2.54 MB on a laptop (2.6), 1.42 on a phone (1.6).
- Phone 390 x 844 and wide 1920 x 900: looked at in both lights, both fine.
- The blind scores are from just before the last mend of the running sand. After it 2.0% (day) and 1.2% (evening) of a still differ
  by more than 8 of 255. By the rule of one round it was not judged again.
- The judges had the repository's CLAUDE.md in front of them, which says that we draw our own places. Each set held at least two real
  photographs of desert rocks, none of the White Desert: Wikimedia is closed from this machine, and Pexels gave none by number.

## What the four judges name

1. The rocks look like a few shapes repeated: the same level ridges and the same cream on all of them, spread too evenly.
2. The pavement is soft beside the rocks, like a crust blended into the sand. Loose stones close by are smooth lumps.
3. By day the grey, soft sky does not quite fit the crisp sun. In the evening the ground takes none of the light that the rocks have, and
   there are no long shadows.

Mending 1 and 2 needs a new full drawing: rocks of truly different build (massive heads, split slabs, one large cliff-like hill, more
groups and empty stretches), a scanned pavement with cracks and grit, scanned boulders in front. About 40 minutes of drawing and
some hours of work. It was not done.

## Physics: two rounds, a fresh helper each

Mended after the first: the sand ran too slowly and too faintly. Mended after the second: sand ran over a boulder (it now parts round what
stands up and leaves a calm behind it), hardly showed in the sun, and had no grain. After that it was looked at in enlarged differences,
not judged again. Before both, seen by us: upright stripes flickering on the rocks above the horizon.

What is left, all weak:

- The film grain stands still while the clouds pass, as in every place.
- On one far rock in the evening lies the shadow of a rock that stands outside the picture.
- By day the shadow of a cloud dims a rock almost as one piece.

## The code

Types, lint (0 errors), format, file sizes and the site's build pass. All 307 tests of the places pass on the final files. The whole set ran
once: 16,028 passed; five files needed the stand-in keys of `ci.yml` and pass with them, as the build does.
In the order of days it stands between the bluebell wood and the fjord: 18 days from the white sands, 21 from the salt flat, 20 from the
dunes, 18 from the red buttes, 35 from the pale towers.

## To draw it again

`draw`, then `scripts/dev/chalk-desert-mend.py` (bands in the far sand; the hole in one far rock is closed at its source since),
`scripts/dev/chalk-desert-mask.py`, `plate.py` with `PLACE_DUSK=1 PLACE_MASK=<mask.png>`, 17 -6.6 26, light 1.0 and 0.58, `sky.py` for both
lights with `--way right` (day `--span 170 --quality 96`, evening `--fine --span 112 --glare 5`), stills.

## Learned here

- One pile of beds shared by all rocks, joints that run through them, and a scanned cliff pushed into the shape itself: rock by formula
  stops looking like clay. The next step is to differ in build, not only in outline.
- Opposite the sunset: a photographed day sky with white clouds, its clouds tinted rose by how white they are, passes for a photograph.
- A wall behind the camera, unseen, throws the evening's shade over the ground and leaves the light on the tips.
- Ripples narrower than a dot beat against the dots in upright bands: fade them out with distance.
- What runs over the ground needs a map of what stands up from it: take it from the drawing's own heights.
- A shadow or a stream laid on the level plain must not be read there for a rock that rises above the horizon: it flickers in stripes.
