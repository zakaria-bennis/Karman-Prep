// @vitest-environment jsdom
// A sheet closed in the very moment its send failed leaves the page, by the button and by Escape. If it stayed, its
// invisible layer would lie over the whole page. Drawn and pressed as a browser does it, without testing-library: its
// `act` queue loses work in just this moment, which no live page has (src/test/until.ts).
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { seen } from "@/test/until";

const make = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/school",
}));
vi.mock("../actions", () => ({ createClass: make }));
import { NewClass } from "./NewClass";

const q = <T extends HTMLElement>(what: string) => document.querySelector<T>(what);
const sheet = () => q("[role=dialog]");
const send = () => q<HTMLButtonElement>("[role=dialog] button[type=submit]")!;
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["Close", () => q("button[aria-label=Close]")!.click()],
  ["Escape", () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))],
])("leaves when %s comes before the send has ended", async (_, close) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
  make.mockRejectedValue(new TypeError("Failed to fetch"));
  const at = document.body.appendChild(document.createElement("div"));
  const root = createRoot(at);
  root.render(<NewClass label="New class" teachers={null} />);
  await seen(() => !!at.querySelector("button"));
  at.querySelector("button")!.click();
  await seen(() => !!sheet());
  const name = q<HTMLInputElement>("[role=dialog] input")!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(name, "P");
  name.dispatchEvent(new Event("input", { bubbles: true }));
  await seen(() => !send().disabled);
  send().click();
  await seen(() => !!q("[role=alert]"));
  expect(send().ariaBusy).toBe("true");
  close();
  await seen(() => !sheet());
  root.unmount();
  at.remove();
});
