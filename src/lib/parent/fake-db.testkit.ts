/*
 * An in-memory stand-in for the parent tables and their two SQL functions, for the invite tests
 * (student-invites.test.ts, invites.test.ts) and the seat tests (seats.test.ts,
 * src/lib/reserve/service.test.ts). It answers the query shapes those modules use. Each
 * function runs with no await inside, so, like the real one (a locked row in one transaction),
 * nothing can interleave with it. `.or()` is ignored: the modules don't rely on it for safety.
 */
import type { UntypedAdmin } from "@/lib/school/db";

export type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;

/** Columns that must be unique when a row is inserted, as in the migrations. */
const UNIQUE = ["token_hash", "code_hash"];

export function fakeDb(tables: Tables, clock: () => Date) {
  let queries = 0;
  const role = (id: unknown) => tables.users?.find((u) => u.id === id)?.role;

  function from(table: string) {
    queries += 1;
    tables[table] ??= [];
    let op: "select" | "update" | "insert" | "delete" = "select";
    let patch: Row = {};
    let returning = false;
    let columns = "";
    let head = false;
    let limit = Infinity;
    let order: { col: string; asc: boolean } | null = null;
    const filters: ((r: Row) => boolean)[] = [];
    const run = () => {
      const all = tables[table];
      if (op === "insert") {
        for (const col of UNIQUE)
          if (patch[col] != null && all.some((r) => r[col] === patch[col]))
            return { data: null, error: { code: "23505", message: `duplicate ${col}` } };
        const row = { id: crypto.randomUUID(), created_at: clock().toISOString(), ...patch };
        all.push(row);
        return { data: returning ? [row] : null, error: null };
      }
      let hit = all.filter((r) => filters.every((f) => f(r)));
      if (op === "update") hit.forEach((r) => Object.assign(r, patch));
      if (op === "delete") tables[table] = all.filter((r) => !hit.includes(r));
      if (head) return { data: null, count: hit.length, error: null };
      if (order) {
        const { col, asc } = order;
        hit = [...hit].sort(
          (a, b) => String(a[col]).localeCompare(String(b[col])) * (asc ? 1 : -1)
        );
      }
      // "alias:users!<table>_<column>_fkey (...)" joins the user row named by <column>
      const joins = [...columns.matchAll(/(\w+):users!(\w+)_fkey/g)].map(([, alias, fk]) => ({
        alias,
        column: fk.slice(table.length + 1),
      }));
      const shaped = hit.slice(0, limit).map((r) => {
        const out: Row = { ...r };
        for (const j of joins)
          out[j.alias] = tables.users.find((u) => u.id === r[j.column]) ?? null;
        return out;
      });
      return { data: op === "select" || returning ? shaped : null, error: null };
    };
    const q = {
      select(cols = "", opts?: { head?: boolean }) {
        if (op === "select") columns = cols;
        else returning = true;
        head = Boolean(opts?.head);
        return q;
      },
      update(p: Row) {
        op = "update";
        patch = p;
        return q;
      },
      insert(p: Row) {
        op = "insert";
        patch = p;
        return q;
      },
      delete() {
        op = "delete";
        return q;
      },
      // "details->>buyer" reads inside a JSON column, as the database does
      eq: (c: string, v: unknown) => (
        filters.push((r) => {
          const [column, key] = c.split("->>");
          return key ? (r[column] as Row | null)?.[key] === v : r[c] === v;
        }),
        q
      ),
      neq: (c: string, v: unknown) => (filters.push((r) => r[c] !== v), q),
      is: (c: string, v: null) => (filters.push((r) => (r[c] ?? null) === v), q),
      gt: (c: string, v: string) => (filters.push((r) => String(r[c]) > v), q),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
      contains: (c: string, v: unknown[]) => (
        filters.push((r) => v.every((x) => ((r[c] as unknown[]) ?? []).includes(x))),
        q
      ),
      or: () => q,
      order: (col: string, o?: { ascending?: boolean }) => (
        (order = { col, asc: o?.ascending ?? true }),
        q
      ),
      limit: (n: number) => ((limit = n), q),
      maybeSingle: async () => {
        const { data, error } = run();
        return { data: (data as Row[] | null)?.[0] ?? null, error };
      },
      single: () => q.maybeSingle(),
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        Promise.resolve(run()).then(ok, bad),
    };
    return q;
  }

  const answer = (outcome: string, id: unknown = null) => ({
    data: [{ outcome, linked_parent_id: id }],
    error: null,
  });
  const link = (parent: unknown, student: unknown) => {
    tables.parent_student_links ??= [];
    if (
      !tables.parent_student_links.some(
        (l) => l.parent_user_id === parent && l.student_user_id === student
      )
    )
      tables.parent_student_links.push({ parent_user_id: parent, student_user_id: student });
  };
  const otherParents = (student: unknown, parent: unknown) =>
    (tables.parent_student_links ?? []).filter(
      (l) => l.student_user_id === student && l.parent_user_id !== parent
    ).length;

  /** accept_student_invite (20261128120000) and confirm_parent_invite (20261128130000). */
  async function rpc(name: string, args: Record<string, unknown>) {
    const now = clock().toISOString();
    if (name === "accept_student_invite") {
      const inv = tables.student_invites?.find((r) => r.token_hash === args.p_token_hash);
      if (!inv) return answer("missing");
      if (inv.accepted_at || inv.declined_at || inv.revoked_at) return answer("closed");
      if (String(inv.expires_at) <= now) return answer("expired");
      if (inv.parent_user_id === args.p_student_user_id) return answer("self");
      if (role(args.p_student_user_id) !== "student" || role(inv.parent_user_id) !== "parent")
        return answer("role");
      if (otherParents(args.p_student_user_id, inv.parent_user_id) >= Number(args.p_max_parents))
        return answer("full");
      inv.accepted_at = now;
      inv.accepted_by_user_id = args.p_student_user_id;
      link(inv.parent_user_id, args.p_student_user_id);
      return answer("linked", inv.parent_user_id);
    }
    if (name === "confirm_parent_invite") {
      const inv = tables.parent_invites?.find((r) => r.id === args.p_invite_id);
      if (!inv || inv.student_user_id !== args.p_student_user_id) return answer("missing");
      if (inv.accepted_at || inv.declined_at || inv.revoked_at) return answer("closed");
      if (String(inv.expires_at) <= now) return answer("expired");
      if (!inv.claimed_by_user_id) return answer("unclaimed");
      if (role(args.p_student_user_id) !== "student" || role(inv.claimed_by_user_id) !== "parent")
        return answer("role");
      if (
        otherParents(args.p_student_user_id, inv.claimed_by_user_id) >= Number(args.p_max_parents)
      )
        return answer("full");
      inv.accepted_at = now;
      inv.accepted_by_user_id = inv.claimed_by_user_id;
      link(inv.claimed_by_user_id, args.p_student_user_id);
      return answer("linked", inv.claimed_by_user_id);
    }
    throw new Error(`no fake for ${name}`);
  }

  return { db: { from, rpc } as unknown as UntypedAdmin, queries: () => queries };
}

export const fakeUser = (id: string, role: string, first: string) => ({
  id,
  role,
  first_name: first,
  last_name: "Doe",
  email: `${id}@example.com`,
});
