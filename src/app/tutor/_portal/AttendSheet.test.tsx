// @vitest-environment jsdom
// Who came to a class, as Zoom recorded it: each student's times, who missed it, and what an admin is checking, with
// nothing to press. Invented names only.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const day = vi.hoisted(() => vi.fn());
vi.mock("./teach-actions", () => ({ actionClassDay: day }));
import { AttendSheet } from "./AttendSheet";

const at = (hour: number, minute = 0) => new Date(2026, 11, 28, hour, minute).toISOString();
const came = (from: string, to: string, late = 0) => ({ from, to, late });
const member = (name: string, over: object = {}) => ({
  ...{ id: name, name, here: null, asking: false, came: null, absent: 0 },
  ...over,
});
const DAY = { stand: "held", waits: false, tutor: null, members: [] as object[] };
const show = async (over: object) => {
  day.mockResolvedValueOnce({ ok: true, value: { ...DAY, ...over } });
  render(<AttendSheet of={{ id: "k1", start: at(16), who: "Monday class" }} onClose={() => {}} />);
  await waitFor(() => expect(screen.queryByText("Opening")).toBeNull());
};
const rows = () => screen.getAllByRole("listitem").map((x) => x.textContent);

beforeEach(() => {
  day.mockReset();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(async () => {
  cleanup();
  // the sheet's own step in the browser's history is taken back a moment later
  await new Promise((r) => setTimeout(r, 30));
  vi.unstubAllGlobals();
});

it("says when each was there, who missed it, and whom an admin is checking on", async () => {
  await show({
    tutor: came(at(15, 58), at(17)),
    members: [
      member("Ana Test", { here: true, came: came(at(16, 3), at(17), 3) }),
      member("Ben Test", { here: false, absent: 4 }),
      member("Cleo Test", { asking: true }),
    ],
  });
  expect(screen.getByRole("heading")).toHaveTextContent(/^Monday class, .+, 4:00 PM$/);
  expect(screen.getByText(/^You were there 3:58 to 5:00 PM/)).toBeInTheDocument();
  const [ana, ben, cleo] = rows();
  expect(ana).toMatch(/Ana Test4:03 to 5:00 PM.*Here$/);
  expect(ben).toMatch(/4 missed\. The guarantee allows \d+\.Missed$/);
  expect(cleo).toMatch(/An admin is checkingNot sure$/);
  // only its x
  expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["Close"]);
});

it("calls nobody missing while Zoom's record isn't in, or an admin is checking the class", async () => {
  const members = [member("Ana Test")];
  await show({ stand: "waiting", waits: true, members });
  expect(screen.getByText("Zoom's record isn't in yet.")).toBeInTheDocument();
  expect(rows()).toEqual([expect.stringMatching(/Ana TestNot yet$/)]);
  cleanup();
  await show({ stand: "checking", members });
  expect(screen.getByText("An admin is checking this.")).toBeInTheDocument();
  expect(screen.queryByText("Missed")).toBeNull();
});

it("says when it wasn't held, when nobody was in it, and when it isn't over", async () => {
  await show({ stand: "not_held", members: [member("Ana Test")] });
  expect(screen.getByText("Not held.")).toBeInTheDocument();
  expect(screen.queryByRole("list")).toBeNull();
  cleanup();
  await show({});
  expect(screen.getByText("Nobody was in this class. It was held.")).toBeInTheDocument();
  cleanup();
  await show({ stand: null, members: [member("Ana Test")] });
  expect(screen.getByText("Who came shows here once the class is over.")).toBeInTheDocument();
});

it("says why it did not open, and tries again", async () => {
  day.mockResolvedValueOnce({ ok: false, error: "That didn't load. Try again." });
  await show({});
  // the refusal came first: the class is what Try again brings
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/Nobody was in this class/)).toBeInTheDocument();
});
