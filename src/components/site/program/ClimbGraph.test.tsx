// @vitest-environment jsdom
// With less motion the graph stands finished at once, and React still finds in the page what the server drew.
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeAll, expect, it, vi } from "vitest";

vi.mock("@/lib/painting/useStill", () => ({ useStill: () => typeof window !== "undefined" }));
vi.mock("@/app/dashboard/student/_portal/ProgressGraph", () => ({
  Graph: () => <svg data-graph="" />,
  niceMarks: () => [],
}));

import ClimbGraph from "./ClimbGraph";

beforeAll(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
});

it("is drawn after the page is taken over, not differently from the server", async () => {
  const graph = (
    <ClimbGraph
      scores={[1130, 1200, 1280]}
      guaranteed={1330}
      end="2027-05-02"
      words={{
        score: "Score",
        test: "Test {n}",
        next: "Next class: {what}",
        classes: ["Commas"],
        last: "Ready",
        gained: "{n}",
        first: "First",
        goal: "Goal",
      }}
    />
  );
  const place = document.createElement("div");
  // the server has no window, so it cannot know the device asks for less motion
  const here = globalThis.window;
  vi.stubGlobal("window", undefined);
  place.innerHTML = renderToString(graph);
  vi.stubGlobal("window", here);
  document.body.append(place);
  const wrong = vi.fn();
  await act(async () => void hydrateRoot(place, graph, { onRecoverableError: wrong }));
  expect(wrong).not.toHaveBeenCalled();
  expect(place.querySelector("[data-graph]")).not.toBeNull();
});
