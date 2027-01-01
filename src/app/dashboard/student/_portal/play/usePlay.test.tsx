// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const start = vi.hoisted(() => vi.fn());
const layer = vi.hoisted(() => vi.fn());
// the layer's code still loading: it renders nothing yet, and sees what it was handed
vi.mock("next/dynamic", () => ({
  default: () => (props: Record<string, unknown>) => {
    layer(props);
    return null;
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./openActivity", () => ({ openActivity: start }));
const auth = vi.hoisted(() => ({
  isLoaded: true,
  userId: "user_a" as string | null | undefined,
}));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => auth }));

const post = vi.hoisted(() => vi.fn());
vi.mock("./postStart", () => ({ postStart: post }));

const { usePlay } = await import("./usePlay");
const { dailyMix } = await import("./dailyMix");
const { useQuizUp } = await import("./quizUp");
type Play = ReturnType<typeof usePlay>["play"];

const player: { play?: Play } = {};
function Page() {
  const { play, layer } = usePlay();
  useEffect(() => {
    player.play = play;
  }, [play]);
  return layer;
}
const play: Play = (...args) => player.play!(...args);
/** The layer's own close (its onClose prop, as the last render handed it). */
const closeLayer = () =>
  (layer.mock.lastCall![0] as { onClose: (finished: boolean) => void }).onClose(false);

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoaded = true;
  auth.userId = "user_a";
});

it("calls the start action when Start is pressed, before the layer's code has loaded", async () => {
  const opening = Promise.resolve({ kind: "local", questions: [], title: "" });
  start.mockReturnValue(opening);
  render(<Page />);
  const request = { kind: "endless", scope: { kind: "section", section: "math" } } as const;
  act(() => play(request as never));
  expect(start).toHaveBeenCalledExactlyOnceWith(request, "user_a");
  expect(layer).toHaveBeenLastCalledWith(expect.objectContaining({ starting: opening }));
});

it("before Clerk has loaded, starts every activity at once but leaves the Daily 10 to the layer", () => {
  auth.isLoaded = false;
  auth.userId = undefined;
  start.mockReturnValue(Promise.resolve({ kind: "local", questions: [], title: "" }));
  render(<Page />);
  act(() => play({ kind: "daily" }));
  expect(start).not.toHaveBeenCalled();
  expect(layer).toHaveBeenLastCalledWith(expect.objectContaining({ starting: undefined }));
  act(() => closeLayer());
  const request = { kind: "set", skillId: "k", skill: "K" } as const;
  act(() => play(request));
  expect(start).toHaveBeenCalledExactlyOnceWith(request, undefined);
});

it("ignores a second tap while an activity is open, and starts again once it closes", () => {
  start.mockReturnValue(Promise.resolve({ kind: "local", questions: [], title: "" }));
  render(<Page />);
  const request = { kind: "set", skillId: "k", skill: "K" } as const;
  act(() => {
    play(request);
    play(request);
  });
  act(() => play(request));
  expect(start).toHaveBeenCalledTimes(1);
  act(() => closeLayer());
  act(() => play(request));
  expect(start).toHaveBeenCalledTimes(2);
});

it("one layer on the page: a second player's Start waits until the first layer closes", () => {
  // the portal's reopen after a reload and the page's own Start are two players: a tap while the
  // reopened quiz is still loading must not open a second layer on the tab's one kept activity
  start.mockReturnValue(new Promise(() => {}));
  const other: { play?: Play } = {};
  function Other() {
    const { play, layer } = usePlay();
    useEffect(() => {
      other.play = play;
    }, [play]);
    return layer;
  }
  const shown = render(
    <>
      <Page />
      <Other />
    </>
  );
  act(() => play({ kind: "set", skillId: "k", skill: "K" }));
  act(() => other.play!({ kind: "daily" }));
  expect(start).toHaveBeenCalledOnce();
  act(() => closeLayer());
  act(() => other.play!({ kind: "daily" }));
  expect(start).toHaveBeenCalledTimes(2);
  // a page that leaves with its layer open lets the others play again
  shown.unmount();
  render(<Page />);
  act(() => play({ kind: "daily" }));
  expect(start).toHaveBeenCalledTimes(3);
  act(() => closeLayer());
});

it("an ending can lead straight on: the layer closes, and the next activity opens in its place", () => {
  start.mockReturnValue(Promise.resolve({ kind: "local", questions: [], title: "" }));
  render(<Page />);
  act(() => play({ kind: "daily" }));
  const next = { kind: "set", skillId: "m-percentages", skill: "Percentages" } as const;
  act(() => {
    closeLayer();
    play(next);
  });
  expect(start).toHaveBeenLastCalledWith(next, "user_a");
  expect(layer.mock.lastCall![0]).toMatchObject({ request: next });
});

it("a quiz reopened as the page starts holds the screen, though React runs the start twice", () => {
  let looked = false;
  const seen: { up?: boolean } = {};
  function Reopens() {
    const { reopen, layer } = usePlay();
    seen.up = useQuizUp();
    useEffect(() => {
      if (looked) return;
      looked = true;
      reopen({ request: { kind: "daily" } } as never);
    }, [reopen]);
    return layer;
  }
  const page = render(
    <StrictMode>
      <Reopens />
    </StrictMode>
  );
  expect(seen.up).toBe(true);
  act(() => closeLayer());
  expect(seen.up).toBe(false);
  page.unmount();
});

it("left part way after a refresh, the Daily 10 the page read under it is not the one Start opens next", async () => {
  post.mockResolvedValue({ ok: true });
  start.mockReturnValue(Promise.resolve({ kind: "local", questions: [], title: "" }));
  render(<Page />);
  act(() => play({ kind: "daily" }));
  // the page under it gets ready what Start will open, before the last answers are in
  await dailyMix("user_a");
  await dailyMix("user_a");
  expect(post).toHaveBeenCalledTimes(1);
  const { onClose } = layer.mock.lastCall![0] as {
    onClose: (finished: boolean, at: { answered: number; total: number }) => void;
  };
  act(() => onClose(false, { answered: 4, total: 10 }));
  await dailyMix("user_a");
  expect(post).toHaveBeenCalledTimes(2);
});
