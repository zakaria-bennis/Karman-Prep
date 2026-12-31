// @vitest-environment jsdom
import { beforeAll, expect, it } from "vitest";
import { EARLY_FORMS_BOOT } from "./early-forms";

beforeAll(() => {
  new Function(EARLY_FORMS_BOOT)();
});
/** Whether the browser would still send the form its own way. */
const leaves = (html: string) => {
  document.body.innerHTML = html;
  const sent = new Event("submit", { bubbles: true, cancelable: true });
  document.querySelector("form")!.dispatchEvent(sent);
  return !sent.defaultPrevented;
};

it("holds back a form our own code answers, so what was typed stays", () => {
  expect(leaves("<form><input name='first'></form>")).toBe(false);
});

it("leaves a form that names where it goes", () => {
  expect(leaves("<form action='/admin/questions'><input name='q'></form>")).toBe(true);
});
