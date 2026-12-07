import { afterEach, describe, expect, it, vi } from "vitest";
import { requestName, startTimingLine, timedFetch, timedStart, timedStep } from "./start-timing";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function lines(log: ReturnType<typeof vi.spyOn>) {
  return log.mock.calls.map((call: unknown[]) => String(call[0]));
}

describe("one log line per quiz start", () => {
  it("names a request by its table or function only", () => {
    const base = "https://x.supabase.co/rest/v1/";
    expect(requestName(`${base}quiz_questions?id=in.(a,b)&select=*`)).toBe("db:quiz_questions");
    expect(requestName(`${base}rpc/catalog_pool_rows`)).toBe("db:rpc:catalog_pool_rows");
    expect(requestName("https://x.supabase.co/auth/v1/user")).toBe("db:other");
  });
  it("formats the total, the rows and every step", () => {
    expect(
      startTimingLine(
        "endless:section",
        812.4,
        [
          { name: "db:users", ms: 31.2 },
          { name: "pool_rows", ms: 402.6, rows: 304 },
          { name: "db:quiz_runs", ms: 44, failed: true },
        ],
        false
      )
    ).toBe(
      "[start-timing] mode=endless:section total=812ms rows=304 steps=db:users 31,pool_rows 403/304,db:quiz_runs 44!"
    );
    expect(startTimingLine("set", 5, [], true)).toBe(
      "[start-timing] mode=set total=5ms rows=0 failed steps="
    );
  });
  it("times steps and requests inside a start, and logs once even when it fails", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fetched = vi.fn(async () => new Response("[]"));
    vi.stubGlobal("fetch", fetched);
    const value = await timedStart("practice", async () => {
      await timedFetch("https://x.supabase.co/rest/v1/users?select=role&user_id=eq.secret-id");
      return timedStep(
        "pool_rows",
        async () => [1, 2, 3],
        (rows) => rows.length
      );
    });
    expect(value).toEqual([1, 2, 3]);
    expect(fetched).toHaveBeenCalledOnce();
    const [line] = lines(log);
    expect(line).toMatch(
      /^\[start-timing\] mode=practice total=\d+ms rows=3 steps=db:users \d+,pool_rows \d+\/3$/
    );
    expect(line).not.toContain("secret-id");

    log.mockClear();
    await expect(
      timedStart("set", () => timedStep("auth", async () => Promise.reject(new Error("no"))))
    ).rejects.toThrow("no");
    expect(lines(log)).toHaveLength(1);
    expect(lines(log)[0]).toMatch(/ failed steps=auth \d+!$/);
  });
  it("records nothing outside a start", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}"))
    );
    expect(await timedStep("auth", async () => 7)).toBe(7);
    await timedFetch("https://x.supabase.co/rest/v1/users");
    expect(log).not.toHaveBeenCalled();
  });
  it("keeps concurrent starts apart", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const tick = () => new Promise((resolve) => setTimeout(resolve, 1));
    await Promise.all([
      timedStart("a", async () => {
        await tick();
        await timedStep("one", tick);
      }),
      timedStart("b", async () => {
        await timedStep("two", tick);
        await tick();
      }),
    ]);
    const byMode = Object.fromEntries(lines(log).map((l: string) => [l.split(" ")[1], l]));
    expect(byMode["mode=a"]).toMatch(/steps=one \d+$/);
    expect(byMode["mode=b"]).toMatch(/steps=two \d+$/);
  });
});

describe("the start's time limit", () => {
  it("fails a start that runs past it, and logs it as failed", async () => {
    const { timedStart, StartTimeoutError } = await import("./start-timing");
    vi.useFakeTimers();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      const start = timedStart("daily10", () => new Promise(() => undefined), 50);
      const failed = expect(start).rejects.toBeInstanceOf(StartTimeoutError);
      await vi.advanceTimersByTimeAsync(51);
      await failed;
      expect(String(log.mock.calls.at(-1)?.[0])).toMatch(/mode=daily10 .* failed/);
    } finally {
      log.mockRestore();
      vi.useRealTimers();
    }
  });

  it("leaves a start that ends in time alone", async () => {
    const { timedStart } = await import("./start-timing");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await expect(timedStart("set", async () => 7, 1000)).resolves.toBe(7);
    log.mockRestore();
  });

  it("refuses whatever a timed-out start would still save", async () => {
    const { timedStart, assertStartLive, StartTimeoutError } = await import("./start-timing");
    vi.useFakeTimers();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    let saved: unknown = "not reached";
    try {
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      const start = timedStart(
        "set",
        async () => {
          await gate;
          try {
            assertStartLive();
            saved = "saved";
          } catch (error) {
            saved = error;
          }
        },
        50
      );
      const failed = expect(start).rejects.toBeInstanceOf(StartTimeoutError);
      await vi.advanceTimersByTimeAsync(51);
      await failed;
      release();
      await vi.advanceTimersByTimeAsync(1);
      expect(saved).toBeInstanceOf(StartTimeoutError);
      expect(() => assertStartLive()).not.toThrow();
    } finally {
      log.mockRestore();
      vi.useRealTimers();
    }
  });
});
