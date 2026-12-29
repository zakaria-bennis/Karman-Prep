import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { COUNTRIES, pathOf } from "@/lib/marketing/search/countries";
import { STATES, statePath } from "@/lib/marketing/search/states";
import { STATE_DOORS } from "@/lib/marketing/search/states/doors";
import { DISTRICT_DOORS, DISTRICTS } from "@/lib/marketing/search/states/districts";
import CountryHub from "./CountryHub";

const html = renderToStaticMarkup(<CountryHub />);

it("keeps a plain link to every open page in the page itself, before the globe is there and without it", () => {
  const open = [
    ...COUNTRIES.map((c) => [c.name, pathOf(c)]),
    ...STATES.map((s) => [s.facts.name, statePath(s.facts.slug)]),
  ];
  for (const [name, href] of open) expect(html).toContain(`<a href="${href}"><b>${name}</b><span>`);
});

it("names a state whose page is not up, and links nowhere for it", () => {
  const waiting = STATE_DOORS.filter((d) => !d.href);
  for (const d of waiting) {
    expect(html).toContain(`<b>${d.name}</b></button>`);
    expect(html).not.toContain(statePath(d.slug));
  }
});

it("gives the partner districts one line that leads to their map, and no rows of their own", () => {
  expect(DISTRICT_DOORS).toHaveLength(13);
  expect(html).toContain(
    `href="${DISTRICTS.href}">65 school districts in 13 states use Karman</a>`
  );
  for (const d of DISTRICT_DOORS) expect(html).not.toContain(`<b>${d.name}</b>`);
});
