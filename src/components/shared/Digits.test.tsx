// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Digits } from "./Digits";

afterEach(cleanup);

describe("a number that changes", () => {
  it("is one number to read, with the room of its longest value", () => {
    const { container } = render(<Digits value="9:59" longest="10:00" />);
    expect(screen.getByText("9:59")).toBeTruthy();
    expect(container.textContent).toBe("9:59");
    expect(container.querySelector("[data-room='10:00']")).toBeTruthy();
  });

  it("gives each digit its own box, and is still read as one number", () => {
    const { container } = render(<Digits value={990} longest={1600} boxed />);
    expect(screen.getByText("990")).toBeTruthy();
    const [now, room] = container.querySelectorAll("[aria-hidden]");
    expect(now.textContent).toBe("990");
    expect(now.querySelectorAll("i")).toHaveLength(3);
    // the room is four boxes wide and has nothing to read or copy
    expect(room.querySelectorAll("i")).toHaveLength(4);
    expect(room.textContent).toBe("");
  });
});
