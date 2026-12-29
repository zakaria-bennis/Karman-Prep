# The red tundra: kept by the founder

The founder, December 25, on the red tundra, the misty jetty and the wheat field: "Keep three, mend delta".

The Wind River in the north of the Yukon, just below its meeting with the Little Wind, from 280 metres above it. Every arm of the river, every
gravel bar, every hill and wood stands where it truly stands (Copernicus heights, a Sentinel-2 picture of September 3, 2025). The full red of
autumn, the shrubs, the spruces and everything finer than ten metres is ours. By day clouds and their shadows sail over the plain; in the
evening the sky glows gold and rose and the river takes it up.

One full drawing of each light: 23 minutes for the day, 22 for the evening, 5.4 GB of memory. **It passes the blind test in both lights.**

## The checks

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **90 and 93** | **80 and 85** |
| Moving after 8 s (at least 20%, 12%) | 44% (sky 53, land 41) | 24% (sky 39, land 17) |
| Behind the cards, laptop (day at least .055, evening at most .42) | .063 | .393 |
| Behind the cards, phone | .057 | .397 |

- Files: 3.66 MB in all (5.5). One visit 2.20 MB on a laptop (2.6), 1.46 on a phone (1.6).
- Phone 390 x 844 and wide 1920 x 900: looked at in both lights, both fine.
- The blind scores are from just before the last mend of the river's ripples in `scene.ts`. After it fewer than 2 points in 1,000 of a still
  differ by more than 8 of 255. By the rule of one round it was not judged again.
- The judges had the repository's CLAUDE.md in front of them, which says that we draw our own places.

## What the four judges name

1. Where water meets gravel the edge is hard and equally jagged everywhere, with no wet margin.
2. The gravel is one even gray, without channels, sorted stones or driftwood.
3. The spruces are thin dark spikes too much alike, and the shrubs one even speckle.

A new full drawing (45 minutes) with wet dark banks, banks of different steepness, stones and driftwood, and more kinds of spruce would be
the way to mend these. It was not done.

## Physics: two rounds, a fresh helper each

Mended after the first: the current ran straight on through a bend (it now follows the true channel, worked out like a current through a wire), and
dark dots on the skyline. Mended after the second: pale patches in the water that faded within seconds. That last mend was looked at by the
maker over half a minute, not by a third helper.

The second helper also said that cloud shadows skip the gravel. They do not: measured over twenty minutes, a gravel bar goes from 126 to 84 of
255 when a shadow passes. None crossed it in those 30 seconds.

What is left, all weak: the tongues of the current melt into the next ones every 22 seconds; a few single gravel dots lie in the water beside the
small islet; big shadows reach the nearest land only now and then.

## What is not quite true

- We look to the north-north-west (338 degrees). In early September the sun sets there at about 282 degrees, 56 to the left of the middle and out
  of the picture. The glow stands 26 degrees left of the middle. The sun passes there nearly two hours later, some ten degrees below the
  horizon, when a real sky would be darker and less gold. The side is true, the strength is not.
- The evening's sky is turned round, left for right, so that its glow stands on that side.

## Why the first version was held back

The old scene (`claude/place-clouds`, three saves on December 24) gives no reason; only its last one says "tundra held back". It showed the
Canning River in Alaska, not the Yukon, from 850 metres up, where the shrubs are only specks. Nothing of it is used here except the idea.

## The code

Types, lint, format and file sizes pass. The 283 tests of the places pass. The whole set ran once on the final files: 16,084 passed, none failed.
The site's build (`cf:build`) passes, with the stand-in keys of `ci.yml`.
In the order of days it stands between the granite dome and the desert in bloom of Sonora: 7 days before the river, 10 after the jungle
river, 19 after the golden steppe.
