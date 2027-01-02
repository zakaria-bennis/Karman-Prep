// @vitest-environment jsdom
// The plan-finder's last screen and the account (OnboardingClient.tsx): a signed-out student who taps
// "Find my score" makes the account on a step of this flow, and is never sent to the sign-up page
// (founder, 2026-12-21). Back signed in, the flow goes on to the level check by itself.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const saveAnswers = vi.fn(async (_: unknown) => ({ ok: true }));
vi.mock("./answers-action", () => ({ saveAnswersAction: (a: unknown) => saveAnswers(a) }));
const asParent = vi.hoisted(() => vi.fn(async (): Promise<unknown> => ({ ok: true })));
const asStudent = vi.hoisted(() => vi.fn(async (): Promise<unknown> => ({ ok: true })));
vi.mock("./parent-action", () => ({
  startParentAccountAction: asParent,
  startStudentAccountAction: asStudent,
}));
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.mock("@/components/site/reserve/RolePictures", () => ({
  ParentPicture: () => null,
  StudentPicture: () => null,
}));
vi.mock("./_steps/Guide", () => ({
  Guide: ({ say, children }: { say: string; children?: React.ReactNode }) => (
    <>
      <p data-testid="say">{say}</p>
      {children}
    </>
  ),
}));
// the last screen's own button, without its pop-ups
const push = vi.fn();
const router = { push, prefetch: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const startCheck = vi.fn();
vi.mock("@/app/learn/quiz-run-actions", () => ({
  actionStartDiagnostic: (input: unknown) => startCheck(input),
  actionDiagnosticBegun: async () => ({ ok: true }),
}));
vi.mock("./_steps/RecommendationStep", () => ({
  RecommendationStep: ({ onContinue }: { onContinue: (href: string) => void }) => (
    <>
      <button type="button" onClick={() => onContinue("/learn/diagnostic")}>
        Find my score
      </button>
      <button type="button" onClick={() => onContinue("/checkout/start?plan=pro")}>
        See the plan
      </button>
    </>
  ),
}));
vi.mock("./_steps/AccountStep", () => ({
  AccountStep: ({
    forPlan,
    onBack,
    onSigned,
  }: {
    forPlan: boolean;
    onBack: () => void;
    onSigned?: () => void;
  }) => (
    <div data-testid="account" data-for-plan={String(forPlan)}>
      <button type="button" onClick={onBack}>
        Back
      </button>
      {onSigned && (
        <button type="button" onClick={onSigned}>
          Account made
        </button>
      )}
    </div>
  ),
}));

import OnboardingClient from "./OnboardingClient";
import { NOBODY, tellWho, type WhoUser } from "@/lib/auth/who";
import { FINDER, GO_NEXT, gapLine, ONBOARDING_STEPS } from "./_steps/shared";
import { handOver } from "@/lib/onboarding/from-page";

const PLAN = ONBOARDING_STEPS.indexOf("plan");
const answers = (role: "student" | "parent") => ({
  step: PLAN,
  role,
  satDate: "2027-03-13",
  score: "1100",
  noScore: false,
  goal: "1400",
  hours: 5,
  study: "on_my_own",
  miss: "quick",
  prior: "first_time",
});
const call = {} as Parameters<typeof OnboardingClient>[0]["call"];
const went: string[] = [];
const fetched = vi.fn(async (_url: string, _init?: RequestInit) => new Response("{}"));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  went.length = 0;
  saveAnswers.mockClear();
  push.mockClear();
  router.prefetch.mockClear();
  startCheck.mockReset().mockResolvedValue({ ok: true, value: { id: "r1", completedAt: null } });
  fetched.mockClear();
  asParent.mockClear();
  vi.stubGlobal("fetch", fetched);
  // jsdom cannot change pages: where the flow tries to go is written down instead
  vi.stubGlobal("location", {
    ...window.location,
    search: "",
    assign: (url: string) => void went.push(url),
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("a signed-out student at the last screen", () => {
  beforeEach(() => sessionStorage.setItem("karman:finder", JSON.stringify(answers("student"))));

  it("makes the account on a step of this flow, and is not sent to the sign-up page", async () => {
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    fireEvent.click(await screen.findByRole("button", { name: "Find my score" }));
    expect(await screen.findByTestId("account")).toHaveAttribute("data-for-plan", "false");
    expect(went).toEqual([]);
    // where the tap was headed is kept, for the trip to Google and back
    expect(sessionStorage.getItem("karman:finder:next")).toBe("/learn/diagnostic");
    expect(screen.queryByRole("button", { name: "Find my score" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("button", { name: "Find my score" })).toBeInTheDocument();
  });

  // the free call opens over this screen with a form of its own, and a browser drops what a form inside a form sends
  it("is not inside a form, so that the call can be scheduled from it", async () => {
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    const button = await screen.findByRole("button", { name: "Find my score" });
    expect(button.closest("form")).toBeNull();
  });

  it("does the same on the way to a plan, and the step is told so", async () => {
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    fireEvent.click(await screen.findByRole("button", { name: "See the plan" }));
    expect(await screen.findByTestId("account")).toHaveAttribute("data-for-plan", "true");
    expect(went).toEqual([]);
    // a plan is not the level check: the page is loaded again signed in, as before
    expect(screen.queryByRole("button", { name: "Account made" })).toBeNull();
  });

  it("the account made, starts the level check in place, ready before it is pressed", async () => {
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    fireEvent.click(await screen.findByRole("button", { name: "Find my score" }));
    fireEvent.click(await screen.findByRole("button", { name: "Account made" }));
    // the account is finished first, then the questions and their page are fetched, with no press
    await waitFor(() =>
      expect(router.prefetch).toHaveBeenCalledWith("/learn/diagnostic", { kind: "full" })
    );
    expect(saveAnswers).toHaveBeenCalledWith({ satDate: "2027-03-13", goal: "1400" });
    expect(startCheck).toHaveBeenCalledExactlyOnceWith({ ahead: true });
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: FINDER.ready.start }));
    await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith("/learn/diagnostic"));
    expect(localStorage.getItem("karman:level-check:begun")).toBe("r1");
    expect(went).toEqual([]);
  });

  it("goes to the level check's own page when it could not be made ready", async () => {
    startCheck.mockResolvedValue({ ok: false, error: "no" });
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    fireEvent.click(await screen.findByRole("button", { name: "Find my score" }));
    fireEvent.click(await screen.findByRole("button", { name: "Account made" }));
    fireEvent.click(await screen.findByRole("button", { name: FINDER.ready.start }));
    await waitFor(() => expect(went).toEqual(["/learn/diagnostic"]));
  });
});

describe("back signed in, the account just made", () => {
  it("keeps what the old trip kept, and has the level check ready to start", async () => {
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("student")));
    sessionStorage.setItem("karman:finder:next", "/learn/diagnostic");
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn saved call={call} />);
    // no welcome and no last screen in between
    expect(screen.queryByRole("button", { name: "Find my score" })).toBeNull();
    expect(await screen.findByRole("button", { name: FINDER.ready.start })).toBeInTheDocument();
    await waitFor(() => expect(startCheck).toHaveBeenCalledOnce());
    expect(went).toEqual([]);
    // the SAT date and the goal go onto the account, and the account is a student's
    expect(saveAnswers).toHaveBeenCalledWith({ satDate: "2027-03-13", goal: "1400" });
    expect(fetched).toHaveBeenCalledWith(
      "/api/auth/sync-user",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ role: "student" }) })
    );
    await waitFor(() => expect(sessionStorage.getItem("karman:finder:next")).toBeNull());
    expect(sessionStorage.getItem("karman:finder:next")).toBeNull();
  });

  it("left before the first question, opens in a new tab where it was, for that account", async () => {
    tellWho({ ...NOBODY, isSignedIn: true, user: { id: "user_1" } as WhoUser });
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("student")));
    sessionStorage.setItem("karman:finder:next", "/learn/diagnostic");
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn saved call={call} me="user_1" />);
    await waitFor(() => expect(sessionStorage.getItem("karman:finder:next")).toBeNull());
    cleanup();
    sessionStorage.clear();
    render(
      <OnboardingClient satDates={["2027-03-13"]} signedIn call={call} who="student" me="user_1" />
    );
    expect(await screen.findByRole("button", { name: "Find my score" })).toBeInTheDocument();
    tellWho(NOBODY);
  });

  it("opens on the level check again when the page is loaded again there", async () => {
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("student")));
    sessionStorage.setItem("karman:finder:next", "/learn/diagnostic");
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn saved call={call} />);
    await waitFor(() => expect(sessionStorage.getItem("karman:finder:next")).toBeNull());
    cleanup();
    saveAnswers.mockClear();
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn call={call} who="student" />);
    expect(await screen.findByRole("button", { name: FINDER.ready.start })).toBeInTheDocument();
    // what is on the account already is not written over with nothing
    expect(saveAnswers).not.toHaveBeenCalled();
  });

  it("shows the flow as it is when nowhere was kept to go", async () => {
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("student")));
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn saved call={call} />);
    expect(await screen.findByRole("button", { name: "Find my score" })).toBeInTheDocument();
    expect(went).toEqual([]);
  });
});

describe("a new account asked who it is for", () => {
  const said = () => fetched.mock.calls.filter(([, o]) => String(o?.body).includes("begun"));
  const card = (name: RegExp) => screen.findByRole("radio", { name });
  const back = () => act(() => void window.dispatchEvent(new PopStateEvent("popstate")));

  it("is a student's from that answer on, so no other page asks again", async () => {
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn call={call} />);
    const mine = await card(/I'm the student/);
    expect(said()).toHaveLength(0);
    fireEvent.click(mine);
    await waitFor(() => expect(said()).toHaveLength(1));
    expect(asParent).not.toHaveBeenCalled();
  });

  it.each([/I'm the student/, /I'm a parent/])(
    "goes back to the link that asked: %s",
    async (who) => {
      const link = "/join/class?code=MATH7";
      render(<OnboardingClient satDates={["2027-03-13"]} signedIn link={link} call={call} />);
      fireEvent.click(await card(who));
      await waitFor(() => expect(went).toEqual([link]));
    }
  );

  it("is asked still after Back, pressed before the next question came", async () => {
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn call={call} />);
    fireEvent.click(await card(/I'm the student/));
    back();
    await new Promise((r) => setTimeout(r, 350));
    expect(said()).toHaveLength(0);
    expect(await card(/I'm a parent/)).toBeInTheDocument();
  });

  it("stays at the question when Back is pressed while the account becomes a parent's", async () => {
    let done = (_: unknown) => {};
    asParent.mockImplementationOnce(() => new Promise((r) => (done = r)));
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn call={call} />);
    fireEvent.click(await card(/I'm a parent/));
    await waitFor(() => expect(asParent).toHaveBeenCalled());
    back();
    await act(async () => done({ ok: true }));
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(await card(/I'm the student/)).toBeInTheDocument();
  });
});

describe("a signed-out parent", () => {
  it("still makes the account on the sign-up page, as before", async () => {
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("parent")));
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    fireEvent.click(await screen.findByRole("button", { name: "Find my score" }));
    await waitFor(() => expect(went).toEqual(["/auth/sign-up?redirect_url=/onboarding"]));
    expect(screen.queryByTestId("account")).toBeNull();
  });
});

describe("a parent back from making the account", () => {
  const back = (next: string) => {
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("parent")));
    sessionStorage.setItem(GO_NEXT, next);
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn saved call={call} />);
  };
  it("goes on to the page they had pressed for, where they came back to the same screen", async () => {
    back("/reserve?sat=may");
    await waitFor(() => expect(went).toEqual(["/reserve?sat=may"]));
  });
  it("takes a private package to checkout, once the account is a parent's", async () => {
    let done = (_: { ok: true }) => {};
    asParent.mockReturnValueOnce(new Promise((r) => (done = r)));
    back("/checkout/start?plan=private-10");
    await act(async () => void (await new Promise((r) => setTimeout(r, 50))));
    expect(went).toEqual([]);
    done({ ok: true });
    await waitFor(() => expect(went).toEqual(["/checkout/start?plan=private-10"]));
  });
  it("stays when that was the level check: it is the student's to take", async () => {
    back("/learn/diagnostic");
    expect(await screen.findByRole("button", { name: "See the plan" })).toBeInTheDocument();
    expect(went).toEqual([]);
  });
});

describe("the return from Google and Microsoft", () => {
  it("is a page of the plan-finder, in its frame, open to a visitor with no account yet", () => {
    const page = readFileSync("src/app/onboarding/sso-callback/page.tsx", "utf8");
    expect(page).toMatch(/<SitePage kind="lit" bare noTheme drive="steps"/);
    expect(readFileSync("src/middleware.ts", "utf8")).toContain('"/onboarding(.*)"');
  });
});

// The search pages lead into this flow (founder, 2026-12-24) and nothing is asked twice (2026-11-25).
describe("a visitor who gave a score and a goal on a public page", () => {
  const says = () => screen.getByTestId("say").textContent;
  const open = () =>
    render(
      <OnboardingClient satDates={["2027-03-06"]} signedIn={false} call={call} who="student" />
    );

  it("is not asked for either again, and hears how many points there are to go", async () => {
    handOver({ score: 1180, goal: 1400 });
    open();
    fireEvent.click(await screen.findByRole("button", { name: FINDER.helloButton }));
    fireEvent.click(await screen.findByRole("radio", { name: /^March/ }));
    await waitFor(() => expect(says()).toMatch(/From 1180 to 1400. That's 220 points/));
    expect(screen.queryByText(FINDER.score.headline)).toBeNull();
  });

  it("is asked for the goal when the page only had a score", async () => {
    handOver({ score: 1180 });
    open();
    fireEvent.click(await screen.findByRole("button", { name: FINDER.helloButton }));
    fireEvent.click(await screen.findByRole("radio", { name: /^March/ }));
    expect(await screen.findByText(FINDER.goal.headline)).toBeInTheDocument();
  });

  it("is asked as always when nothing was given, or what was kept is not a score", async () => {
    sessionStorage.setItem("karman:finder:from", JSON.stringify({ score: "9999", goal: "<b>" }));
    open();
    fireEvent.click(await screen.findByRole("button", { name: FINDER.helloButton }));
    fireEvent.click(await screen.findByRole("radio", { name: /^March/ }));
    expect(await screen.findByText(FINDER.score.headline)).toBeInTheDocument();
  });
});

describe("the welcome, for an account that cannot be a parent's", () => {
  it("says why under the two cards, and leaves neither chosen", async () => {
    asParent.mockResolvedValueOnce({ error: "This account is a student's." });
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn call={call} />);
    const parent = await screen.findByRole("radio", { name: /parent/i });
    fireEvent.click(parent);
    expect(await screen.findByRole("alert")).toHaveTextContent("This account is a student's.");
    for (const card of screen.getAllByRole("radio"))
      expect(card).toHaveAttribute("aria-checked", "false");
    // the cards still work: the student's goes on, and the message goes with it
    fireEvent.click(screen.getByRole("radio", { name: /student/i }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("takes a tap the moment the reason shows", async () => {
    asParent.mockResolvedValueOnce({ error: "This account is a student's." });
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn call={call} />);
    const student = await screen.findByRole("radio", { name: /student/i });
    const tapped = new Promise<void>((done) => {
      const seen = new MutationObserver(() => {
        if (!screen.queryByRole("alert")) return;
        seen.disconnect();
        fireEvent.click(student);
        done();
      });
      seen.observe(document.body, { childList: true, subtree: true });
    });
    fireEvent.click(screen.getByRole("radio", { name: /parent/i }));
    await tapped;
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});

describe("the line for a tutor and a school (G96)", () => {
  const others = <p>I&apos;m a tutor</p>;
  const show = (props: object) =>
    render(
      <OnboardingClient
        satDates={["2027-03-13"]}
        call={call}
        others={others}
        signedIn={false}
        {...props}
      />
    );
  it("stands under the two cards, for a visitor who hasn't said who they are", async () => {
    show({});
    expect(await screen.findByRole("radio", { name: /student/i })).toBeInTheDocument();
    expect(screen.getByText("I'm a tutor")).toBeInTheDocument();
  });
  it("is there for a new account too, and not once who they are is known", () => {
    show({ who: "student" });
    expect(screen.queryByText("I'm a tutor")).toBeNull();
    cleanup();
    show({ signedIn: true });
    expect(screen.getByText("I'm a tutor")).toBeInTheDocument();
  });
});

describe("the browser's own Back", () => {
  it("goes to the question before, and leaves only from the opening", async () => {
    const leave = vi.spyOn(window.history, "back").mockImplementation(() => {});
    window.history.replaceState(null, "");
    render(
      <OnboardingClient satDates={["2027-03-06"]} signedIn={false} call={call} who="student" />
    );
    fireEvent.click(await screen.findByRole("button", { name: FINDER.helloButton }));
    fireEvent.click(await screen.findByRole("radio", { name: /^March/ }));
    expect(await screen.findByText(FINDER.score.headline)).toBeInTheDocument();
    fireEvent.popState(window);
    expect(await screen.findByText(FINDER.month.headline)).toBeInTheDocument();
    fireEvent.popState(window);
    expect(await screen.findByRole("button", { name: FINDER.helloButton })).toBeInTheDocument();
    expect(leave).not.toHaveBeenCalled();
    leave.mockRestore();
  });

  it("closes the account step first", async () => {
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("student")));
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    fireEvent.click(await screen.findByRole("button", { name: "Find my score" }));
    await screen.findByTestId("account");
    fireEvent.popState(window);
    expect(await screen.findByRole("button", { name: "Find my score" })).toBeInTheDocument();
  });
});

describe("a browser used before", () => {
  it("still asks who this is, so the other one can be picked", async () => {
    localStorage.setItem("karman:known", JSON.stringify({ role: "student" }));
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    expect(await screen.findByRole("radio", { name: /student/i })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /parent/i })).toBeInTheDocument();
  });

  it("goes back to the code that is on its way", async () => {
    sessionStorage.setItem("karman:finder", JSON.stringify(answers("student")));
    sessionStorage.setItem("karman:finder:next", "/learn/diagnostic");
    sessionStorage.setItem("karman:code", JSON.stringify({ email: "maya@example.com" }));
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    expect(await screen.findByTestId("account")).toBeInTheDocument();
  });
});

it("never offers to push past the top score", () => {
  expect(gapLine(1600, 1600)).not.toMatch(/past/);
  expect(gapLine(1400, 1400)).toMatch(/past 1400/);
  expect(gapLine(null, 1200, true)).toMatch(/where they start/);
});

describe("with the keyboard alone", () => {
  it("moves among the answers with the arrows, and is taken to each new question", async () => {
    render(<OnboardingClient satDates={["2027-03-13"]} signedIn={false} call={call} />);
    const [student, parent] = await screen.findAllByRole("radio");
    student.focus();
    fireEvent.keyDown(student, { key: "ArrowDown" });
    expect(parent).toHaveFocus();
    fireEvent.keyDown(parent, { key: "ArrowRight" });
    expect(student).toHaveFocus();
    // moving is not answering
    expect(student).toHaveAttribute("aria-checked", "false");
    fireEvent.click(student);
    const title = await screen.findByRole("heading", { name: FINDER.month.headline });
    await waitFor(() => expect(title).toHaveFocus());
  });
});
