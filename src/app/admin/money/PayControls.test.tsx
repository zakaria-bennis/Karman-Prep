// @vitest-environment jsdom
// Money a tutor can send to themselves is never let go by one press.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ all: vi.fn(), off: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./pay-actions", () => ({
  approveAllPay: m.all,
  setPayApproval: m.off,
  approveSessionPay: vi.fn(),
  holdSessionPay: vi.fn(),
  releaseSessionPay: vi.fn(),
  setTutorRate: vi.fn(),
}));
import { DOUBLE_MS } from "../_portal/client";
import { ApprovalSetting, ApproveAll } from "./PayControls";

it("says what a tutor's pay comes to, and waits for a second press", async () => {
  m.all.mockResolvedValue({ ok: true, message: "4 sessions approved." });
  render(<ApproveAll tutorId="t" count={4} amount="$275" />);
  fireEvent.click(screen.getByRole("button", { name: "Approve all 4" }));
  // the second half of a double press is not an answer
  const sure = screen.getByRole("button", { name: "Approve $275?" });
  fireEvent.click(sure);
  expect(m.all).not.toHaveBeenCalled();
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + DOUBLE_MS);
  fireEvent.click(sure);
  await waitFor(() => expect(m.all).toHaveBeenCalledExactlyOnceWith({ tutorId: "t" }));
});

it("says what goes out when approval is turned off", () => {
  render(<ApprovalSetting on ready="$550" />);
  fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
  expect(screen.getByRole("button", { name: "Turn off, and let $550 go out?" })).toBeTruthy();
  expect(m.off).not.toHaveBeenCalled();
});
