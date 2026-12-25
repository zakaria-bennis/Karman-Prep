# Backgrounds: handover to the cloud session

Written December 24, 2026, late evening, by the session BACKGROUNDS on the founder's Mac, for a session that has only this
repository. The founder decided that the whole process moves to the cloud: one full picture takes most of the Mac's memory and
holds up all the others. BACKGROUNDS stops after this page.

Read in this order: this page; `prototypes/places/GUIDE.md` (how a place is made and checked); `PLACES-PHOTO-PASS-2026-12-23.md` (light, camera, blind test, credits);
`PLACES-NEXT-2026-12-24.md` (diversity, Physics, the list of places); `PLACES-BRIEF-2026-12-23.md` only for how a place is built.
Where they differ from this page about where things stand, this page is newer.

## Where we are

- Goal 120 places. **55 are joined** on `claude/sleepy-knuth-s5t3cm` (pull request 707, not merged). Nothing of it is on the live site.
- **No place is waiting to be drawn that is sure to pass.** Tonight one new place was finished, one failed, one was planned anew.
- `python scripts/dev/places/begun.py` prints every place begun and not joined, with its branch and how far it is (61 on December 24).

| Tonight's work | Branch | State |
| --- | --- | --- |
| Tulip fields | newest on `claude/places-cloud-handover-l2kohh`; before it `claude/backgrounds-ffcb09`, pull request 734 | **not joined.** See below |
| Olive plain | `claude/olive-plain-finish-ea95b1` | new day **failed**: 97 and 96. Sunrise not drawn at full size. What to mend, every command and version: `prototypes/places/olive-grove/NEXT.md` on that branch |
| Rice terraces | `claude/place-rice-terraces` | planned anew in code. **Never run, never drawn.** See below |
| The founder's live page | `claude/places-board-live`, pull request 735 | shows what the Mac's folder holds; the cloud session has made one that can be published |
| This page | `claude/places-cloud-handover` | one commit on top of the cloud session's `claude/places-cloud-handover-l2kohh` |

Pull request 730 (tulip fields, by the session "Claude Duet") is replaced by 734. Its evening failed: 93 and 93.

## Tulip fields: every check, and what is left

On the version of pull request 734 (commit 7cfca3199), all on its final files:

| Check | Result |
| --- | --- |
| Blind, day | 93 and 93: passes. Beside it, on the last evening file: 86 and 88: passes |
| Physics | day: nothing impossible. Evening: one finding, sliding earth in a furrow, measured and not confirmed |
| Motion after 8 s | 58% by day, 58% in the evening |
| Behind the cards | day .327 laptop, .391 phone; evening .145 and .130 |
| Size | 2.45 MB a visit on a laptop, 1.47 MB on a phone, 5 MB in all |
| Code | lint, format, sizes, build pass. Tests: all pass; four ran into the time limit on a busy Mac and passed when run again. Types: passed in the round before the last picture change, the repeat had not run when this was written |

The cloud session has since changed `scene.ts` (no gust brightens bare earth) and taken new stills. That is the version to join, so BACKGROUNDS
did not join the older one. Left to do: repeat on the new version what looks at `scene.ts` (physics, motion, behind the cards, a blind look at
the new stills, types and the places tests). If all pass, join it to `claude/sleepy-knuth-s5t3cm` and close the pull requests 730 and 734.

## The founder's words tonight

1. "Well, obviously, I want to see this, and I want you to use the side panel here to actually show me live updates on which pictures
   (like mini gifts or videos, whatever you may call it) we have that we've made, and how many we're working on, and just so on. Just a
   good way for me to actually understand where we're at."
2. "Also, just like the real backgrounds session of my other account, this one needs to be done in nested sessions as well for
   context degradation reasons."
3. Asked whether the rice terraces session may start, with the tulips' approval also open: "If they pass the really strict tests that we
   have, then yes, you can. Need to pass the same quality control that we were having for the last session in my other account."
4. Asked whether to go on with this handover and the tulips' last checks: "Go on"
5. "Good job. When we can safely transfer everything over to Cloud, I'd like you to just stop. Let me know that everything is safely moved
   to Cloud, and Cloud can take over this entire process."

So: **one nested session or helper per place, and every check on the final files.** The third answer was taken to mean that the
tulips join once every check has passed. It says nothing of merging to `main` or of deploying: both need a yes of their own.

What waits for the founder: how many places are realistic by December 31 (see "What it costs"). They are not technical: short plain
sentences, one question at a time, full-size pictures.

## What it costs, measured on the Mac on December 24

| Step | Time | Memory |
| --- | --- | --- |
| Draft, 960 x 600, 40 samples | 40 s to 3 min | 32 to 53% of the Mac for the olive plain |
| Full picture, 2560 x 1600, 192 samples: tulips | 18 to 20 min each | 26% of memory was left free |
| Olive plain, first sunrise, with thinner trees | 6.5 min | |
| Olive plain, full day, with fuller trees | about 25 min | 14 GB, 78% of the Mac |

A place is two full pictures, but most of the time goes into drafts, looking and judging. The tulips, begun from a finished scene, took
one evening. A place begun from nothing has not been timed. So **give the founder no number for December 31 yet**: time the
first one done in the cloud, from first draft to last check, and tell them then.

## The nine families

A joined place's scores stand in `prototypes/places-board.json`. The big drawings (`.exr`) of the old cloud sessions were never in the
repository: a place can be packed again only after it is drawn again. "Finished pictures" below means they are full size and
in the repository, but no scores were found for them unless given: judge them before you mend anything.

| Family, branch | Finished pictures, not joined | Script and `scene.ts`, no pictures | Script only |
| --- | --- | --- | --- |
| Canyons, `claude/place-river` | none | blue-mesa (not drawn since its new dusk), stone-needles, stone-pillars | none |
| Lakes, `claude/place-lake` | none | none | dawn-jetty and blue-crater (the two worked on last), beaver-pond, cypress-swamp, larch-lake, lily-lake, lotus-lake, mangrove-creek, papyrus-marsh |
| Heights, `claude/place-clouds` | none | none | lava-coast and red-delta (the two worked on last), red-tundra (held back), braided-river, aspen-peaks |
| Coasts, `claude/place-coast` | black-sand | none | folded-cliffs (**dropped** after its blind test) |
| Deserts, `claude/places-deserts` | poppies, palm-oasis, salt-flat (about 87 by day, 90 by night: over the evening's bar) | dragon-trees and acid-plain (new drafts to follow), chalk-desert, ghost-gums, saguaro-bloom, hot-spring | none |
| Open land, `claude/places-meadows` | rice-terraces, old version: **failed**, 97 and 97 | wheat-waves, tea-hills, lily-delta | none |
| Winter, `claude/places-winter` | blossom-volcano | snow-village, ice-cave, black-sand-ice, birch-frost | clear-ice (a good draft) |
| Small waters, `claude/places-streams` | lily-bridge (second try) | stone-terraces (**failed** 96, 93 / 96, 96, mended since, not judged again), jungle-fall, fern-stream, moss-garden, rain-pond; marigold-creek (**dropped**: 97, 96 / 95, 93) | none |
| Woods, `claude/place-forest` | fern-gully and moss-wood, only 1920 wide, "not needed for now"; olive plain, old version | snow-pines ("not needed for now") | misty-palms (**failed** 96, 96 / 88, 93, mended since), golden-birches, jacarandas, bamboo-grove, banyan-roots, orchard, wisteria-walk, maple-rainforest, forest-floor |

- Dropped for good: folded cliffs, turquoise steps, cloud forest, marigold creek.
- `slot-canyon`, `boulder-creek` and `green-headland` have old pictures and stand in no list of days. Why was not written down.
- Places of `PLACES-NEXT-2026-12-24.md` that are in neither list are not begun.
- A script inherited from another family (snow-pines, fern-gully and moss-wood are on every branch) counts only in Woods.

**Newer work on places that are joined already, never looked at since.** The branch has a later version than the shared one:
great-canyon (a new spot near Hopi Point; its full drawing was running when the session ended and is lost), winter-valley (third pictures,
then a changed scene), red-buttes and red-arches (new ground, not drawn), sunflower-field and lavender-rows (seen from higher up, drafts),
crater-lake, island-lake, lake, meadow-tarn, blue-ridges, coral-atoll, granite-dome, lone-volcano, sharp-peak, dunes, white-sands,
flower-meadow, autumn-wood (packed again with finer dark tones). Judge both versions side by side before you replace anything.

**Next, in this order.** 1. Rice terraces and olive plain, from their branches. 2. The blind test for what has finished pictures
already: poppies, palm-oasis, lily-bridge, blossom-volcano, black-sand. It needs no drawing, so it is the cheapest way to more places.
3. Then "Far and open first" in `PLACES-NEXT-2026-12-24.md`: wide views over measured land, nothing near the camera but ground.

## Rice terraces: what is known

The old version failed for four reasons, named by both judges: banks like thin contour lines on a map, water that follows the slope,
a few trees repeated with nothing under them, huts like plain boxes. A first new draft (a spur seen from 9 m) was drawn once and was
bad too: far too dark, brown pools, the same bright moss on every wall, round islands like drums, no mist. The plan on
`claude/place-rice-terraces` answers both. It is worked out on paper and has never been seen:

- **Brown water:** a pool seen 10 degrees below level mirrors the sky 10 degrees above it, and the far hill filled that part. Now the eye
  stands at 46 m, pitch -10.5, and the far ridges should stay under about 3 degrees.
- **Thin lines:** looking down a falling slope hides the walls. The land has to rise away from us, so that the walls face the camera.
  Models to look at: Pexels 14828733 for the shape, 38504875 for water and earth.
- **Drums:** steps that close on themselves. `tidy()` takes out every one under 45 square metres.
- The height of the ridges (`LIFT`) and their bearing (35) are guesses. Look at them first.
- Skies: evening `citrus_orchard_road_puresky` (coral over teal, used by no joined place). Day `farm_field_puresky` is rather gray for the
  founder's wish for colour; `kloppenheim_03_puresky` is bluer, but two places have it.
- First steps: `PLACE_CELL=0.3 python scripts/dev/meadows-paddies.py look /tmp/look.jpg` shows the bare land without Blender. After the full
  picture, `meadows-paddies.py water` makes the mask that the ripples need. The place stands in the lists already, so the places tests
  fail until its pictures are there.
- If this plan fails as well, two tries are used up: propose to drop the place.

## What the guide does not say yet

How a place is made and checked stands in `prototypes/places/GUIDE.md`. Tonight's lessons that are not in it:

- **A measured land pokes through a flat sea** and weaves a net of specks. Sink every bit of it beyond the shore.
- **Leaves strewn one by one look like sponge.** Work by the shoot: forty leaves along one bent line, gaps between shoots, dark hollows.
- **When a judge says that earth slides**, measure the bare earth apart from the flowers. Tonight's judge measured a box that held both: the
  earth moved by at most 0.2 of a dot, the flowers by 0.9.
- **A helper is shown the branch, the changed files and the last commits**, so it knows what the picture is. Start it where it cannot
  see the project if you can, and write down what it had seen. Both olive judges and all tulip judges had seen the name.
- Packing one light at a time ("-" keeps the other) is in the `plate.py` of the olive plain's branch only.
- A test that runs into its time limit while the machine is busy is often only slow: run that file again by itself, and say that you did.
- Install the packages of the branch's own lock file before a push, or the type check fails on files that have nothing to do with you.

Three small tools beside the guide's: `scripts/dev/places/begun.py` (which places are begun, and how far), `scripts/dev/places/skylook.py` (where a
photographed sky is bright), `scripts/dev/place-refs.mjs` (real photographs from Wikimedia Commons with one sheet of them; Commons was too
busy to answer tonight, so it has not been seen to work).

## Not in the repository

- The tulips' two full drawings (`.exr`, too large for the repository) lie on the Mac only; the scans were deleted there and are free to fetch again. The tulips' pictures and script are complete here.
- The first new draft of the terraces (the spur) is replaced by the plan above and was left out.
- The real photographs used for comparing are other people's: only their numbers are given.
