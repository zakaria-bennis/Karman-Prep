/** Tests only: webhook_events in memory, with its unique (source, external_event_id) index and
 *  conditional updates. Mock "@/lib/supabase/server" with `eventsMock`. */
type Row = Record<string, unknown>;
export const events = { rows: [] as Row[], failMarkSent: false, down: false };

function table() {
  const where: ((r: Row) => boolean)[] = [];
  let patch: Row | null = null;
  let remove = false;
  let wantRows = false;
  const hits = () => events.rows.filter((r) => where.every((w) => w(r)));
  const apply = () => {
    if (patch?.processed === true && events.failMarkSent)
      return { data: null, error: { message: "Synthetic fault" } };
    const hit = hits();
    if (patch) for (const r of hit) Object.assign(r, patch);
    if (remove) events.rows = events.rows.filter((r) => !hit.includes(r));
    return { data: wantRows ? hit.map((r) => ({ ...r })) : null, error: null };
  };
  const q = {
    insert: async (row: Row) => {
      if (events.down) return { error: { code: "08006", message: "connection lost" } };
      if (
        events.rows.some(
          (r) => r.source === row.source && r.external_event_id === row.external_event_id
        )
      )
        return { error: { code: "23505", message: "duplicate key" } };
      events.rows.push({
        id: `row${events.rows.length}`,
        processed_at: null,
        received_at: new Date().toISOString(),
        ...row,
      });
      return { error: null };
    },
    update: (p: Row) => ((patch = p), q),
    delete: () => ((remove = true), q),
    eq: (c: string, v: unknown) => (where.push((r) => r[c] === v), q),
    in: (c: string, vs: unknown[]) => (where.push((r) => vs.includes(r[c])), q),
    gte: (c: string, v: string) => (where.push((r) => String(r[c]) >= v), q),
    or: (expr: string) => {
      const stale = expr.split("processed_at.lt.")[1];
      where.push((r) => r.processed_at == null || String(r.processed_at) < stale);
      return q;
    },
    limit: () => q,
    select: () => ((wantRows = true), q),
    maybeSingle: async () => ({ data: hits()[0] ?? null, error: null }),
    then: (done: (v: unknown) => unknown) => done(apply()),
  };
  return q;
}

export const eventsMock = { createAdminClient: () => ({ from: table }) };
