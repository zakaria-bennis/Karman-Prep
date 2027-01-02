// @vitest-environment jsdom
// One application as he works on it: nothing is answered by a double press, his words are kept, and the keyboard
// stays where he was. Invented people.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  decide: vi.fn(),
  note: vi.fn(),
  erase: vi.fn(),
  replace: vi.fn(),
  one: vi.fn(),
  list: vi.fn(),
  files: vi.fn(),
  link: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: m.replace }),
  notFound: vi.fn(),
  usePathname: () => "/admin/applications",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./actions", () => ({
  decideApplication: m.decide,
  noteApplication: m.note,
  deleteApplication: m.erase,
}));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => ({}) }));
vi.mock("@/lib/apply/store", () => ({
  getApplication: m.one,
  listApplications: m.list,
  filesOf: m.files,
  fileLink: m.link,
}));
import { settled } from "@/test/until";
import { DOUBLE_MS } from "../_portal/client";
import { LateWords } from "../_portal/late";
import ApplicationPage from "./[id]/page";
import Decide, { DeleteApplication } from "./[id]/Decide";
import ApplicationsPage from "./page";

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const press = (name: string) => fireEvent.click(button(name));
const aMomentLater = () => {
  const now = Date.now.bind(Date);
  vi.spyOn(Date, "now").mockImplementation(() => now() + DOUBLE_MS + 1);
};
beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each(["Accept", "Decline"])("%s is not answered by a double press", async (word) => {
  m.decide.mockResolvedValue({ ok: true });
  render(<Decide id="a" status="new" note="" />);
  press(word);
  press(`${word} and email them?`);
  expect(m.decide).not.toHaveBeenCalled();
  aMomentLater();
  press(`${word} and email them?`);
  await waitFor(() => expect(m.decide).toHaveBeenCalledTimes(1));
});

const application = {
  id: "00000000-0000-4000-8000-000000000001",
  status: "new",
  name: "Dana West",
  email: "dana@example.com",
  phone: null,
  occupation: null,
  subjects: null,
  sat_score: null,
  experience: null,
  video_seconds: null,
  note: "",
  submitted_at: "2026-12-20T10:00:00Z",
  created_at: "2026-12-01T10:00:00Z",
  account_opened_at: null,
};
const page = () => ApplicationPage({ params: Promise.resolve({ id: application.id }) });

it("keeps a note he has not saved, and the keyboard, when it is moved along", async () => {
  m.one.mockResolvedValue(application);
  m.files.mockResolvedValue(new Set());
  const { rerender } = render(await page());
  fireEvent.change(screen.getByLabelText("Your note"), { target: { value: "Ask about May" } });
  m.decide.mockResolvedValue({ ok: true });
  button("Set up a call").focus();
  press("Set up a call");
  await waitFor(() => expect(m.decide).toHaveBeenCalled());
  m.one.mockResolvedValue({ ...application, status: "call" });
  rerender(await page());
  expect(screen.getByLabelText<HTMLTextAreaElement>("Your note").value).toBe("Ask about May");
  expect(document.activeElement).toBe(screen.getByRole("group", { name: "Now: Call" }));
});

it("keeps a note he has not saved when he leaves the page, until it is saved", async () => {
  const note = () => screen.getByLabelText<HTMLTextAreaElement>("Your note");
  render(<Decide id="a" status="new" note="Called once" />);
  fireEvent.change(note(), { target: { value: "Called twice" } });
  cleanup();
  render(<Decide id="a" status="new" note="Called once" />);
  expect(note().value).toBe("Called twice");
  m.note.mockResolvedValue({ ok: true });
  press("Save the note");
  await waitFor(() => expect(window.sessionStorage.length).toBe(0));
  // another application has its own
  cleanup();
  render(<Decide id="b" status="new" note="" />);
  expect(note().value).toBe("");
});

it("sends the note it began from, also after another window saved one", async () => {
  const note = () => screen.getByLabelText<HTMLTextAreaElement>("Your note");
  render(<Decide id="a" status="new" note="Called once" />);
  fireEvent.change(note(), { target: { value: "Called twice" } });
  cleanup();
  render(<Decide id="a" status="new" note="Written elsewhere" />);
  m.note.mockResolvedValueOnce({ ok: false, error: "It changed." });
  press("Save the note");
  await screen.findByText("It changed.");
  expect(m.note).toHaveBeenLastCalledWith({ id: "a", note: "Called twice", was: "Called once" });
  expect(note().value).toBe("Called twice");
  // what he saves next begins from what he saved last, before the page is read again
  m.note.mockResolvedValue({ ok: true });
  await settled();
  press("Save the note");
  await waitFor(() => expect(window.sessionStorage.length).toBe(0));
  await settled();
  fireEvent.change(note(), { target: { value: "Called three times" } });
  press("Save the note");
  await waitFor(() => expect(m.note.mock.lastCall![0].was).toBe("Called twice"));
});

it("explains only the buttons that are there", async () => {
  m.files.mockResolvedValue(new Set());
  m.one.mockResolvedValue({ ...application, status: "started", submitted_at: null });
  const started = renderToStaticMarkup(await page());
  expect(started).not.toContain("Accept emails them");
  expect(started).toContain("They have not sent it yet");
  m.one.mockResolvedValue(application);
  expect(renderToStaticMarkup(await page())).toContain("Accept emails them");
});

it("deletes the application apart from the note, and says so after", async () => {
  m.erase.mockResolvedValue({ ok: true });
  render(
    <>
      <LateWords />
      <Decide id="a" status="new" note="" />
      <DeleteApplication id="a" />
    </>
  );
  const row = button("Save the note").parentElement!;
  expect(within(row).getAllByRole("button")).toHaveLength(1);
  press("Delete the application");
  aMomentLater();
  press("Delete it, the resume and the video?");
  expect((await screen.findByRole("status")).textContent).toBe("The application was deleted.");
  expect(m.replace).toHaveBeenCalledWith("/admin/applications");
});

it("says what is true of the video", async () => {
  const said = async (sent: string | null, files: Set<string> | null) => {
    m.one.mockResolvedValue({ ...application, submitted_at: sent });
    if (files) m.files.mockResolvedValue(files);
    else m.files.mockRejectedValue(new Error("down"));
    return renderToStaticMarkup(await page());
  };
  const stopped = "They stopped before adding one.";
  expect(await said(null, new Set())).toContain(stopped);
  const sent = await said(application.submitted_at, new Set(["resume"]));
  expect(sent).toContain("there is no video with it");
  expect(sent).not.toContain(stopped);
  expect(await said(application.submitted_at, null)).toContain("The video didn’t load");
});

it("lists the newest sent first", async () => {
  m.list.mockResolvedValue([
    { ...application, id: "1", name: "Older", submitted_at: "2026-10-10T10:00:00Z" },
    { ...application, id: "2", name: "Newest", submitted_at: "2026-12-20T10:00:00Z" },
    { ...application, id: "3", name: "Middle", submitted_at: "2026-11-29T10:00:00Z" },
  ]);
  const html = renderToStaticMarkup(await ApplicationsPage({ searchParams: Promise.resolve({}) }));
  const at = ["Newest", "Middle", "Older"].map((n) => html.indexOf(n));
  expect(at).toEqual([...at].sort((a, b) => a - b));
});
