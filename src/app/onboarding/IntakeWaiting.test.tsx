// @vitest-environment jsdom
// The intake's waiting frame keeps the welcome's places (IntakeWaiting.tsx), and the page puts it in the
// Suspense around the intake, so the landscape is drawn before the server's reads finish.
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { IntakeWaiting } from "./IntakeWaiting";

afterEach(cleanup);

describe("the intake while it is read", () => {
  it("holds the fox's place, his words' place and the button's place", () => {
    render(<IntakeWaiting />);
    const frame = screen.getByRole("status", { name: "Loading" });
    const fox = frame.querySelector(".ob-moment span") as HTMLElement;
    expect([fox.style.width, fox.style.height]).toEqual(["132px", "141px"]);
    expect(frame.querySelectorAll(".ob-say i")).toHaveLength(2);
    expect(frame.querySelector(".ob-go .btn")).not.toBeNull();
  });

  it("is the fallback of the Suspense inside the landscape, not a page of its own", () => {
    const page = readFileSync("src/app/onboarding/page.tsx", "utf8");
    expect(page).toMatch(/<SitePage[^>]*>\s*<Suspense fallback={<IntakeWaiting \/>}>/);
  });
});
