// The portals draw the admin's "view as" notice on the server (so Exit works before scripts start); the
// rest of the site asks for it in the browser. Every area listed must really draw it, or an admin
// viewing as someone would lose the way out there.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { serverDrawsViewAs, VIEW_AS_SERVER_AREAS } from "./view-as-areas";

const root = join(__dirname, "../../..");

describe("where the server draws the view-as notice", () => {
  it.each(VIEW_AS_SERVER_AREAS.map((a) => [a.prefix, a.layout]))(
    "%s: its layout (%s) draws it",
    (_prefix, layout) => {
      const src = readFileSync(join(root, layout), "utf8");
      expect(src).toContain('import ViewAsBanner from "@/components/admin/ViewAsBanner"');
      expect(src).toContain("<ViewAsBanner />");
    }
  );

  it("covers the portals and leaves the public site to the browser", () => {
    for (const p of ["/admin", "/admin/people/1", "/dashboard/student", "/learn/exam/x", "/tutor"])
      expect(serverDrawsViewAs(p)).toBe(true);
    for (const p of ["/school", "/school/classes", "/dashboard/parent"])
      expect(serverDrawsViewAs(p)).toBe(true);
    for (const p of [
      "/",
      "/pricing",
      "/tutors/welcome",
      "/learning",
      "/school/board/1",
      "/onboarding",
    ])
      expect(serverDrawsViewAs(p)).toBe(false);
  });
});
