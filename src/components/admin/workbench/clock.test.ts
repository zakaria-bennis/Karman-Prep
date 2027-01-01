// @vitest-environment node
// The old tools tell the founder's own time, whatever clock the server keeps.
import { expect, it, vi } from "vitest";

vi.mock("@/components/portal/primitives", () => ({ Num: () => null }));
import { formatDate, formatDateTime } from ".";

it("says Central time", () => {
  const before = process.env.TZ;
  process.env.TZ = "UTC";
  expect(formatDateTime("2027-01-01T03:30:00Z")).toBe("Dec 31, 9:30 PM");
  expect(formatDate("2027-01-01T03:30:00Z")).toBe("Dec 31, 2026");
  expect(formatDate("2027-01-01")).toBe("Jan 1, 2027");
  process.env.TZ = before;
});
