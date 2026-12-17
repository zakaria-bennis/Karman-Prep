/*
 * Karman Prep's 65 partner districts, for the map on /schools. The list is the founder's
 * (2026-11-12), and he confirmed on 2026-12-16 that every district has agreed to be named on the
 * site. Each district sits at the town it serves (its main town for a regional district), placed
 * by hand to about a mile: close enough for a national map, not a boundary.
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
  D("Acton-Boxborough Regional School District", "MA", 42.485, -71.433),
  D("Belmont Public Schools", "MA", 42.396, -71.178),
  D("Brookline Public Schools", "MA", 42.332, -71.121),
  D("Concord-Carlisle Regional School District", "MA", 42.46, -71.349),
  D("Dover-Sherborn Regional School District", "MA", 42.246, -71.282),
  D("Hopkinton Public Schools", "MA", 42.229, -71.522),
  D("Lexington Public Schools", "MA", 42.447, -71.225),
  D("Newton Public Schools", "MA", 42.337, -71.209),
  D("Sharon Public Schools", "MA", 42.123, -71.179),
  D("Weston Public Schools", "MA", 42.366, -71.303),
  // New Jersey
  D("Bernards Township School District", "NJ", 40.706, -74.549),
  D("Cresskill Public School District", "NJ", 40.941, -73.962),
  D("Livingston Public Schools", "NJ", 40.795, -74.315),
  D("Millburn Township Public Schools", "NJ", 40.725, -74.304),
  D("Montgomery Township School District", "NJ", 40.42, -74.69),
  D("Princeton Public Schools", "NJ", 40.357, -74.667),
  D("Ridgewood Public Schools", "NJ", 40.979, -74.117),
  D("Tenafly Public Schools", "NJ", 40.919, -73.963),
  D("West Windsor-Plainsboro Regional School District", "NJ", 40.3, -74.62),
  // New York
  D("Chappaqua Central School District", "NY", 41.159, -73.766),
  D("East Williston Union Free School District", "NY", 40.76, -73.64),
  D("Great Neck Public Schools", "NY", 40.8, -73.73),
  D("Jericho Union Free School District", "NY", 40.79, -73.54),
  D("Roslyn Union Free School District", "NY", 40.8, -73.65),
  D("Scarsdale Union Free School District", "NY", 41.005, -73.785),
  D("Syosset Central School District", "NY", 40.826, -73.5),
  // Pennsylvania
  D("Council Rock School District", "PA", 40.229, -74.937),
  D("Lower Merion School District", "PA", 40.02, -75.27),
  D("Radnor Township School District", "PA", 40.04, -75.36),
  D("Tredyffrin-Easttown School District", "PA", 40.04, -75.43),
  D("Unionville-Chadds Ford School District", "PA", 39.9, -75.64),
  D("Upper St. Clair School District", "PA", 40.33, -80.08),
  // Connecticut
  D("Darien Public Schools", "CT", 41.077, -73.469),
  D("Greenwich Public Schools", "CT", 41.026, -73.629),
  D("New Canaan Public Schools", "CT", 41.147, -73.495),
  D("Westport Public Schools", "CT", 41.141, -73.358),
  // California
  D("Acalanes Union High School District", "CA", 37.886, -122.118),
  D("Arcadia Unified School District", "CA", 34.14, -118.035),
  D("Fremont Union High School District", "CA", 37.33, -122.03),
  D("Irvine Unified School District", "CA", 33.685, -117.826),
  D("La Cañada Unified School District", "CA", 34.22, -118.2),
  D("Los Gatos-Saratoga Joint Union High School District", "CA", 37.25, -122.0),
  D("Mountain View-Los Altos Union High School District", "CA", 37.39, -122.1),
  D("Palo Alto Unified School District", "CA", 37.44, -122.14),
  D("Palos Verdes Peninsula Unified School District", "CA", 33.77, -118.39),
  D("San Dieguito Union High School District", "CA", 33.04, -117.29),
  D("San Marino Unified School District", "CA", 34.12, -118.11),
  D("South Pasadena Unified School District", "CA", 34.116, -118.15),
  // Washington
  D("Bellevue School District", "WA", 47.61, -122.2),
  D("Lake Washington School District", "WA", 47.68, -122.19),
  D("Mercer Island School District", "WA", 47.57, -122.22),
  // Colorado
  D("Cherry Creek School District", "CO", 39.61, -104.95),
  // Illinois
  D("Adlai E. Stevenson High School District 125", "IL", 42.19, -87.91),
  D("Community High School District 128", "IL", 42.28, -87.95),
  D("Glenbrook High School District 225", "IL", 42.07, -87.82),
  D("Hinsdale Township High School District 86", "IL", 41.8, -87.94),
  D("Naperville Community Unit School District 203", "IL", 41.775, -88.147),
  D("New Trier Township High School District 203", "IL", 42.108, -87.735),
  // Michigan
  D("Ann Arbor Public Schools", "MI", 42.28, -83.74),
  D("Northville Public Schools", "MI", 42.43, -83.48),
  D("Novi Community School District", "MI", 42.48, -83.475),
  // Ohio
  D("Mariemont City Schools", "OH", 39.145, -84.38),
  // Minnesota
  D("Minnetonka Public School District", "MN", 44.92, -93.47),
  D("Wayzata Public Schools", "MN", 44.97, -93.51),
  // Missouri
  D("School District of Clayton", "MO", 38.65, -90.33),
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
