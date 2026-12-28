// @vitest-environment node
// The second thread that prints the Library's book ends when it is done. A picture it drew on the graphics card goes
// with it, and the page was black; one drawn in plain memory stays.
import { expect, it, vi } from "vitest";
import { PAGE } from "./pageArt";

vi.mock("./pageArt", async (real) => ({ ...(await real<object>()), drawPage: vi.fn() }));
vi.mock("./coverArt", () => ({
  drawCover: (_: string, paper: (w: number, h: number) => unknown) => [paper(4, 4)],
}));

it("every picture handed over is held in plain memory", async () => {
  const asked: unknown[] = [];
  let print = (_: { data: unknown[] }) => {};
  class Canvas {
    constructor(
      public width: number,
      public height: number
    ) {}
    getContext(_: string, how?: unknown) {
      asked.push(how);
      return { setTransform: vi.fn(), drawImage: vi.fn() };
    }
    transferToImageBitmap = () => ({ width: this.width });
  }
  const posted: unknown[] = [];
  vi.stubGlobal("OffscreenCanvas", Canvas);
  vi.stubGlobal("addEventListener", (_: string, on: typeof print) => (print = on));
  vi.stubGlobal("postMessage", (m: unknown) => posted.push(m));
  await import("./press.worker");
  print({ data: [0, "front"] });
  expect(posted).toEqual([
    { job: 0, pictures: [{ width: PAGE.wide }] },
    { job: "front", pictures: [{ width: 4 }] },
    null,
  ]);
  // each is drawn once, and once more upside down
  expect(asked).toEqual(Array(4).fill({ willReadFrequently: true }));
});
