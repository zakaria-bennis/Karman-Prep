# The lilac clay hills: waiting for the founder's yes

The Blue Mesa in the Petrified Forest, Arizona, from 60 m above the washes, looking north west over rows of banded hills. By day the sun comes from the
left, white clouds sail over and their shadows cross the hills. In the evening the last sun lights one side of every ridge under a peach and blue sky, and
the clay stays lilac. One full drawing of each light, 44 and 37 minutes, 6.3 GB of memory.

The land is the real one, measured at one metre. Rain was then let run over it in code (`scripts/dev/canyons_clay.py`): water gathers, joins and cuts, so the
runnels branch and differ as real ones do. The beds of colour are laid in code at the heights they cut through; they bend, and mud of one runs down over the next.
The photographs from the air that the old script used could not be fetched here (the network does not allow that server); the colour of the plain comes from a satellite.

**It passes every check, the blind test too. Whether it is kept is the founder's decision.**

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **85 and 90: passed** | **88 and 88: passed, just** |
| Moving after 8 s (at least 20%, 12%) | 42% | 36% |
| Behind the cards, laptop (day at least .055, evening at most .42) | .124 | .282 |
| Behind the cards, phone | .109 | .283 |
| Physics, three rounds, a fresh helper each | nothing glaring | nothing glaring |

- Files: 4.04 MB in all (5.5), one visit 2.52 MB on a laptop (2.6), 1.43 on a phone (1.6).
- Phone 390 x 844 and wide 1920 x 900: looked at, the hills are whole in both. On the wide screen little sky is left.
- The blind scores are from just before one small mend in `scene.ts` (cloud shadows fall mostly on sunlit ground, and none on the far plain). By the rule of one
  round it was not judged again. The physics was looked at again after it.
- The judges got only numbered picture files, but the repository's CLAUDE.md stands before every helper, and it says that we draw our own places. Each set held at least
  three real photographs of eroded clay hills, none of this place.

## What the four judges name

1. The bands look laid over the hills: soft edges, and the clay's texture hardly changes from one band to the next.
2. The clay close by is soft and lumpy, without distinct stones, cracks or plants that would give scale.
3. The shade is one even blue violet, and by day the sky is hazier than the sun on the land.

All of them say that the shapes of the hills look real. The first two need a new full drawing: a harder and a softer crust for each bed, bands that break up into
fragments, stones and dry bushes large enough to be seen. That is about two hours of work and 80 minutes of drawing. It was not done.

## Physics, what is left, all weak

- The finest grain of the sky stands still on the screen while the clouds pass: the shared camera.
- At the right the skyline is still rather straight and crisp.
- The dust is so thin that the helpers could not see it in still frames.

## Mended on the way

- The first evening was a yellow green sky over flat land. BACKGROUNDS found it unnatural, and the light was changed before the full drawing.
- The smooth round hill at the lower left was cut finer after the drawing (`scripts/dev/blue-mesa-hill.py`), and a cloud with a straight edge was frayed.

In the order of days it stands between the sea of clouds and the island lake: 10 days after the great canyon, 22 before the white sands.

## The code

On the final files the whole test set passes (16,114 passed, none failed, with the stand-in keys of `ci.yml`), and so do types, lint (0 errors), format, file sizes and `cf:build`.
