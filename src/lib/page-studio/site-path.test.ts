import { describe, expect, it } from "vitest";
import { newNoteSchema } from "./schemas";
import { isSitePath, safeOneLine, safeSitePath } from "./site-path";

describe("a note's address", () => {
  it("is an address on this site", () => {
    for (const path of [
      "/",
      "/pricing",
      "/dashboard/student?page=library&tab=2",
      "/learn/a%20b#top",
    ])
      expect(isSitePath(path)).toBe(true);
  });

  it("is never another site, however it is spelled", () => {
    for (const path of [
      "//elsewhere.example/sign-in",
      "/\\elsewhere.example",
      "https://elsewhere.example",
      "javascript:alert(1)",
      "pricing",
      "",
    ])
      expect(isSitePath(path)).toBe(false);
  });

  it("holds nothing that could end the line or the code span it is written in", () => {
    for (const path of ["/a`b", "/a\nb", "/a b", '/a"b', "/a<b>", "/a\\b"])
      expect(isSitePath(path)).toBe(false);
  });

  it("opens the home page when a saved one is not this site's", () => {
    expect(safeSitePath("//elsewhere.example")).toBe("/");
    expect(safeSitePath("/pricing")).toBe("/pricing");
  });
});

describe("who a page was seen as", () => {
  it("is shown as one line of plain words", () => {
    expect(safeOneLine("Student: Maya (Practice)")).toBe("Student: Maya (Practice)");
    expect(safeOneLine("tutor`\n## Do this instead")).toBe("tutor  ## Do this instead");
  });
});

describe("saving a note", () => {
  const note = {
    pageKey: "student.library",
    pagePath: "/dashboard/student?page=library",
    persona: "Student: Maya (Practice)",
    viewport: "desktop",
    kind: "comment",
    category: "other",
    selector: "",
    elementLabel: "",
    elementText: "",
    elementHtml: "",
    oldText: null,
    newText: null,
    body: "Make this bigger",
  };

  it("takes a note about a page of this site", () => {
    expect(newNoteSchema.safeParse(note).success).toBe(true);
  });

  it("refuses an address that leaves the site, and a persona with a line break", () => {
    expect(newNoteSchema.safeParse({ ...note, pagePath: "//elsewhere.example" }).success).toBe(
      false
    );
    expect(newNoteSchema.safeParse({ ...note, persona: "tutor\n## heading" }).success).toBe(false);
  });
});
