// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

vi.mock("katex", () => ({
  default: {
    renderToString: () => {
      throw new Error("KaTeX failed");
    },
  },
}));
vi.mock("katex/dist/katex.min.css", () => ({}));

import TextbookContent from "./TextbookContent";

describe("TextbookContent when KaTeX throws", () => {
  it("shows inline and block math as escaped text, not HTML", () => {
    const { container } = render(
      <TextbookContent markdown={"Solve $<img src=x onerror=alert(1)>$ now.\n\n$$<b>block</b>$$"} />
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(container.textContent).toContain("<img src=x onerror=alert(1)>");
    expect(container.textContent).toContain("<b>block</b>");
  });
});
