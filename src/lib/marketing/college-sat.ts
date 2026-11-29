/*
 * 168 four-year colleges with the average SAT score of their admitted students and the share of
 * applicants they admit, lowest score first: every college in the source with 12,000 students or more,
 * or that admits 35% of applicants or fewer.
 * Source: U.S. Department of Education, College Scorecard (collegescorecard.ed.gov), fields
 * latest.admissions.sat_scores.average.overall and latest.admissions.admission_rate.overall, read
 * 2026-11-28. `id` is the college's Scorecard id, so a figure can be checked or refreshed. Colleges that
 * do not report SAT scores (the University of California, for one) are not in it.
 *
 * Shown after an exam beside the student's score (founder, 2026-11-28). The source is kept here, not
 * on the screen (his call). No ranking is used: no ranking's numbers have been checked, so the most
 * selective colleges stand in for the best ranked.
 */
export interface CollegeSat {
  name: string;
  state: string;
  /** Average SAT (400 to 1600) of admitted students. */
  sat: number;
  /** Applicants admitted, in percent. */
  admits: number;
  id: number;
  /** The school's logo, when one is on file (public/site/schools, see schools.ts). */
  logo?: string;
}

export const COLLEGE_SAT: readonly CollegeSat[] = [
  { name: "University of Texas at El Paso", state: "TX", sat: 962, admits: 100, id: 228796 },
  { name: "Western Kentucky University", state: "KY", sat: 971, admits: 94, id: 157951 },
  { name: "University of Texas Rio Grande Valley", state: "TX", sat: 985, admits: 94, id: 227368 },
  {
    name: "CUNY New York City College of Technology",
    state: "NY",
    sat: 1010,
    admits: 80,
    id: 190655,
  },
  {
    name: "Metropolitan State University of Denver",
    state: "CO",
    sat: 1019,
    admits: 99,
    id: 127565,
  },
  { name: "University of Houston Downtown", state: "TX", sat: 1029, admits: 90, id: 225432 },
  { name: "University of New Mexico", state: "NM", sat: 1038, admits: 95, id: 187985 },
  { name: "Sam Houston State University", state: "TX", sat: 1041, admits: 90, id: 227881 },
  { name: "Georgia Southern University", state: "GA", sat: 1053, admits: 88, id: 139931 },
  { name: "Montclair State University", state: "NJ", sat: 1070, admits: 88, id: 185590 },
  { name: "Grand Valley State University", state: "MI", sat: 1074, admits: 83, id: 170082 },
  { name: "North Carolina A & T State University", state: "NC", sat: 1074, admits: 50, id: 199102 },
  { name: "Tarleton State University", state: "TX", sat: 1075, admits: 90, id: 228529 },
  { name: "Georgia State University", state: "GA", sat: 1076, admits: 55, id: 139940 },
  { name: "Grand Canyon University", state: "AZ", sat: 1077, admits: 79, id: 104717 },
  { name: "University of Memphis", state: "TN", sat: 1088, admits: 72, id: 220862 },
  { name: "University of Wisconsin Milwaukee", state: "WI", sat: 1090, admits: 91, id: 240453 },
  { name: "University of Nevada Las Vegas", state: "NV", sat: 1094, admits: 96, id: 182281 },
  { name: "Towson University", state: "MD", sat: 1095, admits: 82, id: 164076 },
  { name: "Kent State University at Kent", state: "OH", sat: 1099, admits: 86, id: 203517 },
  { name: "University of Hawaii at Manoa", state: "HI", sat: 1102, admits: 87, id: 141574 },
  { name: "Texas State University", state: "TX", sat: 1103, admits: 89, id: 228459 },
  { name: "University of Texas at San Antonio", state: "TX", sat: 1105, admits: 87, id: 229027 },
  { name: "University of North Georgia", state: "GA", sat: 1106, admits: 68, id: 482680 },
  {
    name: "Florida Agricultural and Mechanical University",
    state: "FL",
    sat: 1107,
    admits: 21,
    id: 133650,
  },
  { name: "University of North Texas", state: "TX", sat: 1109, admits: 72, id: 227216 },
  { name: "Illinois State University", state: "IL", sat: 1113, admits: 88, id: 145813 },
  { name: "Kennesaw State University", state: "GA", sat: 1113, admits: 69, id: 486840 },
  { name: "Florida Gulf Coast University", state: "FL", sat: 1114, admits: 63, id: 433660 },
  { name: "Bowling Green State University", state: "OH", sat: 1117, admits: 81, id: 201441 },
  { name: "CUNY Queens College", state: "NY", sat: 1120, admits: 64, id: 190664 },
  { name: "Oakland University", state: "MI", sat: 1120, admits: 88, id: 171571 },
  { name: "Middle Tennessee State University", state: "TN", sat: 1121, admits: 69, id: 220978 },
  { name: "Missouri State University Springfield", state: "MO", sat: 1122, admits: 91, id: 179566 },
  { name: "West Virginia University", state: "WV", sat: 1122, admits: 89, id: 238032 },
  { name: "University of Texas at Arlington", state: "TX", sat: 1124, admits: 80, id: 228769 },
  { name: "Florida Atlantic University", state: "FL", sat: 1127, admits: 66, id: 133669 },
  { name: "University of Nevada Reno", state: "NV", sat: 1132, admits: 74, id: 182290 },
  { name: "Virginia Commonwealth University", state: "VA", sat: 1137, admits: 93, id: 234030 },
  { name: "Indiana University Indianapolis", state: "IN", sat: 1139, admits: 76, id: 151111 },
  { name: "Eastern Kentucky University", state: "KY", sat: 1149, admits: 78, id: 156620 },
  { name: "Oklahoma State University", state: "OK", sat: 1150, admits: 75, id: 207388 },
  { name: "University of Louisville", state: "KY", sat: 1150, admits: 79, id: 157289 },
  { name: "Kansas State University", state: "KS", sat: 1151, admits: 82, id: 155399 },
  { name: "University of North Florida", state: "FL", sat: 1153, admits: 53, id: 136172 },
  { name: "Wayne State University", state: "MI", sat: 1156, admits: 81, id: 172644 },
  { name: "Ball State University", state: "IN", sat: 1160, admits: 86, id: 150136 },
  { name: "University of Rhode Island", state: "RI", sat: 1160, admits: 72, id: 217484 },
  { name: "Florida International University", state: "FL", sat: 1163, admits: 55, id: 133951 },
  { name: "University of Arkansas", state: "AR", sat: 1169, admits: 74, id: 106397 },
  { name: "Savannah College of Art and Design", state: "GA", sat: 1173, admits: 83, id: 140951 },
  { name: "East Carolina University", state: "NC", sat: 1180, admits: 89, id: 198464 },
  { name: "Montana State University", state: "MT", sat: 1183, admits: 82, id: 180461 },
  { name: "University of Mississippi", state: "MS", sat: 1184, admits: 97, id: 176017 },
  { name: "Utah State University", state: "UT", sat: 1187, admits: 92, id: 230728 },
  {
    name: "West Chester University of Pennsylvania",
    state: "PA",
    sat: 1187,
    admits: 78,
    id: 216764,
  },
  { name: "Texas Tech University", state: "TX", sat: 1190, admits: 73, id: 229115 },
  { name: "University of Kansas", state: "KS", sat: 1190, admits: 93, id: 155317 },
  { name: "University of Nebraska Lincoln", state: "NE", sat: 1191, admits: 87, id: 181464 },
  {
    name: "University of North Carolina at Greensboro",
    state: "NC",
    sat: 1193,
    admits: 89,
    id: 199148,
  },
  { name: "Old Dominion University", state: "VA", sat: 1197, admits: 90, id: 232982 },
  { name: "University of Iowa", state: "IA", sat: 1200, admits: 84, id: 153658 },
  { name: "Iowa State University", state: "IA", sat: 1204, admits: 89, id: 153603 },
  { name: "Ohio University", state: "OH", sat: 1212, admits: 85, id: 204857 },
  { name: "Rowan University", state: "NJ", sat: 1212, admits: 78, id: 184782 },
  { name: "Appalachian State University", state: "NC", sat: 1214, admits: 90, id: 197869 },
  { name: "University of Kentucky", state: "KY", sat: 1215, admits: 93, id: 157085 },
  { name: "Mississippi State University", state: "MS", sat: 1219, admits: 78, id: 176080 },
  { name: "University of Louisiana at Lafayette", state: "LA", sat: 1219, admits: 87, id: 160658 },
  { name: "University of South Florida", state: "FL", sat: 1227, admits: 43, id: 137351 },
  {
    name: "University of North Carolina at Charlotte",
    state: "NC",
    sat: 1231,
    admits: 80,
    id: 199139,
  },
  { name: "University of Arizona", state: "AZ", sat: 1246, admits: 86, id: 104179 },
  { name: "University of Oklahoma", state: "OK", sat: 1246, admits: 77, id: 207500 },
  { name: "University of Missouri", state: "MO", sat: 1247, admits: 78, id: 178396 },
  { name: "University of Houston", state: "TX", sat: 1250, admits: 74, id: 225511 },
  { name: "University of Illinois Chicago", state: "IL", sat: 1250, admits: 77, id: 145600 },
  { name: "James Madison University", state: "VA", sat: 1256, admits: 72, id: 232423 },
  { name: "University of Utah", state: "UT", sat: 1257, admits: 86, id: 230764 },
  { name: "CUNY City College", state: "NY", sat: 1260, admits: 60, id: 190567 },
  { name: "DePaul University", state: "IL", sat: 1262, admits: 76, id: 144740 },
  { name: "Michigan State University", state: "MI", sat: 1269, admits: 85, id: 171100 },
  { name: "University of Central Florida", state: "FL", sat: 1269, admits: 40, id: 132903 },
  { name: "University of Oregon", state: "OR", sat: 1272, admits: 88, id: 209551 },
  { name: "George Mason University", state: "VA", sat: 1274, admits: 87, id: 232186 },
  { name: "Baruch College", state: "NY", sat: 1280, admits: 48, id: 190512 },
  { name: "CUNY Hunter College", state: "NY", sat: 1280, admits: 54, id: 190594 },
  { name: "Texas A&M University", state: "TX", sat: 1280, admits: 57, id: 228723 },
  { name: "University of Cincinnati", state: "OH", sat: 1282, admits: 85, id: 201885 },
  {
    name: "Louisiana State University",
    state: "LA",
    sat: 1285,
    admits: 73,
    id: 159391,
  },
  { name: "University of Alabama", state: "AL", sat: 1285, admits: 77, id: 100751 },
  { name: "University of Texas at Dallas", state: "TX", sat: 1286, admits: 65, id: 228787 },
  {
    name: "University of North Carolina Wilmington",
    state: "NC",
    sat: 1287,
    admits: 64,
    id: 199218,
  },
  { name: "Western Washington University", state: "WA", sat: 1289, admits: 93, id: 237011 },
  { name: "Oregon State University", state: "OR", sat: 1290, admits: 77, id: 209542 },
  { name: "University of Delaware", state: "DE", sat: 1292, admits: 71, id: 130943 },
  { name: "University at Buffalo", state: "NY", sat: 1295, admits: 74, id: 196088 },
  { name: "University of South Carolina", state: "SC", sat: 1297, admits: 60, id: 218663 },
  { name: "United States Naval Academy", state: "MD", sat: 1307, admits: 9, id: 164155 },
  { name: "University of Tennessee Knoxville", state: "TN", sat: 1311, admits: 42, id: 221759 },
  { name: "Indiana University Bloomington", state: "IN", sat: 1313, admits: 78, id: 151351 },
  { name: "Miami University Oxford", state: "OH", sat: 1317, admits: 75, id: 204024 },
  { name: "Baylor University", state: "TX", sat: 1329, admits: 51, id: 223232 },
  { name: "Fairfield University", state: "CT", sat: 1335, admits: 33, id: 129242 },
  { name: "Penn State", state: "PA", sat: 1337, admits: 61, id: 214777 },
  { name: "Auburn University", state: "AL", sat: 1345, admits: 46, id: 100858 },
  { name: "Drexel University", state: "PA", sat: 1345, admits: 79, id: 212054 },
  { name: "University of Connecticut", state: "CT", sat: 1348, admits: 52, id: 129020 },
  { name: "United States Air Force Academy", state: "CO", sat: 1350, admits: 14, id: 128328 },
  { name: "Clemson University", state: "SC", sat: 1353, admits: 38, id: 217882 },
  { name: "United States Military Academy", state: "NY", sat: 1355, admits: 12, id: 197036 },
  { name: "University of Colorado Boulder", state: "CO", sat: 1357, admits: 78, id: 126614 },
  { name: "Florida State University", state: "FL", sat: 1361, admits: 24, id: 134097 },
  { name: "University of Minnesota", state: "MN", sat: 1362, admits: 80, id: 174066 },
  { name: "Purdue University", state: "IN", sat: 1364, admits: 50, id: 243780 },
  {
    name: "Virginia Polytechnic Institute and State University",
    state: "VA",
    sat: 1364,
    admits: 55,
    id: 233921,
  },
  {
    name: "University of Pittsburgh",
    state: "PA",
    sat: 1370,
    admits: 58,
    id: 215293,
  },
  { name: "Syracuse University", state: "NY", sat: 1375, admits: 46, id: 196413 },
  { name: "Brigham Young University", state: "UT", sat: 1376, admits: 68, id: 230038 },
  {
    name: "North Carolina State University at Raleigh",
    state: "NC",
    sat: 1376,
    admits: 42,
    id: 199193,
  },
  { name: "Rochester Institute of Technology", state: "NY", sat: 1383, admits: 67, id: 195003 },
  { name: "Ohio State University", state: "OH", sat: 1387, admits: 61, id: 204796 },
  {
    name: "University of Texas at Austin",
    logo: "texas",
    state: "TX",
    sat: 1395,
    admits: 27,
    id: 228778,
  },
  { name: "University of Georgia", state: "GA", sat: 1397, admits: 38, id: 139959 },
  {
    name: "University of Florida",
    logo: "florida",
    state: "FL",
    sat: 1403,
    admits: 24,
    id: 134130,
  },
  { name: "Rutgers University", state: "NJ", sat: 1410, admits: 58, id: 186380 },
  { name: "Binghamton University", state: "NY", sat: 1415, admits: 39, id: 196079 },
  { name: "University of Miami", state: "FL", sat: 1415, admits: 19, id: 135726 },
  { name: "Stony Brook University", state: "NY", sat: 1419, admits: 49, id: 196097 },
  { name: "UMass Amherst", state: "MA", sat: 1423, admits: 60, id: 166629 },
  { name: "University of Wisconsin Madison", state: "WI", sat: 1427, admits: 45, id: 240444 },
  {
    name: "University of North Carolina at Chapel Hill",
    logo: "unc",
    state: "NC",
    sat: 1439,
    admits: 15,
    id: 199120,
  },
  { name: "Lehigh University", state: "PA", sat: 1440, admits: 26, id: 213543 },
  {
    name: "University of Illinois Urbana Champaign",
    logo: "illinois",
    state: "IL",
    sat: 1440,
    admits: 42,
    id: 145637,
  },
  { name: "Tulane University of Louisiana", state: "LA", sat: 1448, admits: 14, id: 160755 },
  { name: "Villanova University", state: "PA", sat: 1460, admits: 27, id: 216597 },
  {
    name: "University of Michigan",
    logo: "michigan",
    state: "MI",
    sat: 1465,
    admits: 16,
    id: 170976,
  },
  { name: "University of Maryland", state: "MD", sat: 1473, admits: 45, id: 163286 },
  { name: "William & Mary", state: "VA", sat: 1473, admits: 34, id: 231624 },
  { name: "Wake Forest University", state: "NC", sat: 1475, admits: 22, id: 199847 },
  { name: "Boston University", state: "MA", sat: 1480, admits: 11, id: 164988 },
  {
    name: "Georgia Institute of Technology",
    logo: "gatech",
    state: "GA",
    sat: 1480,
    admits: 14,
    id: 139755,
  },
  {
    name: "University of Virginia",
    logo: "virginia",
    state: "VA",
    sat: 1480,
    admits: 17,
    id: 234076,
  },
  {
    name: "Georgetown University",
    logo: "georgetown",
    state: "DC",
    sat: 1487,
    admits: 13,
    id: 131496,
  },
  {
    name: "University of Southern California",
    logo: "usc",
    state: "CA",
    sat: 1495,
    admits: 10,
    id: 123961,
  },
  { name: "Northeastern University", state: "MA", sat: 1497, admits: 5, id: 167358 },
  { name: "Boston College", state: "MA", sat: 1507, admits: 16, id: 164924 },
  { name: "Tufts University", logo: "tufts", state: "MA", sat: 1513, admits: 11, id: 168148 },
  { name: "Emory University", state: "GA", sat: 1520, admits: 11, id: 139658 },
  { name: "New York University", logo: "nyu", state: "NY", sat: 1520, admits: 9, id: 193900 },
  {
    name: "University of Notre Dame",
    logo: "notredame",
    state: "IN",
    sat: 1520,
    admits: 11,
    id: 152080,
  },
  { name: "Washington University in St Louis", state: "MO", sat: 1530, admits: 12, id: 179867 },
  {
    name: "Northwestern University",
    logo: "northwestern",
    state: "IL",
    sat: 1533,
    admits: 8,
    id: 147767,
  },
  { name: "Dartmouth College", logo: "dartmouth", state: "NH", sat: 1534, admits: 5, id: 182670 },
  { name: "Yale University", logo: "yale", state: "CT", sat: 1534, admits: 4, id: 130794 },
  { name: "Cornell University", logo: "cornell", state: "NY", sat: 1535, admits: 9, id: 190415 },
  { name: "Brown University", logo: "brown", state: "RI", sat: 1546, admits: 5, id: 217156 },
  {
    name: "Carnegie Mellon University",
    logo: "cmu",
    state: "PA",
    sat: 1546,
    admits: 12,
    id: 211440,
  },
  { name: "Duke University", logo: "duke", state: "NC", sat: 1548, admits: 6, id: 198419 },
  {
    name: "Vanderbilt University",
    logo: "vanderbilt",
    state: "TN",
    sat: 1549,
    admits: 6,
    id: 221999,
  },
  {
    name: "Columbia University in the City of New York",
    logo: "columbia",
    state: "NY",
    sat: 1553,
    admits: 4,
    id: 190150,
  },
  { name: "Harvard University", logo: "harvard", state: "MA", sat: 1553, admits: 4, id: 166027 },
  { name: "Johns Hopkins University", state: "MD", sat: 1553, admits: 6, id: 162928 },
  {
    name: "Princeton University",
    logo: "princeton",
    state: "NJ",
    sat: 1553,
    admits: 5,
    id: 186131,
  },
  { name: "Rice University", state: "TX", sat: 1553, admits: 8, id: 227757 },
  { name: "Stanford University", logo: "stanford", state: "CA", sat: 1553, admits: 4, id: 243744 },
  {
    name: "University of Pennsylvania",
    logo: "penn",
    state: "PA",
    sat: 1553,
    admits: 5,
    id: 215062,
  },
  {
    name: "University of Chicago",
    logo: "uchicago",
    state: "IL",
    sat: 1554,
    admits: 4,
    id: 144050,
  },
  {
    name: "Massachusetts Institute of Technology",
    logo: "mit",
    state: "MA",
    sat: 1560,
    admits: 5,
    id: 166683,
  },
];

/** The states a student is likely near, from their time zone: nothing else says where they live. */
const NEAR: Record<string, string> = {
  east: "ME NH VT MA RI CT NY NJ PA DE MD DC VA WV NC SC GA FL OH MI IN KY",
  central: "TX OK KS NE SD ND MN IA MO AR LA MS AL TN WI IL",
  mountain: "CO UT AZ NM WY MT ID",
  pacific: "CA OR WA NV AK HI",
};

export function statesNear(timeZone: string | null): string[] {
  const z = timeZone ?? "";
  const key = /New_York|Detroit|Indiana|Kentucky|Toronto/.test(z)
    ? "east"
    : /Chicago|Menominee|North_Dakota|Winnipeg/.test(z)
      ? "central"
      : /Denver|Phoenix|Boise/.test(z)
        ? "mountain"
        : /Los_Angeles|Anchorage|Honolulu|Vancouver/.test(z)
          ? "pacific"
          : null;
  return key ? NEAR[key].split(" ") : [];
}

/** Up to `most` colleges whose average is above `from` and at or below `to`: the nearby ones first,
 *  and among those the most selective, which is what students look for in a ranking. */
export function collegesBetween(
  from: number,
  to: number,
  near: readonly string[] = [],
  most = 3
): CollegeSat[] {
  return COLLEGE_SAT.filter((c) => c.sat > from && c.sat <= to)
    .sort(
      (a, b) =>
        Number(near.includes(b.state)) - Number(near.includes(a.state)) || a.admits - b.admits
    )
    .slice(0, most)
    .sort((a, b) => a.sat - b.sat);
}
