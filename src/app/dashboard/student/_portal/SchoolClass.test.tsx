// @vitest-environment jsdom
// Joining a class from an account with a last name only: the server asks for the first name, and the page used to
// repeat the question with no place to answer it.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const join = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams("class=LKV3PQ"),
}));
vi.mock("@/lib/portal/settings-people-actions", () => ({ actionJoinClass: join }));
vi.mock("@/lib/portal/settings-actions", () => ({ actionSaveName: vi.fn() }));
vi.mock("./portalData", () => ({ usePortalData: () => ({ name: "Khan" }) }));

import { SchoolClass } from "./SchoolClass";

afterEach(cleanup);

it("asks for the missing first name where the code is typed, and joins with it", async () => {
  join
    .mockResolvedValueOnce({ ok: false, nameless: true, error: "Type your name first." })
    .mockResolvedValueOnce({ ok: true, joined: "Period 2 at Riverton" });
  render(<SchoolClass state={null} onChange={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Join" }));
  const first = await screen.findByLabelText("First name");
  expect(screen.getByLabelText("Last name")).toHaveValue("Khan");
  fireEvent.change(first, { target: { value: "Ali" } });
  fireEvent.click(screen.getByRole("button", { name: "Join" }));
  expect(await screen.findByText(/You joined Period 2 at Riverton/)).toBeInTheDocument();
  expect(join).toHaveBeenLastCalledWith({ code: "LKV3PQ", name: { first: "Ali", last: "Khan" } });
});
