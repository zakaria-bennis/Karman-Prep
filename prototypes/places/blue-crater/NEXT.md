# The turquoise crater lake: waiting for the founder's yes

The acid lake in the crater of Ijen, Java, seen west from the footpath on its eastern rim. Behind the low gap in the far wall stands the volcano Raung. By day white clouds sail
over it, steam rises from the sulphur on the left shore and drifts over the milky water, and mist lies in the valley behind. In the evening the sun has just gone
behind Raung, where it really does in January. Drawn once in each light, 20 minutes each, 12.5 GB of memory.

**It misses only the blind test. No other check found a clear fault.**

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **97 and 96: missed** | **96 and 93: missed** |
| Moving after 8 s (at least 20%, 12%) | 43% | 22% |
| Behind the cards, laptop (day at least .055, evening at most .42) | .204 | .310 |
| Behind the cards, phone | .354 | .334 |

- Files: 2.24 MB in all (5.5), one visit 1.77 MB on a laptop (2.6), 0.66 on a phone (1.6).
- Rock on a tripod over 8 s: still within .3 of 255; the right wall changes by 1, a cloud's shadow passing. Measured before the last mends, which touch no rock.
- Looked at by hand: 1440 x 900, phone 390 x 844, wide 1920 x 900, half a minute on a tripod, and moments up to 50 minutes on.
- The blind scores are from before the last mends in `scene.ts` (steam, ridges, the sky's colour in the lake). By the rule of one round it was not judged again.
- The judges' sets held real photographs of other crater lakes, none of Ijen. They had the repository's CLAUDE.md in front of them.

## What the four judges name

1. The walls look like a soft texture laid over a smooth shape: rounded, even folds at the left, sharp and blurred patches side by side.
2. The shore is a thin, even line, and the water is almost blank close by.
3. The steam lay on the lake as flat smudges, pink in the evening. **Mended since**: it has depth, climbs from the vent, throws a shade, and is gray.
4. The far hills had a pale outline. **Mended since.**

The first two need a new full drawing: a finer measured or scanned rock face for the left wall in place of our calculated gullies, and a shore of broken stones with
shallows. That is about a day's work and 40 minutes of drawing. It was not done.

## Physics: three rounds, a fresh helper each time

Mended: steam that lay flat and slid as one sheet, a pale line on the far ridge, a straight seam in the valley mist, an evening sky missing from the lake, steam that stopped at the shore.
The last round found nothing clear, by day or in the evening. After it the steam's edges and the heart of the sunset were made softer; that was looked at, not judged again.

What is left, all weak:

- The steam changes its shape slowly.
- The sunset's clouds sail, so its glow moves a little with them; a second glow stays where the sun set.
- The mirrored far shore has a slightly toothed edge in the evening.

## The code

The place stands in the order of days between the lavender rows and the dunes: 9 days after the pink lake, 10 before the lone volcano, 29 before the meadow tarn, 41 before the crater lake.
The site's build, types, lint (0 errors), format and file sizes pass. All 283 tests of the places pass on the final files. The whole set ran once, during the last mends:
15,998 passed; five files needed the stand-in payment key of `ci.yml` and pass with it (the build needs those keys too).

## To draw it again

`scripts/dev/blue-crater-scene.py` (its first lines say how), then `scripts/dev/blue-crater-plate.py`, `places/sky.py` for both lights, and `place-stills.mjs`.
The sky of the evening needs `--held`, new in `places/sky.py`.
