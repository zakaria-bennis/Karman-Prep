// What a portal shows of a page while it is on its way (PortalLoading.tsx, TabSkeleton.tsx): how wide the page's name
// is, where its first panel starts, and where its panels stand. Measured on the seeded accounts: a phone at 390, an
// iPad at 820 and 1180, a laptop at 1440 and 1920 (2027-01-02). What a panel holds differs by person; what stands at
// the top of the screen is the same for everyone, and that is what would be seen to jump.
// scripts/dev/loading-check.mjs measures every page against its shape again: run it when a page's top changes.
// No styles and no hooks here: a loading frame and a page may both read it.

/** A panel's height in pixels, or the rest of the window. */
export type Tall = number | "rest";
/** One panel as wide as the page, or columns: their widths as CSS draws them, then what each holds from the top. */
export type Row = Tall | readonly [cols: string, ...stacks: (readonly Tall[])[]];

/** The panels of a screen wider than a phone. */
export type Wide = {
  rows: readonly Row[];
  /** The panels are never wider than this, and stand in the middle. */
  max?: number;
  /** Between two panels, when it is not the portals' 12. */
  space?: number;
  /** Between two columns, when it is not that either. */
  apart?: number;
  /** The page's name, its line and the gap under it, where they differ from the phone's. */
  name?: number;
  line?: number;
  gap?: number;
};

export type Shape = {
  /** The page's name, in pixels wide; 0 when the page has none at its top. */
  name: number;
  /** From the name to the first panel, when it is not the portals' 20. */
  gap?: number;
  /** How tall the name's line is when a choice stands beside it. */
  line?: number;
  /** The panels stand this much further in, with a card's corner 24. */
  inset?: number;
  /** A phone's panels from the top, in pixels tall. */
  panels: readonly number[];
  /** An iPad, from 700 wide: the portals with their bar at the foot. */
  pad?: Wide;
  /** An iPad on its side, from 960 wide, where it differs. */
  side?: Wide;
  /** Beside the rail. */
  desk?: Wide;
};

const REST = 480;
const ONE: Wide = { rows: ["rest"] };
const PLAIN: Shape = { name: 92, panels: [REST], pad: ONE, desk: ONE };

const EVEN = "1fr 1fr";
const ACCOUNT = [76, 267, 155, 99, 52] as const;

/** The parent's top line: the children's names in one bar, which stands where an iPad has no title. */
const NAMES = { name: 0, line: 73 };
/** On a laptop the page and its title are 1180 wide, in the middle. */
const NAMES_WIDE = { line: 56, gap: 16, max: 1180 };

/** A student's first page: "Today", or "Homework" for one with a class. */
const HOMEWORK: Required<Pick<Shape, "pad" | "side" | "desk">> = {
  pad: { rows: [104, 188, "rest"] },
  side: { rows: [148, 374, "rest"] },
  desk: { rows: [148, ["320px 1fr", ["rest"], ["rest"]]] },
};

const SHAPES: Record<"student" | "parent" | "tutor" | "admin", Record<string, Shape>> = {
  student: {
    today: { name: 71, panels: [94, 348, REST], ...HOMEWORK },
    homework: {
      name: 92,
      panels: [REST],
      ...HOMEWORK,
      pad: { ...HOMEWORK.pad, name: 107 },
      desk: { ...HOMEWORK.desk, name: 107 },
    },
    // the Library opens on its picture: a phone has the first set's card under its name, a wider screen the picture alone
    hero: { name: 0, gap: 89, inset: 4, panels: [167], pad: { rows: [] }, desk: { rows: [] } },
    mistakes: {
      name: 114,
      panels: [151, 54, REST],
      pad: { rows: [165, 54, "rest"] },
      side: { rows: [165, 60, "rest"] },
      desk: { rows: [165, 60, "rest"] },
    },
    progress: {
      name: 91,
      panels: [52, REST],
      pad: { rows: [52, 415] },
      side: { rows: [52, ["1fr minmax(0, 980px) 1fr", [], [415], []]] },
      desk: { rows: [["1fr clamp(320px, 27vw, 420px)", ["rest"], [505, "rest"]]] },
    },
    rewards: {
      name: 90,
      panels: [52, REST],
      pad: { rows: [52, 547] },
      desk: { rows: [227, ["1fr 1.7fr 1.1fr", [370, 487], [851], [851]]] },
    },
    schedule: {
      name: 92,
      panels: [REST],
      pad: { rows: [[EVEN, [340], [340]], 204, 120] },
      side: { rows: [["400px 1fr", [230, 340, 120], [216]]] },
      desk: { rows: [["400px 1fr", [230, 340, 120], [216]]] },
    },
    chat: {
      name: 92,
      panels: [REST],
      pad: { name: 63, rows: ["rest"] },
      desk: { name: 63, rows: [["minmax(0, 760px) 1fr", ["rest"], []]] },
    },
    account: {
      name: 88,
      panels: [76, 267, 155, REST],
      pad: { max: 560, rows: ACCOUNT },
      desk: { name: 172, apart: 20, rows: [["340px minmax(0, 560px)", ACCOUNT, [266]]] },
    },
  },
  parent: {
    home: {
      name: 71,
      panels: [68, 148, 260, REST],
      pad: { ...NAMES, rows: [68, 148, 260, 324] },
      side: { rows: [68, 148, [EVEN, [464], [464]]] },
      desk: { ...NAMES_WIDE, rows: [68, 148, [EVEN, [544], [544]]] },
    },
    progress: {
      name: 91,
      panels: [52, 217, REST],
      pad: { ...NAMES, rows: [52, 229, 56, 487, 184] },
      side: { rows: [52, ["1fr minmax(0, 980px) 1fr", [], [229], []], 56, 487, 184] },
      desk: { ...NAMES_WIDE, rows: [["1fr 1.9fr 1fr", [588], [588], [588]], 487] },
    },
    schedule: {
      name: 94,
      panels: [290, 145, REST],
      pad: { ...NAMES, rows: [290, 145, 245] },
      side: { rows: [["2fr 1fr", [290], [290]], 245] },
      desk: { ...NAMES_WIDE, rows: [["2fr 1fr", [290], [290]], 245] },
    },
    guarantee: {
      name: 98,
      panels: [429, REST],
      pad: { ...NAMES, rows: [[EVEN, [338], [338]]] },
      desk: { ...NAMES_WIDE, name: 105, rows: [[EVEN, [320], [320]]] },
    },
    chat: {
      name: 63,
      panels: [52, 44, 373],
      pad: { ...NAMES, rows: [["227px 1fr", [52], []], "rest"] },
      desk: { ...NAMES_WIDE, rows: [["227px 1fr", [52], []], "rest"] },
    },
    account: {
      name: 88,
      panels: [325, REST],
      pad: { ...NAMES, rows: [325, 601, 414] },
      side: { rows: [[EVEN, [325, 601], [414, 511]]] },
      desk: { ...NAMES_WIDE, rows: [[EVEN, [325, 601], [414, 511]]] },
    },
  },
  tutor: {
    today: {
      name: 71,
      gap: 12,
      panels: [132, 298, REST],
      pad: { space: 14, rows: [132, 280, 95] },
      side: { space: 14, rows: [164, ["420px 1fr", [107], [420]]] },
      desk: { space: 14, rows: [164, ["420px 1fr", [107], [420]]] },
    },
    students: {
      name: 92,
      line: 52,
      panels: [REST],
      pad: { rows: [311] },
      desk: { gap: 20, rows: [245] },
    },
    schedule: {
      name: 94,
      gap: 12,
      panels: [REST],
      pad: { rows: [280] },
      side: { rows: [296] },
      desk: { rows: [296] },
    },
    homework: {
      name: 92,
      panels: [REST],
      pad: { name: 107, line: 44, rows: [116, 205] },
      desk: { name: 107, line: 44, gap: 20, rows: [116, 164] },
    },
    chat: {
      name: 63,
      line: 52,
      panels: [REST],
      pad: ONE,
      desk: { gap: 20, rows: [["minmax(0, 760px) 1fr", ["rest"], []]] },
    },
    account: {
      name: 88,
      gap: 12,
      panels: [76, 228, 296, REST],
      pad: { max: 560, rows: [76, 172, 296, 97, 97, 359] },
      desk: { apart: 20, rows: [["340px minmax(0, 560px)", [76, 172, 52], [296, 97, 97, 359]]] },
    },
  },
  // the admin's own name line stays on screen, so only its panels are drawn
  admin: {
    today: {
      name: 71,
      panels: [157, REST],
      pad: { rows: [229, 672, 225] },
      side: { rows: [["320px 1fr", [461], [672]], 225] },
      desk: { rows: [["320px 1fr", [461], [672]], 225] },
    },
    people: {
      name: 77,
      panels: [212, REST],
      pad: { rows: [172, 2000] },
      desk: { rows: [172, 2000] },
    },
    money: {
      name: 77,
      panels: [52, 529, REST],
      pad: { rows: [52, 431, 474, 56, 56] },
      side: { rows: [["432px 1fr", [52], []], 431, [EVEN, [474], [56, 56]]] },
      desk: { rows: [["432px 1fr", [52], []], 431, [EVEN, [474], [56, 56]]] },
    },
    cohorts: {
      name: 84,
      panels: [255, REST],
      pad: { rows: [177, 589, 373, 56] },
      desk: { rows: [177, 589, 373, 56] },
    },
    bank: {
      name: 101,
      panels: [52, 285, 116, REST],
      pad: { rows: [52, 208, 116, 556] },
      side: { rows: [["334px 1fr", [52], []], 208, 116, 556] },
      desk: { rows: [["334px 1fr", [52], []], 208, 116, 556] },
    },
    leads: {
      name: 70,
      panels: [217, REST],
      pad: { rows: [153, 2000] },
      desk: { rows: [153, 2000] },
    },
    settings: {
      name: 86,
      panels: [296, 223, REST],
      pad: { rows: [["minmax(0, 560px) 1fr", [296], []], 178, 300, 161, 647] },
      side: { rows: [["560px 1fr", [296], []], 178, [EVEN, [300], [300]], 647] },
      desk: { rows: [["340px 1fr", [296], []], 178, [EVEN, [300], [300]], 647] },
    },
  },
};
/** The page a portal opens on when its address names none. */
const FIRST = { student: "today", parent: "home", tutor: "today", admin: "today" } as const;

export type PortalName = keyof typeof SHAPES;

export function shapeOf(portal: PortalName, page?: string | null): Shape {
  return SHAPES[portal][page || FIRST[portal]] ?? PLAIN;
}
