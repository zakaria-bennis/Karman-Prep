// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { useEffect } from "react";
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
vi.mock("./openActivity", () => ({ openActivity: start }));
const auth = vi.hoisted(() => ({
  isLoaded: true,
  userId: "user_a" as string | null | undefined,
}));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => auth }));

const { usePlay } = await import("./usePlay");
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

it("starts nothing while a start page is shown first", () => {
  render(<Page />);
  act(() => play({ kind: "daily" }, null, () => null));
  expect(start).not.toHaveBeenCalled();
  expect(layer).toHaveBeenLastCalledWith(expect.objectContaining({ starting: undefined }));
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
