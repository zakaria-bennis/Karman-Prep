// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { useRefused } from "./use-refused";

const LEAK = "This password was found in a leak.";
function Page() {
  const form = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={form} data-testid="root" />
      <p role="alert">{useRefused(form)}</p>
    </>
  );
}
let root: HTMLElement;
const step = (name: string) =>
  act(async () => {
    root.innerHTML = `<div class="${name}"><form class="cl-form"><div class="cl-formField__password"><input /><p class="word"></p></div>${name === "cl-signIn-root" ? '<div class="cl-formField__confirmPassword"></div>' : ""}<button></button></form></div>`;
  });
const field = () => root.querySelector<HTMLElement>(".cl-formField__password")!;
const clerkSays = (error: string) =>
  act(async () => {
    const p = field().querySelector("p")!;
    p.className = error ? "cl-formFieldErrorText" : "cl-formFieldSuccessText";
    p.textContent = error || "Your password meets all the necessary requirements.";
  });
const type = () =>
  act(
    async () =>
      void field()
        .querySelector("input")!
        .dispatchEvent(new Event("input", { bubbles: true }))
  );
const send = async (then: () => unknown) => {
  await act(async () => {
    root.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true }));
    root.querySelector("button")!.innerHTML = '<i class="cl-spinner"></i>';
  });
  await act(async () => void (root.querySelector("button")!.innerHTML = ""));
  await then();
};
beforeEach(() => {
  render(<Page />);
  root = screen.getByTestId("root");
});
afterEach(cleanup);

it.each(["cl-signUp-start", "cl-signIn-root"])(
  "says why a password was refused until it is changed (%s)",
  async (name) => {
    await step(name);
    await send(() => clerkSays(LEAK));
    await clerkSays("");
    expect(field().dataset.refused).toBe(LEAK);
    expect(screen.getByRole("alert")).toHaveTextContent(LEAK);
    await type();
    expect(field().dataset.refused).toBeUndefined();
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  }
);

it("is silent about a good one: the last reason still stands there as it is sent, and the next step has none", async () => {
  await step("cl-signUp-start");
  await send(() => clerkSays(LEAK));
  await type();
  await act(async () => {
    root.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true }));
    root.querySelector("button")!.innerHTML = '<i class="cl-spinner"></i>';
  });
  expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  await act(async () => void (root.innerHTML = '<div class="cl-signUp-emailCode"></div>'));
  expect(screen.getByRole("alert")).toBeEmptyDOMElement();
});
