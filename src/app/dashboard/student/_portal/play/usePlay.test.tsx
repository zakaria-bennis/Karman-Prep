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

beforeEach(() => vi.clearAllMocks());

it("calls the start action when Start is pressed, before the layer's code has loaded", async () => {
  const opening = Promise.resolve({ kind: "local", questions: [], title: "" });
  start.mockReturnValue(opening);
  render(<Page />);
  const request = { kind: "endless", scope: { kind: "section", section: "math" } } as const;
  act(() => play(request as never));
  expect(start).toHaveBeenCalledExactlyOnceWith(request);
  expect(layer).toHaveBeenLastCalledWith(expect.objectContaining({ starting: opening }));
});

it("starts nothing while a start page is shown first", () => {
  render(<Page />);
  act(() => play({ kind: "daily" }, null, () => null));
  expect(start).not.toHaveBeenCalled();
  expect(layer).toHaveBeenLastCalledWith(expect.objectContaining({ starting: undefined }));
});
