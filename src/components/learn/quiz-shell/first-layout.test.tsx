// @vitest-environment jsdom
// The first paint of a quiz opened by its address: the server's page is already right for the screen.
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { firstLayoutOf } from "@/lib/quiz/first-layout";
import { FirstLayout, useQuizLayout, useUnmeasured } from "./use-quiz-layout";

const says = (agent: string, more: Record<string, string> = {}) =>
  firstLayoutOf(new Headers({ "user-agent": agent, ...more }));

describe("the layout the server draws a quiz in", () => {
  it("is the phone's for a phone, the tablet's for a tablet and two panes for a computer", () => {
    const iPhone =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";
    expect(says(iPhone)).toBe("compact");
    expect(says("Mozilla/5.0 (Linux; Android 16) Chrome/140.0 Mobile Safari/537.36")).toBe(
      "compact"
    );
    expect(says("Mozilla/5.0", { "sec-ch-ua-mobile": "?1" })).toBe("compact");
    expect(says("Mozilla/5.0 (iPad; CPU OS 12_0 like Mac OS X) Mobile/15E148")).toBe("medium");
    expect(says("Mozilla/5.0 (Linux; Android 16) Chrome/140.0 Safari/537.36")).toBe("medium");
    expect(says("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0")).toBe("wide");
    expect(firstLayoutOf(new Headers())).toBe("wide");
  });

  const Shell = () => (
    <p data-layout={useQuizLayout()} data-unmeasured={useUnmeasured() || undefined} />
  );
  const page = (layout: "compact" | "wide") => (
    <FirstLayout layout={layout}>
      <Shell />
    </FirstLayout>
  );

  it("is in the page itself, marked as a guess until the screen has been measured", async () => {
    vi.stubGlobal("innerWidth", 390);
    vi.stubGlobal("innerHeight", 844);
    const wrong = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const layout of ["compact", "wide"] as const) {
      const box = document.createElement("div");
      box.innerHTML = renderToString(page(layout));
      const shell = () => box.querySelector("p")!.dataset;
      expect(shell()).toMatchObject({ layout, unmeasured: "true" });
      const root = await act(async () => hydrateRoot(box, page(layout)));
      expect({ ...shell() }).toEqual({ layout: "compact" });
      act(() => root.unmount());
    }
    expect(wrong).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    wrong.mockRestore();
  });
});
