# The lava coast: waiting for the founder

The shore of Kilauea near Kalapana, Hawaii, on its real shoreline (1 m laser survey). Thin ropes of lava run down black, layered cliffs into the
sea, and white steam rises where they meet it. By day under a blue sky; at dusk the steam and the water catch the lava's light under a violet
and rose sky. The steam is our own simulation (`scripts/dev/lava-coast-steam.py`), no film of anybody's. One full drawing of each light: 43 minutes
(evening) and 29 (day), 12 GB of memory.

**It misses the blind test. The other measured checks pass; the physics has weak faults left.** The founder decides whether it is kept.

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88), on an EARLIER steam and sea | **96 and 96: missed** | **93 and 93: missed** |
| Moving after 8 s (at least 20%, 12%) | 67% | 44% |
| Behind the cards, laptop (day at least .055, evening at most .42) | .066 | .282 |
| Behind the cards, phone | .068 | .179 |
| The glow in the steam: largest change in a quarter of a second | | 5% of its mean: it never flashes |

- Files: 3.22 MB in all (5.5), one visit 1.87 MB on a laptop (2.6), 1.26 on a phone (1.6).
- Looked at in 1440 x 900, phone 390 x 844 and wide 1920 x 900, and at the skyline enlarged after 200 seconds of clouds: no rim, no dots. (Phone, wide
  and skyline were looked at before the last steam and sea.)
- The judges had the repository's CLAUDE.md in front of them, which says that we draw our own places. Only one photograph of lava entering the sea was in reach
  (Pexels 417070, at night). The other photographs were lava on land, volcanic coasts and steam.

## What the four judges named, and what was mended after them

All four named the steam first: smooth, separate wisps that do not rise joined from the water. After them the steam was worked out anew: one fuller column with a thick foot
and fine billows. They also named lava strips that barely light the cliff (the rock beside the lava now glows in the evening) and a smooth sea with repeated dark dabs (its waves
now run). **By the rule of one round it was not judged again, so those scores do not belong to the present pictures.** One more round of judges would tell; no drawing is needed for it.

## Physics: two rounds, a fresh helper each

Mended after the first: the sea's waves stood still, the foam did not wash, the steam had hard edges. Mended after the second, and only looked at, not judged again: a slanted edge of the glow in
the water, a brown mirror of the steam by day, the loop's melting that showed as a double exposure.

What is left:

- Low puffs at the left creep about 2 m/s against the wind for some three seconds: an eddy at the foot of the wall.
- The right plume stays pressed to the wall and shows some grain of the rock.
- The film repeats after 14 seconds. For four of them one cloud melts into another, patch by patch.
- By day some orange lies on the water where white steam hides the lava.
- The clouds low over the horizon sail about as fast as the high ones; that is `sky.ts`, shared by all places.

## True to the place

- The view looks west south west (250 degrees); the evening's sun has set 5 degrees left of the middle, at 245, where it really sets there in December.
- The wall is drawn some metres higher than measured (about 20 to 30 m), as high as at Kamokuna, where lava did run in.
- Wind: a trade wind from the east south east, 4 m/s. Clouds, steam and swell all go away from us and to the right.

## The code

Types, lint (0 errors), format, file sizes and the site's build pass. All 283 tests of the places pass on the final files. The whole set ran once: 15,998 passed; five files needed the stand-in
keys of `ci.yml`: with them three pass and two skip themselves, for they want a local database.
In the order of days it stands between the river and the arctic bay: 13 days after the black sand, 22 after the lone volcano, 17 before the sea stacks.

## Worth keeping for the guide

- A survey from the air knows no wall: seen from the side a cliff gets four points and hangs like a curtain. Build it as its own surface along the measured shoreline.
- Where a survey ends over the sea, call it sea, and let the finest survey decide for the coarser ones, or phantom land stands in the water.
- Steam or smoke: a small simulation with a thick foot, stored without colours in a film (how much, how sunlit, how lit), coloured in `scene.ts`. One film serves day and evening.
- Waves that stand still: send pieces of the picture's own sea on their way, all at once and in two hand-overs. Different clocks for different spots twist it like marble.
- `noise(p / n)` in `scene.ts` repeats after n metres and its blobs are a twelfth of that: divide by hundreds, or it is finer than a dot and lies there as a slanted pattern.
- Nothing beside a full drawing of 12 GB: a simulation next to it got the first day drawing stopped after seven minutes.
- `place-look.mjs` now shows a place's film at the second asked for.
