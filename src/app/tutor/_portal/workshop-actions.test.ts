// Who may say that a workshop was held, asked at the door. What it does is in lib/tutor-pay/workshops.test.ts.
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ caller: null as unknown, say: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-portal/access", () => ({ tutorWriter: async () => h.caller }));
vi.mock("@/lib/tutor-pay/workshops", () => ({ sayHeld: h.say }));

import { actionWorkshopHeld } from "./workshop-actions";

const ID = "00000000-0000-4000-8000-0000000000f1";
beforeEach(() => {
  vi.clearAllMocks();
  h.caller = { userId: "t1" };
  h.say.mockResolvedValue(null);
});

it("is said by the tutor who is signed in, and by nobody else", async () => {
  expect(await actionWorkshopHeld({ workshopId: ID })).toMatchObject({ ok: true });
  expect(h.say).toHaveBeenCalledWith("t1", ID);
  h.say.mockClear();
  h.caller = "Sign in as a tutor to do that.";
  expect(await actionWorkshopHeld({ workshopId: ID })).toEqual({ ok: false, error: h.caller });
  h.caller = { userId: "t1" };
  expect((await actionWorkshopHeld({ workshopId: "x" })).ok).toBe(false);
  expect(h.say).not.toHaveBeenCalled();
});

it("passes on why not, and a failure is not a yes", async () => {
  h.say.mockResolvedValue("That workshop isn't over yet.");
  expect(await actionWorkshopHeld({ workshopId: ID })).toMatchObject({
    error: "That workshop isn't over yet.",
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.say.mockRejectedValue(new Error("down"));
  expect(await actionWorkshopHeld({ workshopId: ID })).toMatchObject({
    error: "That didn't save. Try again.",
  });
});
