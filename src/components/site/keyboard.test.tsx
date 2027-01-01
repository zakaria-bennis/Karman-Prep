// @vitest-environment jsdom
// Using the public pages from a keyboard: the arrows inside a row of choices on the plan cards, and the
// FAQ's chat, where the focus is never dropped on the page.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
const answer = vi.hoisted(() => vi.fn(async () => "An answer."));
vi.mock("./ask/ask", async (real) => ({
  ...(await real<typeof import("./ask/ask")>()),
  askKarman: answer,
  useClearCorner: () => {},
}));

import AskPage from "./ask/AskPage";
import PlanCards from "./deal/PlanCards";
import { everyPlanData } from "./deal/pricing-data";

const { headline: _headline, ...plans } = everyPlanData(new Date("2026-12-10T18:00:00Z"));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {} }));
  window.scrollTo = () => {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("the plan cards: each row of choices is one Tab stop, and the arrows move and pick", () => {
  render(<PlanCards {...plans} start={{ side: "self" }} />);
  const terms = () => screen.getAllByRole("radio");
  expect(terms().map((t) => t.tabIndex)).toEqual([-1, 0, -1]);
  terms()[1].focus();
  fireEvent.keyDown(terms()[1], { key: "ArrowRight" });
  expect(document.activeElement).toBe(terms()[2]);
  expect(terms()[2].getAttribute("aria-checked")).toBe("true");
  fireEvent.keyDown(terms()[2], { key: "ArrowRight" }); // round the end
  expect(terms()[0].getAttribute("aria-checked")).toBe("true");

  const [self] = screen.getAllByRole("tab");
  self.focus();
  fireEvent.keyDown(self, { key: "ArrowRight" });
  const [, tutor] = screen.getAllByRole("tab");
  expect(tutor.getAttribute("aria-selected")).toBe("true");
  expect(document.activeElement).toBe(tutor);
  expect(screen.getByRole("tabpanel", { name: plans.sides.tutor })).toBeTruthy();
});

it("one plan's card alone, in the free-trial pop-up: every term can be reached with Tab", () => {
  render(<PlanCards {...plans} only="pro" />);
  expect(screen.getAllByRole("radio").map((t) => t.tabIndex)).toEqual([0, 0, 0]);
});

it("the plan cards: the price is read out when the term changes", () => {
  render(<PlanCards {...plans} start={{ side: "self" }} />);
  const live = () => document.querySelector(".pz-price")!.parentElement!;
  const before = live();
  const price = before.textContent;
  fireEvent.click(screen.getAllByRole("radio")[0]);
  expect(live()).toBe(before); // the same live region, with new words in it
  expect(live().getAttribute("aria-live")).toBe("polite");
  expect(live().textContent).not.toBe(price);
});

const words = {
  label: "Questions about Karman",
  box: "Ask anything",
  send: "Send",
  typing: "Karman is typing",
  busy: "Busy",
  broke: "Broke",
  offline: "Offline",
  note: "Automated",
};
const chat = () =>
  render(
    <AskPage
      headline="Ask us anything."
      topics={[{ name: "Price", items: [["What does it cost?", "It costs this."]] }]}
      words={words}
      person={{ ask: "Rather a person?", link: "Contact us", href: "/contact" }}
      email="hello@example.com"
    />
  );

it("the FAQ: a listed question keeps the focus while Karman types, and says that he is", async () => {
  chat();
  const question = screen.getByRole("button", { name: "What does it cost?" });
  question.focus();
  fireEvent.click(question);
  expect(screen.getByText(words.typing)).toBeTruthy();
  expect(document.activeElement).toBe(question);
  await waitFor(() => expect(document.querySelector(".fa-answer")).not.toBeNull());
  expect(document.activeElement).toBe(question);
});

it("the FAQ: a typed question sent with the button puts the cursor back in the field", async () => {
  chat();
  const field = screen.getByRole("textbox", { name: words.label });
  for (const text of ["what does it cost", "Do you teach on Sundays?"]) {
    fireEvent.change(field, { target: { value: text } });
    const send = screen.getByRole("button", { name: words.send });
    send.focus();
    await act(async () => void fireEvent.click(send));
    await waitFor(() => expect(document.activeElement).toBe(field));
  }
  expect(answer).toHaveBeenCalledTimes(1); // the listed one cost nothing
});
