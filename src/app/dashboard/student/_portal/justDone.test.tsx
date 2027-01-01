// @vitest-environment jsdom
// The page under an ending says what the ending said in the frame the player leaves, and the next read from the
// server takes over. Invented ids only.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import type { PortalData } from "@/lib/portal/data";
import { stillMissed } from "@/lib/portal/still-missed";
import { useJustRight, useNoteDone } from "./justDone";
import { putRight, toFix, type Asked, type Session } from "./mistakeLogData";
import type { EndView } from "./play/end-view";
import { PortalDataProvider, useBestStreak, usePortalData, useStreak } from "./portalData";

afterEach(cleanup);

const read = (over: object = {}) =>
  ({
    streak: 0,
    bestStreak: 0,
    today: { dailyDone: false, challengeDone: false, kept: false },
    ...over,
  }) as unknown as PortalData;

function Page() {
  const { today } = usePortalData()!;
  const says = { ...today, streak: useStreak(), best: useBestStreak(), right: [...useJustRight()] };
  return <output>{JSON.stringify(says)}</output>;
}
const says = () => JSON.parse(screen.getByRole("status").textContent!);

function Player({ end, reviews }: { end: EndView | null; reviews: Record<string, boolean> }) {
  const noteRight = useNoteDone(end);
  return (
    <button
      type="button"
      onClick={() =>
        noteRight(
          Object.fromEntries(Object.entries(reviews).map(([id, isCorrect]) => [id, { isCorrect }]))
        )
      }
    />
  );
}
const portal = (data: PortalData, player?: React.ReactNode) => (
  <PortalDataProvider data={data}>
    <Page />
    {player}
  </PortalDataProvider>
);
const challenge = { activity: "challenge", streak: { days: 1 } } as EndView;
const OLD = { dailyDone: false, challengeDone: false, kept: false, streak: 0, best: 0, right: [] };

it("keeps the page as it was under the ending, right as the player leaves, and the server's after", () => {
  const data = read();
  const shown = render(portal(data, <Player end={null} reviews={{ a: true, b: false }} />));
  screen.getByRole("button").click();
  shown.rerender(portal(data, <Player end={challenge} reviews={{}} />));
  expect(says()).toEqual(OLD);
  shown.rerender(portal(data));
  const now = { ...OLD, challengeDone: true, kept: true, streak: 1, best: 1, right: ["a"] };
  expect(says()).toEqual(now);
  // a second activity before the read is in adds to it
  shown.rerender(portal(data, <Player end={{ activity: "daily" } as EndView} reviews={{}} />));
  shown.rerender(portal(data));
  expect(says()).toEqual({ ...now, dailyDone: true });
  // missed again since: to fix again
  shown.rerender(portal(data, <Player end={null} reviews={{ a: false }} />));
  screen.getByRole("button").click();
  shown.rerender(portal(data));
  expect(says().right).toEqual([]);
  // the read that followed has the last word
  shown.rerender(portal(read({ streak: 4, bestStreak: 9 })));
  expect(says()).toEqual({ ...OLD, streak: 4, best: 9 });
});

it("the day stays the day it was, and Today's own list has the Challenge as done", () => {
  const today = {
    dailyDone: false,
    challengeDone: false,
    kept: false,
    own: "o",
    shared: "2026-12-31",
  };
  const data = read({ today, homework: { dailyDone: false, challengeDone: false } });
  const List = () => <p role="note">{JSON.stringify(usePortalData()!.homework)}</p>;
  const shown = render(portal(data, <Player end={challenge} reviews={{}} />));
  shown.rerender(portal(data, <List />));
  // dropped, the page took it for another day and threw away the Daily 10 that "Next" had just opened
  expect(says()).toMatchObject({ own: "o", shared: "2026-12-31", challengeDone: true });
  expect(JSON.parse(screen.getByRole("note").textContent!)).toEqual({
    dailyDone: false,
    challengeDone: true,
  });
});

it("changes nothing when the player is left before an ending", () => {
  const data = read();
  const shown = render(portal(data, <Player end={null} reviews={{}} />));
  shown.rerender(portal(data));
  expect(says()).toEqual(OLD);
});

it("takes a mistake answered right off what is left to fix, in the log and on its skill's page", () => {
  const asked = [
    { id: "1", questionId: "a", right: false, fixed: false },
    { id: "2", questionId: "b", right: false, fixed: false },
    { id: "3", questionId: "c", right: true },
  ] as Asked[];
  const session = { id: "r:1", asked } as Session;
  const right = new Set(["a", "c"]);
  expect(toFix(putRight([session], right)[0].asked)).toEqual({ left: ["b"], fixed: 1 });
  const sittings = [{ id: "r:1", asked: asked.map((q) => ({ ...q, skill: "S" })) }];
  expect(stillMissed(sittings, "S")).toEqual({ left: 2, fixed: 0 });
  expect(stillMissed(sittings, "S", right)).toEqual({ left: 1, fixed: 1 });
});
