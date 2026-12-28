import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { COUNTRIES, pathOf } from "@/lib/marketing/search/countries";
import CountryHub from "./CountryHub";

it("keeps a plain link to every country in the page itself, before the globe is there and without it", () => {
  const html = renderToStaticMarkup(<CountryHub />);
  for (const c of COUNTRIES) {
    expect(html).toContain(`href="${pathOf(c)}"`);
    expect(html).toContain(`<b>${c.name}</b>`);
  }
});
