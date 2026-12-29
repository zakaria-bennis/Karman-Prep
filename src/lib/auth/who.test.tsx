// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NOBODY, clerkWhenHere, forgetWho, tellWho, useWho, type Who, type WhoClerk } from "./who";

function Shown() {
  const { isLoaded, isSignedIn, user } = useWho();
  return <p>{isLoaded ? (isSignedIn ? `in as ${user?.id}` : "nobody") : "not known yet"}</p>;
}

const clerk = { name: "clerk" } as unknown as WhoClerk;
const mari = {
  isLoaded: true,
  isSignedIn: true,
  user: { id: "user_mari" },
  clerk,
} as unknown as Who;

afterEach(() => {
  cleanup();
  act(() => forgetWho());
});

describe("who is signed in, for the parts on every page", () => {
  it("is not known until Clerk, or a public page with no session, says", () => {
    render(<Shown />);
    expect(screen.getByText("not known yet")).toBeTruthy();
    act(() => tellWho(NOBODY));
    expect(screen.getByText("nobody")).toBeTruthy();
  });

  it("follows Clerk's answer, and forgets it when Clerk leaves the page", () => {
    render(<Shown />);
    act(() => tellWho(mari));
    expect(screen.getByText("in as user_mari")).toBeTruthy();
    act(() => forgetWho());
    expect(screen.getByText("not known yet")).toBeTruthy();
  });

  it("hands Clerk to a press made before it loaded, and at once afterwards", async () => {
    let got: WhoClerk | null = null;
    void clerkWhenHere().then((c) => (got = c));
    await Promise.resolve();
    expect(got).toBeNull();
    tellWho(NOBODY);
    await Promise.resolve();
    expect(got).toBeNull();
    tellWho(mari);
    await Promise.resolve();
    expect(got).toBe(clerk);
    expect(await clerkWhenHere()).toBe(clerk);
  });
});
