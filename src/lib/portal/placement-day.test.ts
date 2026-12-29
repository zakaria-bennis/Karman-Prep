// While a Cohort seat waits to open, Today and the starting score's card name one due day for the placement
// exam (founder, 2026-12-28).
import { describe, expect, it, vi } from "vitest";
import { PLACEMENT_FORM } from "@/lib/exams/placement";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

import { withPlacementDue, type RealHomework } from "./homework";

describe("the placement exam's due day", () => {
  const home = (examForm: number | null, examDue: string | null = "2027-01-02") =>
    ({ work: [], plan: { examDue, examForm } }) as unknown as RealHomework;
  const entry = { done: false, placementDue: "2027-02-25" };
  const due = (h: RealHomework, e: typeof entry | null, day = "2026-12-28") =>
    withPlacementDue(h, e, day).plan?.examDue;

  it("is the Cohort's, on Today as on the starting score's card", () => {
    expect(due(home(PLACEMENT_FORM), entry)).toBe("2027-02-25");
  });

  it("leaves any other exam, and a plan with nothing due, as they are", () => {
    expect(due(home(101), entry)).toBe("2027-01-02");
    expect(due(home(PLACEMENT_FORM, null), entry)).toBeNull();
    expect(due(home(PLACEMENT_FORM), null)).toBe("2027-01-02");
    expect(due(home(PLACEMENT_FORM), { ...entry, done: true })).toBe("2027-01-02");
    expect(due(home(PLACEMENT_FORM), entry, "2027-03-01")).toBe("2027-01-02");
  });
});
