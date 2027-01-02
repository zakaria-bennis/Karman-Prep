// What a phone shows of a portal's page while it is on its way (PortalLoading.tsx, TabSkeleton.tsx): how wide the
// page's name is, where its first panel starts and how tall its panels are. Measured at 390 wide on the seeded
// accounts (2027-01-02). What a panel holds differs by person, so the last one runs on past the screen's foot;
// what stands at the top of the screen is the same for everyone, and that is what would be seen to jump.
// No styles and no hooks here: a loading frame and a page may both read it.

export type Shape = {
  /** The page's name, in pixels wide; 0 when the page has none at its top. */
  name: number;
  /** From the name to the first panel, when it is not the portals' 20. */
  gap?: number;
  /** How tall the name's line is when a choice stands beside it. */
  line?: number;
  /** The panels stand this much further in, with a card's corner 24. */
  inset?: number;
  /** The panels from the top, in pixels tall. */
  panels: readonly number[];
};

const REST = 480;
const PLAIN: Shape = { name: 92, panels: [REST] };

const SHAPES: Record<"student" | "parent" | "tutor" | "admin", Record<string, Shape>> = {
  student: {
    today: { name: 71, panels: [94, 348, REST] },
    // the Library opens on its picture, with the first set's card under its name
    hero: { name: 0, gap: 89, inset: 4, panels: [167] },
    mistakes: { name: 114, panels: [151, 54, REST] },
    progress: { name: 91, panels: [52, REST] },
    rewards: { name: 90, panels: [52, REST] },
    account: { name: 88, panels: [76, 267, 155, REST] },
  },
  parent: {
    home: { name: 71, panels: [68, 148, 260, REST] },
    progress: { name: 91, panels: [52, 217, REST] },
    schedule: { name: 94, panels: [290, 145, REST] },
    guarantee: { name: 98, panels: [429, REST] },
    chat: { name: 63, panels: [52, 44, 373] },
    account: { name: 88, panels: [325, REST] },
  },
  tutor: {
    today: { name: 71, gap: 12, panels: [132, 298, REST] },
    students: { name: 92, line: 52, panels: [REST] },
    schedule: { name: 94, gap: 12, panels: [REST] },
    chat: { name: 63, line: 52, panels: [REST] },
    account: { name: 88, gap: 12, panels: [76, 228, 296, REST] },
  },
  // the admin's own name line stays on screen, so only its panels are drawn
  admin: {
    today: { name: 71, panels: [157, REST] },
    people: { name: 77, panels: [212, REST] },
    money: { name: 77, panels: [52, 529, REST] },
    cohorts: { name: 84, panels: [255, REST] },
    bank: { name: 101, panels: [52, 285, 116, REST] },
    leads: { name: 70, panels: [217, REST] },
    settings: { name: 86, panels: [296, 223, REST] },
  },
};
/** The page a portal opens on when its address names none. */
const FIRST = { student: "today", parent: "home", tutor: "today", admin: "today" } as const;

export type PortalName = keyof typeof SHAPES;

export function shapeOf(portal: PortalName, page?: string | null): Shape {
  return SHAPES[portal][page || FIRST[portal]] ?? PLAIN;
}
