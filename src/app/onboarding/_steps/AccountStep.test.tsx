// @vitest-environment jsdom
// The plan-finder's account step (AccountStep.tsx): the account is made inside the flow, in the flow's
// own frame, and an email that already has an account signs in on the same step.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ok = { error: null };
/** A refusal the way Clerk's server gives it: one general code, and the real one in a list. */
const refused = (code: string) => ({ error: { code: "api_response_error", errors: [{ code }] } });
const signUp = {
  status: "missing_requirements",
  missingFields: ["password"] as string[],
  emailAddress: "",
  create: vi.fn(),
  password: vi.fn(),
  finalize: vi.fn(),
  verifications: { sendEmailCode: vi.fn(), verifyEmailCode: vi.fn() },
};
const signIn = {
  status: "needs_first_factor",
  reset: vi.fn(),
  sso: vi.fn(),
  finalize: vi.fn(),
  emailCode: { sendCode: vi.fn(), verifyCode: vi.fn() },
};
const clerk = { loaded: true, isSignedIn: false, addListener: () => () => {} };
vi.mock("@clerk/nextjs", () => ({
  useClerk: () => clerk,
  useSignIn: () => ({ signIn }),
  useSignUp: () => ({ signUp }),
}));
// the fox draws himself with the rewards' companion; here only his line matters
vi.mock("./Guide", () => ({ Guide: ({ say }: { say: string }) => <p data-testid="say">{say}</p> }));

import { AccountStep } from "./AccountStep";
import { FINDER, FINDER_PARENT } from "./shared";

const W = FINDER.account;
const onBack = vi.fn();
const open = (forPlan = false) =>
  render(<AccountStep forPlan={forPlan} total={8} onBack={onBack} />);
const typeEmail = (email: string) => {
  fireEvent.change(screen.getByLabelText(W.email), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: W.emailGo }));
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  signUp.emailAddress = "";
  signUp.missingFields = ["password"];
  signIn.status = "needs_first_factor";
  for (const f of [
    signUp.create,
    signUp.password,
    signUp.verifications.sendEmailCode,
    signUp.verifications.verifyEmailCode,
    signIn.sso,
    signIn.emailCode.sendCode,
    signIn.emailCode.verifyCode,
  ])
    f.mockResolvedValue(ok);
});
afterEach(cleanup);

describe("the account step, as it opens", () => {
  it("keeps the flow's frame: every bar full, a way back, the fox's line and the heading", () => {
    const { container } = open();
    expect(container.querySelectorAll('.ob-seg i[data-s="done"]')).toHaveLength(8);
    expect(screen.getByTestId("say")).toHaveTextContent(W.say);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(W.title);
    expect(container.querySelector(".ob-card .btn")).toHaveTextContent(W.emailGo);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("offers the sign-up page's ways in: Google, Microsoft and an email", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: W.google }));
    await waitFor(() => expect(signIn.sso).toHaveBeenCalled());
    expect(signIn.sso).toHaveBeenCalledWith(
      expect.objectContaining({
        strategy: "oauth_google",
        redirectCallbackUrl: "/onboarding/sso-callback",
      })
    );
    expect(screen.getByRole("button", { name: W.microsoft })).toBeInTheDocument();
    expect(screen.getByLabelText(W.email)).toHaveAttribute("type", "email");
  });

  it("says plan, not score, when the tap was headed to a plan", () => {
    open(true);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(W.planTitle);
    expect(screen.getByTestId("say")).toHaveTextContent(W.planSay);
  });
});

describe("a new email", () => {
  it("picks a password against the five rules, then is asked for the code", async () => {
    open();
    typeEmail("maya@example.com");
    const password = await screen.findByLabelText(W.password.field);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(W.password.title);
    const rules = () => [...document.querySelectorAll(".ob-rules li")];
    expect(rules()).toHaveLength(5);
    expect(rules().filter((li) => li.hasAttribute("data-ok"))).toHaveLength(0);

    fireEvent.change(password, { target: { value: "Correct-horse-42-battery" } });
    expect(rules().filter((li) => li.hasAttribute("data-ok"))).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: W.password.go }));

    await screen.findByLabelText(W.code.field);
    expect(screen.getByTestId("say")).toHaveTextContent(`${W.code.say} maya@example.com.`);
    // Back from a later stage returns to the ways in, not out of the step
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByLabelText(W.email)).toHaveValue("maya@example.com");
    expect(onBack).not.toHaveBeenCalled();
  });
});

describe("an email that already has an account", () => {
  beforeEach(() => {
    signUp.create.mockResolvedValue(refused("form_identifier_exists"));
  });

  it("is welcomed back and signs in right here: the sixth digit sends the code", async () => {
    open();
    typeEmail("maya@example.com");
    const code = await screen.findByLabelText(W.code.field);
    expect(screen.getByTestId("say")).toHaveTextContent(`${W.code.sayBack} maya@example.com.`);
    expect(code).toHaveAttribute("autocomplete", "one-time-code");
    expect(code).toHaveAttribute("inputmode", "numeric");

    signIn.emailCode.verifyCode.mockImplementation(async () => {
      signIn.status = "complete";
      return ok;
    });
    signIn.finalize.mockResolvedValue(ok);
    fireEvent.change(code, { target: { value: "12345" } });
    expect(signIn.emailCode.verifyCode).not.toHaveBeenCalled();
    fireEvent.change(code, { target: { value: "123456" } });
    await waitFor(() =>
      expect(signIn.emailCode.verifyCode).toHaveBeenCalledWith({ code: "123456" })
    );
  });

  it("says a wrong code in plain words, and sends a new one when asked", async () => {
    signIn.emailCode.verifyCode.mockResolvedValue(refused("form_code_incorrect"));
    open();
    typeEmail("maya@example.com");
    fireEvent.change(await screen.findByLabelText(W.code.field), { target: { value: "000000" } });
    expect(await screen.findByRole("alert")).toHaveTextContent(W.problems.code);

    fireEvent.click(screen.getByRole("button", { name: W.code.again }));
    expect(await screen.findByText(W.code.sentAgain)).toHaveAttribute("role", "status");
    expect(signIn.emailCode.sendCode).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText(W.code.field)).toHaveValue("");
    expect(screen.getByLabelText(W.code.field)).toHaveFocus();
  });
});

describe("the account step's words", () => {
  const words = (o: unknown): string[] =>
    typeof o === "string" ? [o] : Object.values(o as Record<string, unknown>).flatMap(words);

  it("have no dashes and never say free", () => {
    for (const line of words(W)) {
      expect(line).not.toMatch(/[-\u2013\u2014]/);
      expect(line).not.toMatch(/\bfree\b/i);
    }
  });

  it("are the student's alone: a parent's account is still made on the sign-up page", () => {
    expect(FINDER_PARENT.account).toBe(FINDER.account);
  });
});

describe("when the way in is broken off", () => {
  const toCode = async () => {
    open();
    typeEmail("maya@example.com");
    fireEvent.change(await screen.findByLabelText(W.password.field), {
      target: { value: "Correct-horse-42-battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: W.password.go }));
    return screen.findByLabelText(W.code.field);
  };

  it("a page loaded again while the code is on its way opens on the code", async () => {
    await toCode();
    signUp.emailAddress = "maya@example.com";
    cleanup();
    open();
    expect(await screen.findByLabelText(W.code.field)).toBeInTheDocument();
    expect(screen.getByTestId("say")).toHaveTextContent("maya@example.com");
    expect(signUp.verifications.sendEmailCode).toHaveBeenCalledOnce();
  });

  it("one the sign-in service no longer holds opens on the email, already typed", async () => {
    await toCode();
    cleanup();
    open();
    expect(await screen.findByLabelText(W.email)).toHaveValue("maya@example.com");
  });

  it("an attempt another tab replaced starts over from the email, and says so", async () => {
    signUp.verifications.verifyEmailCode.mockResolvedValue(refused("resource_not_found"));
    fireEvent.change(await toCode(), { target: { value: "123456" } });
    expect(await screen.findByRole("alert")).toHaveTextContent(W.problems.gone);
    expect(screen.getByLabelText(W.email)).toHaveValue("maya@example.com");
  });

  it("blocked cookies are named, and never called a lost connection", async () => {
    const allowed = vi.spyOn(navigator, "cookieEnabled", "get").mockReturnValue(false);
    open();
    typeEmail("maya@example.com");
    expect(await screen.findByRole("alert")).toHaveTextContent(W.problems.cookies);
    allowed.mockRestore();
  });

  it("an empty email and a short code are asked for, with the cursor in the field", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
    open();
    now.mockReturnValue(11_000);
    typeEmail("");
    now.mockRestore();
    expect(await screen.findByRole("alert")).toHaveTextContent(W.problems.noEmail);
    expect(screen.getByLabelText(W.email)).toHaveFocus();
    cleanup();
    await toCode();
    fireEvent.click(screen.getByRole("button", { name: W.code.go }));
    expect(await screen.findByRole("alert")).toHaveTextContent(W.problems.short);
  });
});

it("a double tap on the button that opened the step is not an empty email", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
  open();
  now.mockReturnValue(10_200);
  fireEvent.click(screen.getByRole("button", { name: W.emailGo }));
  now.mockRestore();
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByRole("alert")).toBeNull();
});
