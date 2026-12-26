# The dragon trees: drawn, checked, waiting for the founder

The plateau of Firmihin on Socotra after rain, the Dirhur canyon behind it. By day white clouds sail over it and their shadows cross the land; in
the evening the sky is rose and gold where the sun went behind the mountain, and the trunks catch the last of it. Eighteen sorts of dragon trees are grown in code
(`scripts/dev/deserts-dragon.py`): old, young, leaning, split, half bald and dead ones. One full drawing of each light, 34 minutes each, 12 GB of memory.

**It misses only the blind test. Everything else passes.** The founder decides whether it is kept.

## The checks, on the final files unless it says otherwise

| Check | Day | Evening |
| --- | --- | --- |
| Blind test, one round, two judges a light (limits 93 and 88) | **96 and 96: missed** | **93 and 96: missed** |
| Moving after 8 s (at least 20%, 12%) | 44% | 30% |
| Behind the cards, laptop (day at least .055, evening at most .42) | .067 | .395 |
| Behind the cards, phone | .057 | .391 |
| Bare soil in eight frames, camera on a tripod | still, within .04 of 255 | still, within .02 |

- Files: 3.83 MB in all (5.5), one visit 2.47 MB on a laptop (2.6), 1.23 on a phone (1.6).
- The blind scores are from just before the last mends in `scene.ts` (the evening's glow on the right, the far shade, the pale line). By the rule of one round it was not judged again.
- The judges had the repository's CLAUDE.md in front of them, which says that we draw our own places. The sets held real photographs of the same trees.

## What the four judges name

1. The trees look like a few models: one neat dome, too few and too thin limbs under it. Real ones have a dense fan of limbs.
2. The trunks are smooth and lumpy like clay, without scars or peeling bark.
3. Grass and stones are spread too evenly; the stony ground lies in patches with soft edges.
4. By day the clouds are soft. The evening's sky is taken for a photograph.

The first three need a new full drawing: twice the limbs under each crown, scanned bark on the nearest trunks, real rock ledges and litter at their feet.
That is about a day's work and another 70 minutes of drawing. It was not done.

## Physics: two rounds, a fresh helper each

Mended after the first: the evening glowed at the left while the land was lit from the right; two dark blue patches with corners far off; the stiff
trees moved more than the grass. Mended after the second: a pale line along a near ridge. After that last mend it was looked at enlarged, not judged again.

What is left, all weak:

- In the evening the lit edge on the big left trunk is a little crisp, and no tree throws a shadow.
- The shadows by day are soft and blue, but still ovals.
- The finest grain of the sky stands still while the clouds pass (one of 255).
- The view looks north west, and the sun sets at its right edge. On Socotra it sets farther left.

## The code

The site's build, types, lint (0 errors), format and file sizes pass. All 267 tests of the places pass on the final files. The whole set ran once, before the
last mends: 15,978 passed; five files needed the stand-in payment key of `ci.yml` and pass with it.
In the order of days it stands between the white beach and the granite dome, 13 days after the baobabs and 20 before the savanna.
