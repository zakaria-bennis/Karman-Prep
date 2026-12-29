// Link pressed on Zoom, Gmail or Outlook: off to that service, or back to Account with the word the
// page says a failure from, never back with nothing said.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { AccountReadError } from "@/lib/auth/account-read";

const t = vi.hoisted(() => ({ caller: null as unknown, ready: true }));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => {
    if (t.caller instanceof Error) throw t.caller;
    return t.caller;
  },
}));
vi.mock("@/lib/tutor-portal/links", () => ({
  authorizeUrl: (service: string) => `https://${service}.test/authorize`,
  linkReady: () => t.ready,
  zoomOpenTo: (kind: string) => kind === "staff",
}));

import { GET } from "./route";

const press = async (service: string) => {
  const res = await GET(new NextRequest(`https://karmanprep.com/api/tutor/link/${service}/start`), {
    params: Promise.resolve({ service }),
  });
  return { to: res.headers.get("location"), cookie: res.cookies.get("kp-link-state")?.value };
};
const FAILED = "https://karmanprep.com/tutor?page=account&linked=failed";
const staff = { kind: "staff", readOnly: false };

beforeEach(() => {
  t.caller = staff;
  t.ready = true;
});

it("goes to the service, keeping the state to check on the way back", async () => {
  const { to, cookie } = await press("google");
  expect(to).toBe("https://google.test/authorize");
  expect(cookie).toMatch(/^google\./);
});

it("says so when it can't", async () => {
  expect((await press("dropbox")).to).toBe(FAILED);
  for (const caller of [
    null,
    { ...staff, readOnly: true },
    { ...staff, kind: "affiliate" },
    new AccountReadError({ message: "fetch failed" }),
  ]) {
    t.caller = caller;
    expect((await press("microsoft")).to).toBe(FAILED);
  }
  t.caller = staff;
  t.ready = false;
  expect(await press("zoom")).toEqual({ to: FAILED, cookie: undefined });
});

it("goes back to the setup when that is where Connect was pressed", async () => {
  const from = async (setup: boolean) => {
    const res = await GET(
      new NextRequest(
        `https://karmanprep.com/api/tutor/link/zoom/start${setup ? "?from=setup" : ""}`
      ),
      { params: Promise.resolve({ service: "zoom" }) }
    );
    return { to: res.headers.get("location"), place: res.cookies.get("kp-tutor-setup")?.value };
  };
  expect((await from(true)).place).toBe("1");
  expect((await from(false)).place).toBeFalsy();
  t.ready = false;
  expect((await from(true)).to).toBe(
    "https://karmanprep.com/tutor?page=account&setup=zoom&linked=failed"
  );
});
