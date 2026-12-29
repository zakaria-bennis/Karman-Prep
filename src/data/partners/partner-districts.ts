/*
 * Karman Prep's 65 partner districts, for the map on /schools. The list is the founder's
 * (2026-11-12), and he confirmed on 2026-12-16 that every district has agreed to be named on the
 * site. Each district sits at its own office, from the U.S. Department of Education's public file
 * EDGE_GEOCODE_PUBLICLEA_2425 (nces.ed.gov/programs/edge, 2024-25), matched by name and state.
 * The test beside this file checks each one against its state's outline.
 */

export interface PartnerDistrict {
  name: string;
  /** Two-letter state code. */
  state: string;
  lat: number;
  lon: number;
}

const D = (name: string, state: string, lat: number, lon: number): PartnerDistrict => ({
  name,
  state,
  lat,
  lon,
});

export const PARTNER_DISTRICTS: readonly PartnerDistrict[] = [
  // Massachusetts
  D("Acton-Boxborough Regional School District", "MA", 42.4779, -71.4555),
  D("Belmont Public Schools", "MA", 42.397, -71.1771),
  D("Brookline Public Schools", "MA", 42.3341, -71.1207),
  D("Concord-Carlisle Regional School District", "MA", 42.4651, -71.3272),
  D("Dover-Sherborn Regional School District", "MA", 42.2191, -71.3217),
  D("Hopkinton Public Schools", "MA", 42.2189, -71.5169),
  D("Lexington Public Schools", "MA", 42.4446, -71.1994),
  D("Newton Public Schools", "MA", 42.357, -71.2094),
  D("Sharon Public Schools", "MA", 42.1063, -71.1648),
  D("Weston Public Schools", "MA", 42.3601, -71.2947),
  // New Jersey
  D("Bernards Township School District", "NJ", 40.6914, -74.5479),
  D("Cresskill Public School District", "NJ", 40.9422, -73.9684),
  D("Livingston Public Schools", "NJ", 40.7876, -74.3399),
  D("Millburn Township Public Schools", "NJ", 40.7215, -74.313),
  D("Montgomery Township School District", "NJ", 40.4182, -74.7051),
  D("Princeton Public Schools", "NJ", 40.361, -74.6636),
  D("Ridgewood Public Schools", "NJ", 40.98, -74.1143),
  D("Tenafly Public Schools", "NJ", 40.93, -73.9658),
  D("West Windsor-Plainsboro Regional School District", "NJ", 40.2726, -74.5991),
  // New York
  D("Chappaqua Central School District", "NY", 41.1761, -73.7543),
  D("East Williston Union Free School District", "NY", 40.7622, -73.6161),
  D("Great Neck Public Schools", "NY", 40.7653, -73.7028),
  D("Jericho Union Free School District", "NY", 40.7986, -73.5427),
  D("Roslyn Union Free School District", "NY", 40.7929, -73.641),
  D("Scarsdale Union Free School District", "NY", 40.9955, -73.792),
  D("Syosset Central School District", "NY", 40.8313, -73.4866),
  // Pennsylvania
  D("Council Rock School District", "PA", 40.2305, -74.9334),
  D("Lower Merion School District", "PA", 40.009, -75.2803),
  D("Radnor Township School District", "PA", 40.0418, -75.3871),
  D("Tredyffrin-Easttown School District", "PA", 40.0684, -75.4271),
  D("Unionville-Chadds Ford School District", "PA", 39.8825, -75.7195),
  D("Upper St. Clair School District", "PA", 40.3335, -80.0719),
  // Connecticut
  D("Darien Public Schools", "CT", 41.0744, -73.4747),
  D("Greenwich Public Schools", "CT", 41.0248, -73.6266),
  D("New Canaan Public Schools", "CT", 41.1457, -73.4975),
  D("Westport Public Schools", "CT", 41.1452, -73.36),
  // California
  D("Acalanes Union High School District", "CA", 37.9058, -122.0992),
  D("Arcadia Unified School District", "CA", 34.1384, -118.0233),
  D("Fremont Union High School District", "CA", 37.3528, -122.0375),
  D("Irvine Unified School District", "CA", 33.6756, -117.7923),
  D("La Cañada Unified School District", "CA", 34.2055, -118.2033),
  D("Los Gatos-Saratoga Joint Union High School District", "CA", 37.2405, -121.9749),
  D("Mountain View-Los Altos Union High School District", "CA", 37.3611, -122.0648),
  D("Palo Alto Unified School District", "CA", 37.4336, -122.155),
  D("Palos Verdes Peninsula Unified School District", "CA", 33.801, -118.3955),
  D("San Dieguito Union High School District", "CA", 33.0491, -117.2766),
  D("San Marino Unified School District", "CA", 34.1182, -118.1122),
  D("South Pasadena Unified School District", "CA", 34.115, -118.1548),
  // Washington
  D("Bellevue School District", "WA", 47.6106, -122.1787),
  D("Lake Washington School District", "WA", 47.671, -122.1234),
  D("Mercer Island School District", "WA", 47.5713, -122.2235),
  // Colorado
  D("Cherry Creek School District", "CO", 39.6311, -104.8843),
  // Illinois
  D("Adlai E. Stevenson High School District 125", "IL", 42.1997, -87.9451),
  D("Community High School District 128", "IL", 42.2288, -87.952),
  D("Glenbrook High School District 225", "IL", 42.0873, -87.8502),
  D("Hinsdale Township High School District 86", "IL", 41.7877, -87.9327),
  D("Naperville Community Unit School District 203", "IL", 41.7666, -88.152),
  D("New Trier Township High School District 203", "IL", 42.0901, -87.7647),
  // Michigan
  D("Ann Arbor Public Schools", "MI", 42.2504, -83.7368),
  D("Northville Public Schools", "MI", 42.4306, -83.4871),
  D("Novi Community School District", "MI", 42.4757, -83.4968),
  // Ohio
  D("Mariemont City Schools", "OH", 39.145, -84.3655),
  // Minnesota
  D("Minnetonka Public School District", "MN", 44.9015, -93.5093),
  D("Wayzata Public Schools", "MN", 44.9911, -93.4506),
  // Missouri
  D("School District of Clayton", "MO", 38.6489, -90.3457),
];

export const PARTNER_TOTAL = PARTNER_DISTRICTS.length;

export const STATE_NAMES: Record<string, string> = {
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  IL: "Illinois",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MO: "Missouri",
  NJ: "New Jersey",
  NY: "New York",
  OH: "Ohio",
  PA: "Pennsylvania",
  WA: "Washington",
};

export interface PartnerState {
  code: string;
  name: string;
  districts: PartnerDistrict[];
}

/** The states with partners, most districts first (then by name), each with its districts A to Z. */
export function partnerStates(
  list: readonly PartnerDistrict[] = PARTNER_DISTRICTS
): PartnerState[] {
  const by = new Map<string, PartnerDistrict[]>();
  for (const d of list) by.set(d.state, [...(by.get(d.state) ?? []), d]);
  return [...by.entries()]
    .map(([code, ds]) => ({
      code,
      name: STATE_NAMES[code] ?? code,
      districts: [...ds].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => b.districts.length - a.districts.length || a.name.localeCompare(b.name));
}

/** Districts whose name matches what a visitor typed: every word, anywhere, ignoring case and accents. */
export function findDistricts(query: string, list: readonly PartnerDistrict[] = PARTNER_DISTRICTS) {
  const fold = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list.filter((d) => {
    const hay = fold(`${d.name} ${STATE_NAMES[d.state] ?? ""} ${d.state}`);
    return words.every((w) => hay.includes(w));
  });
}
