// @vitest-environment jsdom
// The admin's people page: a new invite starts as a teacher's, one sent again can be sent once more, a class
// handed on is said, and each name is read apart from the word beside it.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { startTransition } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { settled } from "@/test/until";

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
import { useAct } from "./act";
import { AddTeacher, HandOn, Invited, sorted, Team } from "./Team";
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
  await settled();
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
        {
          userId: "u",
          name: "Joan Pike",
          email: null,
          role: "teacher",
          you: true,
          classes: [],
          students: 0,
        },
      ]}
    />
  );
  expect(screen.getByText("Joan Pike").textContent).toBe("Joan Pike You");
});

it("shows the email of two with one name, and says plainly that one has no classes", () => {
  const one = { name: "Joan Pike", role: "teacher" as const, you: false, classes: [], students: 0 };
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

it("what was wrong with one address is not said of the next", async () => {
  calls.invite.mockResolvedValueOnce({ ok: false, message: "This account already has access." });
  render(<AddTeacher />);
  press("Add a teacher");
  const box = screen.getByLabelText("Their school email");
  fireEvent.change(box, { target: { value: "a@b.org" } });
  press("Send invite");
  await screen.findByRole("alert");
  await settled();
  fireEvent.change(box, { target: { value: "c@b.org" } });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("two of one name: what is asked says which, and so does the closed list", () => {
  const liam = (n: number) => ({
    userId: `u${n}`,
    name: "Liam Gray",
    email: `liam${n}@school.test`,
    role: "teacher" as const,
    you: false,
    classes: [],
    students: 0,
  });
  render(<Team members={[liam(1), liam(2)]} />);
  fireEvent.click(screen.getAllByRole("button")[1]);
  press("Remove");
  expect(screen.getByRole("dialog").textContent).toContain(
    "Liam Gray (liam2@school.test) will no longer have access"
  );
  cleanup();
  const teachers = [{ userId: "u", name: "Liam Gray (l@school.test)", email: "l@school.test" }];
  render(<HandOn classId="c" name="Period 1" teachers={teachers} />);
  expect(screen.queryByText("l@school.test")).toBeNull();
  fireEvent.change(screen.getByLabelText("Teacher for Period 1"), { target: { value: "u" } });
  expect(screen.getByText("l@school.test")).toBeTruthy();
});

it("the next press is taken while the last change is still loading", async () => {
  const held: (() => void)[] = [];
  const Hold = () => {
    const act = useAct();
    return (
      <button
        type="button"
        aria-busy={act.pending || undefined}
        onClick={() =>
          act.run(calls.invite, () => startTransition(() => new Promise<void>((r) => held.push(r))))
        }
      >
        Go
      </button>
    );
  };
  calls.invite.mockClear();
  render(<Hold />);
  press("Go");
  await waitFor(() => expect(held).toHaveLength(1));
  press("Go");
  await waitFor(() => expect(calls.invite).toHaveBeenCalledTimes(2));
  await act(async () => held.forEach((done) => done()));
});

it("sorts by a column: numbers from the most, names from A, and a second press turns it round", () => {
  const m = (name: string, classes: number, students: number) => ({
    userId: name,
    name,
    email: null,
    role: "teacher" as const,
    you: false,
    classes: Array.from({ length: classes }, (_, i) => ({
      id: `${name}${i}`,
      name: "P",
      students: 1,
    })),
    students,
  });
  const all = [m("Cal", 1, 40), m("Ana", 3, 20), m("Ben", 2, 60)];
  expect(sorted(all, "students", true).map((x) => x.name)).toEqual(["Ben", "Cal", "Ana"]);
  expect(sorted(all, "classes", false).map((x) => x.name)).toEqual(["Cal", "Ben", "Ana"]);
  expect(sorted(all, "name", false).map((x) => x.name)).toEqual(["Ana", "Ben", "Cal"]);
});
