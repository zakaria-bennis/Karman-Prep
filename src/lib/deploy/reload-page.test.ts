// @vitest-environment jsdom
// The browser side of the deploy reload (skew.ts): once, never during a quiz or exam, never while
// the page is leaving for another page, and a stopped reload is forgotten after RELOAD_SETTLE_MS.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BUILD_ASK_GAP_MS,
  BUILD_ASK_TIMEOUT_MS,
  BUILD_PATH,
  LEAVING_MS,
  buildChanged,
  RELOAD_KEY,
  RELOAD_SETTLE_MS,
  forgetReloadState,
  isSkewError,
  pageReload,
  quizOnScreen,
  recoverFromSkew,
  reloadPageOnce,
} from "./skew";

/* the Navigation API (Safari, Chrome): jsdom has none, so a stand-in, in place before the first watch */
const navigation = new EventTarget();
Object.defineProperty(window, "navigation", { value: navigation, configurable: true });
const navigate = (sameDocument: boolean) =>
  navigation.dispatchEvent(Object.assign(new Event("navigate"), { destination: { sameDocument } }));

const reload = vi.fn();
const chunk = Object.assign(new Error("Failed to load chunk /_next/static/chunks/a.js"), {
  name: "ChunkLoadError",
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000_000);
  reload.mockReset();
  pageReload.run = reload;
  sessionStorage.clear();
  forgetReloadState();
  document.body.innerHTML = "";
});

afterEach(() => {
  vi.useRealTimers();
});

describe("reloadPageOnce", () => {
  it("reloads once and remembers it", () => {
    expect(reloadPageOnce()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(RELOAD_KEY)).toBe("10000000");
  });

  it("tells a second error while the reload is on its way that it reloaded, without reloading again", () => {
    reloadPageOnce();
    expect(reloadPageOnce()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("forgets a reload that never happened (a leave prompt answered stay) after RELOAD_SETTLE_MS", () => {
    reloadPageOnce();
    vi.advanceTimersByTime(RELOAD_SETTLE_MS);
    // the page is still here: no claim of a reload under way, and no second reload within the gap
    expect(reloadPageOnce()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("forgets an asked reload when the page shows again", () => {
    reloadPageOnce();
    window.dispatchEvent(new Event("pageshow"));
    expect(reloadPageOnce()).toBe(false);
  });

  it("never reloads while a quiz or exam is on screen", () => {
    document.body.innerHTML = '<div data-quiz-shell=""></div>';
    expect(quizOnScreen()).toBe(true);
    expect(reloadPageOnce()).toBe(false);
    expect(reloadPageOnce({ quizShown: false })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads while the page is leaving for another (sign-in, checkout)", () => {
    reloadPageOnce({ quizShown: false }); // the listeners are in place from here
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    window.dispatchEvent(new Event("beforeunload"));
    expect(reloadPageOnce()).toBe(false);
    vi.advanceTimersByTime(LEAVING_MS);
    expect(reloadPageOnce()).toBe(true);
  });

  it("never reloads over a link opening another page (Safari fires no beforeunload until it answers)", () => {
    reloadPageOnce({ quizShown: false }); // the listeners are in place from here
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    navigate(false);
    expect(reloadPageOnce()).toBe(false);
    window.dispatchEvent(new Event("pageshow"));
    // a page change inside the app stays in this document: a reload is still allowed
    navigate(true);
    expect(reloadPageOnce()).toBe(true);
  });

  it("never reloads over a plain press on a link, Safari's case without the Navigation API", () => {
    reloadPageOnce({ quizShown: false });
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    document.body.innerHTML = '<a href="/portal"><span>Go to your portal</span></a>';
    document
      .querySelector("span")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(0);
    expect(reloadPageOnce()).toBe(false);
    // back from the browser's cache: no longer leaving
    window.dispatchEvent(new Event("pageshow"));
    expect(reloadPageOnce()).toBe(true);
  });

  it("still reloads after a press the app keeps in this page (a Next.js link), a new tab or a place on this page", () => {
    reloadPageOnce({ quizShown: false });
    document.body.innerHTML =
      '<a id="app" href="/library">Library</a><a id="tab" href="/terms" target="_blank">Terms</a><a id="here" href="#faq">FAQ</a>';
    document.getElementById("app")!.addEventListener("click", (e) => e.preventDefault());
    for (const id of ["app", "tab", "here"]) {
      forgetReloadState();
      sessionStorage.clear();
      reload.mockReset();
      document
        .getElementById(id)!
        .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      vi.advanceTimersByTime(0);
      expect(reloadPageOnce()).toBe(true);
    }
  });

  it("never reloads over a form sent to another page, but does after one the app handles itself", () => {
    reloadPageOnce({ quizShown: false });
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    document.body.innerHTML =
      '<form id="kept"></form><form id="sent" action="/sign-out" method="post"></form>';
    document.getElementById("kept")!.addEventListener("submit", (e) => e.preventDefault());
    document
      .getElementById("kept")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(0);
    expect(reloadPageOnce()).toBe(true);
    forgetReloadState();
    sessionStorage.clear();
    document
      .getElementById("sent")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    vi.advanceTimersByTime(0);
    expect(reloadPageOnce()).toBe(false);
  });

  it("may reload again once the student stayed and the page showed again", () => {
    reloadPageOnce();
    forgetReloadState();
    sessionStorage.clear();
    reload.mockReset();
    window.dispatchEvent(new Event("pagehide"));
    expect(reloadPageOnce()).toBe(false);
    window.dispatchEvent(new Event("pageshow"));
    expect(reloadPageOnce()).toBe(true);
  });
});

describe("a cut-off server answer", () => {
  const cut = new Error("Connection closed.");

  it("counts only on the error screens, never for the window-wide listener", async () => {
    expect(isSkewError(cut)).toBe(false);
    expect(isSkewError(cut, { cutOff: true })).toBe(true);
    expect(await recoverFromSkew(cut)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("a chunk that will not load: reloaded only once the server confirms another build", () => {
  const serving = (build: string | null, ok = true) =>
    vi.spyOn(window, "fetch").mockImplementation(async (input) => {
      expect(String(input)).toBe(BUILD_PATH);
      if (build === null) throw new TypeError("Load failed");
      return new Response(JSON.stringify({ build }), { status: ok ? 200 : 500 });
    });
  beforeEach(() => vi.stubEnv("KP_BUILD_ID", "abc1234-old"));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("a deploy landed while the page was open (another build): reloads once", async () => {
    serving("def5678-new");
    expect(await buildChanged()).toBe(true);
    expect(await recoverFromSkew(chunk)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("the same build (a script refused mid page change): no reload", async () => {
    serving("abc1234-old");
    expect(await recoverFromSkew(chunk)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("no answer, a failed answer, or no build known: no reload on a guess", async () => {
    serving(null);
    expect(await recoverFromSkew(chunk)).toBe(false);
    vi.restoreAllMocks();
    forgetReloadState();
    serving("def5678-new", false);
    expect(await recoverFromSkew(chunk)).toBe(false);
    vi.restoreAllMocks();
    forgetReloadState();
    vi.stubEnv("KP_BUILD_ID", "");
    serving("def5678-new");
    expect(await recoverFromSkew(chunk)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("chunk failures arriving together share one question", async () => {
    const fetchSpy = serving("def5678-new");
    const all = await Promise.all([recoverFromSkew(chunk), recoverFromSkew(chunk), buildChanged()]);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(all[2]).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("a server that does not answer in time is no answer: the question is dropped, nothing reloads", async () => {
    let aborted = false;
    vi.spyOn(window, "fetch").mockImplementation(
      (_input, init) =>
        new Promise((_, fail) =>
          init?.signal?.addEventListener("abort", () => {
            aborted = true;
            fail(new DOMException("aborted", "AbortError"));
          })
        )
    );
    const asked = recoverFromSkew(chunk);
    await vi.advanceTimersByTimeAsync(BUILD_ASK_TIMEOUT_MS);
    expect(await asked).toBe(false);
    expect(aborted).toBe(true);
    expect(reload).not.toHaveBeenCalled();
  });

  it("a rollout that first answers with the old build: a chunk still failing after the gap asks again and reloads", async () => {
    let fetchSpy = serving("abc1234-old");
    expect(await recoverFromSkew(chunk)).toBe(false);
    // the next failure moments later is not asked about again
    vi.advanceTimersByTime(BUILD_ASK_GAP_MS / 2);
    expect(await recoverFromSkew(chunk)).toBe(false);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    // the new Worker answers now; past the gap, the next failure asks and the deploy is caught
    vi.restoreAllMocks();
    fetchSpy = serving("def5678-new");
    vi.advanceTimersByTime(BUILD_ASK_GAP_MS / 2);
    expect(await recoverFromSkew(chunk)).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("a Server Action the server does not know needs no asking", async () => {
    const fetchSpy = serving("abc1234-old");
    const action = Object.assign(new Error('Server Action "7f" was not found on the server.'), {
      name: "UnrecognizedActionError",
    });
    expect(await recoverFromSkew(action)).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
