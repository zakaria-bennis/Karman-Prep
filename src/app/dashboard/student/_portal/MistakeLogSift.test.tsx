// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

// a signed-in student's page, not the sample one
vi.mock("./portalData", () => ({ usePortalData: () => ({}) }));

import { Sifts } from "./MistakeLogSift";
import { NO_SIFT } from "./mistakeLogData";

afterEach(cleanup);

it("offers the Challenge among the activities, now that it is in the log (founder, 2026-12-28)", () => {
  const onSift = vi.fn();
  render(<Sifts sift={NO_SIFT} onSift={onSift} />);
  fireEvent.click(screen.getByRole("button", { name: "All activities" }));
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Challenge questions" }));
  expect(onSift).toHaveBeenCalledWith({ ...NO_SIFT, modes: ["challenge"] });
});
