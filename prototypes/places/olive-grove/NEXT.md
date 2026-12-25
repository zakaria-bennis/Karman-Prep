# The olive plain: what is left to do

**The first try of the day failed the blind test: 97 and 96 sure it is a computer picture; 93 is the limit** (December 24). The sunrise
was never drawn at full size; `night.jpg` beside this page is its small draft, and `public/places/olive-grove/night*.webp` are still the OLD
rejected picture over other trees. So the second try mends the land first, in small drafts, and then draws day AND sunrise anew from the
one script. If it does not reach 93 and 88 either, propose to drop the place. (The older day, with thinner trees over
thicker trunks, had 93 and 93 from other judges; what those had been shown is not known.)

## Mend first (`scripts/dev/olive-grove-scene.py`), in the order the two judges named it

1. **The crowns are evenly speckled, like sponge.** Every leaf is strewn on its own round a twig's end (`root = at + way * ... + r.normal`), so
   there are no sprays, no gaps and no dark hollows. Work per shoot instead: about 40 leaves along one bent line of 0.25 to 0.45 m, all of them
   with one droop and one tone; leave a fifth of the shoots out; let one in fifteen stand 0.5 m out of the outline. Leaves deep inside darker.
2. **A few trees repeated.** Seven shapes for the whole plain. At least twelve, some of them old and hollow, some cut back hard, one or two dead;
   and a tone of its own for every tree (`ShaderNodeObjectInfo`, Random, in `olives.silver()`): now all leaves share one gray-green.
3. **A plain with nobody in it.** In the middle distance: a few white farmhouses, a pale track with a bend, a line of poles, carobs and almonds
   darker and taller among the olives, gaps where a tree is gone. On the coast a pale line of houses.
4. **The earth is one smooth red with stones and green strewn evenly.** Plough lines that can be seen near the camera, wheel tracks between
   two rows, cut branches in heaps, leaves under the crowns; stones in drifts; the green in tufts, not as a wash.
5. **The sea is ruled in straight level bands**, and meets the land in one straight line. Softer lanes (roughness 0.16 to 0.42 is too much
   apart), a shore that comes and goes, more haze on it.
   Specks of field and earth still lie in it just off the coast (seen in the frames): sink every bit of land beyond the shore, not only
   what is lower than 1.2 m, in `land()`.
6. The walls: they can be seen through, and some stones rest on nothing. Stack them. Stones of more sizes, earth and weeds grown into their foot. The sun on the crowns is weaker than their shadows say: light 9 to 12.

What convinced them: the clouds (one judge), the wall from a distance (the other). Keep the camera, the skies and the sunrise's light.

## What the first try measured (day only, December 24, on the files in this commit)

| Check | Result |
| --- | --- |
| Two blind judges, day | 97 and 96, at most 93 allowed: **failed**. Both had seen the project's name for the place |
| Physics, eight frames over 8 s | wind, clouds, shadows and light agree; two faults in the drawing: specks in the sea, holes in the wall |
| Motion after 8 s | 28% (sky 39, land 23), at least 20 wanted: passes |
| Behind the cards, darkest twentieth | 0.087 laptop, 0.074 phone, at least 0.055 wanted: passes |
| Size | 3.04 MB in all; a visit about 2.25 MB on a laptop, 1.2 MB on a phone, with the OLD evening picture: to be weighed again |
| Sunrise | not drawn at full size, so nothing checked |

## Draw it (first `day` with `kloppenheim_06_puresky`, then `night`)

Python 3.13 with `bpy 5.3.1`, `numpy 2.5.5`, `scipy 1.18.1`, `OpenEXR 3.5.5`, `pillow 13.0.0`, `opencv-python-headless 5.1`
(the versions the day was drawn with; keep numpy the same, its random numbers place the trees). The sunrise took 7 GB of memory as a draft; 20 GB of disk.

```bash
export PLACE_ASSETS=/tmp/place-assets
python scripts/dev/places/assets.py 2k bark_willow_02 red_laterite_soil_stones namaqualand_stones_01 namaqualand_boulders_01 grass_medium_02 grass_bermuda_01
python scripts/dev/places/assets.py 16k industrial_sunset_puresky kloppenheim_06_puresky
python scripts/dev/woods-survey.py          # the measured land, survey/ostuni.npz
python scripts/dev/olive-grove-scene.py day /tmp/draft.exr 960 600 40         # drafts first, day and night
python scripts/dev/olive-grove-scene.py day /tmp/day.exr 2560 1600 192        # then both pictures
python scripts/dev/olive-grove-scene.py night /tmp/night.exr 2560 1600 192
```

Day and sunrise must come from the very same script: trees, walls and stones hang on fixed random numbers. The full day took 14 GB of
memory and 25 minutes here (`m.photographed` in place of `kit.sky` would spare it the 16k sky).

## Pack it

`plate.py` takes one light at a time: "-" keeps the other as it is. The mask says what the wind may move.

```bash
python scripts/dev/woods-leaves.py /tmp/day.exr /tmp/mask.png 900
export PLACE_DUSK=1 PLACE_QUALITY="94 90" PLACE_MASK=/tmp/mask.png
python scripts/dev/places/plate.py olive-grove /tmp/day.exr /tmp/night.exr 26.0 -5.5 27.0 1.3 0.85
python scripts/dev/places/sky.py olive-grove kloppenheim_06_puresky day
python scripts/dev/places/sky.py olive-grove industrial_sunset_puresky night --fine --span 112 --glare 5
node scripts/dev/place-stills.mjs olive-grove
```

If the land looks too dark, raise the last number of `plate.py` (0.85) toward 1.1 first; that needs no new drawing.

Room left: a laptop loads the day, the evening, the distances, the skies and one still together, 1.85 MB without the evening picture. So
`night.webp` may weigh about 700 KB before a visit passes 2.6 MB; lower the second number of `PLACE_QUALITY` if it is more.

## What the light is

- Sky: Industrial Sunset (Pure Sky), turned with `face=0.475`, so that its own bright spot (0.601 of its width) stands 46 degrees to the
  right, just outside the picture. The lamp stands there too: 7.5 degrees high, strength 15. Every crown has a lit side.
- The sea is left out of the lamp's light, or it becomes one white block. Its bed lies well below it (`land()`), or the measured
  land pokes through and weaves a net.
- Haze thin and low (20 km, 160 m): thicker, it was a flat brown band over the horizon.

## Then every check of the guide, for both lights, on the final files

1. Beside real photographs, at full size. Look at the sea (does it look flat?) and at the land (too dark?).
2. Two blind judges, day and sunrise. **Start them where they cannot see this project:** a helper is shown the branch, the changed files and the
   last commits, so both judges of December 24 had read "olive plain" before they looked. For the sunrise each with its own five photographs,
   two of them olive groves in low sun (Pexels 36713207 and 38928225; also 16677272, 25283822, 18992303, 8402141). At most 88, both; by day at most 93.
3. Physics: eight frames over eight seconds, "what here could not happen?".
4. Motion after 8 seconds: at least 12%, two things moving (clouds, leaves that turn silver).
5. Brightest twentieth behind the cards at most 0.42; phone 390 x 844, wide 1920 x 900; 5.5 MB in all, 2.6 for one visit, 1.6 on a phone.
6. `scene.ts` serves both lights: if it changes, the checks of both are repeated.
