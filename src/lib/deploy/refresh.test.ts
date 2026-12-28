// @vitest-environment jsdom
// Coming back to a page from before a publish: it reloads once, before a press meets code that is gone.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dropFailedTags, forgetReloadState, pageReload, refreshIfOld, wordsTyped } from "./skew";

const reload = vi.fn();
const asked = vi.fn();
let build = "new";
beforeEach(() => {
  vi.stubEnv("KP_BUILD_ID", "old");
  build = "new";
  vi.stubGlobal("fetch", async () => (asked(), new Response(JSON.stringify({ build }))));
  pageReload.run = reload;
  sessionStorage.clear();
  forgetReloadState();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = document.head.innerHTML = "";
  reload.mockClear();
  asked.mockClear();
});

it("reloads when the server runs another build, and only once", async () => {
  expect(await refreshIfOld()).toBe(true);
  expect(await refreshIfOld()).toBe(false);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("asks once a minute at most, and stays when the build is the same", async () => {
  build = "old";
  await refreshIfOld();
  await refreshIfOld();
  expect(asked).toHaveBeenCalledTimes(1);
  expect(reload).not.toHaveBeenCalled();
});

it.each([
  ["a quiz is on screen", "<div data-quiz-shell></div>"],
  ["words are typed", "<textarea>half a message</textarea>"],
  [
    "a card is being typed",
    '<iframe name="__privateStripeFrame1" title="Secure payment input frame">',
  ],
])("never while %s", async (_, html) => {
  document.body.innerHTML = html;
  expect(await refreshIfOld()).toBe(false);
  expect(reload).not.toHaveBeenCalled();
});

it("knows an empty field from a full one", () => {
  document.body.innerHTML = '<input type="text"><input type="checkbox" value="on">';
  expect(wordsTyped()).toBe(false);
  document.querySelector("input")!.value = "a";
  expect(wordsTyped()).toBe(true);
});

it("takes out only the script tags that failed", () => {
  const at = (n: string) => `${location.origin}/_next/static/${n}.js`;
  document.head.innerHTML = `<script src="${at("gone")}"></script><script src="${at("here")}"></script>`;
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([
    { name: at("gone"), responseStatus: 404 },
    { name: at("here"), responseStatus: 200 },
  ] as never);
  expect(dropFailedTags()).toBe(true);
  expect([...document.head.querySelectorAll("script")].map((s) => s.src)).toEqual([at("here")]);
});
