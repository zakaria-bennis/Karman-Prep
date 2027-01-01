// @vitest-environment jsdom
// How often the review reader asks the quiz screen beside it to draw again (launch checklist,
// "Unnecessary React re-renders removed on the heavy screens", 2026-12-10). The quiz screen is the
// student's whole quiz; before, every key typed in the note drew it again. Now it draws only when the
// question changes. QuizShell itself is replaced here by a counter, since only the asking is measured.
import { readFileSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";

const shell = vi.hoisted(() => ({ drawn: 0, index: -1 }));

vi.mock("next/navigation", () => {
  const router = { push: vi.fn(), refresh: vi.fn() };
  return { useRouter: () => router };
});
vi.mock("./actions", () => ({
  decideGenerated: vi.fn(async () => ({ ok: true })),
  undoDecision: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: ({ index }: { index: number }) => {
    shell.drawn++;
    shell.index = index;
    return <div>quiz</div>;
  },
}));

import { Panel } from "@/components/learn/quiz-shell/explain/Panel";
import { DOUBLE_MS } from "../../_portal/client";
import { QuestionArea } from "@/components/learn/quiz-shell/QuestionArea";
import { decideGenerated } from "./actions";
import ReviewReader from "./ReviewReader";

const items = Array.from({ length: 5 }, (_, i) => ({
  question: { id: `g${i}` } as StudentQuizQuestion,
  review: { correct_answer: "A" } as StudentQuizReview,
  level: 2,
}));

afterEach(cleanup);

describe("the review reader", () => {
  it("typing a note does not draw the quiz screen again", () => {
    render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
    shell.drawn = 0;
    act(() => void fireEvent.keyDown(window, { key: "n" }));
    const note = screen.getByRole("textbox", { name: "Note" });
    const words = "the graph label is wrong";
    for (let n = 1; n <= words.length; n++) {
      act(() => void fireEvent.change(note, { target: { value: words.slice(0, n) } }));
    }
    console.info(`note of ${words.length} keys: quiz screen drawn ${shell.drawn} times`);
    expect(shell.drawn).toBe(0);
  });

  it("a press on 1 still carries the quiz screen to the next question", async () => {
    render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
    expect(shell.index).toBe(0);
    await act(async () => void fireEvent.keyDown(window, { key: "1" }));
    expect(shell.index).toBe(1);
  });

  const reader = () =>
    render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items.slice(0, 2)}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
  it("keeps what the quiz covers out of the keyboard's reach, and the card in it", () => {
    const view = render(
      <div data-admin-root="">
        <nav>Menu</nav>
        <ReviewReader
          skill={{ id: "s1", name: "Linear equations", section: "Math" }}
          level={null}
          byLevel={[0, 5, 0, 0, 0]}
          items={items.slice(0, 2)}
          progress={{ reviewed: 0, total: 5 }}
          batch={5}
        />
      </div>
    );
    expect(screen.getByText("Menu")).toHaveAttribute("inert");
    expect(screen.getByLabelText("Your decision").closest("[inert]")).toBeNull();
    expect(screen.getByText("quiz").closest("[inert]")).toBeNull();
    view.unmount();
  });

  it("a double press decides one question, not the next one that takes its place", async () => {
    vi.mocked(decideGenerated).mockClear();
    reader();
    // the clock stands still, however slow the machine
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    const key = () => act(async () => void fireEvent.keyDown(window, { key: "1" }));
    await key();
    expect(shell.index).toBe(1);
    await key();
    expect(decideGenerated).toHaveBeenCalledTimes(1);
    now.mockReturnValue(Date.now() + DOUBLE_MS);
    await key();
    expect(decideGenerated).toHaveBeenCalledTimes(2);
    now.mockRestore();
  });

  const press = (name: RegExp) =>
    act(async () => {
      const button = screen.getAllByRole("button", { name })[0];
      button.focus();
      fireEvent.click(button);
      // the second half of a double press
      fireEvent.click(button);
    });

  it("says each decision and where he is now, saves it once, and keeps the keyboard in the card", async () => {
    vi.mocked(decideGenerated).mockClear();
    reader();
    const line = screen.getByRole("status");
    expect(line).toHaveTextContent("");
    await press(/^Reject/);
    expect(line).toHaveTextContent("Rejected. Now question 2 of 2.");
    expect(decideGenerated).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText("Your decision"))
    );
    await press(/^Undo/);
    expect(line).toHaveTextContent("Undone. Back on question 1 of 2.");
    await waitFor(() =>
      expect(screen.getByLabelText("Your decision").contains(document.activeElement)).toBe(true)
    );
  });
});

describe("the card and what is under it", () => {
  const css = readFileSync("src/app/admin/bank/review/review.module.css", "utf8");

  it("gets as much more room as the card over it is tall", () => {
    const tall = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(250);
    const { container } = render(
      <ReviewReader
        skill={{ id: "s1", name: "Linear equations", section: "Math" }}
        level={null}
        byLevel={[0, 5, 0, 0, 0]}
        items={items}
        progress={{ reviewed: 0, total: 5 }}
        batch={5}
      />
    );
    expect(
      container
        .querySelector<HTMLElement>("[style*='--card-room']")!
        .style.getPropertyValue("--card-room")
    ).toBe("290px");
    tall.mockRestore();
  });

  it("in the scroller the explanation really has", () => {
    const inside =
      /\.under (\[data-explanation-panel\][^{]*) \{\s*padding-bottom: var\(--over/.exec(css);
    expect(inside).not.toBeNull();
    const { container } = render(
      <Panel flow={false}>
        <p>The last line.</p>
      </Panel>
    );
    const body = container.querySelector(inside![1]);
    expect(body).toHaveTextContent("The last line.");
    expect(body?.querySelector("h4")).toBeNull();
  });

  it("draws the explanation as tall as the question when nothing stands under it", () => {
    const alone = /(\.under \[data-explanation-panel\][^{]*) \{\s*grid-template-rows: minmax/.exec(
      css
    )![1];
    document.body.innerHTML =
      '<div class="under"><div data-explanation-panel=""><p></p></div></div>';
    expect(document.querySelector(alone)).not.toBeNull();
    document.querySelector("[data-explanation-panel]")!.append(document.createElement("p"));
    expect(document.querySelector(alone)).toBeNull();
    document.body.innerHTML = "";
    const facts = readFileSync("src/app/admin/_portal/admin.module.css", "utf8");
    expect(facts).toMatch(/\.facts dd a:focus-visible \{[^}]*outline-offset: 0/);
    const toast = readFileSync("src/app/admin/_portal/layers.module.css", "utf8");
    expect(toast).toMatch(/:global\(\[data-quiz-up\]\) \.toast \{\s*bottom: 92px/);
  });

  it("finds the question's page before the answer, and the area the two share on a small screen", () => {
    const at = (re: RegExp) => re.exec(css)![1];
    const page = at(/\.under (:not\(\[data-aside\]\)[^{]*) \{\s*padding-bottom: var\(--over/);
    const small = css.slice(css.indexOf("@media (max-width: 1099px)"));
    const area = /\.under (:has\([^{]*) \{\s*margin-bottom: var\(--lift/.exec(small)![1];
    const draw = (aside: React.ReactNode) =>
      render(
        <QuestionArea
          layout="compact"
          questionKey="q"
          direction={1}
          passage={null}
          question={<p>The last answer.</p>}
          aside={aside}
        />
      ).container;
    const before = draw(null);
    expect(before.querySelector(page)).toHaveTextContent("The last answer.");
    cleanup();
    const after = draw(<p>Why.</p>);
    expect(after.querySelector(page)).toBeNull();
    expect(after.querySelector(area)).toHaveTextContent("The last answer.Why.");
  });
});
