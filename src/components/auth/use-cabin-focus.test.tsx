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
it("a second wrong code is said, though Clerk sends its form in the middle of the try", async () => {
  render(<Cabin />);
  const html = (more = "") =>
    `<form class="cl-form"><div class="cl-otpCodeField"><input autocomplete="one-time-code" /></div><p class="cl-otpCodeFieldErrorText">Incorrect code</p>${more}</form>`;
  await step(html());
  fireEvent.input(document.querySelector("input")!, { target: { value: "222222" } });
  await step(html('<i class="cl-spinner"></i>'));
  fireEvent.submit(document.querySelector("form")!);
  await step(html());
  expect(screen.getByRole("status")).toHaveTextContent("Incorrect code");
});
it("offline nothing is sent, and the word about the last try goes", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  render(<Cabin />);
  await step(
    '<form class="cl-form"><div class="cl-formField"><input /><p class="cl-formFieldErrorText">Password is incorrect.</p></div></form>'
  );
  const sent = vi.fn();
  document.querySelector("form")!.addEventListener("submit", sent);
  fireEvent.submit(document.querySelector("form")!);
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(sent).not.toHaveBeenCalled();
  expect(document.querySelector<HTMLElement>(".cl-formField")!.dataset.typed).toBe("");
  expect(screen.getByRole("status")).toHaveTextContent("You’re offline.");
});
it("what was said of one step is not left on the next, and half a code is marked until it goes on", async () => {
  render(<Cabin />);
  await step(
    '<h1 class="cl-headerTitle">Check your email</h1><input autocomplete="one-time-code" />'
  );
  const box = screen.getByTestId("form");
  fireEvent.keyDown(document.querySelector("input")!, { key: "Enter" });
  expect(box.dataset.short).toBe("");
  fireEvent.input(document.querySelector("input")!, { target: { value: "12" } });
  expect(box.dataset.short).toBeUndefined();
  await step('<h1 class="cl-headerTitle">Set new password</h1>');
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});
it("a wrong address is explained in our words, and only until it is changed", async () => {
  render(<Cabin />);
  await step('<form><input name="emailAddress" type="email" pattern=".+@.+\\..+" /></form>');
  const input = document.querySelector("input")!;
  input.value = "ana@example";
  input.checkValidity();
  expect(input.validationMessage).toMatch(/^Enter an email address/);
  fireEvent.input(input, { target: { value: "ana@example.com" } });
  expect(input.checkValidity()).toBe(true);
});
