/*
 * How publish-round.ts moves one question from one state to another, and back. The bank is behind
 * `Store`, so the tests can fail any write and look at what is left.
 *
 * Three tables cannot be written in one request, so for a moment they disagree. The order keeps that
 * moment short and harmless:
 *   1. the question's row, guarded on updated_at: if anybody else touched it, nothing at all is written.
 *      It goes first because the exam reader reads rows before evidence, so an old row never meets a new
 *      answer list unless a read spans the whole moment.
 *   2. at once after it, together: the choices (each guarded on its old values) and the key entry with
 *      the renewed answer list and seal (guarded on the old seal and the old text hash).
 *   3. all of it read back, and held against the app's own checks.
 * Whatever goes wrong, what is really stored is read again, and every part that was written gets its
 * old value back.
 */
import { isDeepStrictEqual } from "node:util";
import {
  unservable,
  type Json,
  type Key,
  type Live,
  type Move,
  type State,
} from "./publish-round-core";

export interface Store {
  read(id: string): Promise<Live>;
  /** Each write answers how many rows it changed: 0 when its guard did not hold. */
  row(id: string, set: Json, updatedAt: unknown): Promise<number>;
  choice(id: string, set: Json, old: Json): Promise<number>;
  key(old: Key, next: Key): Promise<number>;
}
export type Moved = {
  /** untouched: nothing was written. "put back": it was, and the old state is there again.
   *  broken: neither, and a person has to look. */
  state: "written" | "untouched" | "put back" | "broken";
  why: string;
};

const holds = (stored: Json | undefined, want: Json) =>
  !!stored && Object.entries(want).every(([k, v]) => isDeepStrictEqual(stored[k] ?? null, v));
const choiceOf = (live: Live, id: string) => live.choices.find((c) => c.id === id);

/** Which parts stand as in `s`, by name. */
function parts(live: Live, s: State): Map<string, boolean> {
  const out = new Map([["row", holds(live.row, s.row)]]);
  for (const [id, c] of Object.entries(s.choices)) out.set(id, holds(choiceOf(live, id), c));
  if (s.key)
    out.set(
      "key",
      live.keys.length === 1 &&
        live.keys[0].id === s.key.id &&
        isDeepStrictEqual(live.keys[0].raw_model_response, s.key.raw_model_response)
    );
  return out;
}
const stands = (live: Live, s: State) => [...parts(live, s).values()].every(Boolean);

/** The question as it will be once `to` is in. */
function withState(live: Live, to: State): Live {
  return {
    row: { ...live.row, ...to.row },
    choices: live.choices.map((c) => ({ ...c, ...to.choices[String(c.id)] })),
    keys: to.key ? [to.key] : live.keys,
  };
}

const ROW_TAKEN = "the question's row was changed by somebody else";

/** Writes what is not yet as in `to`; says what went wrong. A lost request throws. */
async function write(store: Store, live: Live, m: Move): Promise<string | null> {
  const done = parts(live, m.to);
  if (!done.get("row") && (await store.row(m.id, m.to.row, live.row.updated_at)) !== 1)
    return ROW_TAKEN;
  const rest = Object.keys(m.to.choices)
    .filter((id) => !done.get(id))
    .map((id) => store.choice(id, m.to.choices[id], m.from.choices[id]));
  if (m.to.key && !done.get("key")) rest.push(store.key(m.from.key!, m.to.key));
  const got = await Promise.allSettled(rest);
  for (const g of got) {
    if (g.status === "rejected") return String((g.reason as Error)?.message ?? g.reason);
    if (g.value !== 1) return "a choice or the key entry was changed by somebody else";
  }
  return null;
}

/** Whether every part is either as in `from` or as in `to`: nobody else's work would be overwritten. */
function ours(live: Live, m: Move): boolean {
  const [a, b] = [parts(live, m.from), parts(live, m.to)];
  return [...a.keys()].every((k) => a.get(k) || b.get(k));
}

export async function move(
  store: Store,
  m: Move,
  /** For taking back: a question of which only a part was written may be started from. */
  { partly = false, wait = 1500 }: { partly?: boolean; wait?: number } = {}
): Promise<Moved> {
  const live = await store.read(m.id);
  if (stands(live, m.to)) return { state: "untouched", why: "it stands so already" };
  if (partly ? !ours(live, m) : !stands(live, m.from))
    return { state: "untouched", why: "it was changed by somebody else since" };
  // taking back a question whose old seal did not hold leaves it as it was: given to nobody
  const refusal = (l: Live) => (partly && m.stale ? null : unservable(l));
  const wrong = refusal(withState(live, m.to));
  if (wrong) return { state: "untouched", why: `it would not be served: ${wrong}` };

  let why: string | null;
  try {
    why = await write(store, live, m);
  } catch (e) {
    why = (e as Error).message;
  }
  if (why === ROW_TAKEN) return { state: "untouched", why };
  // an answer can be lost on the way although the write went through: what is stored decides
  for (let attempt = 0; ; attempt++) {
    try {
      const now = await store.read(m.id);
      if (stands(now, m.to) && !refusal(now)) return { state: "written", why: "" };
      if (stands(now, m.from))
        return { state: attempt ? "put back" : "untouched", why: why ?? "nothing was written" };
      why ??= "what was read back differs";
      if (ours(now, m)) await write(store, now, { id: m.id, from: m.to, to: m.from });
      const then = await store.read(m.id);
      if (stands(then, m.from)) return { state: "put back", why };
    } catch (e) {
      why = `${why ?? ""} ${(e as Error).message}`.trim();
    }
    if (attempt === 4) return { state: "broken", why: why ?? "" };
    await new Promise((r) => setTimeout(r, wait * (attempt + 1)));
  }
}
