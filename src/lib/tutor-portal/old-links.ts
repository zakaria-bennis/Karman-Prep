// Where each address of the old tutor portal goes now (the old pages were replaced on 2026-11-30).
// Pure, so it is tested (old-links.test.ts).

export type OldLink = { kind: "url"; url: string } | { kind: "note"; bookingId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const url = (to: string): OldLink => ({ kind: "url", url: to });

export function oldLink(parts: readonly string[]): OldLink | null {
  const [first, second, third] = parts;
  switch (first) {
    case "settings":
      return url("/tutor?page=account");
    case "payouts":
    case "earnings":
      return url("/tutor?page=pay");
    case "billing":
      return url("/tutor?page=code");
    case "schedule":
      return url("/tutor?page=schedule");
    case "briefing":
      return url("/tutor");
    case "cohort":
      return second && UUID.test(second)
        ? url(`/tutor?class=${second}`)
        : url("/tutor?page=students");
    case "sessions":
      return second && UUID.test(second) && (third === "status-draft" || third === undefined)
        ? { kind: "note", bookingId: second }
        : url("/tutor");
    default:
      // /tutor/<student> and its old tabs (answers, briefing, practice)
      if (first && /^[A-Za-z0-9_-]{3,64}$/.test(first))
        return url(`/tutor?student=${encodeURIComponent(first)}`);
      return null;
  }
}
