// @vitest-environment jsdom
// DeploySafety: an uncaught out-of-date error reloads the page once, other errors never do, and every
// Server Action answer is read for "not found" while the answer itself is handed on untouched.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetReloadState, pageReload } from "@/lib/deploy/skew";
import { DeploySafety } from "./DeploySafety";

const reload = vi.fn();
const realFetch = window.fetch;

function reject(reason: unknown) {
  window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason }));
}

function named(name: string, message: string) {
  return Object.assign(new Error(message), { name });
}

/** The server's answer to "which build?" (skew.ts asks before reloading for a chunk). */
function serverBuild(build: string) {
  window.fetch = vi.fn(async () => new Response(JSON.stringify({ build }))) as typeof fetch;
}
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.stubEnv("KP_BUILD_ID", "abc1234-old");
  reload.mockReset();
  pageReload.run = reload;
  sessionStorage.clear();
  forgetReloadState();
  document.body.innerHTML = "";
});

afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
  window.fetch = realFetch;
});

describe("uncaught errors", () => {
  it("reload once for a chunk that will not load after a deploy (the server runs another build)", async () => {
    render(<DeploySafety />);
    serverBuild("def5678-new");
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("Loading chunk 12 failed.") }));
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("leave a chunk alone when the server runs this page's own build (a script refused mid page change)", async () => {
    render(<DeploySafety />);
    serverBuild("abc1234-old");
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    await settle();
    expect(reload).not.toHaveBeenCalled();
  });

  it("reload for a Server Action the server does not know", async () => {
    render(<DeploySafety />);
    reject(named("UnrecognizedActionError", 'Server Action "7f" was not found on the server.'));
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("leave every other error alone, a cut-off answer included (a phone's network drop)", () => {
    render(<DeploySafety />);
    reject(new TypeError("Cannot read properties of undefined (reading 'map')"));
    reject(new Error("Connection closed."));
    window.dispatchEvent(new ErrorEvent("error", { error: new TypeError("Failed to fetch") }));
    expect(reload).not.toHaveBeenCalled();
  });

  it("never reload while a quiz or exam is on screen", async () => {
    document.body.innerHTML = '<div data-quiz-shell=""></div>';
    render(<DeploySafety />);
    serverBuild("def5678-new");
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    await settle();
    expect(reload).not.toHaveBeenCalled();
  });

  it("never cancel a redirect under way (sign-in, Stripe's checkout) with a reload", async () => {
    render(<DeploySafety />);
    window.dispatchEvent(new Event("beforeunload"));
    serverBuild("def5678-new");
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    await settle();
    expect(reload).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pageshow"));
  });

  // the bug of 2026-12-08, end to end: a press on a plain link to the portal, then the press's orb
  // script refused while Safari waits for the portal (no beforeunload yet, no Navigation API here)
  it("never reload over a link pressed a moment before a chunk failed, even if the server names another build", async () => {
    render(<DeploySafety />);
    document.body.insertAdjacentHTML(
      "beforeend",
      '<a class="btn" href="/portal"><span>Go to your portal</span></a>'
    );
    document
      .querySelector("a.btn span")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    await settle();
    serverBuild("def5678-new");
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/orbs.js"));
    await settle();
    expect(reload).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pageshow"));
  });

  it("stop listening once gone", async () => {
    const { unmount } = render(<DeploySafety />);
    unmount();
    serverBuild("def5678-new");
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    await settle();
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("the fetch watcher", () => {
  function serve(headers: Record<string, string>) {
    const answer = new Response("body", { status: 404, headers });
    const inner = vi.fn(async () => answer);
    window.fetch = inner as unknown as typeof fetch;
    return { answer, inner };
  }

  it("reloads when the server does not know a Server Action, and hands the answer on untouched", async () => {
    const { answer, inner } = serve({ "x-nextjs-action-not-found": "1" });
    render(<DeploySafety />);
    const init = { method: "POST", headers: { "Next-Action": "7f3a" } };
    const got = await window.fetch("/dashboard/student", init);
    expect(got).toBe(answer);
    expect(inner).toHaveBeenCalledWith("/dashboard/student", init);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reads the headers of a Request object too", async () => {
    serve({ "x-nextjs-action-not-found": "1" });
    render(<DeploySafety />);
    await window.fetch(
      new Request("http://localhost/dashboard/student", {
        method: "POST",
        headers: { "next-action": "7f3a" },
      })
    );
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("leaves an action the server ran, and every other request, alone", async () => {
    serve({ "content-type": "text/x-component" });
    render(<DeploySafety />);
    await window.fetch("/dashboard/student", { method: "POST", headers: { "next-action": "7f" } });
    serve({ "x-nextjs-action-not-found": "1" });
    await window.fetch("/api/anything", { headers: { rsc: "1" } });
    expect(reload).not.toHaveBeenCalled();
  });

  it("passes a failed request's error through and puts fetch back when gone", async () => {
    const inner = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    window.fetch = inner as unknown as typeof fetch;
    const { unmount } = render(<DeploySafety />);
    await expect(window.fetch("/x")).rejects.toThrow("Failed to fetch");
    unmount();
    expect(window.fetch).toBe(inner);
    expect(reload).not.toHaveBeenCalled();
  });
});
