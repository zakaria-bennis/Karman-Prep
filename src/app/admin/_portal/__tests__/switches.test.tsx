// @vitest-environment jsdom
// Switches that show at once: a press made while another saves is sent too, and a refused one goes back.
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { useSwitches } from "../opens";

/** A save that is answered when the test says so. */
function held() {
  let answer!: (r: { ok: true } | { ok: false; error: string }) => void;
  const save = vi.fn(
    () => new Promise<{ ok: true } | { ok: false; error: string }>((r) => (answer = r))
  );
  return {
    save,
    answer: (ok: boolean) => act(async () => answer(ok ? { ok } : { ok, error: "No." })),
  };
}
const start = { a: false, b: false };

it("sends every press, one after another", async () => {
  const [one, two] = [held(), held()];
  const { result } = renderHook(() => useSwitches<boolean>(start));
  await act(async () => {
    result.current.turn("a", true, one.save);
    result.current.turn("b", true, two.save);
  });
  expect(result.current.at).toEqual({ a: true, b: true });
  expect(two.save).not.toHaveBeenCalled();
  await one.answer(true);
  expect(two.save).toHaveBeenCalledTimes(1);
  await two.answer(true);
  expect(result.current).toMatchObject({ at: { a: true, b: true }, problem: null });
});

it("puts back only the one that was refused, and a later press has the last word", async () => {
  const [one, two, three] = [held(), held(), held()];
  const { result } = renderHook(() => useSwitches<boolean>(start));
  await act(async () => {
    result.current.turn("a", true, one.save);
    result.current.turn("b", true, two.save);
  });
  await one.answer(false);
  await two.answer(true);
  expect(result.current).toMatchObject({ at: { a: false, b: true }, problem: "No." });
  // on, off again, and the last one lost with the network: what is saved is still on
  await act(async () => result.current.turn("b", false, three.save));
  await three.answer(false);
  expect(result.current.at.b).toBe(true);
});
