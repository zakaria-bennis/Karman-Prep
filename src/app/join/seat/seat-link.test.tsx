// @vitest-environment node
// A seat's own link that doesn't open says why (G99, G100): both routes send each refusal to /join/seat,
// which gives the reason, and never follows anything but the seat's own link back.
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  claim: vi.fn(),
  join: vi.fn(),
  seat: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "u1" }) }));
vi.mock("@/lib/reserve/service", () => ({
  claimReservation: m.claim,
  joinAsParent: m.join,
  findReservation: m.seat,
}));
vi.mock("@/components/portal-kit/JoinFrame", () => ({
  JoinFrame: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock("@/components/parent/SwitchAccount", () => ({
  SwitchAccount: ({ backTo }: { backTo: string }) => <button>{`switch ${backTo}`}</button>,
}));

import { GET as claim } from "@/app/(site)/reserve/claim/route";
import { GET as parent } from "@/app/(site)/reserve/parent/route";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { readSeatLink } from "@/lib/reserve/seat-link";
import Page from "./page";

const T = "11111111-2222-3333-4444-555555555555";
const at = "https://karmanprep.com";
const student = async () =>
  (await claim(new NextRequest(`${at}/reserve/claim?r=${T}`))).headers.get("location");
const family = async () =>
  (await parent(new NextRequest(`${at}/reserve/parent?p=${T}`))).headers.get("location");
const show = async (q: { why?: string; r?: string; p?: string }) =>
  renderToStaticMarkup(await Page({ searchParams: Promise.resolve(q) }));

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.seat.mockResolvedValue(null);
});

describe("the student's link", () => {
  it("opens the portal once the seat is theirs", async () => {
    m.claim.mockResolvedValue("claimed");
    expect(await student()).toBe(`${at}/dashboard/student?welcome=1`);
  });
  it.each(["taken", "has-seat", "parent", "unpaid"])(
    "%s: goes to the page that says why",
    async (why) => {
      m.claim.mockResolvedValue(why);
      expect(await student()).toBe(`${at}/join/seat?why=${why}&r=${T}`);
    }
  );
  it("one that is no seat's goes to the welcome page, which says so", async () => {
    m.claim.mockResolvedValue("missing");
    expect(await student()).toBe(`${at}/reserve/welcome?r=${T}`);
  });
  it("one that broke can be tried again", async () => {
    m.claim.mockRejectedValue(new Error("down"));
    expect(await student()).toBe(`${at}/join/seat?why=error&r=${T}`);
    const html = await show({ why: "error", r: T });
    expect(html).toContain(`href="/reserve/claim?r=${T}"`);
    expect(html).toContain("Try again");
  });
  it("a seat still being paid for opens its payment page", async () => {
    m.seat.mockResolvedValue({ id: "s1", status: "started" });
    await expect(show({ why: "unpaid", r: T })).rejects.toThrow("redirect:/reserve/pay?id=s1");
  });
});

describe("an account with another name", () => {
  it("is asked before the seat goes on it, and its yes is carried back", async () => {
    m.claim.mockResolvedValue("other-name");
    expect(await student()).toBe(`${at}/join/seat?why=other-name&r=${T}`);
    m.seat.mockResolvedValue({ id: "s1", status: "paid", student_first_name: "Mid" });
    const html = await show({ why: "other-name", r: T });
    expect(html).toContain("This is Mid&#x27;s seat");
    expect(html).toContain(`href="/reserve/claim?r=${T}&amp;sure=1"`);
    expect(html).toContain(`switch /reserve/claim?r=${T}`);
    await claim(new NextRequest(`${at}/reserve/claim?r=${T}&sure=1`));
    expect(m.claim).toHaveBeenLastCalledWith(T, "u1", true);
  });
});

describe("the parents' link", () => {
  it.each(["full", "not-a-parent", "unpaid", "missing"])(
    "%s: goes to the page that says why",
    async (why) => {
      m.join.mockResolvedValue(why);
      expect(await family()).toBe(`${at}/join/seat?why=${why}&p=${T}`);
    }
  );
  it("joined: the parent portal", async () => {
    m.join.mockResolvedValue("joined");
    expect(await family()).toBe(`${at}/dashboard/parent?welcome=1`);
  });
});

describe("the page", () => {
  it.each([
    ["has-seat", { r: T }, `switch /reserve/claim?r=${T}`],
    ["taken", { r: T }, `switch /reserve/claim?r=${T}`],
    ["parent", { r: T }, `switch /reserve/claim?r=${T}`],
    ["full", { p: T }, `switch /reserve/parent?p=${T}`],
    ["not-a-parent", { p: T }, `switch /reserve/parent?p=${T}`],
  ] as const)("%s: the reason, the portal and another account", async (why, q, other) => {
    const html = await show({ why, ...q });
    expect(html).toContain(RESERVE.link[why][0].replace("'", "&#x27;"));
    expect(html).toContain('href="/portal"');
    expect(html).toContain(other);
  });
  it("text from the address is never followed", () => {
    expect(readSeatLink({ why: "taken", r: "../../evil" })).toMatchObject({
      why: "missing",
      back: null,
    });
    expect(readSeatLink({ why: "nonsense", r: T })).toMatchObject({ why: "missing", back: null });
  });
});
