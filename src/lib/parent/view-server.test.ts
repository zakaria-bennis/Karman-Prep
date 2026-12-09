import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/cohort-now", () => ({ holdsCohortCached: vi.fn(async () => false) }));
vi.mock("@/lib/checkout/package-rules", () => ({ packageSaleEndsFor: vi.fn(async () => null) }));
vi.mock("@/lib/portal/load", () => ({ loadPortalData: vi.fn() }));
vi.mock("@/lib/student/context", () => ({ studentContextFor: vi.fn() }));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: vi.fn() }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: vi.fn(),
  isPlaceholderCustomer: vi.fn(),
  mayCreateTestCustomer: vi.fn(),
}));
import { chatLines } from "./view-server";

describe("the tutor chat a parent reads", () => {
  it("shows words, and only names a photo or a shared question", () => {
    const rows = [
      {
        id: "3",
        sender_id: "t",
        content: "Nice",
        media_urls: [],
        question: null,
        from_assistant: false,
        created_at: "c",
      },
      {
        id: "2",
        sender_id: "s",
        content: "see this",
        media_urls: [],
        question: { id: "q" },
        from_assistant: false,
        created_at: "b",
      },
      {
        id: "1",
        sender_id: "s",
        content: null,
        media_urls: ["x.jpg"],
        question: null,
        from_assistant: false,
        created_at: "a",
      },
      {
        id: "0",
        sender_id: "t",
        content: "  ",
        media_urls: [],
        question: null,
        from_assistant: true,
        created_at: "0",
      },
    ];
    const lines = chatLines(rows, "s", "David");
    expect(lines.map((l) => [l.id, l.text, l.extra, l.mine, l.who])).toEqual([
      ["1", null, "photo", true, ""],
      ["2", null, "question", true, ""],
      ["3", "Nice", null, false, "David"],
    ]);
  });
});
