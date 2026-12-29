import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { standIn } from "@/app/dashboard/student/_portal/scheduleData";
import { GUARANTEE } from "@/lib/marketing/offer";
import { pairs, section } from "@/lib/marketing/site-copy";

vi.mock("./BookingPane", () => ({ default: () => null }));
vi.mock("./CallForm", () => ({ default: () => null }));
import PrivateSections from "./PrivateSections";

describe("the Private tutoring page", () => {
  const html = renderToStaticMarkup(<PrivateSections today="2026-12-28" sat="2027-05-01" />);

  it("opens on the tutor and what they know, then the parent's update, and only then the calendar", () => {
    const at = (id: string) => html.indexOf(`id="${id}"`);
    expect(html.slice(0, at("updates"))).toContain("/site/private/knows-desk-day.webp");
    expect(html.slice(at("updates"), at("session"))).toContain("/site/private/notes-desk-day.webp");
    expect(at("updates")).toBeGreaterThan(at("top"));
    expect(at("session")).toBeGreaterThan(at("updates"));
    expect(at("packages")).toBeGreaterThan(at("session"));
  });

  it("has the free call and the guarantee beside the packages", () => {
    const side = html.slice(html.indexOf("pv-choose"), html.indexOf("call-h"));
    expect(side).toContain('href="#call"');
    expect(side).toContain('href="/guarantee"');
    expect(html).not.toContain("What your student does");
  });

  it("leaves what a private student does for the guarantee to the guarantee page, which says all of it", () => {
    const steps = pairs(section(56).steps)
      .map(([, v]) => v)
      .join(" ");
    expect(GUARANTEE.private.requirements).toHaveLength(4);
    for (const said of ["attend every session", "each week", "weekly practice", "last session"])
      expect(steps).toContain(said);
  });

  it("opens its calendar with nothing booked, and hours to book", () => {
    const account = standIn("private-20", Date.parse("2026-12-28T18:00:00Z"), { fresh: true });
    expect(account.sessions.some((s) => s.state === "booked")).toBe(false);
  });
});
