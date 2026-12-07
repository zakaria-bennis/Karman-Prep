# Photos in the descent's photo look (/dev/descent?look=photo, dev only)

Every picture here is a real photograph. None is AI-generated. Licences were read from the Wikimedia Commons
API and file pages, or from NASA's media guidelines. The web copies were made by
`scripts/dev/descent-photos.mjs` from the full-size downloads (resized, and the seas of cloud cropped). The
page also tints them at run time: darker and bluer for dark mode, lifted into a pale haze for light mode.

| File | Photo | Credit | Licence | Changes |
| --- | --- | --- | --- | --- |
| `valley-sunrise.jpg` | [Mountain Layers at Sunrise](https://commons.wikimedia.org/wiki/File:Mountain_Layers_at_Sunrise_(50547394006).jpg) | NPS / Shenandoah National Park | Public domain (US federal work, [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/)) | resized to 3000 px wide |
| `valley-sunset.jpg` | [Shenandoah 2020](https://commons.wikimedia.org/wiki/File:Shenandoah_2020.jpg) | U.S. Department of the Interior | Public domain (US federal work) | resized to 2400 px wide |
| `sea-dawn.jpg` | [Mount Asama over sea of clouds from Mount Shirouma](https://commons.wikimedia.org/wiki/File:Mount_Asama_over_sea_of_clouds_from_Mount_Shirouma.jpg) | Alpsdake, via Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | top 35% cropped off, resized to 2000 px wide, tinted on the page |
| `sea-day.jpg` | [Sea of clouds from Mount Shirouma](https://commons.wikimedia.org/wiki/File:Sea_of_clouds_from_Mount_Shirouma.jpg) | Alpsdake, via Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | right 15% cropped off, resized to 2000 px wide, tinted on the page |
| `../backdrops/earth-limb-*.jpg` | NASA photograph ISS027-E-012224 (Expedition 27, 12 April 2011) | NASA Johnson Space Center, Gateway to Astronaut Photography of Earth | Public domain (NASA does not endorse Karman) | cropped to remove a lens flare (round one) |

The two CC BY-SA photos need, wherever they are shown to the public: the author's name, a link to the licence,
and a note that they were changed. Any changed version is shared under the same licence. A public page would
need a credits line before using them.

`valley-sunrise.json` and `valley-sunset.json` hold the line of each ridge's skyline, found from how light
each part of the photo is; the page cuts the ridges apart along those lines.
