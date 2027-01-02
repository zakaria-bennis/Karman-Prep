// @vitest-environment jsdom
// The bank's search never takes the page away: without a connection the words and the page stay, and it says so.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const find = vi.hoisted(() => vi.fn());
vi.mock("./search-actions", () => ({ findQuestions: find }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/bank",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../_portal/AdminPortal", () => ({ SearchGlyph: () => null }));
import BankSearch from "./BankSearch";

const hit = (i: number) => ({
  id: `q${i}`,
  stem: `Question ${i}`,
  domain: null,
  skill: "Lines",
  level: 2,
  publishStatus: null,
  archived: false,
});
const found = (n: number, more = false) => ({
  hits: Array.from({ length: n }, (_, i) => hit(i)),
  more,
  short: undefined,
});
beforeEach(() => {
  find.mockReset();
  render(<BankSearch q="" found={null} most={950} />);
});
afterEach(cleanup);
const box = () => screen.getByRole("searchbox", { name: "Search questions" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });

it.each([
  ["the connection is gone", () => find.mockRejectedValue(new TypeError("Failed to fetch"))],
  ["the server could not read", () => find.mockResolvedValue(null)],
])("says so and stays when %s", async (_, fail) => {
  fail();
  type("slope");
  expect(await screen.findByText("The search did not go through")).toBeTruthy();
  expect(box()).toHaveValue("slope");
  find.mockResolvedValue(found(2));
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("2 found")).toBeTruthy();
  expect(window.location.search).toBe("?q=slope");
});

it("reaches more than the first 50", async () => {
  find.mockResolvedValue(found(50, true));
  type("slope");
  fireEvent.click(await screen.findByRole("button", { name: "Show 50 more" }));
  await waitFor(() => expect(find).toHaveBeenLastCalledWith({ q: "slope", first: 100 }));
});

it("draws the newest answer only", async () => {
  let late: (v: unknown) => void = () => {};
  find.mockImplementationOnce(() => new Promise((r) => (late = r)));
  type("slop");
  await waitFor(() => expect(find).toHaveBeenCalledTimes(1));
  find.mockResolvedValue(found(3));
  type("slope");
  expect(await screen.findByText("3 found")).toBeTruthy();
  late(found(1));
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.getByText("3 found")).toBeTruthy();
});
