// The marigold button (parts.tsx, Btn). Get your study plan, for someone signed in, is a real link to their portal
// in the page as it arrives, so one press goes there before any script has run (founder, 2026-12-08).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SITE } from "@/lib/marketing/site-copy";
import { Btn } from "./parts";
import { ROUTES } from "./routes";

const links = (html: string) =>
  [...html.matchAll(/<a class="([^"]+)" href="([^"]+)"><span class="lb">([^<]+)<\/span>/g)].map(
    ([, cls, href, label]) => ({ cls, href, label })
  );

describe("Btn", () => {
  it("carries the portal link beside Get your study plan from the first paint", () => {
    const html = renderToStaticMarkup(<Btn label={SITE["start free"]} href={ROUTES.signUp} />);
    expect(links(html)).toEqual([
      { cls: "btn when-out", href: ROUTES.signUp, label: SITE["start free"] },
      { cls: "btn when-in", href: ROUTES.portal, label: SITE["portal link"] },
    ]);
  });

  it("is one plain button for any other page", () => {
    const html = renderToStaticMarkup(<Btn label="See pricing" href={ROUTES.pricing} />);
    expect(links(html)).toEqual([{ cls: "btn", href: ROUTES.pricing, label: "See pricing" }]);
  });
});
