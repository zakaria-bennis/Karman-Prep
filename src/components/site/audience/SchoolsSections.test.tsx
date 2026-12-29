import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/app/(site)/schools/school-call-actions", () => ({ submitSchoolCall: vi.fn() }));
// the page is read for its title and description; its frame and fonts need the site's own build
vi.mock("@/components/site/SitePage", () => ({ default: () => null }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));

import { metadata } from "@/app/(site)/schools/page";
import { llmsText } from "@/lib/marketing/llms";
import { CLASS_VIEWS } from "./class-sample";
import SchoolsSections from "./SchoolsSections";

it("sends every main button to the book-a-call card, not an email", () => {
  const html = renderToStaticMarkup(<SchoolsSections />);
  expect(html).not.toContain("mailto:");
  expect(html).toContain('id="call"');
  expect(html).toContain('href="#call"');
  expect(html).toContain("Step 1 of 2");
});

it("names no price and no free year, on the page or in what search and AI assistants read", () => {
  const page = renderToStaticMarkup(<SchoolsSections />).replace(/<[^>]+>/g, " ");
  const llms = llmsText(new Date("2027-01-15T18:00:00Z"))
    .split("\n")
    .filter((l) => l.startsWith("- [Schools]"));
  expect(llms).toHaveLength(1);
  for (const words of [page, ...llms, String(metadata.title), String(metadata.description)])
    expect(words).not.toMatch(/\$|free|per student/i);
});

it("shows one made-up class, grouped by the school portal's own rules", () => {
  const [score, practice, homework, skills] = CLASS_VIEWS;
  expect(score.head).toBe("7 of 12 students moved up");
  expect(practice.head).toBe("12 of 14 students practiced");
  expect(homework.head).toBe("9 of 14 students did the homework");
  expect(skills.head).toBe("Strong in 3 of 8 areas");
  for (const v of [score, practice, homework])
    expect(v.groups.flatMap((g) => g.pieces)).toHaveLength(14);
});
