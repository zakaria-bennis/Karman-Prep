// @vitest-environment jsdom
// A double tap opens a box and presses nothing in it, and does not close it again. The tour lights the page it
// is on in the menu, and its last step is not skipped by a double tap.
import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { useState, type ComponentProps } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ page: "" }));
const news = vi.hoisted(() => vi.fn(async (): Promise<unknown> => null));
const press = vi.hoisted(() => ({ danger: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(at.page),
  usePathname: () => "/tutor",
}));
vi.mock("@/components/portal/PortalPlace", () => ({ default: () => null }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("./Today", () => ({ default: () => <Page /> }));
vi.mock("./Students", () => ({ default: () => <h1>Students</h1> }));
vi.mock("./StudentPage", () => ({ default: () => null }));
vi.mock("./SessionMode", () => ({ default: () => null }));
vi.mock("./ClassPage", () => ({ default: () => null }));
vi.mock("./Schedule", () => ({ default: () => null }));
vi.mock("./Homework", () => ({ default: () => null }));
vi.mock("./OwnStatuses", () => ({ default: () => null }));
vi.mock("./Pay", () => ({ default: () => null }));
vi.mock("./Code", () => ({ default: () => null }));
vi.mock("./Account", () => ({
  default: ({ onTour }: { onTour?: () => void }) => <button onClick={onTour}>Take the tour</button>,
}));
vi.mock("./Setup", () => ({ default: () => null }));
vi.mock("./TutorChat", () => ({ default: () => null }));
vi.mock("./Assign", () => ({
  default: ({
    demo,
    detail,
  }: Pick<ComponentProps<typeof import("./Assign").default>, "demo" | "detail">) => (
    <button onClick={() => (detail!.set(true), demo!.onStep("sent"))}>Assign it</button>
  ),
}));
vi.mock("./parent-actions", () => ({ actionChatNews: news }));
vi.mock("./settings-actions", () => ({ actionTour: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/app/dashboard/student/_portal/More", () => ({ AccountMenu: () => null }));

import { afterTheWayBack } from "@/app/dashboard/student/_portal/play/backCloses";
import { store } from "@/app/dashboard/student/_portal/chatStore";
import { TUTOR_AFFILIATE_PLAN } from "@/lib/marketing/offer";
import type { TutorData } from "@/lib/tutor-portal/types";
import { Sheet } from "./Bits";
import TutorPortal from "./Shell";

function Page() {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open it</button>
      <Sheet open={open} title="The box" onClose={() => setOpen(false)}>
        {sure ? (
          <button key="yes" onClick={press.danger}>
            Yes, cancel
          </button>
        ) : (
          <button key="ask" onClick={() => setSure(true)}>
            Cancel session
          </button>
        )}
      </Sheet>
    </>
  );
}

const data = {
  kind: "affiliate",
  readOnly: false,
  now: new Date().toISOString(),
  name: "Pat Lane",
  first: "Pat",
  students: [],
  classes: [],
  sessions: [],
  unread: [],
  flags: [],
  families: [],
  seats: null,
  setup: null,
  tour: "done",
} as unknown as TutorData;

/** When the finger comes down (ms), which is what the browser stamps on the press. */
let clock = 0;
const wait = (ms = 1000) => void (clock += ms);
const tap = (el: Element, x = 100, y = 200) => {
  const press = createEvent.click(el, { detail: 1, clientX: x, clientY: y });
  Object.defineProperty(press, "timeStamp", { value: clock });
  fireEvent(el, press);
};
/** The address moves, and the router hears of it. */
const address = (search: string) => {
  at.page = search;
  window.history.replaceState(null, "", `/tutor?${search}`);
};
beforeEach(() => {
  address("");
  clock = 1000;
  window.scrollTo = vi.fn() as never;
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  vi.useFakeTimers({ toFake: ["Date"] });
  window.matchMedia = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("names the plan by its own name", () => {
  render(<TutorPortal data={data} />);
  expect(screen.getAllByText(TUTOR_AFFILIATE_PLAN.name).length).toBeGreaterThan(0);
  expect(screen.queryByText("Tutor plan")).toBeNull();
});

it("the second tap neither closes the box nor presses what came up in it", () => {
  render(<TutorPortal data={data} />);
  tap(screen.getByRole("button", { name: "Open it" }));
  const box = screen.getByRole("dialog", { name: "The box" });
  tap(box.parentElement!.previousElementSibling!);
  tap(screen.getByRole("button", { name: "Cancel session" }));
  expect(screen.queryByRole("button", { name: "Yes, cancel" })).toBeNull();

  // a moment later it is a press like any other, and its own second tap goes nowhere
  wait();
  tap(screen.getByRole("button", { name: "Cancel session" }));
  tap(screen.getByRole("button", { name: "Yes, cancel" }));
  expect(press.danger).not.toHaveBeenCalled();
  wait();
  tap(screen.getByRole("button", { name: "Yes, cancel" }));
  expect(press.danger).toHaveBeenCalledOnce();
});

it("a double tap is one on a slow phone too, where the box takes a second to draw", () => {
  render(<TutorPortal data={data} />);
  tap(screen.getByRole("button", { name: "Open it" }));
  // the second tap came at once, and is only heard after the drawing
  vi.setSystemTime(Date.now() + 1000);
  wait(120);
  tap(screen.getByRole("button", { name: "Cancel session" }));
  expect(screen.queryByRole("button", { name: "Yes, cancel" })).toBeNull();
});

it("a quick press somewhere else, and one from the keyboard, still count", () => {
  render(<TutorPortal data={data} />);
  tap(screen.getByRole("button", { name: "Open it" }));
  tap(screen.getByRole("button", { name: "Cancel session" }), 300, 500);
  fireEvent.click(screen.getByRole("button", { name: "Yes, cancel" }), { detail: 0 });
  expect(press.danger).toHaveBeenCalledOnce();
});

it("a page pressed while a box that closed takes its step back is the one that stays", async () => {
  await new Promise<void>(afterTheWayBack);
  render(<TutorPortal data={data} />);
  fireEvent.click(screen.getByRole("button", { name: "Open it" }), { detail: 0 });
  // as in Chrome: it goes back from where it was asked, whatever address is written until it goes
  const was = window.history.length;
  const back = vi
    .spyOn(window.history, "back")
    .mockImplementation(
      () => void setTimeout(() => window.history.go(was - window.history.length - 1), 50)
    );
  fireEvent.keyDown(window, { key: "Escape" });
  await vi.waitFor(() => expect(back).toHaveBeenCalled(), { interval: 1 });
  fireEvent.click(screen.getAllByRole("button", { name: "Students" })[0], { detail: 0 });
  await act(() => new Promise<void>(afterTheWayBack));
  expect(window.location.search).toBe("?page=students");
  expect(screen.getByRole("heading", { name: "Students" })).toBeInTheDocument();
  back.mockRestore();
});

it("the tour lights Students, where it is, and a double tap on Next leaves the last step open", async () => {
  // the boxes of the tests before take their own steps back first
  await new Promise<void>(afterTheWayBack);
  address("page=account");
  render(<TutorPortal data={{ ...data, tour: "offered" } as TutorData} />);
  const lit = () => [
    ...new Set(
      [...document.querySelectorAll("nav [aria-current=page]")].map((x) => x.textContent?.trim())
    ),
  ];
  tap(screen.getByRole("button", { name: "Take the tour" }));
  expect(lit()).toEqual(["Students"]);
  wait();
  wait();
  tap(screen.getByRole("button", { name: "Assign it" }));
  expect(lit()).toEqual(["Students"]);
  wait();
  tap(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Bring your students");
  tap(screen.getByRole("button", { name: "Done" }));
  expect(screen.getByText("Bring your students")).toBeTruthy();
  wait();
  tap(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByText("Bring your students")).toBeNull();
});

it("the count on Chat goes down as soon as a chat is read, and up again when more is written", () => {
  const wrote = "2026-12-31T20:00:00.000Z";
  const ana = { id: "u1", clerkId: "c1", name: "Ana Test", first: "Ana" };
  const staff = (at: string) =>
    ({
      ...data,
      kind: "staff",
      students: [ana],
      unread: [
        { studentId: "u1", count: 29, last: "Hi", at },
        { studentId: "u2", count: 2, last: "Hi", at },
      ],
    }) as unknown as TutorData;
  const chat = (unread: number) =>
    act(() =>
      store.set({
        live: true,
        threads: [
          {
            id: "t1",
            kind: "dm",
            name: "Ana Test",
            peerId: "c1",
            unread,
            msgs: [{ id: "m1", from: "c1", at: Date.parse(wrote), text: "Hi", reactions: {} }],
          },
        ],
      })
    );
  const { rerender } = render(<TutorPortal data={staff(wrote)} />);
  const count = (n: number) => screen.getAllByRole("button", { name: `Chat, ${n} new` });
  chat(29);
  expect(count(31)).not.toHaveLength(0);
  chat(0);
  expect(count(2)).not.toHaveLength(0);
  // written after that chat was last looked at
  rerender(<TutorPortal data={staff("2026-12-31T20:05:00.000Z")} />);
  expect(count(31)).not.toHaveLength(0);
  act(() => store.set({ live: false, threads: [] }));
});

it("the count on Chat holds what is new in a class's chat, until it is read", () => {
  const wrote = "2026-12-31T20:00:00.000Z";
  const staff = {
    ...{ ...data, kind: "staff", students: [] },
    unreadClasses: [{ channelId: "room", kind: "class", count: 3, at: wrote }],
  } as unknown as TutorData;
  render(<TutorPortal data={staff} />);
  expect(screen.getAllByRole("button", { name: "Chat, 3 new" })).not.toHaveLength(0);
  const msgs = [{ id: "m1", from: "c1", at: Date.parse(wrote), text: "Hi", reactions: {} }];
  const thread = { id: "class", kind: "class" as const, name: "March", channelId: "room", msgs };
  act(() => store.set({ live: true, threads: [{ ...thread, unread: 0 }] }));
  expect(screen.queryByRole("button", { name: /new$/ })).toBeNull();
  act(() => store.set({ live: false, threads: [] }));
});

it("the count on Chat grows while the tutor stays on Today", async () => {
  vi.useFakeTimers();
  const staff = { ...data, kind: "staff", students: [] } as unknown as TutorData;
  render(<TutorPortal data={staff} />);
  expect(screen.queryByRole("button", { name: /new$/ })).toBeNull();
  // an announcement counts as any message does, until it is read
  const at = "2026-12-31T20:00:00.000Z";
  const post = { channelId: "room", kind: "news", count: 2, at };
  news.mockResolvedValueOnce({ unread: [], unreadClasses: [post], families: [{ unread: 1 }] });
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getAllByRole("button", { name: "Chat, 3 new" })).not.toHaveLength(0);
  const msgs = [{ id: "m1", from: "c1", at: Date.parse(at), text: "Hi", reactions: {} }];
  const open = { id: "news", kind: "news" as const, name: "Announcements", channelId: "room" };
  act(() => store.set({ live: true, threads: [{ ...open, msgs, unread: 0 }] }));
  expect(screen.getAllByRole("button", { name: "Chat, 1 new" })).not.toHaveLength(0);
  act(() => store.set({ live: false, threads: [] }));
  vi.useRealTimers();
});

it("a page that opens has the keyboard on its name, not in the menu", () => {
  const { rerender } = render(<TutorPortal data={data} />);
  const item = screen.getAllByRole("button", { name: "Students" })[0];
  item.focus();
  address("page=students");
  rerender(<TutorPortal data={{ ...data }} />);
  expect(screen.getByRole("heading", { name: "Students" })).toHaveFocus();
  // pressed again where it already is
  item.focus();
  fireEvent.click(item, { detail: 0 });
  expect(screen.getByRole("heading", { name: "Students" })).toHaveFocus();
});

it("Escape closes the account menu and goes back to its button", () => {
  render(<TutorPortal data={data} />);
  const mine = screen.getByRole("button", { name: "Pat Lane, account" });
  fireEvent.click(mine, { detail: 0 });
  screen.getByRole("button", { name: "Open it" }).focus();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(mine).toHaveAttribute("aria-expanded", "false");
  expect(mine).toHaveFocus();
});

it("Show me around puts the keyboard on the tour's card, and Escape ends the tour", async () => {
  await new Promise<void>(afterTheWayBack);
  render(<TutorPortal data={{ ...data, tour: "new" }} />);
  await act(async () => screen.getByRole("button", { name: "Show me around" }).click());
  const card = () => screen.queryByRole("complementary", { name: "Tour" });
  const name = screen.getByRole("heading", { name: "Pick a student" });
  expect(card()).toContainElement(name);
  expect(name).toHaveFocus();
  expect(name).toHaveAccessibleDescription("Press Leo Martinez.");
  await act(async () => void fireEvent.keyDown(name, { key: "Escape" }));
  expect(card()).toBeNull();
  expect(screen.getByRole("button", { name: "Open it" })).toBeInTheDocument();
});
