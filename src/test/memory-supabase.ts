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
};

/** One embed in a select ("answer_choices(*)", "quiz_runs!inner(student_id)"): how it joins. */
const EMBEDS: Record<string, { table: string; many: boolean; local: string; remote: string }> = {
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

export function memorySupabase(tables: Tables, options: MemoryOptions = {}) {
  const stats: MemoryStats = { requests: 0, bytes: 0, sent: 0, byTable: {}, trace: [] };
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
  const newId = () => {
    ids++;
    return `00000000-0000-4000-8000-${String(ids).padStart(12, "0")}`;
  };

  /** The columns asked for of a joined row; a join may hold another. */
  function picked(table: string, row: Row, columns: string): Row {
    if (columns.trim() === "*") return { ...row };
    return Object.fromEntries(
      splitTop(columns).map((item) => {
        const embed = item.match(/^([a-z_0-9]+)(!inner)?\((.*)\)$/);
        if (!embed) return column(row, item);
        const join = EMBEDS[`${table}.${embed[1]}`]!;
        const match = rows(join.table)
          .filter((r) => r[join.remote] === row[join.local])
          .map((r) => picked(join.table, r, embed[3]));
        return [embed[1], join.many ? match : (match[0] ?? null)];
      })
    );
  }

  function from(table: string) {
    type Filter = (row: Row) => boolean;
    const filters: Filter[] = [];
    const orders: { column: string; ascending: boolean }[] = [];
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

    const embedOf = (name: string) => EMBEDS[`${table}.${name.split("!")[0]}`];
    /** "quiz_runs.student_id" filters on an embed; anything else on the row itself. */
    const read = (row: Row, column: string) => {
      const dot = column.indexOf(".");
      if (dot > 0 && !column.includes("->") && embedOf(column.slice(0, dot))) {
        const embed = embedOf(column.slice(0, dot))!;
        const other = rows(embed.table).find((r) => r[embed.remote] === row[embed.local]);
        return other ? other[column.slice(dot + 1)] : undefined;
      }
      if (column === "student_id" && row.student_id === undefined && OWNER[table]) {
        const embed = embedOf(OWNER[table])!;
        return rows(embed.table).find((r) => r[embed.remote] === row[embed.local])?.student_id;
      }
      return valueAt(row, column);
    };
    const cond = (column: string, op: string, value: unknown): Filter => {
      switch (op) {
        case "eq":
          return (r) => read(r, column) === value;
        case "neq":
          return (r) => read(r, column) !== value;
        case "in":
          return (r) => (value as unknown[]).includes(read(r, column));
        case "gte":
          return (r) => compare(read(r, column), value) >= 0 && read(r, column) != null;
        case "gt":
          return (r) => compare(read(r, column), value) > 0 && read(r, column) != null;
        case "lte":
          return (r) => compare(read(r, column), value) <= 0 && read(r, column) != null;
        case "lt":
          return (r) => compare(read(r, column), value) < 0 && read(r, column) != null;
        case "is":
          return (r) => (read(r, column) ?? null) === value;
        case "like": {
          const pattern = new RegExp(
            `^${String(value)
              .split("%")
              .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
              .join(".*")}$`
          );
          return (r) => pattern.test(String(read(r, column) ?? ""));
        }
        default:
          throw new Error(`memory supabase: no filter ${op}`);
      }
    };

    function shape(row: Row): Row {
      const out: Row = {};
      for (const item of splitTop(columns)) {
        if (item === "*") {
          Object.assign(out, row);
          continue;
        }
        const embed = item.match(/^([a-z_0-9]+)(!inner)?\((.*)\)$/);
        if (embed) {
          const join = embedOf(embed[1])!;
          const match = rows(join.table).filter((r) => r[join.remote] === row[join.local]);
          const pick = (r: Row) => picked(join.table, r, embed[3]);
          out[embed[1]] = join.many ? match.map(pick) : match[0] ? pick(match[0]) : null;
          continue;
        }
        const [name, value] = item === "student_id" ? [item, read(row, item)] : column(row, item);
        out[name] = value;
      }
      return out;
    }

    function inner(row: Row) {
      for (const item of splitTop(columns)) {
        const embed = item.match(/^([a-z_0-9]+)!inner\(/);
        if (!embed) continue;
        const join = embedOf(embed[1])!;
        if (!rows(join.table).some((r) => r[join.remote] === row[join.local])) return false;
      }
      return true;
    }

    function run(): { data: unknown; error: { message: string } | null; count?: number | null } {
      const all = rows(table);
      if (action === "insert" || action === "upsert") {
        const list = (Array.isArray(payload) ? payload : [payload]) as Row[];
        const keys = writeOptions.onConflict?.split(",").map((k) => k.trim());
        const written: Row[] = [];
        for (const input of list) {
          const existing = keys
            ? all.find((r) => keys.every((k) => r[k] === input[k]))
            : action === "insert" && input.id
              ? all.find((r) => r.id === input.id)
              : undefined;
          if (existing) {
            if (action === "insert") return { data: null, error: { message: "duplicate key" } };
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
      let found = all.filter((r) => filters.every((f) => f(r)) && inner(r));
      if (action === "update") {
        for (const r of found) Object.assign(r, payload);
        return { data: returning ? found.map(shape) : null, error: null };
      }
      if (action === "delete") {
        tables[table] = all.filter((r) => !found.includes(r));
        return { data: null, error: null };
      }
      for (const o of [...orders].reverse())
        found = [...found].sort(
          (a, b) => compare(read(a, o.column), read(b, o.column)) * (o.ascending ? 1 : -1)
        );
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
      select(cols = "*", opts: { count?: string; head?: boolean } = {}) {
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
      eq: (c: string, v: unknown) => (filters.push(cond(c, "eq", v)), chain),
      neq: (c: string, v: unknown) => (filters.push(cond(c, "neq", v)), chain),
      in: (c: string, v: unknown[]) => (filters.push(cond(c, "in", v)), chain),
      gte: (c: string, v: unknown) => (filters.push(cond(c, "gte", v)), chain),
      gt: (c: string, v: unknown) => (filters.push(cond(c, "gt", v)), chain),
      lte: (c: string, v: unknown) => (filters.push(cond(c, "lte", v)), chain),
      lt: (c: string, v: unknown) => (filters.push(cond(c, "lt", v)), chain),
      is: (c: string, v: unknown) => (filters.push(cond(c, "is", v)), chain),
      like: (c: string, v: unknown) => (filters.push(cond(c, "like", v)), chain),
      filter: (c: string, op: string, v: unknown) => (filters.push(cond(c, op, v)), chain),
      not(c: string, op: string, v: unknown) {
        const f = cond(c, op, v);
        filters.push((r) => !f(r));
        return chain;
      },
      /** "a.eq.x,b.eq.y": any of them. */
      or(text: string) {
        const any = splitTop(text).map((part) => {
          const dot = part.indexOf(".");
          const rest = part.slice(dot + 1);
          const op = rest.slice(0, rest.indexOf("."));
          return cond(part.slice(0, dot), op, rest.slice(op.length + 1));
        });
        filters.push((r) => any.some((f) => f(r)));
        return chain;
      },
      order(column: string, opts: { ascending?: boolean } = {}) {
        orders.push({ column, ascending: opts.ascending !== false });
        return chain;
      },
      limit(n: number) {
        limit = n;
        return chain;
      },
      range(a: number, b: number) {
        range = [a, b];
        return chain;
      },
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
            const result = run();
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

  async function rpc(
    name: string,
    args: Record<string, unknown> = {}
  ): Promise<{ data: unknown; error: { message: string; code?: string } | null }> {
    await turn();
    try {
      stats.requests++;
      stats.byTable[`rpc:${name}`] = (stats.byTable[`rpc:${name}`] ?? 0) + 1;
      const handler = options.rpc?.[name];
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
    reset() {
      stats.requests = 0;
      stats.bytes = 0;
      stats.sent = 0;
      stats.byTable = {};
      stats.trace = [];
      zero = performance.now();
    },
  };
}
