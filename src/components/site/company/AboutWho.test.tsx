// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TRACK_RECORD } from "@/lib/marketing/offer";
import { TUTOR_PHOTOS } from "@/lib/marketing/tutors";
import AboutWho from "./AboutWho";

it("opens with the founder, then names every other tutor with a line", () => {
  const { container } = render(<AboutWho />);
  const founder = TUTOR_PHOTOS.filter((t) => t.founder);
  expect(founder).toHaveLength(1);
  expect(screen.getByAltText(founder[0].name)).toBeTruthy();
  const team = [...container.querySelectorAll(".aw-team li")];
  expect(team.map((li) => li.querySelector("h3")?.textContent)).toEqual(
    TUTOR_PHOTOS.filter((t) => !t.founder).map((t) => t.name)
  );
  for (const li of team) expect(li.querySelector("p")?.textContent).toBeTruthy();
});

it("says where the points come from, and leaves no slot unfilled", () => {
  const { container } = render(<AboutWho />);
  expect(container.textContent).toContain(TRACK_RECORD.sourceLabel);
  expect(container.textContent).not.toMatch(/[{}]|undefined/);
});
