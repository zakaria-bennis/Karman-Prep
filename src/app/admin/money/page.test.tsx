// @vitest-environment jsdom
// The revenue bars are heard with their whole names: a day's bar is drawn as "2", and said as "Nov 2".
import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { sampleInput } from "@/lib/admin/money/fixture";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), usePathname: () => "/admin/money" }));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => undefined }));
vi.mock("@/lib/admin/money/load", () => ({
  loadRevenueOrNull: async (now: number) => sampleInput(now),
}));
vi.mock("./TutorPay", () => ({ default: () => null }));
vi.mock("./Growth", () => ({ Growth: () => null }));
vi.mock("./tabs", () => ({ Due: () => null, Ledger: () => null, MoneyNotRead: () => null }));
vi.mock("./SnapshotButton", () => ({ default: () => null }));
import MoneyPage from "./page";

it.each([
  ["30d", /^[A-Z][a-z]{2} \d+, /],
  ["90d", /^Week of [A-Z][a-z]{2} \d+, /],
  ["12m", /^[A-Z][a-z]+ \d{4}, /],
])("%s", async (period, name) => {
  const { type: Overview, props } = (
    (await MoneyPage({
      searchParams: Promise.resolve({ period }),
    })) as { props: { children: unknown[] } }
  ).props.children[2] as {
    type: (p: unknown) => Promise<React.ReactElement>;
    props: unknown;
  };
  render(await Overview(props));
  const bars = within(screen.getByRole("list", { name: /^Net revenue by/ })).getAllByRole(
    "listitem"
  );
  expect(bars.length).toBeGreaterThan(5);
  for (const bar of bars) expect(bar.textContent).toMatch(name);
});

it("says that test accounts are left out, which People still shows", async () => {
  const say = async (tab: string) => {
    const page = (await MoneyPage({ searchParams: Promise.resolve({ tab }) })) as {
      props: { children: React.ReactNode[] };
    };
    const { container, unmount } = render(<>{page.props.children[1]}</>);
    const words = container.textContent;
    unmount();
    return words;
  };
  expect(await say("overview")).toBe("Test accounts are left out here. People shows them too.");
  expect(await say("growth")).toMatch(/^Students and customers are real accounts only/);
  expect(await say("pay")).toBe("");
});
