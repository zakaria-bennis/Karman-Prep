// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ARTICLES } from "@/lib/marketing/search/states";
import { ROUTES } from "../routes";
import StateArticle from "./StateArticle";

afterEach(cleanup);
const NOW = Date.parse("2026-12-28T18:00:00Z");

it.each(ARTICLES)("$name: reads as an article, in order, with one title", (article) => {
  render(<StateArticle article={article} now={NOW} />);
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(
    article.sections.map((s) => s.title)
  );
  // no marks of the way it is written are left in the words
  expect(document.body.textContent).not.toMatch(/\*\*|\]\(|undefined/);
  // it is only to read: nothing to slide, pick or fill in
  expect(document.querySelectorAll("input, select, button")).toHaveLength(0);
  expect(screen.getByRole("link", { name: /practice test/ })).toHaveAttribute(
    "href",
    ROUTES.freeTest
  );
});

it.each(ARTICLES)("$name: every table can be heard, and each number has its heading", (article) => {
  render(<StateArticle article={article} now={NOW} />);
  for (const table of screen.getAllByRole("table")) {
    expect(table).toHaveAccessibleName();
    const heads = within(table)
      .getAllByRole("columnheader")
      .map((h) => h.textContent);
    for (const row of within(table).getAllByRole("row").slice(1)) {
      // the logo beside a name says nothing twice
      expect(within(row).getByRole("rowheader")).toHaveAccessibleName(
        within(row).getByRole("rowheader").textContent!
      );
      expect(
        within(row)
          .getAllByRole("cell")
          .map((c) => c.getAttribute("data-label"))
      ).toEqual(heads.slice(1));
    }
  }
});
