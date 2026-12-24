// How many international students each university admits, from its own Common Data Set (the form U.S.
// universities fill in each year, section C1): first-year applicants who lived outside the United States when
// they applied, for fall 2025. Harvard's newest file leaves that split out, so its whole row is fall 2024. The SAT
// is the middle half of the whole first-year class, among students who sent a score (C9): no university
// gives it for international students alone. Aid is every international undergraduate who received some, and
// the average for each (H6). Read on December 24, 2026; docs/search/guides/acceptance.md has all 28.

export type Chance = {
  at: string;
  applied: number;
  admitted: number;
  /** As a reader sees it: a range, or both sections where no total is printed. */
  sat: string;
  aided: number;
  average: number;
  year?: 2024;
  url: string;
};

export const CHANCES: readonly Chance[] = [
  {
    at: "Bowdoin",
    applied: 6041,
    admitted: 76,
    sat: "1470–1540",
    aided: 102,
    average: 84882,
    url: "https://www.bowdoin.edu/ir/pdf/bowdoin-cds_2025-2026.pdf",
  },
  {
    at: "Harvard",
    applied: 16760,
    admitted: 325,
    sat: "Reading 740–780, Math 770–800",
    aided: 741,
    average: 81046,
    year: 2024,
    url: "https://oira.harvard.edu/files/2025/06/HarvardUniversity_CDS_2024-2025.pdf",
  },
  {
    at: "Cornell",
    applied: 18566,
    admitted: 664,
    sat: "1490–1550",
    aided: 318,
    average: 88263,
    url: "http://irp.cornell.edu/wp-content/uploads/2026/09/Cornell-Common-Data-Set-2025-26.pdf",
  },
  {
    at: "Brown",
    applied: 9861,
    admitted: 404,
    sat: "1470–1550",
    aided: 254,
    average: 85194,
    url: "https://oir.brown.edu/institutional-data/common-data-set",
  },
  {
    at: "Vassar",
    applied: 3705,
    admitted: 185,
    sat: "1460–1520",
    aided: 57,
    average: 88709,
    url: "https://offices.vassar.edu/institutional-research/wp-content/uploads/sites/23/2026/03/Vassar_College_CDS_2025-2026.pdf",
  },
  {
    at: "Rochester",
    applied: 7998,
    admitted: 1453,
    sat: "1400–1510",
    aided: 510,
    average: 40057,
    url: "https://www.rochester.edu/provost/wp-content/uploads/2026/06/CDS-2025-26-completed-for-web.pdf",
  },
  {
    at: "Case Western Reserve",
    applied: 11112,
    admitted: 2360,
    sat: "1440–1530",
    aided: 275,
    average: 43200,
    url: "https://case.edu/ir/sites/default/files/2026-02/CDS%202025-26%20Adjusted%20Final.pdf",
  },
  {
    at: "Illinois",
    applied: 20924,
    admitted: 6380,
    sat: "1390–1520",
    aided: 45,
    average: 5176,
    url: "https://dair.illinois.edu/access-data/common-data-set/",
  },
  {
    at: "Knox",
    applied: 1351,
    admitted: 625,
    sat: "1150–1410",
    aided: 323,
    average: 46793,
    url: "https://www.knox.edu/documents/OIRA/CDS_2025-2026_PDF.pdf",
  },
  {
    at: "Texas A&M",
    applied: 2929,
    admitted: 1422,
    sat: "1160–1390",
    aided: 237,
    average: 34321,
    // the university took its own copy down
    url: "https://web.archive.org/web/20261213155548/https://abpa.tamu.edu/_files/_documents/common-data/cds-pdf-2025-2026.pdf",
  },
  {
    at: "UMass Amherst",
    applied: 6714,
    admitted: 3634,
    sat: "1330–1480",
    aided: 1591,
    average: 13674,
    url: "https://www.umass.edu/uair/media/1062/download",
  },
  {
    at: "Michigan State",
    applied: 7095,
    admitted: 6257,
    sat: "1100–1310",
    aided: 1054,
    average: 18450,
    url: "https://ir.msu.edu/-/media/assets/ir/docs/cds/cds-2025-2026.pdf",
  },
];

/** The share admitted, in percent: one decimal below ten, none above. */
export function rateOf({ applied, admitted }: Chance): string {
  const share = (admitted / applied) * 100;
  return `${share < 10 ? share.toFixed(1) : Math.round(share)}%`;
}
