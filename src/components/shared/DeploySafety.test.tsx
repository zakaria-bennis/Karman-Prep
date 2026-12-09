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

beforeEach(() => {
  reload.mockReset();
  pageReload.run = reload;
  sessionStorage.clear();
  forgetReloadState();
  document.body.innerHTML = "";
});

afterEach(() => {
  cleanup();
  window.fetch = realFetch;
});

describe("uncaught errors", () => {
  it("reload once for a chunk that will not load", () => {
    render(<DeploySafety />);
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("Loading chunk 12 failed.") }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reload for a Server Action the server does not know", () => {
    render(<DeploySafety />);
    reject(named("UnrecognizedActionError", 'Server Action "7f" was not found on the server.'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("leave every other error alone, a cut-off answer included (a phone's network drop)", () => {
    render(<DeploySafety />);
    reject(new TypeError("Cannot read properties of undefined (reading 'map')"));
    reject(new Error("Connection closed."));
    window.dispatchEvent(new ErrorEvent("error", { error: new TypeError("Failed to fetch") }));
    expect(reload).not.toHaveBeenCalled();
  });

  it("never reload while a quiz or exam is on screen", () => {
    document.body.innerHTML = '<div data-quiz-shell=""></div>';
    render(<DeploySafety />);
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    expect(reload).not.toHaveBeenCalled();
  });

  it("never cancel a redirect under way (sign-in, Stripe's checkout) with a reload", () => {
    render(<DeploySafety />);
    window.dispatchEvent(new Event("beforeunload"));
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
    expect(reload).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pageshow"));
  });

  it("stop listening once gone", () => {
    const { unmount } = render(<DeploySafety />);
    unmount();
    reject(named("ChunkLoadError", "Failed to load chunk /_next/static/chunks/x.js"));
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
