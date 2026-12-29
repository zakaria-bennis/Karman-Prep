// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Timer } from "./Timer";
import { traceMark, useTraceMark } from "./use-guard";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-10-28T12:00:00Z"));
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

const tick = (seconds: number) =>
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });

describe("Timer", () => {
  it("a hidden countdown shows itself again at 5 minutes and announces it once", () => {
    const start = Date.now();
    render(<Timer clock={{ kind: "down", baseSeconds: 310 }} startedAtMs={start} />);
    fireEvent.click(screen.getByRole("button", { name: "Hide the clock" }));
    expect(screen.queryByRole("timer")).toBeNull();
    tick(11);
    expect(screen.getByRole("timer")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("5 minutes left");
    tick(5);
    expect(screen.getByRole("status").textContent).toBe("5 minutes left");
  });
  it("expires once at zero", () => {
    const onExpire = vi.fn();
    render(
      <Timer
        clock={{ kind: "down", baseSeconds: 3 }}
        startedAtMs={Date.now()}
        onExpire={onExpire}
      />
    );
    tick(5);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toBe("Time is up");
  });
  it("expires again after time was given back", () => {
    // the device's clock was set forward, and the server's clock read again
    const onExpire = vi.fn();
    const clock = { kind: "down", baseSeconds: 60 } as const;
    const { rerender } = render(
      <Timer clock={clock} startedAtMs={Date.now() - 60_000} onExpire={onExpire} />
    );
    expect(onExpire).toHaveBeenCalledTimes(1);
    rerender(<Timer clock={clock} startedAtMs={Date.now() - 50_000} onExpire={onExpire} />);
    tick(5);
    expect(onExpire).toHaveBeenCalledTimes(1);
    tick(10);
    expect(onExpire).toHaveBeenCalledTimes(2);
  });
  it("double time doubles the limit", () => {
    render(
      <Timer
        clock={{ kind: "down", baseSeconds: 600 }}
        startedAtMs={Date.now()}
        accommodation="double"
      />
    );
    expect(screen.getByRole("timer").getAttribute("aria-label")).toBe(
      "Time remaining 20 minutes 00 seconds"
    );
  });
  it("stands still while an answer waits for the connection, then goes on from there", () => {
    const start = Date.now() - 65_000;
    const said = () => screen.getByRole("timer").getAttribute("aria-label");
    const { rerender } = render(
      <Timer clock={{ kind: "up" }} startedAtMs={start} heldAt={Date.now()} />
    );
    tick(30);
    expect(said()).toBe("Elapsed 1 minutes 05 seconds");
    rerender(<Timer clock={{ kind: "up" }} startedAtMs={start + 30_000} />);
    expect(said()).toBe("Elapsed 1 minutes 05 seconds");
    tick(1);
    expect(said()).toBe("Elapsed 1 minutes 06 seconds");
  });
  it("counts up from the start time in practice", () => {
    render(<Timer clock={{ kind: "up" }} startedAtMs={Date.now() - 65_000} />);
    expect(screen.getByRole("timer").getAttribute("aria-label")).toBe(
      "Elapsed 1 minutes 05 seconds"
    );
  });

  it.each(["up", "down"] as const)(
    "a clock counting %s reopened by address agrees with the server",
    (kind) => {
      const onExpire = vi.fn();
      const failed = vi.fn();
      const clock = kind === "up" ? { kind } : { kind, baseSeconds: 1920 };
      // the server cannot know when this browser's quiz began, and its own clock is another one
      const box = document.createElement("div");
      document.body.append(box);
      box.innerHTML = renderToString(<Timer clock={clock} startedAtMs={Date.now()} />);
      expect(box.querySelector<HTMLElement>("[role=timer]")!.parentElement!.style.visibility).toBe(
        "hidden"
      );
      tick(75);
      render(<Timer clock={clock} startedAtMs={Date.now() - 600_000} onExpire={onExpire} />, {
        container: box,
        hydrate: true,
        onRecoverableError: failed,
      });
      expect(failed).not.toHaveBeenCalled();
      expect(screen.getByRole("timer").getAttribute("aria-label")).toBe(
        kind === "up" ? "Elapsed 10 minutes 00 seconds" : "Time remaining 22 minutes 00 seconds"
      );
      expect(onExpire).not.toHaveBeenCalled();
      box.remove();
    }
  );
});

it("the mark over a guarded question is drawn by the device, never by the server", () => {
  const Mark = () => <i style={{ backgroundImage: useTraceMark("run-1", true) }} />;
  expect(renderToString(<Mark />)).toBe("<i></i>");
  const { container } = render(<Mark />);
  expect(container.querySelector("i")!.style.backgroundImage).toBe(traceMark("run-1", new Date()));
});
