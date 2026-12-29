// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { ExplanationBody } from "./ExplanationBody";

it("draws a lesson's bold as bold, never its stars", () => {
  const { container } = render(
    <ExplanationBody
      q={{ answer_choices: [] }}
      text="Add 2 to both sides, so $x = 5$. The tempting 1 is the **Wrong sign** trap: it subtracts 2."
    />
  );
  expect(container.querySelector("strong")?.textContent).toBe("Wrong sign");
  expect(container.textContent).toContain("is the Wrong sign trap: it");
  expect(container.textContent).not.toContain("*");
});
