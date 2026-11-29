import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/integrations/resend/client", () => ({ FROM: "x", resend: { emails: { send } } }));

import { tellFounder } from "./notify";

afterEach(() => {
  vi.unstubAllEnvs();
  send.mockClear();
});

describe("the founder's notes in local testing", () => {
  it("are written to DEV_MAIL_LOG and never sent", async () => {
    const file = join(await mkdtemp(join(tmpdir(), "mail-")), "mail.log");
    vi.stubEnv("DEV_MAIL_LOG", file);
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.com");
    await tellFounder("SALE: Private 10, $1,495, Pat", ["Paid by bank transfer."]);
    expect(send).not.toHaveBeenCalled();
    const line = JSON.parse((await readFile(file, "utf8")).trim());
    expect(line).toMatchObject({
      subject: "SALE: Private 10, $1,495, Pat",
      lines: ["Paid by bank transfer."],
    });
  });

  it("are sent as usual in production, whatever DEV_MAIL_LOG says", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEV_MAIL_LOG", "/nonexistent/mail.log");
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.com");
    await tellFounder("SALE", ["x"]);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
