// @vitest-environment jsdom

import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ data: null as object | null, load: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/vocabulary/returns-actions", () => ({
  loadCardsAction: m.load,
  saveCardsAction: m.save,
}));
vi.mock("./portalData", () => ({ usePortalData: () => m.data }));

import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";
import { deckCards, type TransitionCard } from "@/lib/vocabulary/flashcards";
import { FlashcardsPage } from "./Flashcards";

const card = () => screen.getByRole("button", { name: /Turn (over|back to the front)$/ });
// each press half a second after the one before, as a person's are; `after` for two in one
let clock = 0;
const press = (name: string | RegExp, after = 500) => {
  const button = screen.getByRole("button", { name });
  const click = createEvent.click(button);
  Object.defineProperty(click, "timeStamp", { value: (clock += after) });
  fireEvent(button, click);
};
const left = () => Number(document.querySelector("nav b")?.textContent);
// the cards come back by the day it is where the student is, never by Central
const ZONE = "Pacific/Auckland";
const today = dayKey(new Date(), ZONE);
const transitions = deckCards("transitions") as TransitionCard[];
const prefixes = deckCards("prefixes");
const due = (...ids: string[]) =>
  Object.fromEntries(ids.map((id) => [id, { step: 0, due: today }]));
const swipe = (by: number) => {
  fireEvent.pointerDown(card(), { pointerId: 1, button: 0, clientX: 300, clientY: 200 });
  fireEvent.pointerMove(card(), { pointerId: 1, clientX: 300 + by / 2, clientY: 200 });
  fireEvent.pointerMove(card(), { pointerId: 1, clientX: 300 + by, clientY: 204 });
  fireEvent.pointerUp(card(), { pointerId: 1, clientX: 300 + by, clientY: 204 });
};

beforeEach(() => {
  localStorage.clear();
  m.data = null;
  m.load.mockReset().mockResolvedValue({ ok: true, who: "user_a", watching: false, states: {} });
  m.save.mockReset().mockResolvedValue({ ok: true });
});
afterEach(() => vi.useRealTimers());

describe("the pile of flashcards", () => {
  it("takes a double press for one answer, never for the card that comes up under it", () => {
    render(<FlashcardsPage />);
    const all = left();
    press("Got it");
    press("Got it", 120);
    expect(left()).toBe(all - 1);
    press("Got it");
    expect(left()).toBe(all - 2);
  });

  it("turns the top card over, and a screen reader hears its words", () => {
    render(<FlashcardsPage />);
    expect(left()).toBe(20);
    expect(card()).toHaveAccessibleName(`${prefixes[0].front} Turn over`);
    fireEvent.click(card());
    expect(card()).toHaveAccessibleName(/Turn back to the front$/);
    fireEvent.keyDown(window, { key: " " });
    expect(card()).toHaveAccessibleName(/Turn over$/);
  });

  it("lets a known card go, keeps a missed one, and takes either back", () => {
    render(<FlashcardsPage />);
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    press("Got it");
    expect(left()).toBe(19);
    press("Not yet");
    expect(left()).toBe(19);
    expect(card()).toHaveAccessibleName(`${prefixes[2].front} Turn over`);
    press("Undo");
    expect(card()).toHaveAccessibleName(`${prefixes[1].front} Turn over`);
    fireEvent.keyDown(window, { key: "Backspace" });
    expect(left()).toBe(20);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(left()).toBe(19);
  });

  it("answers on a swipe, and springs back from a short one", () => {
    render(<FlashcardsPage />);
    swipe(150);
    expect(left()).toBe(19);
    swipe(-150);
    expect(left()).toBe(19);
    expect(card()).toHaveAccessibleName(`${prefixes[2].front} Turn over`);
    swipe(20);
    expect(card()).toHaveAccessibleName(`${prefixes[2].front} Turn over`);
  });

  it("goes on after a reload, and ends with what will be back and the next pack", () => {
    const page = render(<FlashcardsPage />);
    press("Transitions");
    press("Not yet");
    for (let i = 0; i < 5; i++) press("Got it");
    page.unmount();
    render(<FlashcardsPage />);
    expect(left()).toBe(15);
    expect(screen.queryByText(/pack/i)).toBeNull();
    for (let i = 0; i < 15; i++) press("Got it");
    expect(screen.getByRole("heading", { name: "You finished the pack" })).toHaveFocus();
    expect(screen.getByText(/^Back on \w+day$/)).toBeInTheDocument();
    expect(
      within(screen.getAllByRole("list")[0]).getByText(transitions[0].front)
    ).toBeInTheDocument();
    press("Next pack");
    expect(card()).toHaveAccessibleName(`${transitions[20].front} Turn over`);
  });

  it("asks a class, then a type, and brings a missed card round again", () => {
    render(<FlashcardsPage />);
    press("Transitions");
    for (let i = 0; i < 20; i++) press("Got it");
    vi.useFakeTimers();
    press("Choose the type");
    expect(left()).toBe(7);
    const [first] = transitions;
    const wait = () => act(() => void vi.advanceTimersByTime(1500));
    press(first.group === "Contrast" ? "Continuing" : "Contrast");
    expect(screen.getByText(`The answer is ${first.group}`)).toBeInTheDocument();
    wait();
    press(first.type);
    wait();
    press("Next");
    expect(left()).toBe(7);
    for (const c of [...transitions.slice(1, 7), first]) {
      press(c.group);
      wait();
      press(c.type);
      wait();
      press("Next");
    }
    expect(screen.getByRole("heading", { name: "You finished the round" })).toBeInTheDocument();
    expect(screen.getByText(first.front)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next round" })).toBeInTheDocument();
  });
});

describe("the cards that are back", () => {
  beforeEach(() => {
    m.data = { today: { own: { day: today, zone: ZONE } } };
  });

  it("slip in under the top card, and are saved when answered", async () => {
    m.load.mockResolvedValue({
      ok: true,
      who: "user_a",
      watching: false,
      states: due(prefixes[50].id, transitions[3].id),
    });
    render(<FlashcardsPage />);
    expect(await screen.findAllByText("1 back")).toHaveLength(2);
    await waitFor(() => expect(left()).toBe(21));
    expect(card()).toHaveAccessibleName(`${prefixes[0].front} Turn over`);
    press("Got it");
    expect(card()).toHaveAccessibleName(`${prefixes[50].front} Back today Turn over`);
    press("Got it");
    await waitFor(() => expect(m.save).toHaveBeenCalled(), { timeout: 3000 });
    expect(m.save.mock.calls[0][0]).toMatchObject({
      who: "user_a",
      cards: [
        { id: prefixes[0].id, state: { step: 2, due: addDayKey(today, 12) } },
        { id: prefixes[50].id, state: { step: 1, due: addDayKey(today, 3) } },
      ],
    });
  });

  it("wait on the device when a save fails, and go when the connection is back", async () => {
    m.save.mockRejectedValueOnce(new Error("offline"));
    render(<FlashcardsPage />);
    await act(async () => undefined);
    press("Not yet");
    await waitFor(() => expect(m.save).toHaveBeenCalledTimes(1), { timeout: 3000 });
    expect(left()).toBe(20);
    await act(async () => void window.dispatchEvent(new Event("online")));
    expect(m.save).toHaveBeenCalledTimes(2);
    expect(m.save.mock.calls[1][0].cards[0].id).toBe(prefixes[0].id);
  });

  it("never go to another student on the same device", async () => {
    const page = render(<FlashcardsPage />);
    await act(async () => undefined);
    m.save.mockRejectedValue(new Error("offline"));
    press("Not yet");
    page.unmount();
    m.load.mockResolvedValue({ ok: true, who: "user_b", watching: false, states: {} });
    m.save.mockClear().mockResolvedValue({ ok: true });
    render(<FlashcardsPage />);
    await act(async () => undefined);
    press("Got it");
    await waitFor(() => expect(m.save).toHaveBeenCalled(), { timeout: 3000 });
    expect(m.save.mock.calls[0][0].who).toBe("user_b");
    expect(m.save.mock.calls[0][0].cards).toHaveLength(1);
  });

  it("are a day's task of their own, done when the pile is empty", async () => {
    m.load.mockResolvedValue({
      ok: true,
      who: "user_a",
      watching: false,
      states: due(prefixes[5].id, transitions[3].id),
    });
    const onLast = vi.fn();
    const onDone = vi.fn();
    render(<FlashcardsPage only="back" onLast={onLast} onDone={onDone} />);
    await waitFor(() => expect(left()).toBe(2));
    expect(screen.queryByRole("button", { name: "Prefixes" })).toBeNull();
    press("Got it");
    expect(onLast).not.toHaveBeenCalled();
    press("Got it");
    expect(onLast).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Choose the answers" })).toBeInTheDocument();
    press("Done");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("say so when they cannot be read, and a pack opens all the same", async () => {
    m.load.mockRejectedValue(new Error("offline"));
    const page = render(<FlashcardsPage only="back" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Your cards did not load");
    m.load.mockResolvedValue({
      ok: true,
      who: "user_a",
      watching: false,
      states: due(prefixes[5].id),
    });
    press("Try again");
    await waitFor(() => expect(left()).toBe(1));
    page.unmount();
    m.load.mockRejectedValue(new Error("offline"));
    localStorage.clear();
    render(<FlashcardsPage only="transitions-7" />);
    expect(left()).toBe(5);
  });
});
