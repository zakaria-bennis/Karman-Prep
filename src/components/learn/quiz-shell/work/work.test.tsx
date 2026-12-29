// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { InkOp, InkStroke } from "@/lib/quiz/ink/types";
import type { Judged } from "@/lib/quiz/check-work/pieces";
import { sendUpright, shownPart } from "./photo";
import { erasedOf, layoutOf } from "./picture";
import { fromTyped, toTyped } from "@/lib/quiz/check-work/typed-line";
import { YourWork } from "./YourWork";
import { AskBarOn } from "../explain/ask-state";
import { useWorkCheck, type WorkCheck, type WorkDone, type WorkHost } from "./work-state";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const stroke = (id: number): InkStroke => ({
  id,
  pen: 1,
  anchor: { kind: "block", blockId: "stem" },
  points: [{ x: 0, y: 0 }],
});

describe("the picture", () => {
  it("knows what was erased, cleared or undone, and not what was put back", () => {
    const undo: InkOp[] = [
      { kind: "add", stroke: stroke(1) },
      { kind: "erase", removed: [stroke(1), stroke(2)] },
      { kind: "clear", removed: [stroke(3)] },
    ];
    const redo: InkOp[] = [{ kind: "add", stroke: stroke(4) }];
    expect(
      erasedOf({ ink: { strokes: [stroke(2)] }, undo, redo, undone: [stroke(5)] }).map((s) => s.id)
    ).toEqual([1, 3, 4, 5]);
  });

  it("is nothing when nothing is written, and never larger than the reader needs", () => {
    expect(layoutOf({ now: [], erased: [], figure: [[{ x: 1, y: 1 }]], labels: [] })).toBeNull();
    const l = layoutOf({
      now: [
        [
          { x: 0, y: 0 },
          { x: 4000, y: 3000 },
        ],
      ],
      erased: [
        [
          { x: 0, y: 0 },
          { x: 90, y: 20 },
        ],
      ],
      figure: [],
      labels: [],
    })!;
    expect(l.w * l.scale).toBeLessThanOrEqual(1100);
    expect(l.h * l.scale).toBeLessThanOrEqual(1400);
    expect(l.upper).toBeGreaterThan(0);
  });
});

describe("a line typed to put it right", () => {
  it.each([
    ["\\frac{x+1}{2}=\\sqrt{16}", "(x+1)/2=sqrt(16)"],
    ["x^{2}+3\\cdot 4\\le 10", "x^2+3*4<=10"],
    ["\\angle ABC=40", "angle ABC=40"],
    ["2^{10}", "2^(10)"],
  ])("%s reads as %s", (latex, typed) => expect(toTyped(latex)).toBe(typed));
  it.each([
    ["3/4=x", "\\frac{3}{4}=x"],
    ["sqrt(x+1) >= 2", "\\sqrt{x+1} \\ge  2"],
    ["x^(10)", "x^{10}"],
    ["angle ABC=40", "\\angle ABC=40"],
  ])("%s is understood", (typed, latex) => expect(fromTyped(typed)).toBe(latex));
});

const done = (pieces: Judged[], more: Partial<WorkDone> = {}): WorkDone => ({
  ok: true,
  found: { pieces, point: null },
  read: pieces.filter((p) => p.from === "writing").map(({ math, from }) => ({ math, from })),
  drawing: null,
  unread: null,
  urgent: null,
  ...more,
});
const show = (work: Partial<WorkCheck>) => {
  const all: WorkCheck = {
    state: "done",
    done: null,
    wrote: true,
    fromPhoto: false,
    check: vi.fn(),
    correct: vi.fn(),
    photo: {
      send: vi.fn(async () => "ok" as const),
      take: vi.fn(),
      phone: {
        open: vi.fn(async () => null),
        look: vi.fn(async () => ({ state: "gone" as const })),
      },
    },
    ...work,
  };
  const { container } = render(<YourWork work={all} explained />);
  return { ...all, text: () => container.textContent ?? "" };
};
const WORK: Judged[] = [
  { math: "4x-6=22", from: "writing", is: "right" },
  {
    math: "4x=16",
    from: "writing",
    is: "wrong",
    should: { left: "4x", right: "28" },
    say: "Add 6 to both sides.",
  },
  { math: "x=4", from: "writing", is: "after" },
  { math: "22-6", from: "deleted", is: "unsure" },
];

describe("Your work", () => {
  it("says one thing about a try that did not go through, not the one before it too", () => {
    const before = done([], { unread: "error" });
    show({ done: before });
    expect(screen.getByText(/couldn't read your writing/)).toBeInTheDocument();
    cleanup();
    show({ state: "failed", done: before });
    expect(screen.getByText(/couldn't be checked/)).toBeInTheDocument();
    expect(screen.queryByText(/couldn't read your writing/)).toBeNull();
  });

  it("is one button until it is asked for", () => {
    const w = show({ state: "idle" });
    fireEvent.click(screen.getByRole("button", { name: "Check my work" }));
    expect(w.check).toHaveBeenCalledOnce();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("says where it went wrong, what came from it, and where a line was found", () => {
    const { text } = show({ done: done(WORK) });
    expect(text()).not.toContain("Check my work");
    expect(text()).toContain("Add 6 to both sides.");
    expect(text()).toContain("Comes from");
    expect(text()).toContain("Calculator, deleted");
    expect(text()).not.toContain("couldn’t find");
  });

  it("never points at a line when it is not sure", () => {
    const { text } = show({ done: done([{ math: "16", from: "writing", is: "unsure" }]) });
    expect(text()).toContain("We couldn’t find the mistake in your work.");
  });

  it("a line read wrong is tapped and put right; the calculator's lines are not read, so they are not", () => {
    const w = show({ done: done(WORK) });
    fireEvent.click(screen.getAllByRole("listitem")[1].querySelector("button")!);
    const field = screen.getByLabelText("What you wrote");
    expect(field).toHaveProperty("value", "4x=16");
    fireEvent.change(field, { target: { value: "4x=28" } });
    fireEvent.submit(field.closest("form")!);
    expect(w.correct).toHaveBeenCalledWith([
      { math: "4x-6=22", from: "writing" },
      { math: "4x=28", from: "writing" },
      { math: "x=4", from: "writing" },
    ]);
    expect(screen.getAllByRole("listitem")[3].querySelector("button")).toBeNull();
  });

  it("does not ask to try again while the AI rests, and the check is still there for later", () => {
    const off = show({ state: "away" });
    expect(off.text()).toContain("Try again later.");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByRole("button", { name: "Check my work" })).toBeTruthy();
    cleanup();
    show({ done: done([], { unread: "away" }) });
    expect(screen.getByRole("button", { name: "Check my work" })).toBeTruthy();
  });

  it("the wrong point on a graph; a day used up; danger before anything else", () => {
    const read = "the x-coordinate of the vertex";
    const asked = "the y-coordinate of the vertex";
    expect(
      show({ done: done([], { found: { pieces: [], point: { read, asked } } }) }).text()
    ).toMatch(
      /Your answer is the .*x.*-coordinate of the vertex\. The question asks for the .*y.*-coordinate/
    );
    cleanup();
    expect(show({ done: done([], { unread: "limit" }) }).text()).toContain("used today's");
    cleanup();
    const t = show({ done: done(WORK, { urgent: "Call or text 988." }) }).text();
    expect(t).toContain("988");
    expect(t).not.toContain("Add 6");
  });
});

/** A computer (a mouse), or a phone. */
const pointer = (coarse: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: coarse && q.includes("coarse") }));
const add = () => fireEvent.click(screen.getByRole("button", { name: "Add a photo" }));

describe("a photo of paper", () => {
  it("is offered with nothing written on the screen, beside the check when there is", () => {
    show({ state: "idle", wrote: false });
    expect(screen.queryByRole("button", { name: "Check my work" })).toBeNull();
    expect(screen.getByRole("button", { name: "Add a photo" })).toBeTruthy();
    cleanup();
    show({ state: "idle" });
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Check my work",
      "Add a photo",
    ]);
  });

  it("opens a phone's own camera at once, and no choice", () => {
    pointer(true);
    const open = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    show({ state: "idle", wrote: false });
    add();
    expect(open).toHaveBeenCalledOnce();
    expect(screen.queryByText("Use this camera")).toBeNull();
    open.mockRestore();
  });

  it("offers a computer its camera and a code; Escape puts them away and the cursor goes back", async () => {
    pointer(false);
    show({ state: "idle", wrote: false });
    add();
    expect(screen.getByRole("button", { name: "Use this camera" })).toBeTruthy();
    // no code could be had
    const again = await screen.findByRole("button", { name: "Try again" });
    fireEvent.keyDown(again, { key: "Escape" });
    expect(screen.queryByText("Use this camera")).toBeNull();
    expect(document.activeElement?.textContent).toBe("Add a photo");
  });

  it("says why when there is no camera, and the code is still there", async () => {
    pointer(false);
    show({ state: "idle", wrote: false });
    add();
    fireEvent.click(screen.getByRole("button", { name: "Use this camera" }));
    expect(await screen.findByText(/couldn.t find a camera/)).toBeTruthy();
    expect(await screen.findByText("The code didn't load")).toBeTruthy();
  });

  it("follows the phone, and shows what was found by itself", async () => {
    pointer(false);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const looks = ["open", "reading"].map((state) => ({ state }) as { state: "open" | "reading" });
    const result = done(WORK);
    const phone = {
      open: vi.fn(async () => ({ id: "1", code: "a".repeat(22) })),
      look: vi.fn(async () => looks.shift() ?? { state: "done" as const, result }),
    };
    const take = vi.fn();
    show({ state: "idle", wrote: false, photo: { send: vi.fn(), take, phone } });
    add();
    await waitFor(() => expect(screen.getByRole("img", { name: /Code to scan/ })).toBeTruthy());
    const round = () => act(() => vi.advanceTimersByTimeAsync(2_000));
    await round();
    expect(screen.getByText("Take the photo on your phone")).toBeTruthy();
    await round();
    expect(screen.getByText("Reading your photo")).toBeTruthy();
    await round();
    expect(take).toHaveBeenCalledWith(result);
    expect(screen.queryByText("Use this camera")).toBeNull();
  });

  it("sets a photo upright once, whichever way it lies", async () => {
    const drawn: number[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      translate: () => {},
      drawImage: () => {},
      rotate: (by: number) => drawn.push(Math.round((by * 180) / Math.PI)),
    } as never);
    const size = { w: 0, h: 0 };
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(function (
      this: HTMLCanvasElement
    ) {
      [size.w, size.h] = [this.width, this.height];
      return "data:image/jpeg;base64,turned";
    });
    vi.stubGlobal(
      "Image",
      class {
        naturalWidth = 40;
        naturalHeight = 30;
        decode = async () => {};
      }
    );
    for (const [top, by, w] of [
      ["left", 90, 30],
      ["down", 180, 40],
      ["right", 270, 30],
    ] as const) {
      const send = vi.fn(async (_: string) => top);
      await sendUpright("photo", send, (said) => said);
      expect(send.mock.calls.map((c) => c[0])).toEqual(["photo", "data:image/jpeg;base64,turned"]);
      expect([drawn.pop(), size.w]).toEqual([by, w]);
    }
    const upright = vi.fn(async (_: string) => undefined);
    await sendUpright("photo", upright, (said) => said);
    expect(upright).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });

  it("sends only the part of the camera's picture that is on the screen", () => {
    expect(shownPart({ w: 1600, h: 1200 }, { w: 800, h: 500 })).toEqual({
      x: 0,
      y: 100,
      w: 1600,
      h: 1000,
    });
  });
});

describe("a check that does not go through", () => {
  const hook = (check: WorkHost["check"]) =>
    renderHook(
      () =>
        useWorkCheck({
          questionId: "q",
          attemptKey: "a",
          ws: undefined,
          missed: true,
          host: { check, openCode: async () => null, lookAt: async () => ({ state: "gone" }) },
        }).check!,
      {
        wrapper: ({ children }) => (
          <AskBarOn on work>
            {children}
          </AskBarOn>
        ),
      }
    ).result;

  it("tries lines put right again as they are, and never reads the writing anew for them", async () => {
    const check = vi.fn<WorkHost["check"]>().mockRejectedValueOnce(new Error("offline"));
    check.mockResolvedValueOnce(done([]));
    const work = hook(check);
    const pieces = [{ math: "4x=28", from: "writing" as const }];
    await act(async () => work.current.correct(pieces));
    expect(work.current).toMatchObject({ state: "failed", wrote: true });
    await act(async () => work.current.check());
    expect(check.mock.calls.map(([, sent]) => sent.pieces)).toEqual([pieces, pieces]);
    expect(work.current).toMatchObject({ state: "done", wrote: false });
  });

  it("knows a check that is switched off from one that failed, for a photo too", async () => {
    const work = hook(async () => ({ ok: false, why: "off" }));
    await act(async () => work.current.check());
    expect(work.current.state).toBe("away");
    let came = "";
    await act(async () => {
      came = await work.current.photo.send("data:image/jpeg;base64,AAAA");
    });
    expect(came).toBe("away");
  });

  it("never blames the photo when it did not arrive", async () => {
    const work = hook(async () => Promise.reject(new Error("offline")));
    let came = "";
    await act(async () => {
      came = await work.current.photo.send("data:image/jpeg;base64,AAAA");
    });
    expect(came).toBe("lost");
    expect(work.current.state).toBe("idle");
  });
});
