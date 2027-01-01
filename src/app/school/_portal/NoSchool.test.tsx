// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

/** Whom the school portal sends someone to when it does not open for them (founder, 2026-12-31). */
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({
  useSignOut: () => ({ signOutTo: vi.fn(), leaving: false, stuck: false }),
}));

import { NoSchool } from "./NoSchool";

const show = (closed: { name: string; admin: boolean } | null) =>
  render(<NoSchool email="dana@lakeview.org" closed={closed} home="/tutor" viewing={false} />);

it("sends a closed school's teacher to their school's IT department, never to us", () => {
  show({ name: "Lakeview High", admin: false });
  expect(screen.getByText(/contact your school's IT department/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Email billing" })).toBeNull();
  expect(document.body.textContent).not.toContain("@karmanprep.com");
});

it("gives a closed school's administrator the billing address", () => {
  show({ name: "Lakeview High", admin: true });
  expect(screen.getByText(/contact billing@karmanprep\.com/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Email billing" })).toBeTruthy();
});

it("sends an account with no school to the IT department", () => {
  show(null);
  expect(screen.getByText(/dana@lakeview\.org.*IT department for access/)).toBeTruthy();
});
