// Where each place behind the portal comes from, for the Picture credits page (/credits). A place cannot join
// the rotation (today.ts) without a line here. The full list of what each is made of is beside its pictures,
// in public/places/<name>/CREDITS.md; the names each survey asks for are in SURVEYS.
import type { PLACE_NAMES } from "./today";

export const CC_BY = "https://creativecommons.org/licenses/by/4.0/";

export interface Survey {
  land: string;
  /** Its name and who made it, as they ask to be named. */
  by: string;
  href: string;
  terms: string;
  /** The licence to link to, when it is not public domain. */
  licence?: string;
  /** What we changed, which CC BY asks to have said. */
  changed?: string;
}

/** The public surveys the land comes from. */
export const SURVEYS = {
  usgs: {
    land: "United States",
    by: "3D Elevation Program, courtesy of the U.S. Geological Survey",
    href: "https://www.usgs.gov/3d-elevation-program",
    terms: "Public domain",
  },
  srtm: {
    land: "Serbia, Puglia, Mount Fuji, Bolivia, South Africa, Kilimanjaro, Queensland, Socotra and western Washington",
    by: "Shuttle Radar Topography Mission, NASA and the U.S. Geological Survey",
    href: "https://www.earthdata.nasa.gov",
    terms: "Public domain",
  },
  europe: {
    land: "Bavaria, Germany, and the far edges of Iceland",
    by: "EU-DEM, produced using Copernicus data and information funded by the European Union",
    href: "https://www.copernicus.eu",
    terms: "Free to use, with this credit",
  },
  scotland: {
    land: "Scotland",
    by: "Scottish Public Sector LiDAR (Phase I), © Crown copyright Scottish Government, SEPA and Scottish Water (2012)",
    href: "https://remotesensingdata.gov.scot",
    terms: "Open Government Licence v3.0",
    licence: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
  },
  lofoten: {
    land: "Lofoten, Norway",
    by: "Digital terrain model, © Kartverket, the Norwegian Mapping Authority",
    href: "https://www.kartverket.no",
    terms: "CC BY 4.0",
    licence: CC_BY,
    changed: "With our own snow, rock and sea ice added",
  },
  rema: {
    land: "Antarctica",
    by: "REMA, the Reference Elevation Model of Antarctica, Polar Geospatial Center, University of Minnesota, made from Maxar imagery",
    href: "https://www.pgc.umn.edu/data/rema/",
    terms: "CC BY 4.0",
    licence: CC_BY,
    changed: "With snow, cracks and ledges added",
  },
  arctic: {
    land: "Alaska, Iceland, and the mountains of Lofoten",
    by: "ArcticDEM, Polar Geospatial Center, University of Minnesota, made from Maxar imagery",
    href: "https://www.pgc.umn.edu/data/arcticdem/",
    terms: "CC BY 4.0",
    licence: CC_BY,
    changed: "With our own snow, rock, cracks and ledges added",
  },
  newZealand: {
    land: "New Zealand",
    by: "Sourced from the LINZ Data Service",
    href: "https://data.linz.govt.nz",
    terms: "CC BY 4.0",
    licence: CC_BY,
    changed: "With our own water, ice and mist added",
  },
  glo30: {
    land: "Kilimanjaro, the hills of Munnar in India, Ijen in Java and by the Betsiboka in Madagascar, the Yukon in Canada, the Mosel at Trittenheim in Germany, and the land farther off in other places",
    by: "Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under Copernicus by the European Union and ESA",
    href: "https://dataspace.copernicus.eu",
    terms: "Free to use, with this credit",
    changed: "With our own snow, ground and plants added",
  },
  sentinel: {
    land: "The colors of the land, and the courses of the jungle river, the Wind River, the red delta and the Mosel",
    by: "Contains modified Copernicus Sentinel data 2018 to 2025",
    href: "https://dataspace.copernicus.eu",
    terms: "Free to use, with this credit",
  },
  naip: {
    land: "The ground seen from the air, United States",
    by: "NAIP and orthoimagery, USDA and U.S. Geological Survey",
    href: "https://www.usgs.gov/centers/eros",
    terms: "Public domain",
  },
} as const satisfies Record<string, Survey>;

export interface PlaceCredit {
  name: string;
  where: string;
  /** Left out when no survey was used: the land is our own, laid with scanned rock and plants. */
  survey?: keyof typeof SURVEYS;
  /** What else the land is made from: its far part, its colors, its ground. */
  also?: readonly (keyof typeof SURVEYS)[];
}

export const PLACE_CREDITS: Record<(typeof PLACE_NAMES)[number], PlaceCredit> = {
  clouds: {
    name: "Above the clouds",
    where: "Mount Shuksan and Mount Baker, Washington",
    survey: "usgs",
    also: ["naip"],
  },
  lake: {
    name: "The lake",
    where: "Lake Pukaku and the Ben Ohau Range, New Zealand",
    survey: "newZealand",
  },
  dunes: {
    name: "The dunes",
    where: "Great Sand Dunes, Colorado",
    survey: "usgs",
    also: ["sentinel", "naip"],
  },
  river: { name: "The river", where: "Built from scanned cliffs, stones and plants" },
  "flower-meadow": {
    name: "The flower meadow",
    where: "The Teton Range, Wyoming",
    survey: "usgs",
    also: ["glo30", "sentinel", "naip"],
  },
  "lone-volcano": {
    name: "The lone volcano",
    where: "Mount Hood, Oregon",
    survey: "usgs",
    also: ["naip"],
  },
  "frozen-lake": {
    name: "The frozen lake",
    where: "Saint Mary Lake, Glacier National Park, Montana",
    survey: "usgs",
    also: ["naip"],
  },
  "green-hills": {
    name: "The green hills",
    where: "The hills above the Santa Clara Valley, California",
    survey: "usgs",
    also: ["glo30", "sentinel", "naip"],
  },
  "red-arches": {
    name: "The red arches",
    where: "Island in the Sky, Canyonlands, Utah. The arch is our own",
    survey: "usgs",
    also: ["sentinel", "naip"],
  },
  "autumn-wood": { name: "The autumn wood", where: "Built from scanned leaves, trunks and stones" },
  "ocean-swell": {
    name: "The open sea",
    where: "A real sea, filmed, under a photographed sky",
  },
  "pink-lake": { name: "The pink lake", where: "A salt lake as they lie in southern Australia" },
  "lavender-rows": {
    name: "The lavender rows",
    where: "The plateau of Ferrassières, Provence. The lavender is grown in code",
    survey: "glo30",
    also: ["sentinel"],
  },
  "sunflower-field": {
    name: "The sunflower field",
    where: "The hills of the Val d'Orcia, Tuscany. The flowers are grown in code",
    survey: "glo30",
    also: ["sentinel"],
  },
  "jade-islands": {
    name: "The jade islands",
    where: "Built from scanned cliffs and trees, after Ha Long Bay, Vietnam",
  },
  "coral-atoll": {
    name: "The coral atoll",
    where: "Tetiaroa, French Polynesia",
    survey: "sentinel",
  },
  "rock-islands": { name: "The rock islands", where: "Mecherchar, Palau", survey: "sentinel" },
  jungle: { name: "The rainforest", where: "A Borneo rainforest, built leaf by leaf" },
  "jungle-river": { name: "The jungle river", where: "The Manu, Peru", survey: "sentinel" },
  "blue-iceberg": { name: "The blue iceberg", where: "Built in code, ice and sea alike" },
  "reed-pond": { name: "The reed pond", where: "Built from scanned trees, leaves and grass" },
  "snow-village": {
    name: "The snow village",
    where:
      "A village of our own, after the thatched farmhouses in the snow country of Honshu, Japan",
  },
  snowfield: {
    name: "The snowfield",
    where: "The Fenris range, Queen Maud Land, Antarctica",
    survey: "rema",
  },
  forest: { name: "The forest", where: "The Cascade foothills, Washington", survey: "srtm" },
  "white-sands": {
    name: "The white sands",
    where: "White Sands and the San Andres Mountains, New Mexico",
    survey: "usgs",
    also: ["sentinel"],
  },
  "crater-lake": {
    name: "The crater lake",
    where: "Lake Rotomahana and Mount Tarawera, New Zealand",
    survey: "newZealand",
  },
  "pale-towers": {
    name: "The pale towers",
    where: "The Cirque of the Towers, Wind River Range, Wyoming",
    survey: "usgs",
    also: ["naip"],
  },
  "palm-beach": {
    name: "The palm beach",
    where: "Real film of the water; the sand and the shadows are built",
  },
  "bluebell-wood": {
    name: "The bluebell wood",
    where: "A beech wood in May, grown flower by flower",
  },
  "salt-flat": {
    name: "The salt flat",
    where: "The Salar de Uyuni, Bolivia",
    survey: "srtm",
  },
  "black-sand": {
    name: "The black sand beach",
    where: "Vestrahorn, seen from Stokksnes, Iceland",
    survey: "arctic",
    also: ["europe"],
  },
  "saguaro-bloom": {
    name: "The flowering cactus desert",
    where: "The Tucson Mountains and the Avra Valley, Arizona. The plants are grown in code",
    survey: "usgs",
  },
  "rice-terraces": {
    name: "The rice terraces",
    where: "The ridges of Yuanyang, Yunnan. The terraces before them are our own",
    survey: "glo30",
  },
  "tea-hills": {
    name: "The tea hills",
    where: "Munnar, Kerala, India. The tea, the trees and the houses are made in code",
    survey: "glo30",
    also: ["sentinel"],
  },
  "dawn-jetty": {
    name: "The misty jetty",
    where: "A lake in Finland, made in code. The boat is built board by board",
  },
  "red-delta": {
    name: "The red delta",
    where: "The Betsiboka, Madagascar. The trees are made in code",
    survey: "glo30",
    also: ["sentinel"],
  },
  "dragon-trees": {
    name: "The dragon trees",
    where: "The plateau of Firmihin, Socotra, Yemen. The trees are grown in code",
    survey: "srtm",
    also: ["sentinel"],
  },
  "red-tundra": {
    name: "The red tundra",
    where: "The Wind River, Yukon, Canada. The shrubs and spruces are grown in code",
    survey: "glo30",
    also: ["sentinel"],
  },
  vineyards: {
    name: "The vineyards",
    where: "The Mosel at Trittenheim, Germany. The vines, trees and houses are made in code",
    survey: "glo30",
    also: ["sentinel"],
  },
  "blue-crater": {
    name: "The turquoise crater lake",
    where: "The crater of Ijen, East Java, Indonesia, with the volcano Raung behind",
    survey: "glo30",
    also: ["sentinel"],
  },
  "tulip-fields": {
    name: "The tulip fields",
    where: "The polders of Holland. The tulips and the windmill are grown in code",
  },
  "blossom-volcano": {
    name: "The blossom volcano",
    where: "Mount Fuji over Lake Kawaguchi, Japan. The cherry trees are grown in code",
    survey: "srtm",
  },
  "palm-oasis": {
    name: "The palm oasis",
    where:
      "Great Sand Dunes, Colorado, after the oases of Libya. The pool and the palms are our own",
    survey: "usgs",
  },
  poppies: {
    name: "The poppy hills",
    where: "The Antelope Valley, California. The poppies are grown in code",
    survey: "usgs",
    also: ["sentinel"],
  },
  "olive-grove": {
    name: "The olive plain",
    where: "The plain below Ostuni, Puglia, Italy. The old trees are grown in code",
    survey: "srtm",
  },
  "lily-bridge": {
    name: "The lily bridge",
    where: "A garden pond as in France. The bridge, the lilies and the willows are built in code",
  },
  baobabs: { name: "The baobabs", where: "Grown in code, after the avenues of western Madagascar" },
  "river-bend": {
    name: "The river bend",
    where: "Horseshoe Bend, Arizona",
    survey: "usgs",
    also: ["naip", "sentinel"],
  },
  fjord: {
    name: "The fjord",
    where: "The South Fiord of Lake Te Anau, New Zealand",
    survey: "newZealand",
  },
  "desert-bloom": {
    name: "The desert in bloom",
    where: "Springbok, Namaqualand, South Africa",
    survey: "srtm",
  },
  "glacier-lagoon": {
    name: "The glacier lagoon",
    where: "Hooker Lake and Aoraki / Mount Cook, New Zealand",
    survey: "newZealand",
  },
  "forest-stream": {
    name: "The forest stream",
    where: "Built from scanned trees, ferns and rocks",
  },
  "great-canyon": {
    name: "The great canyon",
    where: "The Grand Canyon from Hopi Point, Arizona",
    survey: "usgs",
    also: ["naip", "sentinel"],
  },
  redwoods: { name: "The redwoods", where: "Built from scanned bark, ferns and fallen trunks" },
  "red-buttes": {
    name: "The red buttes",
    where: "Eagle Mesa, Monument Valley, Utah",
    survey: "usgs",
    also: ["sentinel"],
  },
  "frost-meadow": {
    name: "The frost meadow",
    where: "The Murnau moor, Bavaria, Germany",
    survey: "europe",
  },
  "glow-lagoon": { name: "The glowing lagoon", where: "Built from scanned trees, rocks and sand" },
  highlands: {
    name: "The highlands",
    where: "Buachaille Etive Mòr, Glen Coe, Scotland",
    survey: "scotland",
    also: ["glo30", "sentinel"],
  },
  "island-lake": {
    name: "The island lake",
    where: "The Narrows of Lake George, New York",
    survey: "usgs",
  },
  "zion-valley": {
    name: "The Zion valley",
    where: "Zion Canyon, Utah",
    survey: "usgs",
    also: ["naip", "sentinel"],
  },
  "blue-ridges": {
    name: "The blue ridges",
    where: "The Great Smoky Mountains, Tennessee and North Carolina",
    survey: "usgs",
  },
  "granite-dome": {
    name: "The granite dome",
    where: "Half Dome, Yosemite, California",
    survey: "usgs",
  },
  "winter-valley": {
    name: "The winter valley",
    where: "Yosemite Valley, California",
    survey: "usgs",
    also: ["naip"],
  },
  "sea-stacks": {
    name: "The sea stacks",
    where: "Point of Arches and Second Beach, the Olympic coast, Washington",
    survey: "usgs",
  },
  "white-beach": {
    name: "The white beach",
    where:
      "Hill Inlet and Whitehaven Beach, Whitsunday Island, Queensland. The sandbanks are our own",
    survey: "srtm",
  },
  "autumn-brook": {
    name: "The autumn brook",
    where: "Built from scanned trees, leaves and ferns",
  },
  "meadow-tarn": {
    name: "The meadow tarn",
    where: "The Nydiver Lakes and the Ritter Range, California",
    survey: "usgs",
  },
  savanna: {
    name: "The savanna",
    where: "Kilimanjaro, Tanzania, from Amboseli, Kenya",
    survey: "glo30",
    also: ["sentinel"],
  },
  "golden-steppe": {
    name: "The golden steppe",
    where: "The San Luis Valley under the Crestone peaks, Colorado",
    survey: "usgs",
    also: ["glo30", "sentinel", "naip"],
  },
  "wheat-waves": {
    name: "The wheat hills",
    where: "The Palouse, with Steptoe Butte, Washington. The wheat is grown in code",
    survey: "usgs",
    also: ["glo30", "sentinel"],
  },
  "sharp-peak": {
    name: "The sharp peak",
    where: "Mount Huntington, the Alaska Range",
    survey: "arctic",
    also: ["usgs"],
  },
  cenote: {
    name: "The cenote",
    where: "Built from scanned cliffs, sand, ferns and trees",
  },
  "waterfall-pool": {
    name: "The waterfall",
    where: "Built from scanned cliffs, moss and ferns",
  },
  "arctic-bay": {
    name: "The arctic bay",
    where: "Reine, Lofoten, Norway",
    survey: "lofoten",
    also: ["arctic"],
  },
};
