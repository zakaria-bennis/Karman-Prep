// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { EARLY_FORMS_BOOT, NEEDS_CODE } from "./early-forms";

let root: Root | null = null;
beforeAll(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  new Function(EARLY_FORMS_BOOT)();
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

const serve = (page: React.ReactElement) => {
  document.body.innerHTML = `<div id="page">${renderToString(page)}</div>`;
  return document.querySelector("form")!;
};
const hydrate = (page: React.ReactElement) =>
  act(async () => {
    root = hydrateRoot(document.getElementById("page")!, page);
  });
/** Presses the form's button. True when the browser would still send the form its own way. */
const press = async (form: HTMLFormElement) => {
  const sent = new SubmitEvent("submit", {
    bubbles: true,
    cancelable: true,
    submitter: form.querySelector("button"),
  });
  await act(async () => {
    form.dispatchEvent(sent);
  });
  return !sent.defaultPrevented;
};

it("holds back a marked form until its code is there, keeps the answer, then lets the next press send it", async () => {
  const send = vi.fn((e: React.FormEvent) => e.preventDefault());
  const page = (
    <form {...NEEDS_CODE} onSubmit={send}>
      <input name="first" />
      <button>Send</button>
    </form>
  );
  const form = serve(page);
  form.querySelector("input")!.value = "Ada";
  expect(await press(form)).toBe(false);
  expect(send).not.toHaveBeenCalled();
  await hydrate(page);
  expect(form.querySelector("input")!.value).toBe("Ada");
  await press(form);
  expect(send).toHaveBeenCalledTimes(1);
});

it("never touches a server action's form, before its code is there or after", async () => {
  const ran = vi.fn();
  // what Next puts on a server action, which makes React's server send the form with an empty address
  const action = Object.assign(async (form: FormData) => ran(form.get("code")), {
    $$FORM_ACTION: () => ({
      name: "$ACTION_ID_x",
      method: "POST",
      encType: "multipart/form-data",
      data: null,
    }),
  });
  const page = (
    <form action={action}>
      <input type="hidden" name="code" value="ABCD" />
      <button>Join</button>
    </form>
  );
  const form = serve(page);
  expect(form.getAttribute("action")).toBe("");
  expect(await press(form)).toBe(true);
  await hydrate(page);
  await press(form);
  expect(ran).toHaveBeenCalledExactlyOnceWith("ABCD");
});

it("leaves a form that names where it goes", async () => {
  expect(await press(serve(<form action="/admin/questions" />))).toBe(true);
});

it("marks every form on the public site, sign-in and the plan-finder, and no form that has an action", () => {
  const files = (dir: string) =>
    readdirSync(join(process.cwd(), dir), { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".tsx") && !f.includes(".test."))
      .map((f) => join(process.cwd(), dir, f));
  // from "<form" to the first ">" that is not an arrow function's
  const forms = (dir: string) =>
    files(dir).flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(/<form\b(?:=>|[^>])*>/g)].map((m) => ({ f, tag: m[0] }))
    );
  const marked = (tag: string) => tag.includes("{...NEEDS_CODE}");
  const site = ["src/components/site", "src/components/auth", "src/app/onboarding"].flatMap(forms);
  expect(site.length).toBeGreaterThan(5);
  // the promo code box opens on a press, so its code is always there first
  expect(site.filter((x) => !marked(x.tag) && !x.tag.includes("co-code"))).toEqual([]);
  expect(forms("src").filter((x) => marked(x.tag) && /\saction=/.test(x.tag))).toEqual([]);
});

it("sends nothing anywhere when no code ever comes: no name or number in the page's address", () => {
  const form = serve(
    <form {...NEEDS_CODE}>
      <input name="phone" />
    </form>
  );
  expect(form.method).toBe("dialog");
});
