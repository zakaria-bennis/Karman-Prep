# To 120 places

The founder, 2026-12-24, 12:28 UTC: "keep going until you have a total of 120 images. I want you to pay attention to water and
make sure that physics are good on water, and just wind and snow and whatnot. ... make sure that the images are diverse and
show the beauty of the entire world, and many different landscapes, biomes, environments, and whatnot, with many different
color tones and differences between them. Just diversity is king here." That is four months of one place a day, each with
its day and its night. There are 45 days in the portal now, so **75 more**. After 120 we go on; launch has what is there.

## How to work

1. First the last old pictures: `cenote`, `fjord`, `coast`, `green-hills`.
2. Then take turns: **one new scene from your list, in its order, then one second pass** on your place with the highest number
   on the founder's page. The bar has not moved: a place is finished only when two different helpers take it for a photograph,
   by day and by night (`PLACES-PHOTO-PASS-2026-12-23.md`).
3. **One full render at a time.** Finish, test, hand over, and only then the next draft. A new scene starts as two or three
   small drafts from different spots: take the one you would stop scrolling for.
4. It joins at 93 by day and 88 by night or better (two real photographs of the same subject in each set), with nothing
   wrong at a glance and nothing wrong in "Physics" below. Send two lines when it is there. Someone else joins it.
5. Two tries that do not get there: drop it and take the next. The list is longer than 75 for that.

## Far and open first

What the judges took for a photograph, or nearly, after 52 places (December 24): the great canyon by day (22), the rock
islands in the evening (38), the dunes, the red buttes, the golden steppe, the glacier lagoon, the snowfield, the open sea, the
highlands, the lavender. What they never believed (93 to 96): the white beach, the waterfall, the brooks, the reed pond, the
redwoods. The first are **wide views over measured land, or real film; nothing near the camera but ground.** The others have
leaves, trunks or grass close by, and every leaf is judged. The cloud forest was dropped for it after three full renders
(96 to 98): a single large plant standing free against fog is looked at leaf by leaf, and neither soft light nor packing helps.

So, until January 2, each session takes these from its list first, in this order, seen from far enough that no plant is
taller than a twentieth of the picture:

| Session | First |
| --- | --- |
| Canyons | blue-mesa, chalk-arch, stone-cones |
| Lakes | blue-crater, dawn-jetty (mist, no reeds in front), larch-lake from above |
| Heights | lava-coast, red-delta, braided-river, red-tundra |
| Coasts | folded-cliffs, black-beach with filmed surf, lighthouse |
| Deserts | acid-plain, chalk-desert, salt-flat, ghost-gums from far |
| Open land | tulip-fields, wheat-waves, vineyards from the other bank, tea-hills |
| Winter | snow-village from the hillside, clear-ice, black-sand-ice with filmed surf |
| Small waters | stone-terraces from below the hill, stepping-stones with filmed water |
| Woods | misty-palms over open green hills, olive-grove from a rise |

What is rendering now is finished first. In a second pass the same holds: before mending a near plant, ask whether the picture
is better without it. The woods and gardens on the lists stay; they come after, because diversity needs them.

## Diversity is king

- **Every scene is another part of the world, another biome and another colour than your last one.** The list says all
  three. If your picture drifts toward a neighbour's colour, change the season or the hour.
- **No scene with mountains or red rock as its subject.** We have eighteen and ten. A low hill or a far ridge is fine.
- Vary the hour too: noon, mist at dawn, rain just gone, storm light, last sun, dusk with one lit window, full moon. Not
  everything at golden hour, not every night the same blue.
- **The dark picture has a colour of its own.** Of the 45 nights we have, 25 are the same moonlit navy sky. So from here on
  at most one night in four is blue under a moon. The others, whichever the place really knows: the last ember of a sunset,
  violet dusk, rose light on the clouds, green dusk after a storm, a gold moon just up, silver fog with hardly a colour,
  warm lamps in a village, first light in a gray sea, rain. Dark enough that white words stand on it, and never the space
  look. The light must be true for the place and the hour. In a second pass, a navy night may become one of these too: its
  land is there already, only the light is drawn again.
  Or it is laid over the moonlit night live, without a new drawing: `evening.ts`, a sky with a band of colour, the real clouds
  of the place's own day lit from where the sun went, dark land, the glow in the water. Fifteen places have it. It suits
  open land that looks toward its sky; it does not suit pale ground close up, turquoise water or reeds, which turn muddy. Seen from high above, leave the water out: it keeps its own mirror (`fjord`).
  With `lastSun` the sun still lies on what stands high, while the valley is in blue shade (`winter-valley`, `granite-dome`,
  `flower-meadow`, `red-buttes`). `spread` is for a lake that is nearly a mirror, `lit` for lamps. Not one more violet one:
  look at the others first and choose a colour that none of them has.
- Vary the camera: from above, from the water's surface, under leaves, close to one plant, looking out of a cave.
- At a glance it is nowhere we have been.

## What makes one worth a day

- **One clear subject**, seen from a spot a photographer would walk to. Colour in the subject and in the light.
- A trace of people is welcome where it is old and small: a lighthouse, a jetty, a stone lantern, a rowing boat, a village
  far off. Built from free scans. No people, no signs, no brands, no machines.
- The dark picture is a real evening, night or dawn there. No milky way and no space look.
- The middle stays calm: the portal's glass stands there.
- The rules on assets are the same: free, real scans and measured land, credited, nothing made by an AI. Real photographs
  only as the surface of near snow, ice, water and ground, real film only as the water itself.

- **Pack it again before you draw it again.** The rock islands' evening went from 82 to 22, 22 and 38, a photograph to all
  five who saw it, without a new render: one bright spot had taken the whole range of the file (`top` 10.7), and everything
  dark had 20 steps of 255. `plate.py` now holds white at 3 and keeps room for stars only where there are stars. So the
  first step of every second pass is the old EXR through the new `plate.py`, webp quality as high as the limits allow, and
  two judges. Look at `top` and at the middle byte of the picture: under about 40 of 255 there is something to win.
- **Big leaves want rain or cloud, not sunbeams.** The same jungle scored 96 in sunbeams and 90 and 91 with its wet, grey
  dusk developed as a day: soft light hides smooth leaves, and wet ones shine. So before a failing day is drawn again,
  develop the evening's full-precision picture at daylight exposure and have it judged; it costs a minute. It gained five
  points in the redwoods, three at the waterfall and none at the autumn brook, and it takes colour away: use it where the
  place keeps a strong colour of its own.

## Physics

Everything that moves obeys what is written here, by day and by night, and in the places that are in already. Calm comes from
**choosing** a calm hour, a low fall, a light wind. It never comes from slow motion: slowed water looks like syrup.

**One wind.** Decide its side and strength before you build, and write both at the top of `scene.ts`. In code the side is `DOWNWIND` (`sky.ts`): 1 to the right, -1 to the left, read off the clouds of
the day; `"way": -1` in `plate.json` sails them to the right. Clouds, grass, waves,
snow, petals, mist and smoke all go with it. They also agree in strength:

| Wind | Water | Plants | In the air |
| --- | --- | --- | --- |
| none, under 0.5 m/s | a mirror, slow swell of the picture in it | still, one leaf now and then | mist stands, flakes fall straight |
| light, 1 to 3 m/s | small ripples in patches, mirror broken into streaks | leaves tremble, grass tips nod | mist slides, flakes slant a little |
| gentle, 3 to 5 m/s | ripples everywhere, no mirror, no foam | waves run over grass, twigs move | petals and dust travel |
| fresh, over 8 m/s | white caps | branches swing | snow and sand smoke off edges |

A mirror lake under blowing trees is wrong, and so is grass in waves beside glassy water.

**Speed on the screen falls with distance.** The same wave, flake or gust is fast and large near, slow and small far. Work it out:
metres a second, divided by the distance, against the width of the view.

**Only plants sway.** Bare earth, sand and rocks between them lie still: `stir` moves a point only where a plant stands. Tell it by
what fits the place: `standing` (its height over a flat plain) or `leafy` (green), both in `deserts-kit.ts`, or its color (`red-buttes`,
`white-sands`). Look at the rule as a black and white picture before you trust it.

**Water**
- Still water is level: every shore of it at one height. What it mirrors stands straight under the thing itself, seen from
  the water's side (more of the underside), a little darker, stretched downwards by ripples, never sideways.
- No mirror far off is made of glass. Where one looks along the water its edge breaks into fine level rows and goes soft,
  and the foot of the far land is lost in the light behind it, so there is no line and no strip of haze. `salt-flat/scene.ts`
  has all three (`leaning`, `dusk`, the three looks in `live`); by day the judges went from 90 to 87, by night
  they stayed at 90, because of the salt at our feet.
- Looking down you see into it; far off it is all mirror. The bed fades with depth, red first, then green.
- A lake's breeze makes waves of a few metres at most, seen from a mountain too: `ripple` and `alive` with a span of 3 to 9 m,
  never 30. The picture already holds waves of its own, so bend it by hardly anything (`ripple` steep .0012 to .0065): more
  twists them into rings, like marble. The short crests of `alive` do the moving.
- Waves on deep water: a wave 1 m long goes 1.2 m/s, 10 m long 4 m/s, 100 m long 12 m/s. Long ones overtake short ones. A
  pattern that slides along as one stiff sheet is wrong.
- Surf: a wave every 8 to 14 s on an open coast, 3 to 5 s in a bay. It turns toward the beach, rises, breaks where the water is
  about as deep as it is high, runs up, slows, and the wash pulls back under the next one. Foam stays behind, thins and
  drifts. Wet sand is dark and mirrors, and dries slowly.
- Before a film is used, and before anyone calls its waves wrong: lay one column of the clip out over time. On an open sea seen
  from the shore the big swells come down the picture toward us, while small ripples slide back up their faces. Both are right.
- A stream runs downhill, fast in the narrows and over stones, slow at its banks, turning behind each stone. Standing
  waves stay in place while the water goes through them. White begins where it breaks and fades downstream.
- **A fall accelerates**: 4 m/s after 1 m, 10 m/s after 5 m, 14 m/s after 10 m. From top to bottom takes 0.45 s for 1 m, 1 s for 5 m,
  1.4 s for 10 m, 2 s for 20 m, over 3 s for 50 m. It thins and tears as it drops. Mist comes from the foot and leaves with the
  wind; rings run out from the foot and never toward it. A film must fit the height of the fall it hangs in.
- Glitter lies only under the sun or the moon. Nets of light on the bed only in clear shallow water in the sun, moving with the
  ripples above them.
- Things that float ride up and down and go with the current, together.

**Snow, rain, leaves**
- Large flakes sink about 1 m/s, small dry ones 0.5 m/s, and the wind carries them sideways as fast as it blows. Near ones: few, soft,
  quick. Far ones: many, tiny, slow, a veil. No snowfall from a clear sky, none under a roof or a thick crown.
- Snow lies thick on what is flat, not at all on what is steep, and slides off twigs. Off a crest it blows downwind and settles.
- Rain falls 6 to 9 m/s: thin streaks, never drops one can follow. Every drop makes a ring on water that widens and is gone.
- Leaves and petals sink 1 to 1.5 m/s, turning and swinging. On land they lie still, on water they drift with it.

**Plants** bend from where they are rooted and spring back: grass once or twice a second and a few centimetres, a twig once a second, a
bough every two seconds, a large tree every four or five. Trunks do not wave. A gust crosses a field as fast as the wind and
reaches near and far things one after the other.

**Air.** Mist lies in hollows and on cold water, flat on top, and moves with the wind. Smoke rises, leans and spreads. Steam
rises from hot water only. Shadows of clouds go as fast as the clouds, over the land, not over the sky. All clouds blow equally
fast up there, so the low ones over the horizon, which are the farthest, seem half as fast as those above: `sky.ts` does
that for every place with a strip.

**The physics test**, beside the two judges: a fresh helper gets eight frames of the live page over 8 seconds (0, 0.5, 1, 2, 3, 4, 6, 8;
`place-look.mjs`), day and night, with this chapter and the question "what here could not happen?". Anything it names and you can
confirm is mended before you hand over. In a second pass, do the same for the old motion.

## Alive

Each scene is almost a video: calm, small, never still. The rule and the meter are in `PLACES-PHOTO-PASS-2026-12-23.md`, "Alive like a
video". Decide what will move before you build a scene, and choose places where something does.

## The list

Yours alone, in this order. **Bold**: begun already. Add an idea of yours only where the world below has a gap.

**Canyons** (`place-river`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **jade-islands** | limestone islands, northern Vietnam | jade, pearl gray | swell, mist |
| turquoise-steps | lakes that fall into each other, Croatia | turquoise, spring green | many small falls |
| **stone-pillars** | pillars in cloud, Hunan, China | ink, moss green | cloud between them |
| basalt-gorge | river between black columns, Iceland | black, glacier blue | fast river |
| river-cave | out of a cave into the light, the Philippines | black, emerald, gold | slow water, a beam |
| chalk-arch | white arch over the sea, Normandy | white, soft green | swell, grass |
| stone-cones | tuff cones among blossoming apricots, Cappadocia, Turkey | apricot, pale rose | petals |
| stone-needles | gray needles with plants between, Madagascar | silver, dark green | leaves, cloud shadows |
| **blue-mesa** | blue and lilac clay hills, Arizona | lilac, blue gray | cloud shadows, dust |

**Lakes** (`place-lake`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **pink-lake** | a pink salt lake, Western Australia | rose, white | light wind on it |
| **lily-lake** | giant water lilies, the Amazon | deep green, cream | slow water, rain just gone |
| **cypress-swamp** | bald cypresses in autumn, Louisiana | rust, black water | moss, leaves on water |
| **mangrove-creek** | a creek between mangrove roots, Bangladesh | olive, silver | tide between the roots |
| **papyrus-marsh** | a shore of Lake Victoria, Uganda | gold green, misty rose | reeds, mist |
| **beaver-pond** | a beaver pond in October, Québec | scarlet, steel blue | rings, leaves |
| **lotus-lake** | wide water with lotus, eastern China | pink, pale jade | leaves in light wind |
| **dawn-jetty** | rowing boat in floating mist, Finland | pearl, peach | mist, the boat |
| larch-lake | golden larches, Siberia | yellow, cobalt | needles falling |
| blue-crater | a crater lake, Java | milky turquoise, sulphur | steam |

**Heights** (`place-clouds`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **rock-islands** | round green islands from above, Palau | emerald, turquoise | swell, cloud shadows |
| **coral-atoll** | rings of reef from the air, French Polynesia | blues, white | surf on the reef |
| **lava-coast** | lava into the sea at dusk, Hawaii | black, ember | steam, surf |
| **red-tundra** | autumn tundra and a braided river, Yukon | crimson, ochre | river, cloud shadows |
| red-delta | an estuary from above, its arms like a tree, Madagascar | terracotta, sea green | tide |
| green-headland | an island under one cloud, the Azores | bright green, slate sea | surf, grass |
| braided-river | gray and blue strands on black sand from above, New Zealand's coast | charcoal, ice blue | water |
| golden-aspens | aspens from close by, not the peaks, Colorado | gold, white trunks | trembling leaves |

**Coasts** (`place-coast`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **palm-beach** | palms over white sand, the Philippines | white, aquamarine | small waves, fronds |
| coral-reef | a coral reef under the surface, the Red Sea | violet, orange, deep blue | sun rays, sea fans, small fish far off |
| ocean-swell | a long green swell at sunset, the open Pacific | bottle green, copper | long swell |
| tide-pools | starfish at low tide, Oregon | purple, orange, wet slate | water in the pools |
| sea-cave | a cave open to the sky, the Algarve, Portugal | ochre, teal | surf coming in |
| granite-cove | round granite boulders on a beach, the Seychelles | rose gray, clear green | small surf |
| kelp-forest | a kelp forest from below, South Africa | olive, amber light | kelp in the swell |
| folded-cliffs | green cliffs like cloth, Kauai | velvet green, dark blue | falls far off, swell |
| lighthouse | a lighthouse on a cape at dusk, Brittany | slate, one warm light | waves, grass |
| pine-cove | umbrella pines over white rock, Sardinia | white, teal, pine | clear water |
| sea-pinks | sea pinks on a cliff in May, Wales | pink, gray sea | flowers in fresh wind |
| **black-beach** | black sand under palms, the Canary Islands | black, green, foam white | surf |

**Deserts** (`places-deserts`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **salt-flat** | a flooded salt flat, a mirror for the sky, Bolivia | the sky twice | clouds above and below |
| **baobabs** | an avenue of baobabs, Madagascar | terracotta, violet dusk | dust, grass |
| **palm-oasis** | a palm oasis between dunes, Libya | sand, palm green, blue | palms, ripples |
| **poppies** | whole hills of orange poppies, California | orange, violet | flowers in wind |
| **hot-spring** | a hot spring in rings of color, Yellowstone | blue, yellow, rust | steam |
| **dragon-trees** | umbrella trees, Socotra, Yemen | dusty green, limestone white | cloud over the plateau |
| acid-plain | yellow pools and salt chimneys, the Danakil, Ethiopia | acid yellow, lime | bubbling pools, steam |
| ghost-gums | white trunks on red earth, central Australia | rust, chalk white | leaves, dry grass |
| saguaro-bloom | giant cacti in flower after rain, Sonora, Mexico | sage, storm violet | clouds, grass |
| chalk-desert | white mushrooms of chalk, western Egypt | cream, apricot | sand smoking |

**Open land** (`places-meadows`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **rice-terraces** | terraces full of sky, Yunnan, China | mirrors, spring green | mist, ripples |
| **sunflower-field** | sunflowers facing the sun, Tuscany | yellow, deep blue | heads nodding |
| **lavender-rows** | lavender at last sun, Provence | purple, honey | rows in light wind |
| **tulip-fields** | tulips and a windmill far off, the Netherlands | red, yellow, pink stripes | tulips, big clouds |
| **lily-delta** | a flooded grassland with lilies, Botswana | blue water, papyrus green | slow flow, palms |
| tea-hills | tea hills in morning mist, Kerala, India | dark green, milk | mist |
| wheat-waves | rolling wheat, eastern Washington | green to gold | gusts over wheat |
| bluebonnets | bluebonnets under an oak, Texas | blue, fresh green | flowers, leaves |
| vineyards | steep vineyards over the Mosel in October, Germany | gold, burgundy | mist on the river, leaves |
| pampas | pampas grass in silver plumes, Argentina | silver, rose sky | plumes in fresh wind |

**Winter** (`places-winter`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **blossom-volcano** | cherry blossom over a lake, Japan | pink, white, pale blue | petals, ripples |
| **ice-cave** | a blue cave inside a glacier, Iceland | glass blue | melt water, light |
| **black-sand-ice** | ice on black sand, Iceland | black, crystal | surf round the ice |
| **birch-frost** | birches in hoarfrost, Finland | white, pale rose | frost falling from twigs |
| **snow-village** | thatched roofs, windows lit, Honshu, Japan | blue snow, amber | snowfall, smoke |
| clear-ice | bubbles under black ice, Lake Baikal | ink blue, turquoise | snow dust over ice |
| frozen-fall | a fall caught in ice, Québec | aqua, gray | thin water behind it, snow |
| winter-garden | pines roped against snow by a pond, Kanazawa, Japan | charcoal, white, moss | snowfall on dark water |

**Small waters** (`places-streams`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **jungle-fall** | a fall into a green pool, Laos | jade, wet black | the fall, mist |
| **lily-bridge** | an old bridge between willows, a French garden | water green, lilac | willows, ripples |
| **stone-terraces** | warm white basins, Pamukkale, Turkey | white, powder blue | water over rims, steam |
| **fern-stream** | tree ferns, Tasmania | emerald | stream, drops |
| **moss-garden** | stone lantern and red maples, Kyoto | moss, crimson | leaves falling |
| rain-pond | monsoon rain on a village pond, Bengal | gray green, dark blue | rain, rings |
| marigold-creek | yellow flowers in a spring creek, Estonia | bright yellow, brown water | current, flowers |
| stepping-stones | clear shallow river, northern England | amber, slate | water round the stones |

**Woods** (`place-forest`)

| Place | Where | Colours | Moves |
| --- | --- | --- | --- |
| **jungle** | sunbeams and huge leaves, Borneo | wet greens, gold beams | leaves, dust in light |
| **bluebell-wood** | bluebells under beeches in May, Belgium | violet blue, lime | flowers, beams |
| **bamboo-grove** | a path through bamboo, Kyoto | lime, jade | stems swaying slowly |
| **wisteria-walk** | a tunnel of wisteria, Kyushu, Japan | lilac, white | clusters, petals |
| **maple-rainforest** | maples hung with moss, Vancouver Island | moss, amber | drops, mist |
| olive-grove | old trees over red earth, Puglia, Italy | silver, red earth | silver leaves turning |
| banyan-roots | curtains of roots by a temple pond, Cambodia | gray, gold green | leaves, light |
| **orchard** | a path under cherry trees, Spain | white, fresh grass | petals |
| golden-birches | golden birches in September, Karelia | lemon, white | leaves falling |
| misty-palms | the tallest palms, Colombia | milk green | mist |
| jacarandas | jacarandas in flower, Pretoria | mauve, tar gray | petals |
| forest-floor | mushrooms on a fallen trunk, very close, Poland | ochre, moss, black | mist, a drop |

`snow-pines`, `fern-gully` and `moss-wood` are not needed for now: the woods we have are close to them.

The 88 of this list over the world: Asia 24, Europe 24, Africa 13, North America 13, Oceania and the Pacific 9, South America 5.
Most of the 45 we have stand in North America, so if you move a place, never move it there.
