// @vitest-environment jsdom
// A school's window: an earlier last day takes Pro away sooner, so it asks with both days; a later one does not.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ time: vi.fn(), add: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./school-actions", () => ({
  setSchoolTime: m.time,
  addSchoolAdmin: m.add,
  closeSchool: vi.fn(),
  removeSchoolAdmin: vi.fn(),
  renameSchool: vi.fn(),
  settleRequest: vi.fn(),
}));
import type { SchoolOnFile } from "@/lib/admin/school-requests";
import { DOUBLE_MS } from "../_portal/client";
import { ManageSchool } from "./ManageSchool";

const school = {
  id: "s",
  name: "Cedar High",
  standing: "paid",
  until: "2099-06-30",
  closedAt: null,
  admins: [],
  invited: [],
} as unknown as SchoolOnFile;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const open = (until: string) => {
  render(<ManageSchool school={school} paidDay="2100-06-30" sameDay="2099-06-30" />);
  press("Manage");
  fireEvent.change(screen.getByLabelText(/^Last day/), { target: { value: until } });
  press("Change the day");
};
const aMomentLater = () => {
  const now = Date.now.bind(Date);
  vi.spyOn(Date, "now").mockImplementation(() => now() + DOUBLE_MS + 1);
};
beforeEach(() => {
  vi.resetAllMocks();
  m.time.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("asks before an earlier last day, naming both days and what the students lose", async () => {
  open("2099-01-10");
  expect(m.time).not.toHaveBeenCalled();
  expect(screen.getByText(/^Move the last day back/).textContent).toBe(
    "Move the last day back from June 30, 2099 to January 10, 2099? Its students lose Pro after January 10, 2099."
  );
  press("End it sooner"); // the second half of a double press
  expect(m.time).not.toHaveBeenCalled();
  aMomentLater();
  press("End it sooner");
  await waitFor(() =>
    expect(m.time).toHaveBeenCalledWith({
      schoolId: "s",
      until: "2099-01-10",
      paid: false,
      was: "2099-06-30",
      closed: false,
    })
  );
});

it("keeps the day when he leaves the question", () => {
  open("2099-01-10");
  press("Keep June 30, 2099");
  expect(screen.queryByText(/^Move the last day back/)).toBeNull();
  expect(m.time).not.toHaveBeenCalled();
});

it("moves to a later day at once", async () => {
  open("2099-12-31");
  await waitFor(() => expect(m.time).toHaveBeenCalledOnce());
});

it("asks the same when the earlier day is marked paid", () => {
  render(<ManageSchool school={school} paidDay="2100-06-30" sameDay="2099-06-30" />);
  press("Manage");
  fireEvent.change(screen.getByLabelText(/^Paid until/), { target: { value: "2099-01-10" } });
  press("Mark paid");
  expect(screen.getByText(/^Move the last day back/)).toBeTruthy();
});

it("adds a student as an administrator on the second press only", async () => {
  m.add.mockResolvedValueOnce({ ok: false, error: "They are a student here.", ask: true });
  m.add.mockResolvedValueOnce({ ok: true });
  render(<ManageSchool school={school} paidDay="2100-06-30" sameDay="2099-06-30" />);
  press("Manage");
  fireEvent.change(screen.getByLabelText(/^Add an administrator/), {
    target: { value: "d@example.com" },
  });
  press("Add");
  await screen.findByText("They are a student here.");
  expect(m.add).toHaveBeenLastCalledWith({ schoolId: "s", email: "d@example.com" });
  aMomentLater();
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Add them" }).disabled).toBe(false)
  );
  press("Add them");
  await waitFor(() => expect(m.add).toHaveBeenCalledTimes(2));
  expect(m.add.mock.lastCall![0].sure).toBe(true);
});
