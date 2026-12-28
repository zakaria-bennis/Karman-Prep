// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PageBar } from "./PageBar";

describe("PageBar", () => {
  it("leads back to the page it names, with this page's own name as the heading", () => {
    render(<PageBar from="Classes" name="Period 3" href="/school/classes" />);
    expect(screen.getByRole("link", { name: "Back to Classes" })).toHaveAttribute(
      "href",
      "/school/classes"
    );
    expect(screen.getByRole("heading", { level: 1, name: "Period 3" })).toBeInTheDocument();
    // one line, "Classes / Period 3": the page above is part of the way back
    expect(screen.getByRole("link")).toHaveTextContent("Classes");
  });

  it("shows a name people made up themselves whole, never cut", () => {
    const long = "Period 2 SAT Reading and Writing";
    const { container } = render(<PageBar from="Classes" name={long} href="/x" whole />);
    expect(container.querySelector("[data-page-bar]")).toHaveAttribute("data-whole");
    expect(screen.getByRole("heading", { name: long })).toHaveTextContent(long);
    const css = readFileSync("src/components/portal-kit/pageBar.module.css", "utf8");
    expect(/\.bar\[data-whole\] \.name \{[^}]*white-space: normal/.test(css)).toBe(true);
  });

  it("steps back inside a page, under a panel's own heading", () => {
    const back = vi.fn();
    render(<PageBar name="Math" as="h2" onBack={back} />);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(back).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading", { level: 2, name: "Math" })).toBeInTheDocument();
  });

  it("is one button with the page's name in it where the screen names itself further down", () => {
    const { container } = render(<PageBar from="Library" href="/x" />);
    expect(screen.getByRole("link", { name: "Back to Library" })).toHaveTextContent("Library");
    expect(screen.queryByRole("heading")).toBeNull();
    expect(container.querySelector("[data-page-bar]")!.children).toHaveLength(1);
  });
});

describe("the portals", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
      f.isDirectory() ? files(join(dir, f.name)) : /\.tsx$/.test(f.name) ? [join(dir, f.name)] : []
    );
  const heads = [
    "src/app/dashboard/student/_portal/Heading.tsx",
    "src/app/dashboard/parent/_portal/Portal.tsx",
    "src/app/tutor/_portal/Bits.tsx",
    "src/app/school/_portal/bits.tsx",
    "src/app/admin/_portal/AdminPortal.tsx",
    "src/components/quiz-flows/FlowStage.tsx",
    "src/components/learn/LearnLayout.tsx",
  ];

  it.each(heads)("%s uses the one bar", (file) => {
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, "utf8")).toContain("<PageBar");
  });

  it("no page says the way back in its own words beside the bar", () => {
    const own = files("src/app/admin")
      .filter((f) => !f.includes(".test."))
      .filter((f) =>
        />\s*(←\s*)?Back to (admin|curriculum|questions|jobs)/i.test(readFileSync(f, "utf8"))
      );
    expect(own).toEqual([]);
  });
});
