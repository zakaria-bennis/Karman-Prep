// @vitest-environment jsdom
// What a row on Today opens to: the words he types there are kept for the same people and nobody else, and an act
// that writes to a family or uses up their hour asks first. Invented people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ settle: vi.fn(), send: vi.fn(), let: vi.fn(), keep: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("../today-actions", () => ({ settleNeed: m.settle, proClaimToDecide: vi.fn() }));
vi.mock("../bank/QuestionHere", () => ({ default: () => null }));
vi.mock("../ai/actions", () => ({ doubtedQuestion: vi.fn() }));
vi.mock("../messages/actions", () => ({ sendReply: m.send, markHandled: vi.fn() }));
vi.mock("../moderation/actions", () => ({ letThrough: m.let, keepOut: m.keep }));
vi.mock("../workshops/actions", () => ({ saveWorkshop: vi.fn() }));
vi.mock("../claims/ProClaimDecision", () => ({ default: () => null }));
vi.mock("../people/start-actions", () => ({ actionSetStart: vi.fn() }));

import type { Need } from "@/lib/admin/portal/needs-types";
import { sayYes } from "../_portal/__tests__/say-yes";
import NeedBody from "./NeedBody";

const row = { id: "x:1", title: "Rachel Johnson", detail: "", at: "2026-12-30T10:00:00Z" };
const message = (studentId: string, about: string): Need => ({
  ...row,
  kind: "message",
  parentId: "parent",
  studentId,
  about,
  said: "Move this week's session to the weekend",
  page: "/admin/messages/parent/x",
});
const gone = vi.fn();
const open = (need: Need) => {
  cleanup();
  render(<NeedBody need={need} onGone={gone} />);
};
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const box = (name: string) => screen.getByLabelText<HTMLTextAreaElement>(name);

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
  m.settle.mockResolvedValue({ ok: true });
  // a row left while it waits is saved at once (held.tsx)
  m.keep.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

it("says which child a message is about, and keeps a half-typed reply for that child alone", async () => {
  open(message("svp", "Svp Walker"));
  expect(screen.getByText("Svp Walker")).toBeTruthy();
  fireEvent.change(box("Your reply"), { target: { value: "Saturday works" } });
  open(message("kip", "Kip Walker"));
  expect(box("Your reply").value).toBe("");
  open(message("svp", "Svp Walker"));
  expect(box("Your reply").value).toBe("Saturday works");
  // not sent, it stays; sent, it is gone
  m.send.mockResolvedValueOnce({ ok: false, error: "That did not go." });
  press("Send");
  await screen.findByText("That did not go.");
  expect(box("Your reply").value).toBe("Saturday works");
  m.send.mockResolvedValueOnce({ ok: true });
  press("Send");
  await waitFor(() => expect(gone).toHaveBeenCalled());
  expect(window.sessionStorage.length).toBe(0);
  open(message("svp", "Svp Walker"));
  expect(box("Your reply").value).toBe("");
});

it("keeps how a call went until it is saved", async () => {
  const call: Need = {
    ...row,
    kind: "call",
    facts: [],
    email: "rachel@example.invalid",
    phone: null,
    page: "/admin/crm/x",
  };
  open(call);
  fireEvent.change(box("How it went"), { target: { value: "Wants Private" } });
  open(call);
  expect(box("How it went").value).toBe("Wants Private");
  press("Called");
  await waitFor(() => expect(gone).toHaveBeenCalled());
  expect(window.sessionStorage.length).toBe(0);
});

it("never puts what he checked in the place of why, which the student reads", () => {
  open({
    ...row,
    kind: "claim",
    claimId: "c",
    facts: [],
    report: "/r",
    sha: "a",
    page: "/p",
    needsNote: true,
    decided: false,
  });
  fireEvent.change(box("What you checked by hand"), { target: { value: "Looks odd to me" } });
  press("Reject");
  expect(box("Why (the student sees this)").value).toBe("");
});

it("asks before it places a paid seat, moves a session or decides an hour", async () => {
  open({
    ...row,
    kind: "seat",
    userId: "u",
    classes: [{ id: "c", name: "Tuesday", left: 2 }],
  });
  press("Place");
  expect(m.settle).not.toHaveBeenCalled();
  await sayYes("Place Rachel Johnson in Tuesday?", "Place them");
  await waitFor(() => expect(m.settle).toHaveBeenCalledTimes(1));

  open({
    ...row,
    kind: "move",
    askId: "a",
    to: "2027-01-05T23:00:00Z",
    facts: [
      ["Student", "Maya Reed"],
      ["They suggest", "Tuesday at 5:00 PM"],
    ],
  });
  press("Move it");
  await screen.findByText("It goes to Tuesday at 5:00 PM. The family gets an email.");
  expect(m.settle).toHaveBeenCalledTimes(1);
  await sayYes("Move Maya Reed's session?", "Move it");
  await waitFor(() => expect(m.settle).toHaveBeenCalledTimes(2));

  open({
    ...row,
    kind: "session",
    bookingId: "b",
    facts: [],
    student: "Maya",
    isClass: false,
    noTutor: false,
  });
  press("Maya missed it");
  await screen.findByText("The hour is used, and the tutor is paid in full.");
  expect(m.settle).toHaveBeenCalledTimes(2);
  await sayYes("Count it as missed by Maya?", "Count it");
  await waitFor(() => expect(m.settle).toHaveBeenCalledTimes(3));
});

it("holds a chat message's answer a moment, as Held messages does, with a way back", () => {
  open({ ...row, kind: "chat", from: "chat", messageId: "m", said: "The answer is B", why: null });
  press("Keep it out");
  expect(screen.getByText("Keeping it out")).toBeTruthy();
  expect(m.keep).not.toHaveBeenCalled();
});
