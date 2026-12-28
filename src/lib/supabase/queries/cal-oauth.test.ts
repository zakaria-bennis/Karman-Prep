// A tutor's Cal.com tokens are kept encrypted, and one saved plain before that still reads.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  written: [] as Record<string, unknown>[],
  refresh: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: m.row, error: null }) }) }),
      update: (values: Record<string, unknown>) => {
        m.written.push(values);
        return { eq: async () => ({ error: null }) };
      },
    }),
  }),
}));
vi.mock("@/lib/integrations/cal/oauth", () => ({ refreshAccessToken: m.refresh }));

const later = () => new Date(Date.now() + 3_600_000);
const tokens = { accessToken: "access-abc", refreshToken: "refresh-xyz", expiresAt: later() };

beforeEach(() => {
  vi.resetModules();
  m.row = null;
  m.written = [];
  m.refresh.mockReset();
  vi.stubEnv("TUTOR_SECRETS_KEY", Buffer.alloc(32, 7).toString("base64"));
});
afterEach(() => vi.unstubAllEnvs());

it("writes neither token as it came, and reads both back", async () => {
  const { storeCalConnection, getValidCalAccessToken } = await import("./cal-oauth");
  await storeCalConnection({ tutorUserId: "t", tokens, pickedEventType: null });
  const saved = m.written[0];
  expect(JSON.stringify(saved)).not.toContain("access-abc");
  expect(JSON.stringify(saved)).not.toContain("refresh-xyz");
  expect(String(saved.cal_oauth_access_token).startsWith("v1.")).toBe(true);
  m.row = saved;
  expect(await getValidCalAccessToken("t")).toBe("access-abc");
});

it("still reads a token saved plain before this change", async () => {
  const { getValidCalAccessToken } = await import("./cal-oauth");
  m.row = {
    cal_oauth_access_token: "old-plain-access",
    cal_oauth_refresh_token: "old-plain-refresh",
    cal_oauth_expires_at: later().toISOString(),
  };
  expect(await getValidCalAccessToken("t")).toBe("old-plain-access");
});

it("encrypts the pair again when it refreshes, using the opened refresh token", async () => {
  const { storeCalConnection, getValidCalAccessToken } = await import("./cal-oauth");
  await storeCalConnection({ tutorUserId: "t", tokens, pickedEventType: null });
  m.row = { ...m.written[0], cal_oauth_expires_at: new Date(Date.now() - 1000).toISOString() };
  m.refresh.mockResolvedValue({ accessToken: "new-a", refreshToken: "new-r", expiresAt: later() });
  expect(await getValidCalAccessToken("t")).toBe("new-a");
  expect(m.refresh).toHaveBeenCalledWith("refresh-xyz");
  expect(JSON.stringify(m.written[1])).not.toContain("new-a");
});

it("asks the tutor to connect again when a kept token no longer opens", async () => {
  const { storeCalConnection } = await import("./cal-oauth");
  await storeCalConnection({ tutorUserId: "t", tokens, pickedEventType: null });
  m.row = m.written[0];
  vi.stubEnv("TUTOR_SECRETS_KEY", Buffer.alloc(32, 9).toString("base64"));
  const { getValidCalAccessToken } = await import("./cal-oauth");
  expect(await getValidCalAccessToken("t")).toBeNull();
});

it("keeps working with no key configured", async () => {
  vi.stubEnv("TUTOR_SECRETS_KEY", "");
  const { storeCalConnection, getValidCalAccessToken } = await import("./cal-oauth");
  await storeCalConnection({ tutorUserId: "t", tokens, pickedEventType: null });
  expect(m.written[0].cal_oauth_access_token).toBe("access-abc");
  m.row = m.written[0];
  expect(await getValidCalAccessToken("t")).toBe("access-abc");
});
