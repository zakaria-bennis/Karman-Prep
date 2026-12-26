# The golden larch lake: waiting for the founder

The founder, December 25, said yes to the idea: "Golden larch lake, Siberia: yellow trees, deep blue water". He has not seen this picture yet; he decides whether it is kept.

Lake Azas (also called Todzha) in Tuva, southern Siberia, looking west-south-west from 380 metres above its eastern bays. The hills, the islands, every bay, bog and pond stand where
they truly stand (Copernicus heights, a Sentinel-2 picture of September 20, 2019), and so do the dark woods. The larches, pines, spruces, birches, dead and fallen trees, sedge, stones and
dwarf birch are grown in code (`scripts/dev/larch_lake_plants.py`): about 570,000 trees from 96 different ones. By day white clouds sail and their shadows cross the woods and the lake.
In the evening the sky is rose and lilac, the lake blue and rose, and the last sun stays on the gold.

One full drawing of each light: 27 minutes for the day, 30 for the evening, 7 GB of memory (measured in a short trial at full size). Nothing was taken from the first draft on
`claude/place-lake`: its larches were scanned pines in another colour.

**It passes every check. The blind scores stand exactly on the limit, not below it.**

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **93 and 93** | **88 and 88** |
| Beside real photographs of autumn woods round lakes (Karelia, Finland, New England) | done on the drafts and the final picture | done |
| Physics, two rounds, fresh helpers | nothing clear | nothing clear |
| Moving after 8 s (at least 20%, 12%) | 39% (sky 42, land and water 38) | 28% (sky 42, land and water 23) |
| Behind the cards, laptop (day at least .055, evening at most .42) | .057 | .416 |
| Behind the cards, phone | .076 | .414 |
| Bare bog in eight frames, camera on a tripod | still, within .13 of 255 | still, within .09 |

- Files: 4.05 MB in all (5.5). One visit 2.40 MB on a laptop (2.6), 1.57 on a phone (1.6).
- Looked at by hand: 1440 x 900, 2560 x 1600, phone 390 x 844, wide 1920 x 900, and moments up to 25 minutes on. The phone, the wide shape and the late moments were looked at
  just before the last small mend.
- The blind scores are from just before that last mend in `scene.ts` (finer ripples and gusts that do not repeat, less green in the evening's yellow). After it 8 points in 100 of a still differ
  by more than 8 of 255, nearly all of them the same wind in another pattern. By the rule of one round it was not judged again.
- The judges' sets held real photographs of golden woods round lakes from the air, none of Lake Azas. The judges were told to open only the pictures; they had the repository's
  CLAUDE.md in front of them, which says that we draw our own places.

## What the four judges name

1. The trees are narrow spires too much alike in shape and height, soft when enlarged, with hardly a trunk to see.
2. The mirrored trees in the lake are short dark smears, and the water has few ripples of its own.
3. The bare bog at the lower left is one soft brown ground with evenly sprinkled dots.
4. The far hills keep their orange speckle up to the skyline.

They call the shape of the lake, the islands, the clouds and the light believable. The first three need a new full drawing: more kinds of old, broad and broken larches with trunks that show, a
calmer lake that mirrors whole trees, and a bog with pools, hummocks and grass. That is about half a day's work and another hour of drawing. It was not done.

## Physics

Mended after the first round: the finest ripples repeated in a grid (seen only when made 16 times stronger), and a yellow-green streak in the evening sky.

What is left, all weak:

- In the evening many larches glow on the side that faces us, although the brightest sky is ahead at the right.
- By day the clouds melt into a pale haze above the hills. Clouds slide with little change of shape.
- One far hilltop looks bare in the evening and wooded by day.
- The finest grain of the picture stands still.

## What is not quite true

- The satellite saw the larches only half turned on September 20. The full gold, a few days later, is ours, and so is the place of every single tree.
- The sun sets there about 21 degrees right of the middle of the view. Ours shines from 48 degrees right, so that it lights the woods from the side. The side is true, the angle is not.

## The code

Types, lint (0 errors), format and file sizes pass. The whole test set ran once on the final files: 16,114 passed, none failed. The site's build (`cf:build`) passes.
Tests and build ran with the stand-in keys of `ci.yml`.
In the order of days it stands between the sharp peak and the sea stacks: 15 days after the autumn brook, 25 after the red tundra, 33 after the island lake, two before the forest stream.
