// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RESERVE } from "@/lib/marketing/reserve-copy";

const send = vi.hoisted(() => vi.fn());
vi.mock("@/app/(site)/reserve/actions", () => ({ sendToParent: send }));
import SendToParent from "./SendToParent";

const W = RESERVE.toParent;
afterEach(cleanup);

it("says what became of the email to the parent", async () => {
  for (const [answer, said, button] of [
    ["failed", W.failed, true],
    ["many", W.many, false],
    ["sent", W.sent.replace("{email}", "dana@example.com"), false],
  ] as const) {
    send.mockResolvedValueOnce(answer);
    render(<SendToParent seat="s1" email="dana@example.com" />);
    fireEvent.click(screen.getByRole("button", { name: W.button }));
    expect(await screen.findByText(said)).toBeInTheDocument();
    expect(!!screen.queryByRole("button")).toBe(button);
    cleanup();
  }
});
