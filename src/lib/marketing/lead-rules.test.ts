import { describe, expect, it } from "vitest";
import { nameSchema } from "@/lib/portal/settings-schemas";
import { inviteSchema } from "@/lib/page-studio/schemas";
import { detailsSchema } from "@/lib/reserve/schemas";
import { aboutSchema } from "@/lib/apply/schema";
import { searchTokens, tokenFilter } from "@/lib/admin/students";
import { matchesQuery } from "@/lib/admin/plans";
import { cleanName, okName, savedName, slotInWindow } from "./lead-rules";
import { schoolCallSchema } from "./school-call-schema";

describe("names on the call form", () => {
  it("takes letters, spaces, hyphens and apostrophes, and nothing else", () => {
    for (const ok of ["Amira", "O'Neil", "Anne-Marie", "José", "de la Cruz", "Zoë"])
      expect(okName(ok)).toBe(true);
    for (const bad of ["", "Zak4ria", "<script>", "Robert'); DROP TABLE leads;--", "-", "a@b"])
      expect(okName(bad)).toBe(false);
  });

  it("drops what a name cannot hold as it is typed", () => {
    expect(cleanName("Zak4ria9")).toBe("Zakria");
    expect(cleanName("<script>alert(1)</script>")).toBe("scriptalertscript");
    expect(cleanName("  -O'Neil")).toBe("O'Neil");
  });
});

// the curly apostrophe is the one an iPhone types; the others come with text pasted from elsewhere
const TYPED: [string, string][] = [
  ["O\u2019Neil", "O'Neil"],
  ["D\u2018Angelo", "D'Angelo"],
  ["O\u00B4Brien", "O'Brien"],
  ["Jean\u2010Luc", "Jean-Luc"],
  ["Anne\u2011Marie", "Anne-Marie"],
  ["Anne\u2013Marie", "Anne-Marie"],
  ["N\u2019Diaye D\u2019Souza", "N'Diaye D'Souza"],
  ["\u2019t Hooft", "'t Hooft"],
  ["Ng\u2019ang\u2019a", "Ng'ang'a"],
  [
    "\u05D2\u05F3\u05D5\u05E8\u05D2\u05F3 \u05D1\u05DF\u05BE\u05D3\u05D5\u05D3",
    "\u05D2'\u05D5\u05E8\u05D2' \u05D1\u05DF-\u05D3\u05D5\u05D3",
  ],
  ["Zo\u00EB de la Cruz", "Zo\u00EB de la Cruz"],
  ["Jose\u0301 Nu\u0303ez", "Jose\u0301 Nu\u0303ez"],
];

describe("an apostrophe or a hyphen in a name, however it was typed", () => {
  it("is kept as the plain one, in the field and by the server", () => {
    for (const [typed, plain] of TYPED) {
      expect(cleanName(typed), typed).toBe(plain);
      expect(okName(typed), typed).toBe(true);
      expect(savedName(`  ${typed}\n`), typed).toBe(plain);
    }
  });

  it("is saved without what cannot be seen, and with one space where a line broke", () => {
    expect(savedName("Ma\u200Bya\u00AD\n\tO\u2019Neil ")).toBe("Maya O'Neil");
  });

  it("is saved plain by every form that takes a name", () => {
    const [typed, plain] = TYPED[0];
    const seat = {
      reservationId: "11111111-1111-4111-8111-111111111111",
      parentName: `Sam ${typed}`,
      studentFirst: typed,
      phone: "5125550100",
    };
    expect(detailsSchema.parse(seat)).toMatchObject({
      parentName: `Sam ${plain}`,
      studentFirst: plain,
    });
    const school = {
      school: "Lakeview High",
      role: "Counselor",
      students: "250 to 500",
      start: "Just exploring",
      name: typed,
      email: "dana@lakeview.org",
    };
    expect(schoolCallSchema.parse(school).name).toBe(plain);
    const about = { name: typed, email: "dana@example.org", phone: "", adult: "yes" };
    expect(aboutSchema.parse(about).name).toBe(plain);
    expect(nameSchema.parse({ first: typed, last: typed })).toEqual({ first: plain, last: plain });
    expect(inviteSchema.parse({ firstName: typed })).toEqual({ firstName: plain });
  });

  it("is found by a search, whichever way it was typed or once saved", () => {
    expect(searchTokens("O\u2019Neil")).toEqual(["O'Neil"]);
    expect(tokenFilter("O'Neil")).toContain("last_name.ilike.%O_Neil%");
    expect(matchesQuery("o\u2019neil", ["Sam O'Neil"])).toBe(true);
    expect(matchesQuery("o'neil", ["Sam O\u2019Neil"])).toBe(true);
  });
});

describe("call slots", () => {
  const now = new Date("2026-11-13T18:00:00Z");
  it("accepts only an offered hour on a day from today to about a month ahead", () => {
    expect(slotInWindow("2026-11-15 9:00 am", now)).toBe(true);
    expect(slotInWindow("2026-11-15 11:00 pm", now)).toBe(true);
    expect(slotInWindow("2026-11-15 1:15 pm", now)).toBe(true);
    expect(slotInWindow("2026-11-15 11:45 pm", now)).toBe(true);
    expect(slotInWindow("2026-11-15 1:20 pm", now)).toBe(false);
    expect(slotInWindow("2026-11-15 3:00 am", now)).toBe(false);
    expect(slotInWindow("2026-10-01 9:00 am", now)).toBe(false);
    expect(slotInWindow("2027-03-01 9:00 am", now)).toBe(false);
    expect(slotInWindow("tomorrow", now)).toBe(false);
  });
});
