// @vitest-environment jsdom
// The portal's moves are fetched once it is quiet. Work finished before they are here is finished all the same.
import { expect, it, vi } from "vitest";

const real = vi.hoisted(() => ({ finish: vi.fn(), arrive: vi.fn() }));
vi.mock("@/app/dashboard/student/_portal/homeworkMotion", () => real);
import { arrive, finish, preloadMotion } from "./motion";

it("finishes the work at once without the moves, and with them once they are here", async () => {
  const row = document.createElement("div");
  const done = vi.fn();
  finish(row, done);
  arrive(row, 1);
  expect(done).toHaveBeenCalledOnce();
  preloadMotion();
  await vi.waitFor(() => {
    finish(row, done);
    expect(real.finish).toHaveBeenCalledWith(row, done, undefined);
  });
  arrive(row, -1);
  expect(real.arrive).toHaveBeenCalledExactlyOnceWith(row, -1);
});
