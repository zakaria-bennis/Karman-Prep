// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useCabinFocus } from "./use-cabin-focus";

function Cabin() {
  const form = useRef<HTMLDivElement>(null);
  const said = useCabinFocus(form);
  return (
    <>
      <div ref={form} data-testid="form" />
      <p role="status">{said}</p>
    </>
  );
}
const step = async (html: string) => {
  screen.getByTestId("form").innerHTML = html;
  await act(() => vi.advanceTimersByTimeAsync(400));
};
beforeEach(() => {
  vi.useFakeTimers();
  // jsdom lays nothing out
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("the focus goes on with the step when what had it is gone", async () => {
  render(<Cabin />);
  await step('<button class="forgot">Forgot password?</button>');
  fireEvent.keyDown(document.body, { key: "Enter" });
  document.querySelector<HTMLElement>(".forgot")!.focus();
  await step('<h1 class="cl-headerTitle">Forgot password?</h1>');
  expect(document.querySelector(".cl-headerTitle")).toHaveFocus();
});
it("nobody is pulled into the form who was not in it, or who taps", async () => {
  render(<Cabin />);
  await step('<form class="cl-form"><input /></form>');
  expect(document.body).toHaveFocus();
  fireEvent.pointerDown(document.body);
  document.querySelector("input")!.focus();
  await step('<form class="cl-form"><input /></form>');
  expect(document.body).toHaveFocus();
});
it("what Clerk says about a canceled Google is said aloud", async () => {
  render(<Cabin />);
  await step('<div class="cl-alert">You did not grant access to your account.</div>');
  expect(screen.getByRole("status")).toHaveTextContent("You did not grant access");
});
it("a new code puts away the word about the old one, until it is typed", async () => {
  render(<Cabin />);
  await step(
    '<div class="cl-otpCodeField"><input autocomplete="one-time-code" /></div><button class="cl-formResendCodeLink">Resend</button>'
  );
  const box = screen.getByTestId("form");
  fireEvent.click(screen.getByRole("button"));
  expect(box.dataset.newcode).toBe("");
  expect(screen.getByRole("status")).toHaveTextContent("We sent a new code.");
  fireEvent.input(document.querySelector("input")!, { target: { value: "1" } });
  expect(box.dataset.newcode).toBeUndefined();
  // Enter on half a code
  fireEvent.keyDown(document.querySelector("input")!, { key: "Enter" });
  expect(screen.getByRole("status")).toHaveTextContent("Enter all 6 digits.");
});
it("the same mistake twice is said twice", async () => {
  render(<Cabin />);
  const html = (more = "") =>
    `<form class="cl-form"><input /><p class="cl-formFieldErrorText">Password is incorrect.</p>${more}</form>`;
  await step(html());
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  fireEvent.submit(document.querySelector("form")!);
  await step(html('<i class="cl-spinner"></i>'));
  await step(html());
  expect(screen.getByRole("status")).toHaveTextContent("Password is incorrect.");
});
