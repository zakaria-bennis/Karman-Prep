// @vitest-environment jsdom
// The address being put right under a status that has gone is there again after leaving it. Made-up people.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const again = vi.hoisted(() => vi.fn());
vi.mock("./status-again-actions", () => ({ actionSendStatusAgain: again }));

import { SendAgain } from "./SendAgain";

const open = (sessionId: string, sentTo = "pat@exmaple.com") =>
  render(
    <SendAgain
      {...{
        clerkId: "c-leo",
        sessionId,
        text: "Well done.",
        sentTo,
        saved: "pat@exmaple.com",
        zone: "UTC",
      }}
      onSent={onSent}
    />
  );
const onSent = vi.fn();
const box = () => screen.getByRole("textbox");
afterEach(cleanup);

it("keeps a half typed address, for that status alone, until it goes", async () => {
  open("s1");
  fireEvent.change(box(), { target: { value: "pat@exam" } });
  cleanup();
  open("s2");
  expect(screen.getByLabelText("Sent to")).toHaveValue("pat@exmaple.com");
  cleanup();
  open("s1");
  expect(screen.getByLabelText("Parents' email")).toHaveValue("pat@exam");
  fireEvent.change(box(), { target: { value: "pat@example.com" } });
  again.mockResolvedValue({ ok: true, value: { at: "2027-01-01T00:00:00Z" } });
  fireEvent.click(screen.getByRole("button", { name: /^Send/ }));
  await waitFor(() => expect(onSent).toHaveBeenCalled());
  cleanup();
  open("s1");
  expect(screen.getByLabelText("Sent to")).toHaveValue("pat@exmaple.com");
});
