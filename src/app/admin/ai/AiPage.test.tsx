// @vitest-environment jsdom
// The AI page as he presses it: a switch that was refused goes back, a part that cannot run never says it is
// on, and "Karman was wrong" says what is missing.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
const m = vi.hoisted(() => ({
  switchAi: vi.fn(),
  settle: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("./actions", () => ({ switchAi: m.switchAi, doubtedQuestion: vi.fn() }));
vi.mock("../today-actions", () => ({ settleNeed: m.settle }));
vi.mock("../bank/QuestionHere", () => ({ default: () => <p>The bank question</p> }));
import { sampleAi } from "@/app/dev/admin-ai/sample";
import { DOUBLE_MS } from "../_portal/client";
import AiPage from "./AiPage";

/** The clock stands still, however slow the machine, until he has read the question. */
const still = (at = Date.now()) => void vi.spyOn(Date, "now").mockReturnValue(at);
const read = () => still(Date.now() + DOUBLE_MS + 1);

const open = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const seg = (part: string) => screen.getByRole("radiogroup", { name: `Who has ${part}` });
beforeEach(() => {
  vi.clearAllMocks();
  still();
});
afterEach(() => void vi.restoreAllMocks());

describe("the switches", () => {
  it("sends what he chose, and keeps it", async () => {
    m.switchAi.mockResolvedValue({ ok: true });
    render(<AiPage data={sampleAi()} />);
    open(/^Ask about this question/);
    fireEvent.click(within(seg("Ask about this question")).getByRole("radio", { name: "Only me" }));
    expect(m.switchAi).toHaveBeenCalledWith({ part: "tutor", who: "staff" });
    await waitFor(() =>
      expect(
        within(seg("Ask about this question")).getByRole("radio", { checked: true })
      ).toHaveTextContent("Only me")
    );
  });

  it("goes from one choice to the next by the arrows, with one stop for Tab", () => {
    m.switchAi.mockResolvedValue({ ok: true });
    render(<AiPage data={sampleAi()} />);
    open(/^Ask about this question/);
    const all = within(seg("Ask about this question")).getAllByRole("radio");
    expect(all.map((r) => r.tabIndex)).toEqual([-1, -1, 0]);
    all[2].focus();
    fireEvent.keyDown(all[2], { key: "ArrowLeft" });
    expect(m.switchAi).toHaveBeenCalledWith({ part: "tutor", who: "staff" });
    expect(document.activeElement).toHaveTextContent("Only me");
  });

  it("goes back to what is true when it was refused, and says so", async () => {
    m.switchAi.mockResolvedValue({ ok: false, error: "Only admins can do this." });
    render(<AiPage data={sampleAi()} />);
    open(/^Ask about this question/);
    fireEvent.click(within(seg("Ask about this question")).getByRole("radio", { name: "Off" }));
    expect(await screen.findByText("Only admins can do this.")).toBeInTheDocument();
    expect(
      within(seg("Ask about this question")).getByRole("radio", { checked: true })
    ).toHaveTextContent("Everyone");
  });

  it("says a part has no key in place of who has it, and shows no switch it could not read", () => {
    const { unmount } = render(<AiPage data={sampleAi()} />);
    expect(screen.getByRole("button", { name: /^Talking to Karman/ })).toHaveTextContent("No key");
    unmount();
    render(<AiPage data={sampleAi("failed")} />);
    expect(screen.getByText(/The switches didn.t load/)).toBeInTheDocument();
    expect(screen.queryByText("Off")).toBeNull();
  });
});

it("asks before a part goes to everyone, and not before it goes down", async () => {
  m.switchAi.mockResolvedValue({ ok: true });
  render(<AiPage data={sampleAi("new")} />);
  open(/^Ask about this question/);
  const pick = (name: string) =>
    fireEvent.click(within(seg("Ask about this question")).getByRole("radio", { name }));
  pick("Everyone");
  const sheet = await screen.findByRole("dialog", {
    name: "Ask about this question, for everyone?",
  });
  expect(m.switchAi).not.toHaveBeenCalled();
  const yes = within(sheet).getByRole("button", { name: "Turn it on for everyone" });
  fireEvent.click(yes); // the second half of a double press
  expect(m.switchAi).not.toHaveBeenCalled();
  read();
  fireEvent.click(yes);
  fireEvent.click(yes);
  await waitFor(() =>
    expect(m.switchAi.mock.calls).toEqual([[{ part: "tutor", who: "everyone" }]])
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  pick("Off");
  await waitFor(() => expect(m.switchAi).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("speaks every bar of the cost chart with its day and amount", () => {
  render(<AiPage data={sampleAi()} />);
  const bars = within(screen.getByRole("list", { name: /cost each day/ })).getAllByRole("listitem");
  expect(bars).toHaveLength(30);
  for (const b of bars) expect(b.textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \$\d+\.\d{2}$/);
});

it("shows what each switch is once a later read brings them, after one that failed", () => {
  const { rerender } = render(<AiPage data={sampleAi("failed")} />);
  rerender(<AiPage data={sampleAi()} />);
  open(/^Ask about this question/);
  expect(
    within(seg("Ask about this question")).getByRole("radio", { checked: true })
  ).toHaveTextContent("Everyone");
});

describe("an answer marked wrong", () => {
  it("shows what went wrong and stays, then leaves once it is decided", async () => {
    m.settle.mockResolvedValueOnce({ ok: false, error: "Say what is right first." });
    render(<AiPage data={sampleAi()} />);
    open(/^Circle equations/);
    fireEvent.click(screen.getByRole("button", { name: "Karman was wrong" }));
    expect(await screen.findByText("Say what is right first.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("What is right"), { target: { value: "It is 6." } });
    m.settle.mockResolvedValueOnce({ ok: true });
    fireEvent.click(screen.getByRole("button", { name: "Karman was wrong" }));
    await waitFor(() => expect(m.refresh).toHaveBeenCalled(), { timeout: 3000 });
    expect(m.settle.mock.lastCall?.[0].how).toMatchObject({
      do: "answer",
      karmanWas: "wrong",
      words: "It is 6.",
    });
    expect(screen.queryByRole("button", { name: /^Circle equations/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Boundaries/ })).toBeInTheDocument();
  });
});
