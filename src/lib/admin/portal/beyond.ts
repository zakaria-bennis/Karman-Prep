import "server-only";
/*
 * Some of Today's lists come from stores that hand over the newest or the first few hundred rows and say nothing
 * of the others. What waits is counted here, so the ring is never lower than what there is. A count that cannot be
 * read adds nothing.
 */
import { adb, count } from "./db";
import type { Beyond, Need, NeedKind } from "./needs-types";
import { messagesWaiting } from "./waiting";

/** The most these stores hand over, before they leave out what no longer stands (a session called off since). */
const MOST = { recordings: 100, sessions: 100, moves: 200 };

/** What waits and is on no row: `list` is the rows as they were read, `unread` the lists that did not load. */
export async function beyondOf(list: readonly Need[], now: number): Promise<Beyond[]> {
  const db = adb();
  const head = { count: "exact", head: true } as const;
  const [messages, scores, claims, pro, sessions, moves, recordings] = await Promise.all([
    messagesWaiting(),
    count(db.from("score_reports").select("*", head).is("reviewed_at", null)),
    count(db.from("scholarship_claims").select("*", head).in("status", ["submitted", "approved"])),
    count(db.from("pro_guarantee_claims").select("*", head).eq("status", "submitted")),
    count(db.from("session_attendance").select("*", head).is("settled_at", null)),
    count(
      db
        .from("session_move_asks")
        .select("*", head)
        .is("outcome", null)
        .gt("from_start", new Date(now).toISOString())
    ),
    count(
      db
        .from("session_recordings")
        .select("*", head)
        .not("problem", "is", null)
        .or("tries.gte.2,state.eq.none")
    ),
  ]);
  const rows = (kind: NeedKind) => list.filter((n) => n.kind === kind).length;
  const all: Array<[NeedKind, string, number | null, number]> = [
    ["broken", "Session recordings", recordings, MOST.recordings],
    ["message", "Messages", messages, rows("message")],
    ["move", "Sessions to move", moves, MOST.moves],
    ["session", "Sessions to decide", sessions, MOST.sessions],
    ["claim", "Scholarship claims", claims, rows("claim")],
    ["pro", "Guarantee claims", pro, rows("pro")],
    ["score", "Score reports", scores, rows("score")],
  ];
  return all.flatMap(([kind, what, n, listed]) =>
    n !== null && n > listed ? [{ kind, what, n: n - listed }] : []
  );
}
