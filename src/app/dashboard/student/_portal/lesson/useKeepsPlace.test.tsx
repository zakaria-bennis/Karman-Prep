// @vitest-environment jsdom
// The keyboard stays among the pieces of a lesson's step when the one it pressed flies away or cannot be pressed again.
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../keepFocus", () => ({ usesKeys: () => true }));
import { useKeepsPlace } from "./useKeepsPlace";

function Step({ gone = [], off = [] }: { gone?: string[]; off?: string[] }) {
  const card = useRef<HTMLElement>(null);
  const piece = useRef<HTMLDivElement>(null);
  useKeepsPlace(card, piece);
  return (
    <section ref={card} tabIndex={-1} aria-label="step">
      <div ref={piece}>
        {["a", "b", "c"].map((t) =>
          gone.includes(t) ? null : (
            <button key={t} disabled={off.includes(t)}>
              {t}
            </button>
          )
        )}
      </div>
    </section>
  );
}
const settled = () => act(() => new Promise((done) => setTimeout(done, 60)));
afterEach(cleanup);

it("a piece that is placed hands the keyboard to the next one", async () => {
  const { rerender } = render(<Step />);
  screen.getByText("b").focus();
  rerender(<Step gone={["b"]} />);
  await settled();
  expect(screen.getByText("c")).toHaveFocus();
});

it("while a wrong piece goes back the step holds it, and then the next piece that is left", async () => {
  const { rerender } = render(<Step />);
  screen.getByText("a").focus();
  rerender(<Step off={["a", "b", "c"]} />);
  await settled();
  expect(screen.getByLabelText("step")).toHaveFocus();
  rerender(<Step off={["a"]} />);
  await settled();
  expect(screen.getByText("b")).toHaveFocus();
});
