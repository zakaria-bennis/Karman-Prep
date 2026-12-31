// @vitest-environment jsdom
// The day-and-time picker by keyboard: each group (days, times) is one Tab stop, and the arrow keys,
// Home and End move through it and pick, the way radio buttons work. Call times are a grid, four to a
// row, so Up and Down go a row. A day or time that goes away while focused hands focus back to its
// group. The call form keeps the fields first, as on main.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.mock("@/app/(site)/call-actions", () => ({
  bookFreeCall: vi.fn(),
  takenCallTimes: async () => [],
}));

import CallForm, { type CallWords } from "./CallForm";
import { callDays, callTimes } from "@/lib/calls/times";
import SlotPicker from "./SlotPicker";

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

// today is Friday 11 December 2026: the first day offered is Saturday
const central = (time: string) => Date.parse(`2026-12-12T${time}:00-06:00`);
function Picker({ taken = [], zone = "America/Chicago" }: { taken?: number[]; zone?: string }) {
  const days = callDays(callTimes("2026-12-11"), taken, zone);
  const [day, setDay] = useState("2026-12-12");
  const [time, setTime] = useState<number | null>(null);
  return (
    <SlotPicker
      days={days}
      day={day}
      time={time}
      zone={zone}
      onDay={(d) => {
        setDay(d);
        setTime(null);
      }}
      onTime={setTime}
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

describe("the days", () => {
  it("give focus back to the group when the focused day fills up", () => {
    const { rerender } = render(<Picker />);
    const days = group("Pick a day");
    const sat = within(days).getByRole("radio", { name: /December 12/ }) as HTMLButtonElement;
    act(() => sat.focus());
    rerender(<Picker taken={callTimes("2026-12-11").slice(0, 44)} />);
    expect(sat.disabled).toBe(true);
    expect(document.activeElement).toBe(within(days).getByRole("radio", { name: /December 13/ }));
    expect(group("Pick a time").textContent).toBe("Nothing open");
  });

  it("are one Tab stop: the picked day", () => {
    render(<Picker />);
    const days = group("Pick a day");
    expect(stops(days).map((b) => b.dataset.day)).toEqual(["2026-12-12"]);
  });

  it("move with the arrows, and pick as they go", () => {
    render(<Picker />);
    const days = group("Pick a day");
    const sat = within(days).getByRole("radio", { name: /December 12/ });
    act(() => sat.focus());
    press(sat, "ArrowRight");
    const sun = within(days).getByRole("radio", { name: /December 13/ });
    expect(document.activeElement).toBe(sun);
    expect(checked(days)).toBe(sun);
    expect(stops(days)).toEqual([sun]);
    press(sun, "ArrowLeft");
    expect(document.activeElement).toBe(sat);
    expect(checked(days)).toBe(sat);
  });

  it("jump and show the times at once after an arrow key, and glide after a tap", () => {
    const scroll = vi.spyOn(Element.prototype, "scrollTo");
    render(<Picker />);
    const days = group("Pick a day");
    const sat = within(days).getByRole("radio", { name: /December 12/ });
    act(() => sat.focus());
    press(sat, "ArrowRight");
    expect(scroll).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: "auto" }));
    expect(group("Pick a time").hasAttribute("data-still")).toBe(true);
    act(() => void fireEvent.click(within(days).getByRole("radio", { name: /December 15/ })));
    expect(scroll).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: "smooth" }));
    expect(group("Pick a time").hasAttribute("data-still")).toBe(false);
    scroll.mockRestore();
  });

  it("never glide when the visitor asks for less motion", () => {
    const scroll = vi.spyOn(Element.prototype, "scrollTo");
    // jsdom has no matchMedia: give it one that asks for less motion
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") }));
    render(<Picker />);
    act(
      () =>
        void fireEvent.click(
          within(group("Pick a day")).getByRole("radio", { name: /December 15/ })
        )
    );
    expect(scroll).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: "auto" }));
    vi.unstubAllGlobals();
    scroll.mockRestore();
  });

  it("go to the first and the last day that can be picked with Home and End", () => {
    render(<Picker />);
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
    render(<Picker />);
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
    press(all.at(-1)!, "ArrowRight");
    expect(checked(times)).toBe(all.at(-1));
  });

  it("go a row with Up and Down in the same column, and stop at the ends", () => {
    render(<Picker />);
    const times = group("Pick a time");
    const name = (h: string) => within(times).getByRole("radio", { name: h });
    act(() => name("10:15 am").focus());
    press(name("10:15 am"), "ArrowDown");
    expect(document.activeElement).toBe(name("11:15 am"));
    expect(checked(times)).toBe(name("11:15 am"));
    press(name("11:15 am"), "ArrowUp");
    press(name("10:15 am"), "ArrowUp");
    expect(document.activeElement).toBe(name("10:15 am"));
    press(name("10:15 am"), "End");
    press(name("8:30 pm"), "ArrowDown");
    expect(document.activeElement).toBe(name("8:30 pm"));
    press(name("8:30 pm"), "ArrowLeft");
    expect(document.activeElement).toBe(name("8:15 pm"));
  });

  it("give focus back to the group when somebody takes the focused time", () => {
    const { rerender } = render(<Picker />);
    const times = group("Pick a time");
    act(() => within(times).getByRole("radio", { name: "12:30 pm" }).focus());
    rerender(<Picker taken={[central("12:30")]} />);
    // a call lasts longer than a quarter hour, so the quarters beside it go too
    for (const name of ["12:15 pm", "12:30 pm", "12:45 pm"])
      expect(within(times).queryByRole("radio", { name })).toBeNull();
    expect(document.activeElement).toBe(within(times).getByRole("radio", { name: "10 am" }));
  });

  it("are the family's own, with no rows for the hours in between", () => {
    render(<Picker zone="Europe/London" />);
    const all = within(group("Pick a time")).getAllByRole("radio");
    expect([all[0].textContent, all.at(-1)!.textContent]).toEqual(["4 pm", "11:45 pm"]);
  });

  it("leave other keys alone, so Tab still leaves the group", () => {
    render(<Picker />);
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
    change: "Change",
    kept: {
      move: "Move",
      cancel: "Cancel",
      sure: "Yes",
      keep: "Keep",
      canceled: "Off",
      gone: "Gone",
      trouble: "Not loaded",
      again: "Again",
    },
    errors: {
      first: "Your first name",
      last: "Your last name",
      phone: "A phone number",
      email: "An email",
      slot: "Pick a time",
      taken: "Taken",
      held: "Booked already",
      many: "Too many",
      server: "Something went wrong",
      network: "You are offline",
    },
  };

  const tabbable = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>("input, button")].filter(
      (el) =>
        el.tabIndex >= 0 &&
        !(el as HTMLButtonElement).disabled &&
        !el.closest(".k-trap, [aria-hidden=true]")
    );

  it("starts Tab at the fields, then the calendar's day and time stops", () => {
    const { container } = render(<CallForm w={callWords} today="2026-12-11" />);
    const order = tabbable(container.querySelector("form")!);
    expect(order[0]).toBe(screen.getByLabelText("First name"));
    const day = order.findIndex((el) => el.closest(".sp-days"));
    const time = order.findIndex((el) => el.closest(".sp-times"));
    expect(order.indexOf(screen.getByLabelText("Phone"))).toBeLessThan(day);
    expect(day).toBeLessThan(time);
  });

  it("sends focus to an empty name before a missing time", () => {
    const { container } = render(<CallForm w={callWords} today="2026-12-11" />);
    act(() => void fireEvent.submit(container.querySelector("form")!));
    expect(document.activeElement).toBe(screen.getByLabelText("First name"));
  });

  it("sends focus to the times' stop when only the time is missing", () => {
    const me = { first: "Ada", last: "Lovelace", email: "ada@example.com" };
    const { container } = render(<CallForm w={callWords} today="2026-12-11" me={me} />);
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "5125550100" } });
    act(() => void fireEvent.submit(container.querySelector("form")!));
    const firstTime = within(group("Pick a time")).getAllByRole("radio")[0];
    expect(document.activeElement).toBe(firstTime);
  });
});
