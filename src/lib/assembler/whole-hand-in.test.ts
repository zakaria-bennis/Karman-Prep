// What may be handed in with questions left empty (founder, 2026-12-31): only a time trial whose clock has run out.
import { describe, expect, it } from "vitest";
import { assertWhole, LeftEmptyError } from "./whole-hand-in";

const START = Date.parse("2026-12-31T18:00:00.000Z");
const run = (seconds: number | null, over: object = {}) =>
  ({
    startedAt: new Date(START).toISOString(),
    form: { sections: [{ seconds }], ...over },
  }) as never;
const handIn =
  (r: never, has: string[], ran: number, device = ran) =>
  () =>
    assertWhole(r, ["a", "b", "c"], (id) => has.includes(id), device, START + ran * 1000);

describe("handed in", () => {
  it("with every answer, whenever", () => {
    expect(handIn(run(600), ["a", "b", "c"], 5)).not.toThrow();
    expect(handIn(run(null), ["a", "b", "c"], 5)).not.toThrow();
  });
  it("early with one empty: refused, with how many are left", () => {
    expect(handIn(run(600), ["a", "b"], 300)).toThrow(new LeftEmptyError(1));
    // the device's word is not taken for it
    expect(handIn(run(600), ["a"], 300, 600)).toThrow("2 questions are left.");
  });
  it("as the clock runs out: taken as it is, a moment early on the device too", () => {
    expect(handIn(run(600), ["a"], 597)).not.toThrow();
    expect(handIn(run(600), [], 5000)).not.toThrow();
  });
  it("a mistake set has no clock: never with one empty", () => {
    expect(handIn(run(null), ["a"], 90_000)).toThrow(LeftEmptyError);
  });
  it("a round whose Start never reached the server goes by the device", () => {
    expect(handIn(run(600, { waiting: true }), ["a"], 9000, 30)).toThrow(LeftEmptyError);
    expect(handIn(run(600, { waiting: true }), ["a"], 9000, 600)).not.toThrow();
  });
});
