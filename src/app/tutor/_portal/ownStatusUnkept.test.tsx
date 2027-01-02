// @vitest-environment jsdom
// Changes to an outside tutor's status that could not be kept: one note says so, and names the connection only when
// this device is offline. Made-up people.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

const h = vi.hoisted(() => ({ keep: vi.fn(), send: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ actionAssign: vi.fn() }));
vi.mock("./askStatus", () => ({ askOwnStatus: vi.fn() }));
vi.mock("./status-again-actions", () => ({}));
vi.mock("./code-status-actions", () => ({
  actionKeepCodeDraft: h.keep,
  actionSendCodeStatus: h.send,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ name: "Priya Shah", readOnly: false }),
}));
import { CodeStatus } from "./CodeStatus";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each([true, false])("says it once (online: %s)", async (online) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  h.keep.mockRejectedValue(new Error("no answer"));
  const start = new Date(Date.now() - 2 * 3_600_000).toISOString();
  const held = { id: `s-${online}`, start, minutes: 60, written: null, draft: null, went: null };
  const v = {
    ...{ clerkId: "c-leo", first: "Leo", name: "Leo Park", plan: [], homework: [], notes: [] },
    ...{ exam: null, next: null, findings: null, student: { sittings: [], days: 0, skills: [] } },
    code: { parentEmail: "pat@example.com", sends: true, zoom: false, gap: null, held: [held] },
  } as unknown as ComponentProps<typeof CodeStatus>["v"];
  render(<CodeStatus v={v} session={held.id} onKept={() => {}} />);
  const change = (value: string) =>
    fireEvent.change(screen.getByLabelText("Status"), { target: { value } });
  change("My own words.");
  const why = online ? "Try again." : "Check the connection.";
  const note = `Your changes weren't kept. ${why}`;
  expect(await screen.findByText(note, {}, { timeout: 3000 })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText(`This status wasn't sent. ${note}`)).toBeInTheDocument();
  expect(screen.getAllByText(/weren't kept/)).toHaveLength(1);
  expect(h.send).not.toHaveBeenCalled();
});
