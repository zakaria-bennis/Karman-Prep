// @vitest-environment jsdom
// The admin's people page: a new invite starts as a teacher's, one sent again can be sent once more, a class
// handed on is said, and each name is read apart from the word beside it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ invite: vi.fn(), resend: vi.fn(), hand: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/school/teachers",
}));
vi.mock("../admin-actions", () => ({
  inviteMember: calls.invite,
  resendInvite: calls.resend,
  handClass: calls.hand,
  changeRole: vi.fn(),
  removeMember: vi.fn(),
  revokeInvite: vi.fn(),
}));
import { AddTeacher, HandOn, Invited, Team } from "./Team";
import { Told } from "./Told";

beforeEach(() => {
  calls.invite.mockResolvedValue({ ok: true, message: "Invite sent." });
  calls.resend.mockResolvedValue({ ok: true, message: "The email was not sent." });
  calls.hand.mockResolvedValue({ ok: true, message: "The class has a new teacher." });
});
afterEach(cleanup);
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("Add another asks for a teacher again, not the administrator invited before", async () => {
  render(<AddTeacher />);
  press("Add a teacher");
  press("Administrator");
  fireEvent.change(screen.getByLabelText("Their school email"), { target: { value: "a@b.org" } });
  press("Send invite");
  await screen.findByText("Invite sent.");
  expect(calls.invite).toHaveBeenCalledWith({ email: "a@b.org", role: "admin" });
  press("Add another");
  expect(screen.getByRole("button", { name: "Teacher" }).ariaPressed).toBe("true");
});

it("an invite whose email was not sent can be sent again", async () => {
  render(<Invited id="i" email="a@b.org" line="Teacher" />);
  press("Send a@b.org the invite again");
  await screen.findByText("The email was not sent.");
  expect(screen.getByRole("button", { name: "Send a@b.org the invite again" })).toBeTruthy();
});

it("says a class has its teacher, though its row is gone", async () => {
  render(
    <Told>
      <HandOn classId="c" name="Period 1" teachers={[{ userId: "u", name: "Joan Pike" }]} />
    </Told>
  );
  fireEvent.change(screen.getByLabelText("Teacher for Period 1"), { target: { value: "u" } });
  // a name picked by mistake hands nothing over
  expect(calls.hand).not.toHaveBeenCalled();
  press("Hand over");
  await waitFor(() =>
    expect(document.querySelector("[data-told]")?.textContent).toBe("The class has a new teacher.")
  );
});

it("reads a name apart from the word beside it", () => {
  render(
    <Team
      members={[
        { userId: "u", name: "Joan Pike", email: null, role: "teacher", you: true, classes: [] },
      ]}
    />
  );
  expect(screen.getByText("Joan Pike").textContent).toBe("Joan Pike You");
});

it("shows the email of two with one name, and says plainly that one has no classes", () => {
  const one = { name: "Joan Pike", role: "teacher" as const, you: false, classes: [] };
  render(
    <Team
      members={[
        { ...one, userId: "a", email: "a@b.org" },
        { ...one, userId: "b", email: "b@b.org" },
        { ...one, userId: "c", email: "c@b.org", name: "Kit Moss" },
      ]}
    />
  );
  expect(screen.getByText("a@b.org, no classes")).toBeTruthy();
  expect(screen.getByText("b@b.org, no classes")).toBeTruthy();
  expect(screen.getByText("No classes")).toBeTruthy();
});
