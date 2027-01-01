// @vitest-environment jsdom
// The contact page's conversation: one press of Send is one message, however fast it is pressed again.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const sendContact = vi.hoisted(() => vi.fn(async (_: unknown) => ({ ok: true })));
vi.mock("@/app/(site)/contact/actions", () => ({ sendContact }));

import ContactChat from "./ContactChat";
import { section } from "@/lib/marketing/site-copy";

afterEach(cleanup);

const words = section(131);
const write = (text: string) =>
  fireEvent.change(screen.getByLabelText(words["message label"]), { target: { value: text } });
const press = (times: number) =>
  act(async () => {
    for (let i = 0; i < times; i++)
      document
        .querySelector("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

it("sends one message for twenty fast presses, and the next one after it", async () => {
  render(<ContactChat words={words} />);
  fireEvent.change(screen.getByLabelText(words["name label"]), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText(words["email label"]), {
    target: { value: "ana@example.com" },
  });
  write("Hello there, a question.");
  await press(20);
  expect(sendContact).toHaveBeenCalledOnce();
  write("One more thing, please.");
  await press(2);
  expect(sendContact).toHaveBeenCalledTimes(2);
});

it("keeps the name, the email and the unsent message through a reload", async () => {
  sessionStorage.clear();
  const typed = (label: string) =>
    (screen.getByLabelText(words[label]) as HTMLInputElement | HTMLTextAreaElement).value;
  render(<ContactChat words={words} />);
  fireEvent.change(screen.getByLabelText(words["name label"]), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText(words["email label"]), {
    target: { value: "ana@example.com" },
  });
  write("Half a mess");
  cleanup();
  render(<ContactChat words={words} />);
  expect([typed("name label"), typed("email label"), typed("message label")]).toEqual([
    "Ana",
    "ana@example.com",
    "Half a mess",
  ]);
  await press(1);
  cleanup();
  render(<ContactChat words={words} />);
  expect(typed("message label")).toBe("");
});

it("a message that could not be sent is still there after a reload", async () => {
  sessionStorage.clear();
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  render(<ContactChat words={words} />);
  fireEvent.change(screen.getByLabelText(words["name label"]), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText(words["email label"]), {
    target: { value: "ana@example.com" },
  });
  write("Do you have a weekend class?");
  await press(1);
  expect(screen.getByText(words["error offline"])).toBeInTheDocument();
  cleanup();
  online.mockRestore();
  render(<ContactChat words={words} />);
  expect(screen.getByLabelText(words["message label"])).toHaveValue("Do you have a weekend class?");
});
