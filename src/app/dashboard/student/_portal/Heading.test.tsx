// @vitest-environment jsdom
// Account's heading before the screen is known (Heading.tsx): the folder the address asked for, or,
// with none, both the phone's "Account" and the desktop's "Account / Profile", each marked for the
// width that shows it. jsdom applies no media queries, so this checks what is drawn and marked;
// first-paint.spec.ts checks that a real browser exposes only one.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Heading, accountEarly } from "./Heading";

afterEach(cleanup);

describe("accountEarly", () => {
  it("names the folder the address asked for, on any screen", () => {
    const early = accountEarly("plan", "practice", false);
    expect(early.trail).toMatchObject({ name: "Plan and billing", back: "Account" });
    expect(early.desk).toBeNull();
  });

  it("with none asked for, names Profile for a desktop", () => {
    expect(accountEarly(null, "practice", false)).toEqual({ trail: null, desk: "Profile" });
  });

  it("ignores a folder this student does not have", () => {
    expect(accountEarly("scholarship", "practice", false).trail).toBeNull();
    expect(accountEarly("scholarship", "cohort", true).trail).toMatchObject({
      name: "The Summit Scholarship",
    });
  });
});

describe("Heading", () => {
  it("draws one heading when the folder is known", () => {
    const { container } = render(<Heading back={null} name="Rewards" nameKey="rewards" />);
    expect([...container.querySelectorAll("h1")].map((h) => h.textContent)).toEqual(["Rewards"]);
    expect(container.querySelector("[data-only]")).toBeNull();
  });

  it("draws the phone's heading and the desktop's, each marked, with no box of its own", () => {
    const { container } = render(
      <Heading back={null} name="Account" nameKey="account" desk="Profile" />
    );
    const phone = container.querySelector('h1[data-only="phone"]');
    const desk = container.querySelector('[data-only="desk"]');
    expect(phone?.textContent).toBe("Account");
    expect(phone?.parentElement).toBe(container);
    // one line: the way back says where it leads, then this page's own name (PageBar.tsx)
    expect(desk?.querySelector("button")?.textContent).toBe("Account");
    expect(desk?.querySelector("h1")?.textContent).toBe("Profile");
    expect(desk?.querySelector("button")?.getAttribute("aria-label")).toBe("Back to Account");
    expect(desk?.parentElement).toBe(container);
  });
});
