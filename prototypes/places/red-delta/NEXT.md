# The red delta: waiting for the founder

The mouth of the Betsiboka in Madagascar from 4000 m, looking down 16 degrees. The rust-red river parts into arms like a tree between green
mangrove islands and spreads into a sea-green bay. In the evening the arms are gold far off and rose close by. Low clouds sail below the camera, by day
with their shadows. The arms, islands and shores are the real ones, from a satellite picture of March 18, 2024, a day when the red river met a clear
bay. The old view (720 m up, nearly level) hid the branching and was dropped. One full drawing of each light, 18 minutes each, 6 GB of memory.

**It misses only the blind test. The other checks pass.** Whether it is kept is the founder's decision.

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **97 and 97: missed** | **96 and 97: missed** |
| Moving after 8 s (at least 20%, 12%) | 21% | 13% |
| Behind the cards, laptop (day at least .055, evening at most .42) | .103 | .335 |
| Behind the cards, phone | .095 | .375 |

- Files: 3.61 MB in all (5.5), one visit 2.49 MB on a laptop (2.6), 1.05 on a phone (1.6).
- Phone 390 x 844 and wide 1920 x 900: looked at, the fork and the arms are whole in both.
- The blind scores are from before the clouds were mended (below). By the rule of one round it was not judged again, so they may be a little too harsh now.
- The judges got only numbered picture files. The sets held two real pictures of mangrove or marsh deltas by day, and rivers and lakes at sunset.

## What the four judges name

1. **The low clouds**: hard-edged, separate puffs that look pasted on. All four put this first. Mended after the test: softer torn edges, joined into
   banks, more air before them, warmer light in the evening.
2. **The river** by day is nearly one orange with brushed streaks, without a glint of sky. In the evening it is streaked sideways, the same in narrow and wide water.
3. **The islands** are smooth leaf shapes with clean edges: no mudbanks, shallows or fallen trees, and one kind of tree crown in an even speckle.

Points 2 and 3 need a new full drawing: mudbanks and shallows along every shore, ragged edges finer than the satellite's 10 m, streaks that
hug the banks and no curls across the river. That is about half a day of work and another 40 minutes of drawing. It was not done.

## Physics: three rounds, a fresh helper each, nothing glaring in any

Mended: twin clouds, clouds that crowded the horizon, trees standing in open water, flat dark clouds far off in the evening, gray flecks on
the evening sea, the wind that slid over the water as one sheet, the evening sky that was darker than the sea at the horizon. The last two mends (the
glow at the horizon, the red rim of the near cloud) and a small one to the evening's wind came after the third round and were looked at, not judged again.

What is left, all weak:

- By day some curls in the river lie across the current (60 sure, disturbs 30 of 100).
- A thin pale line along some banks in the evening (disturbs 12).
- The clouds high in the sky go a little faster than the low ones under them: the shared speed of `sky.ts`.
- The river's red, the bay's green and the green of the islands are deeper than the satellite saw them. The islands have more mangroves than on that day.
- The evening is one of June: only then does the sun set at 293 degrees there, a little left of the middle. The land is that of March.

## The code

On the final files the whole test set passes (16,084 passed, none failed, with the stand-in keys of `ci.yml`), and so do types, lint (0 errors), format,
file sizes and `cf:build`.
In the order of days it stands between the lavender rows and the dunes: 11 days after the rock islands, 15 before the jungle river.
One shared script grew: `sky.py --same`, for a picture with too little sky to find its angles in.
