// @vitest-environment jsdom
// A drawing goes to students only after a yes in the portal's sheet, whether it is approved or edited.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ChartReviewRow } from "@/lib/supabase/queries/quiz/charts";

const a = vi.hoisted(() => ({
  actionApproveChart: vi.fn(),
  actionEditChart: vi.fn(),
  actionRejectChart: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/admin/chart-actions", () => a);
vi.mock("@/components/learn/ChartFigure", () => ({ default: () => null }));
vi.mock("@/components/learn/FigureFrame", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));
vi.mock("@/components/admin/ChartFigureEditor", () => ({
  default: (p: {
    initial: { title?: string };
    stored: { title?: string };
    onSave: (c: unknown) => void;
  }) => (
    <>
      <Typed is={p.initial.title !== p.stored.title} />
      <p>editing {p.initial.title}</p>
      <button onClick={() => p.onSave({ ...p.initial, title: "mine" })}>Save chart</button>
    </>
  ),
}));
import { DOUBLE_MS } from "@/app/admin/_portal/client";
import { useUnsaved } from "@/app/admin/_portal/unsaved";
/** The editor holds words not saved. */
function Typed({ is }: { is: boolean }) {
  useUnsaved(is);
  return null;
}
import ChartReviewClient from "./ChartReviewClient";

/** The clock stands still, however slow the machine, until he has read the question. */
const still = (at = Date.now()) => void vi.spyOn(Date, "now").mockReturnValue(at);
const read = () => still(Date.now() + DOUBLE_MS + 1);

const row = (is_live: boolean) =>
  ({
    question_id: "q1",
    source_pdf: "made-up.pdf",
    source_page: 2,
    subject: "math",
    domain: null,
    question_text: "A question",
    image_url: null,
    chart_data: { kind: "bar_chart", title: "first", confidence: 0.9, series: [] },
    is_live,
    inspect_href: "/x",
  }) as unknown as ChartReviewRow;

beforeEach(() => {
  for (const f of Object.values(a)) f.mockReset().mockResolvedValue(undefined);
  a.actionEditChart.mockResolvedValue({ ok: true });
  vi.spyOn(window, "confirm").mockClear().mockReturnValue(true);
});
beforeEach(() => still());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("asks before a drawing reaches students, once, and says so", async () => {
  render(<ChartReviewClient rows={[row(false)]} />);
  press("Approve");
  const sheet = await screen.findByRole("dialog", { name: "Show this drawing to students?" });
  expect(a.actionApproveChart).not.toHaveBeenCalled();
  const yes = within(sheet).getByRole("button", { name: "Show it" });
  fireEvent.click(yes); // the second half of a double press
  expect(a.actionApproveChart).not.toHaveBeenCalled();
  read();
  fireEvent.click(yes);
  fireEvent.click(yes);
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("Students see the new drawing now.")
  );
  expect(a.actionApproveChart).toHaveBeenCalledTimes(1);
  expect(window.confirm).not.toHaveBeenCalled();
});

it("says so when the picture to compare with does not load", () => {
  render(<ChartReviewClient rows={[{ ...row(false), image_url: "https://pics.test/a.png" }]} />);
  expect(screen.queryByText(/did not load/)).toBeNull();
  fireEvent.error(screen.getByRole("img", { name: "Original figure" }));
  expect(screen.getByText("The picture did not load. Its file may be missing.")).toBeTruthy();
});

it("does not ask about turning down one no student sees", async () => {
  render(<ChartReviewClient rows={[row(false)]} />);
  press("Reject");
  await waitFor(() => expect(a.actionRejectChart).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("turns down one for a double press, not the next one that takes its place", async () => {
  const next = { ...row(false), question_id: "q2" };
  const { rerender } = render(<ChartReviewClient rows={[row(false), next]} />);
  fireEvent.click(screen.getAllByRole("button", { name: "Reject" })[0]);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Rejected."));
  rerender(<ChartReviewClient rows={[next]} />);
  press("Reject");
  expect(a.actionRejectChart.mock.calls).toEqual([[{ questionId: "q1" }]]);
  read();
  press("Reject");
  await waitFor(() => expect(a.actionRejectChart).toHaveBeenCalledTimes(2));
});

it("asks before it takes away one they do see", async () => {
  render(<ChartReviewClient rows={[row(true)]} />);
  press("Reject");
  expect(await screen.findByRole("dialog", { name: "Take this drawing away?" })).toBeTruthy();
  expect(a.actionRejectChart).not.toHaveBeenCalled();
});

it("asks before a saved edit goes out, and keeps the edit on Not now", async () => {
  render(<ChartReviewClient rows={[row(false)]} />);
  press("Edit");
  press("Save chart");
  const sheet = await screen.findByRole("dialog", { name: "Save and show it to students?" });
  expect(a.actionEditChart).not.toHaveBeenCalled();
  fireEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
  expect(await screen.findByText("editing mine")).toBeTruthy();
});

it("keeps the edit and says why when another window changed the chart first", async () => {
  a.actionEditChart.mockResolvedValue({ ok: false, error: "This changed in another window." });
  render(<ChartReviewClient rows={[row(false)]} />);
  press("Edit");
  press("Save chart");
  await screen.findByRole("dialog", { name: "Save and show it to students?" });
  read();
  press("Save and show it");
  expect(await screen.findByRole("alert")).toHaveTextContent("This changed in another window.");
  expect(screen.getByText("editing mine")).toBeTruthy();
  expect(a.actionEditChart.mock.lastCall![0]).toMatchObject({
    chartData: { title: "mine" },
    was: { title: "first" },
  });
  // and leaving the edited chart asks first, by Close, by Escape and beside the window
  press("Close editor");
  const ask = { name: "Throw away what you typed?" };
  const sheet = await screen.findByRole("dialog", ask);
  fireEvent.click(within(sheet).getByRole("button", { name: "Not now" }));
  await waitFor(() => expect(screen.queryByRole("dialog", ask)).toBeNull());
  fireEvent.keyDown(screen.getByText("editing mine"), { key: "Escape" });
  await screen.findByRole("dialog", ask);
  expect(screen.getByText("editing mine")).toBeTruthy();
});
