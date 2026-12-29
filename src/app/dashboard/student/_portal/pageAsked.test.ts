// The page an address opens. An old link to Chat still answers after a refund.
import { expect, it } from "vitest";
import { pageAsked } from "./pageAsked";
import { PLANS, TODAY_MENU, menuOf } from "./plans";

const none = { homework: null };

it("opens a tab the student has, and their home for anything else", () => {
  expect(pageAsked("progress", null, TODAY_MENU, none)).toBe("progress");
  expect(pageAsked("settings", null, TODAY_MENU, none)).toBe("account");
  expect(pageAsked("nowhere", null, TODAY_MENU, none)).toBe("homework");
  expect(pageAsked("chat", null, PLANS.cohort, none)).toBe("chat");
});

it("an old link to Chat opens it for a refunded student, who has no Chat tab", () => {
  expect(TODAY_MENU.rail).not.toContain("chat");
  expect(pageAsked("chat", null, TODAY_MENU, { ...none, refundedChat: "closed" })).toBe("chat");
  // a student who never had one goes home, as before
  expect(pageAsked("chat", null, TODAY_MENU, none)).toBe("homework");
  expect(pageAsked("chat", null, TODAY_MENU, null)).toBe("homework");
});

it("placed in a class again, they have the tab", () => {
  expect(pageAsked("chat", null, menuOf("practice", false, true, false, true), none)).toBe("chat");
});
