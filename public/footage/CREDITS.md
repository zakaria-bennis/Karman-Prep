# Footage credits (the filmed background)

Every clip is real filmed footage. None is AI-generated (each Pexels page was checked for an AI label;
none had one). Nothing was paid for. The raw downloads are kept outside the repo; the frames here are cut
from them by `scripts/dev/footage-build.sh`. Each join between two shots passes through cloud: the
picture thickens to the cloud's own flat colour and the next shot comes out of it. That colour is a plain
grade laid over the real frames; nothing is drawn or generated.

| Shot | Source | Creator | Licence | Part used |
| --- | --- | --- | --- | --- |
| Space: the Earth's edge over cloud tops (dark mode) | [NASA SVS 30623, Ultra-High-Definition Video from the International Space Station](https://svs.gsfc.nasa.gov/30623) (file `iss_red_camera_2015_1080p.mp4`) | NASA | Public domain (NASA media; no endorsement implied, no NASA logo used) | 1:53.6 to 2:05 |
| Golden sea of cloud at sunrise (dark mode) | [Pexels 18307489, "The sun rises over the clouds in this photo"](https://www.pexels.com/video/the-sun-rises-over-the-clouds-in-this-photo-18307489/) | erfan haghighi | [Pexels licence](https://www.pexels.com/license/) (free for commercial use, no attribution needed) | 0:14 to 0:28 |
| Upper air at dawn over cloud tops (light mode) | [Pexels 40193250, "Stunning Aerial View Above the Clouds at Sunrise"](https://www.pexels.com/video/stunning-aerial-view-above-the-clouds-at-sunrise-40193250/) | abdo alshreef | Pexels licence | 0:00 to 0:11.3, cropped to the top left |
| Down through the cloud, out over forest (both modes) | [Pexels 28499216, "Aerial View through clouds over Green Hills"](https://www.pexels.com/video/aerial-view-through-clouds-over-green-hills-28499216/) | Rui Veiga | Pexels licence | 0:08.5 to 0:13.5 |
| The valley and river at sunset (both modes) | [Pexels 35327857, "Scenic Aerial View of Serene Valley River at Sunset"](https://www.pexels.com/video/scenic-aerial-view-of-serene-valley-river-at-sunset-35327857/) | Rui Veiga | Pexels licence | 0:00 to 0:05, cropped left of the village |

The Pexels licence allows changing and using the clips on a commercial site. It does not allow selling
the unaltered clips on their own, or suggesting the creators endorse Karman. Credit is not required, but
it is kept here.

`night-desktop.webp` and `night-phone.webp` are the valley's last frame of the dark film (the Rui Veiga
valley clip above), graded "day for night" by `scripts/dev/footage-night.mjs`: less colour, a moonlight blue,
the sun's glow darkened. Nothing is drawn or generated; they rest behind the portals in dark mode.
