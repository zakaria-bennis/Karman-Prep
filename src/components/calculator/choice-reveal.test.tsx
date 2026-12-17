// @vitest-environment jsdom
import { act, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { expect, it } from "vitest";
import { useChoiceReveal } from "./choice-reveal";

function Choice({ placement, hover }: { placement: string; hover: boolean }) {
  const anchor = useRef<HTMLSpanElement>(null);
  useChoiceReveal(anchor, placement, hover);
  return (
    <div data-testid="row">
      <button type="button" role="radio" aria-checked={false} data-testid="radio">
        A
      </button>
      <div data-calculator-cluster="">
        <span ref={anchor} data-testid="anchor" data-transfer-control="" />
      </div>
    </div>
  );
}

it("marks a choice's control picked only while its own choice is picked", async () => {
  const { getByTestId } = render(<Choice placement="cluster" hover={false} />);
  const anchor = getByTestId("anchor");
  expect(anchor.dataset.picked).toBe("false");
  await act(async () => getByTestId("radio").setAttribute("aria-checked", "true"));
  expect(anchor.dataset.picked).toBe("true");
  await act(async () => getByTestId("radio").setAttribute("aria-checked", "false"));
  expect(anchor.dataset.picked).toBe("false");
});

it("marks a table's control hovered while a mouse is over the table, never for a touch", () => {
  function Table() {
    const anchor = useRef<HTMLSpanElement>(null);
    useChoiceReveal(anchor, "corner", true);
    return (
      <figure data-testid="frame">
        <span ref={anchor} data-testid="anchor" />
      </figure>
    );
  }
  const { getByTestId } = render(<Table />);
  const [frame, anchor] = [getByTestId("frame"), getByTestId("anchor")];
  fireEvent.pointerEnter(frame, { pointerType: "touch", buttons: 0 });
  expect(anchor.dataset.hover).toBeUndefined();
  fireEvent.pointerEnter(frame, { pointerType: "mouse", buttons: 0 });
  expect(anchor.dataset.hover).toBe("true");
  fireEvent.pointerLeave(frame, { pointerType: "mouse" });
  expect(anchor.dataset.hover).toBeUndefined();
});
