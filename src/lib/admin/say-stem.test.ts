import { expect, it } from "vitest";
import { sayStem } from "./say-stem";

it("says the math in a question's words", () => {
  expect(sayStem("Triangle $ABC$ is similar to triangle $DEF$, where $x = 3$.")).toBe(
    "Triangle ABC is similar to triangle DEF, where x = 3."
  );
  expect(sayStem("Which choice is best?")).toBe("Which choice is best?");
});
