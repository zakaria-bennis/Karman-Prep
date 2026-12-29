// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { HeldQuiz } from "./HeldQuiz";

it("draws the quiz again while it is played, and never once it is held under its ending", () => {
  let drawn = 0;
  const Quiz = ({ n }: { n: number }) => {
    drawn++;
    return <p>{n}</p>;
  };
  const at = (held: boolean, n: number) => (
    <HeldQuiz held={held}>
      <Quiz n={n} />
    </HeldQuiz>
  );
  const { rerender, container } = render(at(false, 1));
  rerender(at(false, 2));
  expect(drawn).toBe(2);
  rerender(at(true, 3));
  rerender(at(true, 4));
  expect(drawn).toBe(2);
  expect(container.textContent).toBe("2");
});
