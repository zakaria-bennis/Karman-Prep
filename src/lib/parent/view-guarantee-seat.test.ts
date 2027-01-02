// A parent is not shown a Pro guarantee that their waiting Cohort seat ends first (payment tests, 2027-01-01).
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { seatEndsGuarantee } from "./view-server";

const now = Date.parse("2027-01-01T12:00:00Z");
const waits = { cohortOpens: { at: "2027-02-15T06:00:00Z" } };
const at = (phase: string) => ({ proGuarantee: { standing: { phase } } });

it("hides one that cannot be reached, and never one begun or one of a plan that goes on", () => {
  const end = "2027-02-15T06:00:00Z";
  expect(seatEndsGuarantee(end, { ...waits, ...at("no-start") }, now)).toBe(true);
  expect(seatEndsGuarantee(end, { ...waits, ...at("working") }, now)).toBe(false);
  expect(seatEndsGuarantee(end, at("no-start"), now)).toBe(false);
  expect(seatEndsGuarantee(null, { ...waits, ...at("no-start") }, now)).toBe(false);
  expect(seatEndsGuarantee("2028-01-01T00:00:00Z", { ...waits, ...at("no-start") }, now)).toBe(
    false
  );
});
