// @vitest-environment jsdom
// Session mode comes after the portal's first screen (SessionLater.tsx): it says it is loading until it is here, and
// offers another try when it did not come. Invented names only.
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ fails: true }));
vi.mock("./SessionMode", () => ({
  get default() {
    if (h.fails) throw new Error("no connection");
    return ({ view }: { view: { first: string } }) => <p>Teaching {view.first}</p>;
  },
}));
vi.mock("./useStudentView", () => ({
  useStudentView: () => [{ state: "ready", view: { clerkId: "c1", first: "Ana" } }, vi.fn()],
}));
vi.mock("./PlanOff", () => ({ PlanOff: () => null, planOff: () => false }));
vi.mock("./tutorData", () => ({ useTutor: () => ({}) }));

import SessionLater from "./SessionLater";

afterEach(cleanup);

it("waits, offers another try when it did not come, and opens at once the next time", async () => {
  const page = <SessionLater clerkId="c1" bookingId="b1" onGo={vi.fn()} />;
  render(page);
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  const again = await screen.findByRole("button", { name: "Try again" });
  h.fails = false;
  fireEvent.click(again);
  expect(await screen.findByText("Teaching Ana")).toBeInTheDocument();
  cleanup();
  render(page);
  expect(screen.getByText("Teaching Ana")).toBeInTheDocument();
});
