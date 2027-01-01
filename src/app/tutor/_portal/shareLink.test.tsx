// @vitest-environment jsdom
// Share link on Code always says what came of it: copied, or that it can't be and here is the link.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../affiliate-actions", () => ({}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    readOnly: false,
    students: [{ id: "u1", clerkId: "c1", name: "Ana Test", first: "Ana" }],
    seats: { code: "AB12", active: true, status: "active", used: 0, limit: 40 },
  }),
}));

import Code from "./Code";

const copy = vi.fn();
const phone = (share?: unknown) => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  Object.defineProperty(navigator, "share", { value: share, configurable: true });
};
const press = () => {
  render(<Code onGo={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Share link" }));
};
beforeEach(() => {
  copy.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText: copy }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("copies the link on a phone whose share sheet never opens", async () => {
  // what a browser with nothing to share to answers at once
  phone(() => Promise.reject(new DOMException("Share canceled", "AbortError")));
  press();
  expect(await screen.findByText("Link copied")).toBeTruthy();
  cleanup();
  phone(() => Promise.reject(new DOMException("No", "NotAllowedError")));
  press();
  expect(await screen.findByText("Link copied")).toBeTruthy();
});

it("shows the link when it can't be copied either", async () => {
  phone();
  copy.mockRejectedValue(new DOMException("No", "AbortError"));
  press();
  expect(await screen.findByText(/Copying isn't allowed here\. Your link is .*AB12/)).toBeTruthy();
});

it("says nothing once a share sheet was used or closed, and never that it copied", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  let close = (_: unknown) => {};
  phone(() => new Promise((_, no) => (close = no)));
  press();
  vi.setSystemTime(Date.now() + 3000);
  close(new DOMException("Share canceled", "AbortError"));
  await new Promise((r) => setTimeout(r, 20));
  expect(copy).not.toHaveBeenCalled();
  expect(screen.queryByText("Link copied")).toBeNull();
  cleanup();
  phone(async () => undefined);
  press();
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.queryByText("Link copied")).toBeNull();
});

it("asking to remove a student starts on the question, so a second Enter removes nobody", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  render(<Code onGo={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Remove Ana Test" }));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Remove this student?" })).toHaveFocus()
  );
});
