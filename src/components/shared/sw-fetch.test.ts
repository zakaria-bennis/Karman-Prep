// How the service worker (public/sw.js) answers a page load: the network first, the offline page only
// when the network really could not be reached. The worker's own code is run here against stand-ins for
// its globals, so these test the shipped file, not a copy.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

type FetchEvent = {
  request: { mode: string; url: string };
  preloadResponse: Promise<Response | undefined>;
  respondWith(answer: Promise<Response>): void;
};

const OFFLINE_PAGE = new Response("offline page");
const PAGE = new Response("the page");
const lost = () => new TypeError("Load failed");

let handlers: Record<string, (event: FetchEvent) => void>;
let onLine: boolean;
const net = vi.fn<(request: unknown) => Promise<Response>>();

beforeEach(() => {
  handlers = {};
  onLine = true;
  net.mockReset();
  const self = {
    addEventListener: (type: string, handler: (event: FetchEvent) => void) =>
      (handlers[type] = handler),
    get navigator() {
      return { onLine };
    },
    skipWaiting: () => {},
  };
  const caches = { match: vi.fn(async () => OFFLINE_PAGE) };
  const code = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
  new Function("self", "caches", "fetch", code)(self, caches, net);
});

/** A page load, answered by the worker. */
function load(preload: Promise<Response | undefined> = Promise.resolve(undefined)) {
  let answer: Promise<Response> | null = null;
  handlers.fetch({
    request: { mode: "navigate", url: "https://karmanprep.com/dashboard" },
    preloadResponse: preload,
    respondWith: (a) => (answer = a),
  });
  return answer!;
}

describe("a page load through the service worker", () => {
  it("a failed preload falls back to asking for the page itself", async () => {
    net.mockResolvedValueOnce(PAGE);
    expect(await load(Promise.reject(lost()))).toBe(PAGE);
    expect(net).toHaveBeenCalledOnce();
  });

  it("one failure while the device says it is online is tried once more, not the offline page", async () => {
    net.mockRejectedValueOnce(lost()).mockResolvedValueOnce(PAGE);
    expect(await load()).toBe(PAGE);
    expect(net).toHaveBeenCalledTimes(2);
  });

  it("the offline page only once both tries fail", async () => {
    net.mockRejectedValue(lost());
    expect(await load()).toBe(OFFLINE_PAGE);
    expect(net).toHaveBeenCalledTimes(2);
  });

  it("with the device saying offline, no second try: the offline page at once", async () => {
    onLine = false;
    net.mockRejectedValue(lost());
    expect(await load()).toBe(OFFLINE_PAGE);
    expect(net).toHaveBeenCalledOnce();
  });

  it("a preload that answered is used as it is", async () => {
    expect(await load(Promise.resolve(PAGE))).toBe(PAGE);
    expect(net).not.toHaveBeenCalled();
  });
});
