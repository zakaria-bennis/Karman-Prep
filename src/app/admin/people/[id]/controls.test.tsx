// @vitest-environment jsdom
// A person's small controls: each asks with what will happen, and a note half typed is there when he comes back.
// Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  place: vi.fn(),
  role: vi.fn(),
  end: vi.fn(),
  note: vi.fn(),
  tutor: vi.fn(),
  out: vi.fn(),
  unlink: vi.fn(),
  link: vi.fn(),
  retake: vi.fn(),
  away: vi.fn(),
  comp: vi.fn(),
  term: vi.fn(),
  start: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../../impersonation-actions", () => ({ actionImpersonateUser: vi.fn() }));
vi.mock("../actions", () => ({
  addNote: m.note,
  assignTutor: m.tutor,
  giveRetake: m.retake,
  linkFamily: m.link,
  placeInClass: m.place,
  setRole: m.role,
  takeOutOfClass: m.out,
  takeTutorAway: m.away,
  unlinkFamily: m.unlink,
}));
vi.mock("../plan-actions", () => ({
  actionChangePlan: m.term,
  actionCompPlan: m.comp,
  actionEndComp: m.end,
}));
vi.mock("../start-actions", () => ({ actionSetStart: m.start, actionVoidStart: m.start }));
import { sayYes } from "../../_portal/__tests__/say-yes";
import {
  ClassControls,
  FamilyControls,
  MoreControls,
  NoteForm,
  PlanControls,
  TutorControls,
  UnlinkButton,
} from "./PersonControls";
import { StartSet } from "./StartSet";
import { StartVoid } from "./StartVoid";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const classes = [{ id: "tue", name: "Tuesday", seats: 6, filled: 1 }];
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  for (const f of Object.values(m)) f.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

const pick = () => fireEvent.change(screen.getByLabelText("Class"), { target: { value: "tue" } });

it("has no class chosen at first, and asks before it places or moves someone", async () => {
  const { rerender } = render(
    <ClassControls
      userId="u"
      name="Maya Reed"
      current={{ id: "mon", name: "Monday" }}
      classes={classes}
    />
  );
  expect(screen.getByLabelText<HTMLSelectElement>("Class").value).toBe("");
  expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
  pick();
  press("Move");
  await screen.findByText("They leave Monday, and are emailed about the new class.");
  expect(m.place).not.toHaveBeenCalled();
  await sayYes("Move Maya Reed to Tuesday?", "Move them");
  await waitFor(() => expect(m.place).toHaveBeenCalledWith({ userId: "u", cohortId: "tue" }));
  rerender(<ClassControls key="2" userId="u" name="Maya Reed" current={null} classes={classes} />);
  expect(screen.getByRole("button", { name: "Place" })).toBeDisabled();
  pick();
  press("Place");
  await screen.findByText("They are emailed about the class.");
  expect(m.place).toHaveBeenCalledTimes(1);
  await sayYes("Place Maya Reed in Tuesday?", "Place them");
  await waitFor(() => expect(m.place).toHaveBeenCalledTimes(2));
});

it("keeps every word of a note that is too long, says by how much, and does not send it", () => {
  render(<NoteForm userId="u" />);
  const field = screen.getByLabelText<HTMLTextAreaElement>("New note");
  expect(field.maxLength).toBe(-1); // the browser would cut it without a word
  fireEvent.change(field, { target: { value: "a".repeat(1500) } });
  expect(screen.queryByText(/letters/)).toBeNull();
  fireEvent.change(field, { target: { value: "a".repeat(1950) } });
  expect(screen.getByText("1,950 of 2,000 letters.")).toBeInTheDocument();
  fireEvent.change(field, { target: { value: "a".repeat(2012) } });
  expect(screen.getByText("12 letters too many. It holds 2,000.")).toBeInTheDocument();
  expect(field.value).toHaveLength(2012);
  expect(screen.getByRole("button", { name: /note/i })).toBeDisabled();
});

it("says what ending a plan does", async () => {
  render(
    <PlanControls
      userId="u"
      name="Maya Reed"
      comps={[{ id: "g", label: "Pro" }]}
      subscription={null}
    />
  );
  press("End Pro");
  await screen.findByText(/^It stops now\./);
  expect(m.end).not.toHaveBeenCalled();
  await sayYes("End the Pro you gave Maya Reed?", "End Pro");
  await waitFor(() => expect(m.end).toHaveBeenCalledWith({ grantId: "g" }));
});

it("says what an admin may do before it makes one", async () => {
  render(
    <MoreControls
      userId="u"
      name="Maya Reed"
      role="student"
      student={false}
      retakes={0}
      school={null}
    />
  );
  fireEvent.change(screen.getByLabelText("Role"), { target: { value: "admin" } });
  press("Change role");
  await screen.findByText(/^They can see and change everything here/);
  expect(m.role).not.toHaveBeenCalled();
  await sayYes("Make Maya Reed an admin?", "Make them an admin");
  await waitFor(() => expect(m.role).toHaveBeenCalledWith({ userId: "u", role: "admin" }));
});

it("keeps a half-typed note for when he comes back, and opens the fold it is in", async () => {
  const page = (id: string) =>
    render(
      <details>
        <NoteForm userId={id} />
      </details>
    );
  const field = () => screen.getByLabelText<HTMLTextAreaElement>("New note");
  page("u");
  fireEvent.change(field(), { target: { value: "Call the mother" } });
  cleanup();
  page("someone-else");
  expect(field().value).toBe("");
  expect(field().closest("details")!.open).toBe(false);
  cleanup();
  page("u");
  expect(field().value).toBe("Call the mother");
  expect(field().closest("details")!.open).toBe(true);
  fireEvent.submit(field().closest("form")!);
  await waitFor(() => expect(field().value).toBe(""));
  expect(window.sessionStorage.length).toBe(0);
});

it("asks before it takes a class, a tutor or a parent from someone, by name", async () => {
  render(
    <ClassControls
      userId="u"
      name="Maya Reed"
      current={{ id: "mon", name: "Monday" }}
      classes={[]}
    />
  );
  press("Take out");
  await sayYes("Take Maya Reed out of Monday?", "Take them out");
  await waitFor(() => expect(m.out).toHaveBeenCalledTimes(1));
  cleanup();

  const tutors = [{ id: "t", name: "Tia West", calendar: true }];
  render(
    <TutorControls
      userId="u"
      name="Maya Reed"
      current={{ id: "k", name: "Kwame Park" }}
      tutors={tutors}
    />
  );
  press("Change tutor");
  await screen.findByText("Kwame Park stops being their tutor.");
  expect(m.tutor).not.toHaveBeenCalled();
  await sayYes("Give Maya Reed to Tia West?", "Change tutor");
  await waitFor(() => expect(m.tutor).toHaveBeenCalledWith({ userId: "u", tutorId: "t" }));
  cleanup();
  // a first tutor takes nobody away: no question
  render(<TutorControls userId="u" name="Maya Reed" current={null} tutors={tutors} />);
  press("Give tutor");
  await waitFor(() => expect(m.tutor).toHaveBeenCalledTimes(2));
  cleanup();

  render(
    <UnlinkButton parent={{ id: "p", name: "Ann Reed" }} student={{ id: "u", name: "Maya Reed" }} />
  );
  press("Unlink");
  await sayYes("Unlink Ann Reed from Maya Reed?", "Unlink them");
  await waitFor(() => expect(m.unlink).toHaveBeenCalledWith({ parentId: "p", studentId: "u" }));
});

it("asks before it changes how someone pays", async () => {
  render(
    <PlanControls
      userId="u"
      name="Maya Reed"
      comps={[]}
      subscription={{ id: "s", term: "quarter" }}
    />
  );
  press("Change term");
  await screen.findByText("They pay for it every 3 months from now on.");
  expect(m.term).not.toHaveBeenCalled();
  await sayYes("Change how Maya Reed pays for Pro?", "Change it");
  await waitFor(() => expect(m.term).toHaveBeenCalled());
});

const why = (name: RegExp) => screen.getByLabelText<HTMLInputElement>(name);
it.each([
  [
    "a plan",
    "Give a plan",
    (who: string) => <PlanControls userId={who} name="Maya" comps={[]} subscription={null} />,
    /^Why/,
    "Give the plan",
  ],
  [
    "a start",
    "Set start",
    (who: string) => <StartSet who={{ clerkId: who }} choices={[]} />,
    /^Why/,
    null,
  ],
  [
    "a void",
    "Void the start",
    (who: string) => <StartVoid startId={who} choices={[]} />,
    /^Why/,
    null,
  ],
] as const)(
  "keeps the half-filled form of %s for that person",
  async (_, open, form, field, save) => {
    render(form("maya"));
    press(open);
    fireEvent.change(why(field), { target: { value: "A refund made good" } });
    cleanup();
    render(form("leo"));
    expect(screen.queryByLabelText(field)).toBeNull();
    cleanup();
    // it is open again, so he sees it
    render(form("maya"));
    expect(why(field).value).toBe("A refund made good");
    if (!save) return;
    press(save);
    await waitFor(() => expect(window.sessionStorage.length).toBe(0));
  }
);

it("gives a retake only after it was asked, with the name and how many wait", async () => {
  render(
    <MoreControls userId="u" name="Maya Reed" role="student" student retakes={2} school={null} />
  );
  press("Give a diagnostic retake");
  await screen.findByText("2 are waiting already. You cannot take it back.");
  expect(m.retake).not.toHaveBeenCalled();
  await sayYes("Give Maya Reed one more diagnostic retake?", "Give the retake");
  await waitFor(() => expect(m.retake).toHaveBeenCalledWith({ userId: "u" }));
});

it("links a parent only after it was asked, with both names", async () => {
  m.link.mockResolvedValueOnce({
    ok: false,
    error: "Nobody was linked yet.",
    ask: { id: "p", parent: "Ana Reed", student: "Maya Reed" },
  });
  render(<FamilyControls userId="u" other="parent" />);
  fireEvent.change(screen.getByLabelText("Link a parent by email"), {
    target: { value: "ana@example.com" },
  });
  press("Link");
  await sayYes("Link Ana Reed to Maya Reed?", "Link them");
  await waitFor(() =>
    expect(m.link).toHaveBeenLastCalledWith({ userId: "u", email: "ana@example.com", told: "p" })
  );
});

it("takes a tutor away after it was asked, with no other tutor to give", async () => {
  const theo = { id: "t", name: "Theo Park" };
  render(<TutorControls userId="u" name="Maya Reed" current={theo} tutors={[]} />);
  press("Remove");
  await sayYes("Remove Theo Park as Maya Reed's tutor?", "Remove tutor");
  await waitFor(() => expect(m.away).toHaveBeenCalledWith({ userId: "u", tutorId: "t" }));
});

it("says before a new tutor is made that a school's staff cannot be given our classes", async () => {
  const at = { name: "Lakeside High", closed: false };
  render(
    <MoreControls
      userId="u"
      name="Maya Reed"
      role="parent"
      student={false}
      retakes={0}
      school={at}
    />
  );
  fireEvent.change(screen.getByLabelText("Role"), { target: { value: "tutor" } });
  fireEvent.click(screen.getByRole("button", { name: "Change role" }));
  expect(await screen.findByRole("dialog")).toHaveTextContent(
    "They are on the staff of Lakeside High and keep the school portal. They cannot be given Karman classes or students."
  );
});
