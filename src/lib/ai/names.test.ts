import { describe, expect, it } from "vitest";
import { coverOf, withoutDetails } from "./names";

describe("what names a person", () => {
  it("leaves as a label and comes back as the name, in every string of the answer", () => {
    const c = coverOf({ S1: ["Will", "Stone"], T1: ["José", "Reyes"] });
    expect(c.hide("Will said jose will help Will's sister. STONE fell on a stone.")).toBe(
      "S1 said T1 will help S1's sister. S1-Last fell on a stone."
    );
    expect(c.back({ a: ["S1's turn", 4], b: null, c: "T1-Last and S10" })).toEqual({
      a: ["Will's turn", 4],
      b: null,
      c: "Reyes and S10",
    });
  });
  it("covers a school, and gives it back", () => {
    const c = coverOf();
    const sent = c.hide(
      "i go to Lincoln High and she is at Saint Mary's Academy. Khan Academy helps."
    );
    expect(sent).toBe("i go to [school 1] and she is at [school 2]. Khan Academy helps.");
    expect(c.back("At [school 1]")).toBe("At Lincoln High");
  });
  it("puts nothing back when nothing was taken out", () => {
    expect(coverOf({ S1: ["Maya"] }).back("the sum S1")).toBe("the sum S1");
  });
  it("takes out every way to reach or find somebody", () => {
    expect(
      withoutDetails(
        "a.b@c.co, (555) 123-4567 or +44 20 7946 0958, https://insta.test/maya?x=1, snapchat.com/add/maya, @maya.c"
      )
    ).toBe("[email], [number] or [number], [link], [link to a social app], [handle]");
    expect(withoutDetails("id 11111111-1111-4111-8111-111111111111 user_2abcDEF345ghiJKL67")).toBe(
      "id [id] [id]"
    );
  });
  it("leaves mathematics alone", () => {
    for (const s of [
      "the mean of 12 14 15 18 20 21 is 16.67",
      "3.14159265358979 x 1,250,000 = 3926990",
      "f(x) = 2x^2 - 3x + 10, x = 1200 or 3400",
      "y = 555 - 1234",
    ])
      expect(coverOf({ S1: ["Maya"] }).hide(s)).toBe(s);
  });
});
