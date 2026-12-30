import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { NO_NAME, toldApart } = await import("./roster");

const one = (name: string) => ({ name, firstName: name === NO_NAME ? name : name.split(" ")[0] });

describe("two students with one name", () => {
  it("are numbered in the order they joined, and nobody else is", () => {
    const names = ["Kevin Park", "Ana Li", NO_NAME, "Kevin Park", NO_NAME].map(one);
    expect(toldApart(names)).toEqual([
      { name: "Kevin Park 1", firstName: "Kevin" },
      { name: "Ana Li", firstName: "Ana" },
      { name: "New student 1", firstName: "New student 1" },
      { name: "Kevin Park 2", firstName: "Kevin" },
      { name: "New student 2", firstName: "New student 2" },
    ]);
  });
});
