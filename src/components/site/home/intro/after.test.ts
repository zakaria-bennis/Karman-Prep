// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afterIntro } from "./after";
import { INTRO_FAILSAFE_MS } from "./boot";

const html = document.documentElement;
const settled = async (wait: Promise<void>) => {
  const over = vi.fn();
  void wait.then(over);
  await Promise.resolve();
  return over;
};

describe("afterIntro", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    html.className = "";
    vi.useRealTimers();
  });

  it("holds nothing back when no intro is playing", async () => {
    expect(await settled(afterIntro())).toHaveBeenCalled();
  });

  it("waits until the intro says it is over", async () => {
    html.className = "intro-on";
    const over = await settled(afterIntro());
    expect(over).not.toHaveBeenCalled();
    document.dispatchEvent(new Event("karman:intro-done"));
    await Promise.resolve();
    expect(over).toHaveBeenCalled();
  });

  it("never waits past the moment the cover is surely gone", async () => {
    html.className = "intro-on";
    const over = await settled(afterIntro());
    await vi.advanceTimersByTimeAsync(INTRO_FAILSAFE_MS);
    expect(over).toHaveBeenCalled();
  });
});
