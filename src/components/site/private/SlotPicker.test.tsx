// @vitest-environment jsdom
// The day-and-time picker by keyboard: each group (days, times) is one Tab stop, and the arrow keys,
// Home and End move through it and pick, the way radio buttons work. The call form puts the calendar
// first, so Tab goes down the page on a phone, where the calendar sits above the fields.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.mock("@/app/(site)/lead-actions", () => ({ submitLead: vi.fn() }));

import CallForm, { type CallWords } from "./CallForm";
import SlotPicker, { arrowTo, dayKey, useDays, type Hours } from "./SlotPicker";

// jsdom draws nothing, so it has no scrolling
beforeAll(() => {
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
});

const words = {
  pickDay: "Pick a day",
  pickTime: "Pick a time",
  earlier: "Earlier days",
  later: "Later days",
  none: "Nothing open",
};

// Friday 11 December 2026: Saturday 12 has after-school sessions, Sunday 13 has none
function Picker({ kind, start = "2026-12-12" }: { kind: Hours; start?: string }) {
  const days = useDays("2026-12-11");
  const [day, setDay] = useState(days.find((d) => dayKey(d) === start) ?? days[0]);
  const [hour, setHour] = useState<number | null>(null);
  return (
    <SlotPicker
      days={days}
      kind={kind}
      day={day}
      hour={hour}
      onDay={(d) => {
        setDay(d);
        setHour(null);
      }}
      onHour={setHour}
      w={words}
    />
  );
}

const group = (name: string) => screen.getByRole("radiogroup", { name });
const stops = (el: HTMLElement) =>
  within(el)
    .getAllByRole("radio")
    .filter((b) => b.tabIndex === 0);
const checked = (el: HTMLElement) =>
  within(el)
    .getAllByRole("radio")
    .find((b) => b.getAttribute("aria-checked") === "true");
const press = (el: Element, key: string) => act(() => void fireEvent.keyDown(el, { key }));

describe("arrowTo", () => {
  it("goes to the next and the previous, round the end, and Home and End to either end", () => {
    expect(arrowTo("ArrowRight", 0, 5)).toBe(1);
    expect(arrowTo("ArrowDown", 4, 5)).toBe(0);
    expect(arrowTo("ArrowLeft", 0, 5)).toBe(4);
    expect(arrowTo("ArrowUp", 3, 5)).toBe(2);
    expect(arrowTo("Home", 3, 5)).toBe(0);
    expect(arrowTo("End", 1, 5)).toBe(4);
    expect(arrowTo("Enter", 1, 5)).toBeNull();
  });
});

describe("the days", () => {
  it("are one Tab stop: the picked day", () => {
    render(<Picker kind="sessions" />);
    const days = group("Pick a day");
    expect(stops(days).map((b) => b.dataset.day)).toEqual(["2026-12-12"]);
  });

  it("move with the arrows, skip a day with nothing open, and pick as they go", () => {
    render(<Picker kind="sessions" />);
    const days = group("Pick a day");
    const sat = within(days).getByRole("radio", { name: /December 12/ });
    act(() => sat.focus());
    press(sat, "ArrowRight");
    const mon = within(days).getByRole("radio", { name: /December 14/ });
    expect(document.activeElement).toBe(mon);
    expect(checked(days)).toBe(mon);
    expect(stops(days)).toEqual([mon]);
    press(mon, "ArrowLeft");
    expect(document.activeElement).toBe(sat);
    expect(checked(days)).toBe(sat);
  });

  it("go to the first and the last day that can be picked with Home and End", () => {
    render(<Picker kind="calls" />);
    const days = group("Pick a day");
    const all = within(days).getAllByRole("radio") as HTMLButtonElement[];
    const open = all.filter((b) => !b.disabled);
    act(() => checked(days)!.focus());
    press(checked(days)!, "End");
    expect(document.activeElement).toBe(open.at(-1));
    press(document.activeElement!, "Home");
    expect(document.activeElement).toBe(open[0]);
    expect(checked(days)).toBe(open[0]);
  });
});

describe("the times", () => {
  it("are one Tab stop: the first time until one is picked, then the picked one", () => {
    render(<Picker kind="calls" />);
    const times = group("Pick a time");
    const all = within(times).getAllByRole("radio");
    expect(stops(times)).toEqual([all[0]]);
    act(() => all[0].focus());
    press(all[0], "ArrowRight");
    expect(document.activeElement).toBe(all[1]);
    expect(checked(times)).toBe(all[1]);
    expect(stops(times)).toEqual([all[1]]);
    press(all[1], "End");
    expect(checked(times)).toBe(all.at(-1));
    press(all.at(-1)!, "ArrowDown");
    expect(checked(times)).toBe(all[0]);
  });

  it("leave other keys alone, so Tab still leaves the group", () => {
    render(<Picker kind="calls" />);
    const first = within(group("Pick a time")).getAllByRole("radio")[0];
    act(() => first.focus());
    const tab = fireEvent.keyDown(first, { key: "Tab" });
    expect(tab).toBe(true);
    expect(checked(group("Pick a time"))).toBeUndefined();
  });
});

describe("the call form", () => {
  const callWords: CallWords = {
    ...words,
    first: "First name",
    last: "Last name",
    phone: "Phone",
    email: "Email",
    button: "Book the call",
    sending: "Booking",
    done: "Booked for {time} on {day}.",
    home: "Home",
    errors: {
      first: "Your first name",
      last: "Your last name",
      phone: "A phone number",
      email: "An email",
      slot: "Pick a time",
      server: "Something went wrong",
      network: "You are offline",
    },
  };

  it("puts the calendar before the fields, so Tab follows the page on a phone", () => {
    const { container } = render(<CallForm w={callWords} today="2026-12-11" />);
    const order = [...container.querySelectorAll("form > div")].map((d) => d.className);
    expect(order.slice(0, 3)).toEqual(["cf-when", "cf-fields", "cf-end"]);
  });

  it("sends focus to the first problem in that order: the calendar, before an empty name", () => {
    const { container } = render(<CallForm w={callWords} today="2026-12-11" />);
    act(() => void fireEvent.submit(container.querySelector("form")!));
    const firstTime = within(group("Pick a time")).getAllByRole("radio")[0];
    expect(document.activeElement).toBe(firstTime);
  });
});
