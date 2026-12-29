# The olive plain: kept by the founder

**The day passes the blind test, the sunrise misses it by one judge.** After two full tries the proposal was to drop it. The founder, December 25:
"It's okay. It doesn't have to pass the blind check." So the place stays as it is. Every other check passes. Both pictures come from one script.

## Blind tests (fresh judges, five real photographs in each set, at least two of them olive groves)

| Try | Day (at most 93) | Sunrise (at most 88) |
| --- | --- | --- |
| 1, seen from 26 m up, one kind of field | 97, 96: failed | never drawn at full size |
| 2, seen from 64 m up, new land | **91, 93: passes** | 93, 88: failed |
| 2, sunrise packed with haze over land and sea | the same picture | 93, 93: failed, the sea became a blank band |
| 2, sunrise as it is now: sun in patches, a real sea | the same picture | **88, 93: failed by one judge** |

The judges of the second try saw neither notes nor history, only the project's folder name.

## The other checks, on the files in this folder's commit

| Check | Day | Sunrise |
| --- | --- | --- |
| Motion after 8 s (20% and 12% wanted) | 34% | 46% |
| Behind the cards (day's dark at least 0.055, evening's bright at most 0.42) | 0.095, phone 0.083 | 0.388, phone 0.356 |
| Physics, eight frames over 8 s | nothing a viewer would notice | nothing that must be fixed |
| Size | 3.72 MB in all; one visit 2.22 MB on a laptop, 1.48 on a phone | |

## What a third drawing would mend, if it is ever wanted

All eight judges of the second try, bar two who named the sea first, put the same thing first. No packing can change it:

1. **The trees look like the same few round crowns.** There are 13 shapes. Wanted: 30 or more, with see-through crowns, lopsided and
   hard-pruned ones, whole fields of another age, some almonds, figs and dead wood, and less even spacing.
2. **The furrows in the red fields are too regular** and the ground too clean: break them, turn some fields across, add tyre tracks, weeds, prunings.
3. **The farmhouses are plain boxes:** yards, sheds, a wall, a tree against the house.

## Draw and pack it

```bash
C=scripts/dev/places/cloud.sh; O=/tmp/places/out
$C setup
$C assets 2k bark_willow_02 red_laterite_soil_stones namaqualand_stones_01 namaqualand_boulders_01 grass_medium_02 grass_bermuda_01
$C assets 16k industrial_sunset_puresky kloppenheim_06_puresky
$C py scripts/dev/woods-survey.py
$C draw day day scripts/dev/olive-grove-scene.py 2560 1600 192        # 26 minutes, 6 GB of memory
$C draw night night scripts/dev/olive-grove-scene.py 2560 1600 192    # 28 minutes
$C py scripts/dev/woods-leaves.py $O/day.exr /tmp/mask.png 1200
export PLACE_DUSK=1 PLACE_MASK=/tmp/mask.png
PLACE_QUALITY="90 88" $C py scripts/dev/places/plate.py olive-grove $O/day.exr $O/night.exr 64.0 -5.5 27.0 1.3 1.2
$C py scripts/dev/places/sky.py olive-grove kloppenheim_06_puresky day
$C py scripts/dev/places/sky.py olive-grove industrial_sunset_puresky night --fine --span 112 --glare 5
node scripts/dev/place-stills.mjs olive-grove
```

Day and sunrise must come from the very same script: trees, walls and stones hang on fixed random numbers. The eye is 208.6 m above the sea
(`scene.ts` uses it).
