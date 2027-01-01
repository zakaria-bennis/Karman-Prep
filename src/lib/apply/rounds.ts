import "server-only";
// The three rounds of an application: the application itself, a teaching call, and a full-length SAT with the founder.
// He asks each person on himself. Each change is one statement that names where the person must stand for it, so a press
// that comes twice, or too late, or out of turn changes nothing. Every caller on his side has checked the role.
import { COLUMNS, firstNameOf, getApplication, table, type Application } from "./store";
import type { ApplyStatus } from "./rules";

export type Round = "call" | "exam";
const now = () => new Date().toISOString();

async function change(
  id: string,
  to: Record<string, unknown>,
  only: (
    q: ReturnType<ReturnType<typeof table>["update"]>
  ) => ReturnType<ReturnType<typeof table>["update"]>
): Promise<Application | null> {
  const { data, error } = await only(
    table()
      .update({ ...to, updated_at: now() })
      .eq("id", id)
  )
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`rounds: ${error.message}`);
  return data as Application | null;
}

/** He asks them to a round, with the times they can choose from and where they will meet. Asking again, before it was
 *  held, gives other times and lets go of the one they had. The exam comes after the call, and the call only once. */
export const ask = (id: string, round: Round, times: string[], join: string) =>
  change(
    id,
    { status: round, [`${round}_times`]: times, [`${round}_join`]: join, [`${round}_at`]: null },
    (q) =>
      round === "call"
        ? q.in("status", ["new", "call"]).is("call_held_at", null)
        : q.in("status", ["call", "exam"]).not("call_held_at", "is", null).is("exam_held_at", null)
  );

export type Booked = { app: Application } | "taken" | "over";
/** They choose one of his times. The first press decides; the same press twice says the same. */
export async function book(id: string, round: Round, at: string): Promise<Booked> {
  const time = new Date(at).toISOString();
  if (Date.parse(time) <= Date.now()) return "over";
  const app = await change(id, { [`${round}_at`]: time }, (q) =>
    q.eq("status", round).is(`${round}_at`, null).contains(`${round}_times`, [time])
  );
  if (app) return { app };
  const was = await getApplication(id);
  const had = was?.status === round ? was[`${round}_at`] : null;
  return had && Date.parse(had) === Date.parse(time) ? { app: was! } : "taken";
}

/** It took place. He can say so as soon as it is over, or when somebody came at another time. */
export const held = (id: string, round: Round, decideBy: string | null) =>
  change(
    id,
    { [`${round}_held_at`]: now(), ...(round === "exam" ? { decide_by: decideBy } : {}) },
    (q) => q.eq("status", round).is(`${round}_held_at`, null)
  );

/** They go on: said before he has the exam's times. */
export const through = (id: string) =>
  change(id, { through_at: now() }, (q) =>
    q.eq("status", "call").not("call_held_at", "is", null).is("through_at", null)
  );

/** He has sent the thank-you himself, and marks it: once, and only after the round was held. */
export const markCard = (id: string, round: Round) =>
  change(id, { [`${round}_card_at`]: now() }, (q) =>
    q.not(`${round}_held_at`, "is", null).is(`${round}_card_at`, null)
  );

/** What they said on the call to his two questions, and what the exam came to. Neither ever leaves the admin. */
export const saveInterview = (id: string, why: string, student: string) =>
  change(id, { interview_why: why, interview_student: student }, (q) => q.neq("status", "started"));
export const saveScore = (id: string, score: number | null) =>
  change(id, { exam_score: score }, (q) => q.not("exam_held_at", "is", null));

/** Yes only after all three rounds. No at any time before a yes was used to open an account. */
export async function decide(
  id: string,
  yes: boolean,
  by: string
): Promise<{ first: string; name: string; email: string; at: string; app: Application } | null> {
  const at = now();
  const app = await change(
    id,
    {
      status: yes ? "accepted" : "declined",
      decided_by: by,
      decided_at: at,
      ...(yes ? { account_opened_at: null } : {}),
    },
    (q) =>
      yes
        ? q.eq("status", "exam").not("exam_held_at", "is", null)
        : q.in("status", ["new", "call", "exam", "accepted"]).is("account_opened_at", null)
  );
  return app && { first: firstNameOf(app), name: app.name, email: app.email, at, app };
}

/** A no is taken back: they stand where they stood. Nobody is written to. */
export async function bringBack(id: string): Promise<Application | null> {
  const was = await getApplication(id);
  if (was?.status !== "declined") return null;
  const status: ApplyStatus = was.exam_times ? "exam" : was.call_times ? "call" : "new";
  return change(id, { status, decided_by: null, decided_at: null }, (q) =>
    q.eq("status", "declined")
  );
}
