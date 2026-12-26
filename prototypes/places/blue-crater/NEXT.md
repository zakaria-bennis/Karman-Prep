# The turquoise crater lake: kept by the founder

The founder, December 25, on the red river delta and the turquoise crater lake, both mended first: "Keep both".

The acid lake in the crater of Ijen, Java, seen west from the footpath on its eastern rim. Behind the low gap in the far wall stands the volcano Raung. By day white clouds sail
over it, steam rises from the sulphur on the left shore and drifts over the milky water, and mist lies in the valley behind. In the evening the sun has just gone
behind Raung, where it really does in January: gold clouds, rose low down, clear blue above, and the lake keeps its turquoise. Drawn once in each light, 20 minutes each, 12.5 GB of memory.

## The evening, mended on December 26

The founder saw the first evening and said: "Mend the evening first". The day is untouched: its picture is the same file, byte for byte. No new drawing.

- **The lake** has a deep turquoise of its own after sunset, lightest at the far end and under the glow, and the sky that sails over it is mirrored in it live.
- **The sky** is another photograph (Dikhololo Sunset): the straight cloud bank, the yellow-green patch and the hard pink are gone. Its glow stays over Raung while its clouds sail.
- **The rock** gets warm light on every face that looks toward the glow, worked out from its true shape, and cooler shade elsewhere.

**It misses only the blind test. No other check found a clear fault.**

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **97 and 96: missed** | **96 and 96: missed** (the first evening: 96 and 93) |
| Moving after 8 s (at least 20%, 12%) | 43% | 26% |
| Behind the cards, laptop (day at least .055, evening at most .42) | .204 | .400 |
| Behind the cards, phone | .354 | .371 |

- Files: 2.16 MB in all (5.5), one visit 1.71 MB on a laptop (2.6), 0.64 on a phone (1.6).
- Rock on a tripod over 8 s: still within .3 of 255; the right wall changes by 1, a cloud's shadow passing. Measured on the first evening; nothing since moves rock.
- Looked at by hand: 1440 x 900, phone 390 x 844, wide 1920 x 900, half a minute on a tripod, and moments up to 50 minutes on (the new evening: up to 25).
- The day's blind scores are from before the last small mends to its steam and far ridges. The evening's are of the final picture. By the rule of one round neither is judged again.
- The judges' sets held real photographs of other crater lakes, none of Ijen. They had the repository's CLAUDE.md in front of them.

## What the judges name, day and evening alike

1. The walls look like a soft texture laid over a smooth shape: rounded, even folds at the left, sharp and blurred patches side by side.
2. The shore is a thin, even line, and the water is almost blank close by.
3. The steam lay on the lake as flat smudges. **Mended since**, though the evening's judges still call it soft smudges on the banks.
4. The far hills had a pale outline. **Mended by day.** In the evening the volcano reads as a flat, separate shape.

The first two need a new full drawing: a finer measured or scanned rock face for the left wall in place of our calculated gullies, and a shore of broken stones with
shallows. That is about a day's work and 40 minutes of drawing. It was not done.

## Physics: three rounds, then one for the new evening, a fresh helper each time

Mended: steam that lay flat and slid as one sheet, a pale line on the far ridge, a straight seam in the valley mist, an evening sky missing from the lake, steam that stopped at the shore.
The last round found nothing clear, by day or in the evening. After it the steam's edges and the heart of the sunset were made softer; that was looked at, not judged again.

The new evening had one clear fault: the right slope glowed like a lamp. It was dimmed, its mirror in the lake made faintly warm and the steam grayer. That was looked at, not judged again.

What is left, all weak:

- The steam changes its shape slowly, and it leaves no single vent.
- The finest ripples change in place more than they travel.
- Some folds at the lower left have thin warm edges in the evening.

## The code

The place stands in the order of days between the lavender rows and the dunes: 9 days after the pink lake, 10 before the lone volcano, 29 before the meadow tarn, 41 before the crater lake.
The site's build, types, lint (0 errors), format and file sizes pass. All 283 tests of the places pass on the final files. The whole set ran once, on the first evening:
15,998 passed; five files needed the stand-in payment key of `ci.yml` and pass with it (the build needs those keys too). After the new evening the places' tests, types, lint, format and
sizes were run again; the whole set and the build were not.

## To draw it again

`scripts/dev/blue-crater-scene.py` (its first lines say how), then `blue-crater-sky.py` for the evening's sky, `blue-crater-plate.py`, `places/sky.py` for both lights, and `place-stills.mjs`.
A new drawing should light the evening with the new sky from the start.
