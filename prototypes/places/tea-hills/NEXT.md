# The tea hills: kept by the founder

The founder, December 25: "Keep the tea hills".

Munnar in Kerala, India, seen from a rise toward the south-east. The hills are the true ones (measured from space). Every tea bush stands
in a row that runs level round its hill. By day: early afternoon after rain, mist in the valleys. The dark picture is the hour of
sunrise, not of sunset, because the sun comes up on this side: gold on the left, blue on the right, one light for sky and mist, and lamps
lit in the pickers' houses.

Drawn once at full size (2560 x 1600, 192 samples; the day's first try was stopped after three minutes). What came after it was
packing, sky and code only.

## The checks, on the final files (December 26)

| Check | Day | Sunrise | Wanted |
| --- | --- | --- | --- |
| Beside real photographs of tea hills | done with the drafts | done with the drafts | |
| Blind test, two fresh judges: how sure it is a computer picture | **96, 96: missed** | **93, 95: missed** | 93, 88 or less |
| Physics, a fresh judge, 8 frames | nothing impossible; worst note 4 of 10 | nothing impossible; worst note 4 of 10 | |
| Moving after 8 s | 22% (sky 29, land 18) | 16% (sky 33, land 7) | 20%, 12% |
| Behind the cards, laptop | .092 | .260 | at least .055, at most .42 |
| Behind the cards, phone | .113 | .265 | the same |

- Phone 390 x 844 and wide 1920 x 900: looked at, both lights, whole and calm.
- Size: 3.65 MB in all (limit 5.5). One visit 2.48 MB on a laptop (2.6), 1.37 MB on a phone (1.6).
- Credits complete, every licence free. In the order of days it stands between the glow lagoon and Zion.
- Types, lint, format, file sizes: pass. The 267 tests of the places: pass.
- The whole test set: 1227 files pass, 5 stop because this machine has no payment key; with a placeholder key they pass too (2 of them
  skip without a local database). The build passes with the placeholder keys of the repository's own checks. The set ran just before the last
  small changes to the mist and the cloud shadows; the places tests ran after them.

**Blind test, every round:** first pictures 96, 96 by day and 96, 95 at sunrise; all four judges named streaks in the mist. After new mist 96, 96
and 93, 95. After the last small repairs 96, 96 and 93, 95. Each judge saw only six numbered picture files.

**What the physics judges still see:** thin level lines in the mist by day (4 of 10), a pale rim on the far ridge (3), far tree crowns whose
trunks are too thin to see (2); at sunrise lamps clearer than the houses they hang in (4), and tea that takes no warmth from the orange sky (3).

## If it should pass the blind test one day

Only a new full drawing could do it (about an hour here, both lights). It would need: tea bushes that grow together into one clipped,
flat-topped surface, in several sizes and shades, with real gaps, in place of separate tufts; houses with stains, yards, poles, washing and
paths; ruts and verges on the roads; more kinds of trees, with thicker trunks on the far ridges. The guide says not to redraw for this
check alone, so it was not done.

## To draw or pack it again

`tea-hills-scene.py` (day, night), then `tea-hills-retouch.py` (one tree out; only for these two drawings), `tea-hills-mask.py` (the mist),
`PLACE_MASK=... PLACE_DUSK=1 plate.py tea-hills day.exr night.exr 45 -6.5 25`, and after every packing both skies again:

- `sky.py tea-hills industrial_sunset_02_puresky night --fine --span 112 --glare 5 --way right`
- `sky.py tea-hills table_mountain_1_puresky day --way right`

The two drawings themselves (125 MB each) are not kept.
