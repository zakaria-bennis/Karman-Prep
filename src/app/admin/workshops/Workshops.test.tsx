// @vitest-environment jsdom
// A workshop that is over, opened by a link from Money: who taught it is chosen there, until its tutor said it was
// held. Invented rows.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ save: vi.fn(), refresh: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("./actions", () => ({
  saveWorkshop: h.save,
  addWorkshop: vi.fn(),
  callOffWorkshop: vi.fn(),
  saveRecording: vi.fn(),
}));

import Workshops from "./Workshops";

const past = {
  ...{ id: "w1", key: "weekly-2027-01-03", title: "Grammar", hostId: null, hostName: null },
  ...{ startsAt: "2026-01-03T23:00:00Z", endsAt: "2026-01-04T00:00:00Z", joinUrl: null },
  ...{ recordingUrl: null, cancelled: false, people: [] },
};
const page = (event: object = {}, held: string[] = []) =>
  render(
    <Workshops
      ahead={[]}
      past={[{ ...past, ...event }]}
      hosts={[{ id: "t1", name: "Ana" }]}
      held={held}
      open="w1"
    />
  );
beforeEach(() => {
  vi.clearAllMocks();
  h.save.mockResolvedValue({ ok: true, message: "Saved." });
});
afterEach(cleanup);

it("opens the one it was sent to, and saves who taught it", async () => {
  page();
  fireEvent.change(screen.getByLabelText("Taught by"), { target: { value: "t1" } });
  fireEvent.click(screen.getByRole("button", { name: "Save who taught it" }));
  expect(await screen.findByText("Saved.")).toBeInTheDocument();
  expect(h.save).toHaveBeenCalledWith({
    which: { id: "w1" },
    title: "Grammar",
    hostId: "t1",
    joinUrl: "",
  });
  expect(h.refresh).toHaveBeenCalled();
});

it("keeps who taught it once they said it was held", () => {
  page({ hostId: "t1", hostName: "Ana" }, ["w1"]);
  expect(screen.getByText("Ana said it was held.")).toBeInTheDocument();
  expect(screen.queryByLabelText("Taught by")).toBeNull();
});

it("names a tutor who no longer teaches, and not nobody", () => {
  page({ hostId: "t9", hostName: "Cy" });
  expect(screen.getByLabelText("Taught by")).toHaveDisplayValue("Cy");
});
