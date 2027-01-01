// An in-memory stand-in for the Supabase client, for tests that count how many requests a flow makes
// and how many of them wait on each other (speed pass, 2026-12-03). It answers the PostgREST calls the
// quiz flows use (select with columns, JSON paths and embeds, the usual filters, insert, update,
// upsert, counts) from plain arrays of rows, and keeps the Data API's 1,000-row cap. With `latencyMs`
// each request waits that long, at most `slots` at a time (a Cloudflare Worker opens six connections
// at once), so a flow's time shows how many rounds it waits for. No network.

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

export type MemoryStats = {
  requests: number;
  /** Bytes of JSON sent back. */
  bytes: number;
  /** Bytes of JSON sent: written rows and function arguments. */
  sent: number;
  byTable: Record<string, number>;
  /** Each request: when it started (ms after the reset), its table and its size, in order. */
  trace: { at: number; table: string; kb: number }[];
  /** Each write in order, as "insert table" and what was written. */
  writes: { to: string; what: unknown }[];
};

export type MemoryOptions = {
  /** Each request's round trip. 0: answered at once. */
  latencyMs?: number;
  /** Extra time per kilobyte answered (a big JSON column costs more than a short one). */
  perKbMs?: number;
  /** Requests in flight at once; more wait their turn. */
  slots?: number;
  /** Rows a select returns at most when it asks for no range (the Data API's max rows). */
  maxRows?: number;
  /** Database functions by name: each answers from its arguments. */
  rpc?: Record<string, (args: Record<string, unknown>) => unknown>;
  /** Asked before each select: true, and it answers with a network's error. */
  fails?: (table: string, columns: string) => boolean;
};

/** One embed in a select ("answer_choices(*)", "quiz_runs!inner(student_id)"): how it joins. */
type Join = { table: string; many: boolean; local: string; remote: string };
/** What is kept under an account's own id, by the column that holds it. */
const OF_USER: Record<string, string> = {
  session_reminder_stops: "user_id",
  diagnostic_results: "user_id",
  lesson_progress: "user_id",
  study_plan_days: "user_id",
  cohort_members: "user_id",
  student_notes: "student_user_id",
  tutor_own_sessions: "student_user_id",
  tutor_assignments: "student_user_id",
  tutor_homework: "student_user_id",
  school_seats: "student_user_id",
  parent_student_links: "student_user_id",
};
const oneOf = (table: string, local: string): Join => ({ table, many: false, local, remote: "id" });
const EMBEDS: Record<string, Join> = {
  ...Object.fromEntries(
    Object.entries(OF_USER).map(([table, remote]) => [
      `users.${table}`,
      { table, many: true, local: "id", remote },
    ])
  ),
  "chat_messages.chat_channels": oneOf("chat_channels", "channel_id"),
  "users.student_settings": {
    table: "student_settings",
    many: false,
    local: "id",
    remote: "user_id",
  },
  "cohort_members.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "tutor_homework.users": { table: "users", many: false, local: "student_user_id", remote: "id" },
  "tutor_assignments.users": oneOf("users", "student_user_id"),
  "parent_student_links.users": oneOf("users", "parent_user_id"),
  "bookings.users": { table: "users", many: false, local: "tutor_id", remote: "id" },
  "bookings.sessions": { table: "sessions", many: false, local: "session_id", remote: "id" },
  "sessions.cohorts": { table: "cohorts", many: false, local: "cohort_id", remote: "id" },
  "class_attendance.sessions": oneOf("sessions", "session_id"),
  "sessions.users": { table: "users", many: false, local: "tutor_id", remote: "id" },
  "calendar_feed_tokens.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "chat_channels.cohorts": { table: "cohorts", many: false, local: "cohort_id", remote: "id" },
  "cohort_members.cohorts": { table: "cohorts", many: false, local: "cohort_id", remote: "id" },
  "users.study_plans": { table: "study_plans", many: false, local: "id", remote: "user_id" },
  "school_seats.school_classes": oneOf("school_classes", "class_id"),
  "school_seats.schools": oneOf("schools", "school_id"),
  "school_classes.users": oneOf("users", "teacher_user_id"),
  "school_classes.schools": oneOf("schools", "school_id"),
  "tutor_affiliate_redemptions.tutor_affiliates": oneOf("tutor_affiliates", "affiliate_id"),
  "pro_guarantees.pro_guarantee_claims": {
    table: "pro_guarantee_claims",
    many: true,
    local: "id",
    remote: "guarantee_id",
  },
  "quiz_questions.answer_choices": {
    table: "answer_choices",
    many: true,
    local: "id",
    remote: "question_id",
  },
  "quiz_run_responses.quiz_runs": {
    table: "quiz_runs",
    many: false,
    local: "run_id",
    remote: "id",
  },
  "catalog_practice_responses.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "quiz_run_responses.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "exam_sittings.exam_responses": {
    table: "exam_responses",
    many: true,
    local: "id",
    remote: "sitting_id",
  },
  "exam_responses.exam_sittings": {
    table: "exam_sittings",
    many: false,
    local: "sitting_id",
    remote: "id",
  },
  "catalog_practice_responses.catalog_practice_sessions": {
    table: "catalog_practice_sessions",
    many: false,
    local: "session_id",
    remote: "id",
  },
  "question_responses.quiz_attempts": {
    table: "quiz_attempts",
    many: false,
    local: "attempt_id",
    remote: "id",
  },
  "integrity_results.integrity_dismissals": {
    table: "integrity_dismissals",
    many: true,
    local: "student_id",
    remote: "student_id",
  },
  "quiz_questions.question_skills72": {
    table: "question_skills72",
    many: false,
    local: "id",
    remote: "question_id",
  },
  "daily_challenge_answers.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "exam_responses.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "quiz_runs.quiz_run_responses": {
    table: "quiz_run_responses",
    many: true,
    local: "id",
    remote: "run_id",
  },
  "quiz_runs.quiz_run_picks": {
    table: "quiz_run_picks",
    many: true,
    local: "id",
    remote: "run_id",
  },
  "catalog_practice_sessions.catalog_practice_responses": {
    table: "catalog_practice_responses",
    many: true,
    local: "id",
    remote: "session_id",
  },
  "question_remix_tries.question_remixes": {
    table: "question_remixes",
    many: false,
    local: "remix_id",
    remote: "id",
  },
  "student_settings.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "lesson_progress.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "study_plan_days.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "integrity_dismissals.users": {
    table: "users",
    many: false,
    local: "dismissed_by",
    remote: "id",
  },
};

/** Answers know their student: the database copies it from the quiz or exam each answer is in (migration
 *  20261223170000), so a test's rows need not say it. */
const OWNER: Record<string, string> = {
  quiz_run_responses: "quiz_runs",
  exam_responses: "exam_sittings",
  catalog_practice_responses: "catalog_practice_sessions",
  question_responses: "quiz_attempts",
};

/** An embed in a select, "alias:table!key!inner(columns)"; null for a plain column. */
function embedIn(item: string) {
  const m = item.match(/^(?:([a-z_0-9]+):)?([a-z_0-9]+)((?:![a-z_0-9]+)*)\((.*)\)$/);
  return (
    m && {
      name: m[1] ?? m[2],
      table: m[2],
      inner: m[3].split("!").includes("inner"),
      columns: m[4],
    }
  );
}
/** Columns that are unique together, as in the migrations: a second insert is refused. */
const UNIQUE: Record<string, string[]> = {
  webhook_events: ["source", "external_event_id"],
  mail_log: ["key"],
  quiz_runs: ["student_id", "run_key"],
  session_transcripts: ["zoom_meeting_uuid"],
};

/** One select item ("col", "alias:col->a->>b"): its name and value. */
function column(row: Row, item: string): [string, unknown] {
  const alias = item.indexOf(":");
  const name = alias > 0 ? item.slice(0, alias) : item.split(/->>?/).at(-1)!;
  return [name, valueAt(row, alias > 0 ? item.slice(alias + 1) : item)];
}

function splitTop(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let at = "";
  for (const c of text) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) {
      out.push(at.trim());
      at = "";
    } else at += c;
  }
  if (at.trim()) out.push(at.trim());
  return out;
}

/** A column or a JSON path ("raw->a->>b"): its value in a row. */
function valueAt(row: Row, path: string): unknown {
  const parts = path.split(/(->>|->)/);
  let value: unknown = row[parts[0]];
  for (let i = 1; i < parts.length; i += 2) {
    const key = parts[i + 1];
    if (value === null || typeof value !== "object") return null;
    value = (value as Row)[key];
    if (value === undefined) return null;
    if (parts[i] === "->>" && value !== null)
      value = typeof value === "object" ? JSON.stringify(value) : String(value);
  }
  return value === undefined ? null : value;
}

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  return (a as number | string) < (b as number | string) ? -1 : 1;
}

/** What a filter asks of a value. */
function passing(op: string, value: unknown): (v: unknown) => boolean {
  const some = (test: (v: unknown) => boolean) => (v: unknown) => v != null && test(v);
  switch (op) {
    case "eq":
      return (v) => v === value;
    case "neq":
      return (v) => v !== value;
    case "in":
      return (v) => (value as unknown[]).includes(v);
    case "contains":
      return some((v) => (value as unknown[]).every((x) => (v as unknown[]).includes(x)));
    case "gte":
      return some((v) => compare(v, value) >= 0);
    case "gt":
      return some((v) => compare(v, value) > 0);
    case "lte":
      return some((v) => compare(v, value) <= 0);
    case "lt":
      return some((v) => compare(v, value) < 0);
    case "is":
      return (v) => (v ?? null) === value;
    case "like": {
      const pattern = new RegExp(
        `^${String(value)
          .split("%")
          .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join(".*")}$`
      );
      return (v) => pattern.test(String(v ?? ""));
    }
    default:
      throw new Error(`memory supabase: no filter ${op}`);
  }
}

export function memorySupabase(tables: Tables, options: MemoryOptions = {}) {
  const stats: MemoryStats = { requests: 0, bytes: 0, sent: 0, byTable: {}, trace: [], writes: [] };
  let zero = performance.now();
  const { latencyMs = 0, perKbMs = 0, slots = Infinity, maxRows = 1000 } = options;
  let busy = 0;
  const queue: (() => void)[] = [];
  const turn = async () => {
    if (busy >= slots) await new Promise<void>((go) => queue.push(go));
    busy++;
  };
  const done = () => {
    busy--;
    queue.shift()?.();
  };
  const rows = (table: string) => (tables[table] ??= []);
  let ids = 0;
  const idOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const newId = () => idOf(++ids);

  /** The columns asked for of a row; a join may hold another. `narrow` picks and orders the joined rows
   *  of the first joins. */
  function shaped(
    table: string,
    row: Row,
    columns: string,
    narrow: (joined: string, rows: Row[]) => Row[] = (_, all) => all
  ): Row {
    const out: Row = {};
    for (const item of splitTop(columns)) {
      const embed = embedIn(item);
      if (item === "*") Object.assign(out, row);
      else if (embed) {
        const join = joinOf(table, embed.table);
        const match = narrow(
          embed.table,
          rows(join.table).filter((r) => r[join.remote] === row[join.local])
        ).map((r) => shaped(join.table, r, embed.columns));
        out[embed.name] = join.many ? match : (match[0] ?? null);
      } else {
        const [name, value] =
          item === "student_id" ? [item, ownerOf(table, row)] : column(row, item);
        out[name] = value;
      }
    }
    return out;
  }
  function joinOf(table: string, joined: string): Join {
    const join = EMBEDS[`${table}.${joined}`];
    if (!join) throw new Error(`memory supabase: no join ${table}.${joined}`);
    return join;
  }
  /** Whose row it is, from its quiz or exam where the row does not say (OWNER). */
  function ownerOf(table: string, row: Row): unknown {
    if (row.student_id !== undefined || !OWNER[table]) return row.student_id ?? null;
    const join = joinOf(table, OWNER[table]);
    return rows(join.table).find((r) => r[join.remote] === row[join.local])?.student_id;
  }

  function from(table: string) {
    /** Passes a row, read by column. */
    type Filter = (at: (column: string) => unknown) => boolean;
    const filters: { of: string; passes: Filter }[] = [];
    const orders: { column: string; ascending: boolean }[] = [];
    /** Orders and limits of a joined table (`referencedTable`). */
    const joined: Record<string, { orders: typeof orders; limit?: number }> = {};
    let columns = "*";
    let action: "select" | "insert" | "update" | "upsert" | "delete" = "select";
    let payload: unknown = null;
    let writeOptions: { onConflict?: string; ignoreDuplicates?: boolean } = {};
    let returning = false;
    let count = false;
    let head = false;
    let limit: number | null = null;
    let range: [number, number] | null = null;
    let single: "one" | "maybe" | null = null;

    /** The embed a filter's column is in ("quiz_runs.student_id"), or "" for the row itself. */
    const embedOf = (column: string) => {
      const dot = column.indexOf(".");
      const said = dot > 0 && !column.includes("->") ? column.slice(0, dot) : "";
      const name =
        splitTop(columns)
          .map(embedIn)
          .find((e) => e?.name === said)?.table ?? said;
      return EMBEDS[`${table}.${name}`] ? name : "";
    };
    const read = (row: Row, column: string): unknown => {
      const name = embedOf(column);
      if (name) {
        const join = joinOf(table, name);
        const other = rows(join.table).find((r) => r[join.remote] === row[join.local]);
        return other ? other[column.slice(column.indexOf(".") + 1)] : undefined;
      }
      return column === "student_id" ? ownerOf(table, row) : valueAt(row, column);
    };
    const cond = (column: string, op: string, value: unknown): Filter => {
      const test = passing(op, value);
      return (at) => test(at(column));
    };
    const keep = (column: string, passes: Filter) => {
      filters.push({ of: embedOf(column), passes });
      return chain;
    };

    /** The embeds asked for without `!inner`: a filter on one of them picks its rows, not the parent. */
    const outer = () =>
      new Set(
        splitTop(columns).flatMap((item) => {
          const embed = embedIn(item);
          return embed && !embed.inner ? [embed.table] : [];
        })
      );
    const sorted = (list: Row[], by: typeof orders, at: (row: Row, column: string) => unknown) =>
      [...by]
        .reverse()
        .reduce(
          (all, o) =>
            [...all].sort(
              (a, b) => compare(at(a, o.column), at(b, o.column)) * (o.ascending ? 1 : -1)
            ),
          list
        );
    const shape = (row: Row) =>
      shaped(table, row, columns, (name, list) => {
        const own = outer().has(name) ? filters.filter((f) => f.of === name) : [];
        const kept = list.filter((r) =>
          own.every((f) => f.passes((c) => valueAt(r, c.slice(name.length + 1))))
        );
        const ask = joined[name];
        return sorted(kept, ask?.orders ?? [], valueAt).slice(0, ask?.limit ?? maxRows);
      });

    const inner = (row: Row) =>
      splitTop(columns).every((item) => {
        const embed = embedIn(item);
        if (!embed?.inner) return true;
        const join = joinOf(table, embed.table);
        return rows(join.table).some((r) => r[join.remote] === row[join.local]);
      });

    function run(): {
      data: unknown;
      error: { message: string; code?: string } | null;
      count?: number | null;
    } {
      const all = rows(table);
      if (action === "insert" || action === "upsert") {
        const list = (Array.isArray(payload) ? payload : [payload]) as Row[];
        const keys =
          writeOptions.onConflict?.split(",").map((k) => k.trim()) ??
          (action === "insert" ? UNIQUE[table] : undefined);
        const written: Row[] = [];
        for (const input of list) {
          const existing = keys
            ? // as in Postgres, a missing value is never the same as another
              all.find((r) => keys.every((k) => input[k] != null && r[k] === input[k]))
            : action === "insert" && input.id
              ? all.find((r) => r.id === input.id)
              : undefined;
          if (existing) {
            if (action === "insert")
              return { data: null, error: { message: "duplicate key", code: "23505" } };
            if (writeOptions.ignoreDuplicates) continue;
            Object.assign(existing, input);
            written.push(existing);
            continue;
          }
          const row: Row = {
            id: newId(),
            started_at: new Date().toISOString(),
            answered_at: new Date().toISOString(),
            completed_at: null,
            result: null,
            ...input,
          };
          all.push(row);
          written.push(row);
        }
        if (!returning) return { data: null, error: null };
        const data = written.map(shape);
        return { data: single ? (data[0] ?? null) : data, error: null };
      }
      const aside = outer();
      const own = filters.filter((f) => !aside.has(f.of));
      let found = all.filter((r) => own.every((f) => f.passes((c) => read(r, c))) && inner(r));
      if (action === "update") {
        for (const r of found) Object.assign(r, payload);
        return { data: returning ? found.map(shape) : null, error: null };
      }
      if (action === "delete") {
        tables[table] = all.filter((r) => !found.includes(r));
        return { data: null, error: null };
      }
      found = sorted(found, orders, read);
      const total = found.length;
      if (range) found = found.slice(range[0], range[1] + 1);
      if (limit !== null) found = found.slice(0, limit);
      found = found.slice(0, maxRows);
      if (head) return { data: null, error: null, count: count ? total : null };
      const data = found.map(shape);
      if (single === "one")
        return data.length === 1
          ? { data: data[0], error: null }
          : { data: null, error: { message: "not one row" } };
      if (single === "maybe")
        return data.length > 1
          ? { data: null, error: { message: "more than one row" } }
          : { data: data[0] ?? null, error: null };
      return { data, error: null, ...(count ? { count: total } : {}) };
    }

    const chain = {
      select(asked = "*", opts: { count?: string; head?: boolean } = {}) {
        // spaces mean nothing in a select, as in the real client
        const cols = asked.replace(/\s/g, "");
        if (action === "select") {
          columns = cols;
          count = !!opts.count;
          head = !!opts.head;
        } else {
          returning = true;
          columns = cols;
        }
        return chain;
      },
      insert(value: unknown) {
        action = "insert";
        payload = value;
        return chain;
      },
      upsert(value: unknown, opts: { onConflict?: string; ignoreDuplicates?: boolean } = {}) {
        action = "upsert";
        payload = value;
        writeOptions = opts;
        return chain;
      },
      update(value: unknown) {
        action = "update";
        payload = value;
        return chain;
      },
      delete() {
        action = "delete";
        return chain;
      },
      eq: (c: string, v: unknown) => keep(c, cond(c, "eq", v)),
      neq: (c: string, v: unknown) => keep(c, cond(c, "neq", v)),
      in: (c: string, v: unknown[]) => keep(c, cond(c, "in", v)),
      gte: (c: string, v: unknown) => keep(c, cond(c, "gte", v)),
      gt: (c: string, v: unknown) => keep(c, cond(c, "gt", v)),
      lte: (c: string, v: unknown) => keep(c, cond(c, "lte", v)),
      lt: (c: string, v: unknown) => keep(c, cond(c, "lt", v)),
      is: (c: string, v: unknown) => keep(c, cond(c, "is", v)),
      like: (c: string, v: unknown) => keep(c, cond(c, "like", v)),
      contains: (c: string, v: unknown[]) => keep(c, cond(c, "contains", v)),
      filter: (c: string, op: string, v: unknown) => keep(c, cond(c, op, v)),
      not: (c: string, op: string, v: unknown) => keep(c, (at) => !cond(c, op, v)(at)),
      /** "a.eq.x,and(b.eq.y,c.eq.z)": any of them. */
      or(text: string) {
        const one = (part: string): Filter => {
          if (part.startsWith("and(")) {
            const all = splitTop(part.slice(4, -1)).map(one);
            return (at) => all.every((passes) => passes(at));
          }
          const dot = part.indexOf(".");
          const rest = part.slice(dot + 1);
          const op = rest.slice(0, rest.indexOf("."));
          const said = rest.slice(op.length + 1);
          const words: Record<string, unknown> = { null: null, true: true, false: false };
          return cond(part.slice(0, dot), op, said in words ? words[said] : said);
        };
        const any = splitTop(text).map(one);
        filters.push({ of: "", passes: (at) => any.some((passes) => passes(at)) });
        return chain;
      },
      order(column: string, opts: { ascending?: boolean; referencedTable?: string } = {}) {
        const list = opts.referencedTable
          ? (joined[opts.referencedTable] ??= { orders: [] }).orders
          : orders;
        list.push({ column, ascending: opts.ascending !== false });
        return chain;
      },
      limit(n: number, opts: { referencedTable?: string } = {}) {
        if (opts.referencedTable) (joined[opts.referencedTable] ??= { orders: [] }).limit = n;
        else limit = n;
        return chain;
      },
      /** A type only, as in the client. */
      returns: () => chain,
      range(a: number, b: number) {
        range = [a, b];
        return chain;
      },
      /** Only for the types. */
      overrideTypes: () => chain,
      abortSignal: () => chain,
      single() {
        single = "one";
        return chain;
      },
      maybeSingle() {
        single = "maybe";
        return chain;
      },
      then<A, B>(ok?: (value: unknown) => A, bad?: (error: unknown) => B) {
        const work = async () => {
          await turn();
          try {
            stats.requests++;
            stats.byTable[table] = (stats.byTable[table] ?? 0) + 1;
            const down = action === "select" && options.fails?.(table, columns);
            if (action !== "select") stats.writes.push({ to: `${action} ${table}`, what: payload });
            const result = down
              ? { data: null, error: { message: "TypeError: fetch failed" }, count: null }
              : run();
            if (payload !== null) stats.sent += JSON.stringify(payload).length;
            const size = JSON.stringify(result.data ?? null).length;
            stats.bytes += size;
            stats.trace.push({
              at: Math.round(performance.now() - zero),
              table,
              kb: Math.round(size / 1024),
            });
            const wait = latencyMs + (perKbMs * size) / 1024;
            if (wait > 0) await new Promise((go) => setTimeout(go, wait));
            return result;
          } finally {
            done();
          }
        };
        return work().then(ok, bad);
      },
    };
    return chain;
  }

  /** public.questions_as_asked: here a question never changed since it was asked. */
  const asAsked = (args: Record<string, unknown>) =>
    (args.p_ids as string[]).flatMap((id, i) => {
      const question = (tables.quiz_questions ?? []).find((q) => q.id === id);
      const choices = (tables.answer_choices ?? []).filter((c) => c.question_id === id);
      return question ? [{ n: i + 1, question: { answer_choices: choices, ...question } }] : [];
    });

  /** public.run_with_question */
  const withQuestion = (args: Record<string, unknown>) => {
    const run = (tables.quiz_runs ?? []).find(
      (r) => r.id === args.p_run && r.student_id === args.p_student
    );
    const [found] = asAsked({ p_ids: [args.p_question] });
    const answers = (tables.quiz_run_responses ?? [])
      .filter((a) => a.run_id === args.p_run)
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
    return run ? structuredClone({ ...run, question: found?.question ?? null, answers }) : null;
  };
  const runReads: Record<string, (args: Record<string, unknown>) => unknown> = {
    questions_as_asked: asAsked,
    run_with_question: withQuestion,
  };

  async function rpc(
    name: string,
    args: Record<string, unknown> = {}
  ): Promise<{ data: unknown; error: { message: string; code?: string } | null }> {
    // sent when it is awaited, as a table's read is: not before one asked for in the same moment
    await Promise.resolve();
    await turn();
    try {
      stats.requests++;
      stats.byTable[`rpc:${name}`] = (stats.byTable[`rpc:${name}`] ?? 0) + 1;
      const handler = options.rpc?.[name] ?? runReads[name];
      let result: { data: unknown; error: { message: string; code?: string } | null };
      try {
        result = handler
          ? { data: handler(args) ?? null, error: null }
          : {
              data: null,
              // as PostgREST answers for a function that is not in the database
              error: {
                code: "PGRST202",
                message: `Could not find the function public.${name} in the schema cache`,
              },
            };
      } catch (error) {
        result = { data: null, error: { message: String(error) } };
      }
      stats.bytes += JSON.stringify(result.data).length;
      stats.sent += JSON.stringify(args).length;
      if (latencyMs > 0) await new Promise((go) => setTimeout(go, latencyMs));
      return result;
    } finally {
      done();
    }
  }

  return {
    client: { from, rpc },
    stats,
    tables,
    /** The id the next new row would be given; asking does not use it up. */
    nextId: () => idOf(ids + 1),
    reset() {
      stats.requests = 0;
      stats.bytes = 0;
      stats.sent = 0;
      stats.byTable = {};
      stats.trace = [];
      stats.writes = [];
      zero = performance.now();
    },
  };
}
