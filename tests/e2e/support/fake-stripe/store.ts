// The made-up Stripe's memory: every object by id, form bodies read the way Stripe reads them, `expand`,
// and signed messages to the site's webhook, which a test can hold back, repeat or send out of order.
import { createHmac, randomBytes } from "node:crypto";

export type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const objects = new Map<string, Obj>();
export const events: { event: Obj; deliveries: number[] }[] = [];
export const now = () => Math.floor(Date.now() / 1000);

let count = 0;
/** Ids in Stripe's shape, longer than the shortest the site accepts. */
export const newId = (prefix: string) =>
  `${prefix}_${prefix === "cs" ? "test_" : ""}${(++count).toString(36).padStart(4, "0")}${randomBytes(10).toString("hex")}`;

export function put<T extends Obj>(o: T): T {
  objects.set(o.id, o);
  return o;
}
export const get = (id: unknown): Obj | undefined =>
  typeof id === "string" ? objects.get(id) : undefined;
/** Newest first, as Stripe lists. */
export const all = (type: string, keep: (o: Obj) => boolean = () => true): Obj[] =>
  [...objects.values()].filter((o) => o.object === type && keep(o)).reverse();

/** "a[b][0][c]=1" to { a: { b: [{ c: "1" }] } }. */
export function readForm(text: string): Obj {
  const out: Obj = {};
  for (const [key, value] of new URLSearchParams(text)) {
    const path = key.replace(/\]/g, "").split("[");
    let at: Obj = out;
    path.forEach((p, i) => {
      const k = p === "" ? String(Object.keys(at).length) : p;
      if (i === path.length - 1) at[k] = value;
      else at = at[k] ??= {};
    });
  }
  const lists = (v: unknown): unknown => {
    if (!v || typeof v !== "object") return v;
    const o = v as Obj;
    const keys = Object.keys(o);
    if (keys.length && keys.every((k, i) => k === String(i))) return keys.map((k) => lists(o[k]));
    for (const k of keys) o[k] = lists(o[k]);
    return o;
  };
  return lists(out) as Obj;
}

/** A copy of an object with the asked-for ids replaced by what they name. */
export function shown(o: Obj, expand: string[] = []): Obj {
  const copy = structuredClone(o);
  if (copy.object === "checkout.session" && !expand.some((e) => e.startsWith("line_items")))
    delete copy.line_items;
  for (const path of expand) {
    const [head, ...rest] = path.split(".");
    const next = rest.length ? [rest.join(".")] : [];
    const held = copy[head!];
    if (typeof held === "string") {
      const found = get(held);
      if (found) copy[head!] = shown(found, next);
    } else if (held && typeof held === "object" && !Array.isArray(held) && rest.length)
      copy[head!] = shown(held, next);
  }
  return copy;
}
export const listed = (rows: Obj[], q: Obj) => {
  const limit = Number(q.limit ?? 10);
  const inner = (q.expand ?? [])
    .filter((e: string) => e.startsWith("data."))
    .map((e: string) => e.slice(5));
  return {
    object: "list",
    has_more: rows.length > limit,
    url: "/v1",
    data: rows.slice(0, limit).map((r) => shown(r, inner)),
  };
};

// ---------- messages to the site ----------
const HOOK = process.env.FAKE_STRIPE_HOOK ?? "http://localhost:3000/api/stripe/webhook";
const SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_local_made_up";
export const post = { held: false, queue: [] as Obj[], busy: 0 };

export async function deliver(event: Obj, secret = SECRET): Promise<number> {
  const body = JSON.stringify(event);
  const t = now();
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  post.busy += 1;
  try {
    const res = await fetch(HOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${v1}` },
      body,
    });
    events.find((e) => e.event.id === event.id)?.deliveries.push(res.status);
    return res.status;
  } catch {
    events.find((e) => e.event.id === event.id)?.deliveries.push(0);
    return 0;
  } finally {
    post.busy -= 1;
  }
}
/** Tries again, as Stripe does, but within seconds. */
async function deliverAndRetry(event: Obj) {
  for (let i = 0; i < 4; i++) {
    if ((await deliver(event)) === 200) return;
    await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
}
export function tell(type: string, object: Obj, previous?: Obj): Obj {
  const event = {
    id: newId("evt"),
    object: "event",
    api_version: "2026-03-25.dahlia",
    created: now(),
    livemode: false,
    type,
    data: { object: shown(object), ...(previous ? { previous_attributes: previous } : {}) },
  };
  events.push({ event, deliveries: [] });
  if (post.held) post.queue.push(event);
  else void deliverAndRetry(event);
  return event;
}
