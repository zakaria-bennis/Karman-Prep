// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Said from "./Said";
import { say, staysFor, unsay, useSaid } from "./say";

afterEach(() => {
  act(unsay);
  cleanup();
  vi.useRealTimers();
});
const Now = () => <i data-testid="now">{useSaid()?.text}</i>;

describe("what the portal says when something did not go through", () => {
  it("says it from anywhere, and leaves by itself", () => {
    vi.useFakeTimers();
    render([<Said key="said" still />, <Now key="now" />]);
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
    const text = "That didn't go through. No coins were spent. Try again.";
    act(() => say(text));
    expect(screen.getByRole("button")).toHaveTextContent(text);
    act(() => void vi.advanceTimersByTime(staysFor(text) - 10));
    expect(screen.getByTestId("now")).toHaveTextContent(text);
    act(() => void vi.advanceTimersByTime(20));
    expect(screen.getByTestId("now")).toBeEmptyDOMElement();
  });

  it("leaves at a press, and says the same thing again when it happens again", async () => {
    render(<Said still />);
    act(() => say("Not saved."));
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(screen.queryByText("Not saved.")).toBeNull());
    act(() => say("Not saved."));
    expect(await screen.findByText("Not saved.")).toBeInTheDocument();
  });

  it("gives a long sentence longer", () => {
    expect(staysFor("x".repeat(110))).toBeGreaterThan(staysFor("Not saved."));
  });
});
