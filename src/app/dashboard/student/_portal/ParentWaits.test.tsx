// @vitest-environment jsdom
// A parent who waits for a yes is found in Account on every plan, also where inviting one is locked.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  planId: "free",
  claims: vi.fn(),
  answer: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/join/actions", () => ({}));
vi.mock("@/lib/student/tutor-code-actions", () => ({ actionWhoseCode: vi.fn() }));
vi.mock("@/lib/portal/settings-people-actions", () => ({
  actionPeople: async () => ({ ok: true, tutor: null, otherPlan: false, classes: [] }),
}));
vi.mock("@/lib/portal/settings-actions", () => ({
  actionConnectedParents: async () => ({ ok: true, parents: [] }),
  actionParentClaims: m.claims,
  actionAnswerParentClaim: m.answer,
}));
vi.mock("@/lib/portal/access-code-actions", () => ({ actionRedeemAccessCode: vi.fn() }));
vi.mock("./SchoolClass", () => ({ SchoolClass: () => null }));
vi.mock("./portalData", () => ({
  usePortalData: () => ({ planId: m.planId, student: {} }),
}));

import { People } from "./SettingsPeople";

afterEach(cleanup);

it.each(["free", "pro"])("on %s the request can still be answered", async (planId) => {
  m.planId = planId;
  const ana = { inviteId: "i1", name: "Ana Cole", email: "ana@example.com" };
  m.claims.mockResolvedValue({ ok: true, claims: [ana] });
  m.answer.mockResolvedValue({ ok: true });
  render(<People />);
  expect(await screen.findByText("Ana Cole wants to connect")).toBeVisible();
  m.claims.mockResolvedValue({ ok: true, claims: [] });
  fireEvent.click(screen.getByRole("button", { name: "Connect" }));
  expect(await screen.findByText("Ana Cole can now see your progress.")).toBeVisible();
  expect(m.answer).toHaveBeenCalledWith({ inviteId: "i1", answer: "yes" });
  await waitFor(() => expect(screen.queryByText("Ana Cole wants to connect")).toBeNull());
});
