// A made-up Stripe for tests on this computer: the calls Karman's code makes, a page for a checkout that
// lives on Stripe's side, and /_test/* for what only time, a bank or a person at Stripe can do. Nothing
// here reaches Stripe, and no real key is ever used.
//   npx tsx tests/e2e/support/fake-stripe/server.ts
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as money from "./money";
import {
  all,
  deliver,
  events,
  get,
  listed,
  newId,
  now,
  objects,
  post as mailbox,
  put,
  readForm,
  shown,
  tell,
  type Obj,
} from "./store";

const PORT = Number(process.env.FAKE_STRIPE_PORT ?? 4242);
const HERE = process.env.FAKE_STRIPE_URL ?? `http://localhost:${PORT}`;
const dir = dirname(fileURLToPath(import.meta.url));

class Refused extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "parameter_invalid"
  ) {
    super(message);
  }
}
const need = (id: unknown, kind?: string): Obj => {
  const o = get(id);
  if (!o || (kind && o.object !== kind))
    throw new Refused(`No such ${kind ?? "object"}: '${String(id)}'`, 404, "resource_missing");
  return o;
};
const seconds = (v: unknown) => (v === "" || v === undefined ? null : Number(v));
const yes = (v: unknown) => v === "true" || v === true;
/** Metadata as Stripe writes it: an empty value takes the key away. */
const meta = (old: Obj, set: Obj | undefined) =>
  Object.fromEntries(Object.entries({ ...old, ...(set ?? {}) }).filter(([, v]) => v !== ""));

/** Stripe answers a repeated request with the first answer. */
const answered = new Map<string, Obj>();
let failNext = 0;
let slow = 0;

function newCheckout(b: Obj): Obj {
  const price = need(b.line_items?.[0]?.price, "price");
  const id = newId("cs");
  const embedded = b.ui_mode === "elements";
  return put({
    id,
    object: "checkout.session",
    created: now(),
    expires_at: Number(b.expires_at ?? now() + 86_400),
    customer: b.customer ?? null,
    customer_email: b.customer_email ?? null,
    customer_details: null,
    livemode: false,
    metadata: b.metadata ?? {},
    mode: b.mode,
    status: "open",
    payment_status: "unpaid",
    amount_subtotal: price.unit_amount,
    amount_total: b.subscription_data?.trial_period_days ? 0 : price.unit_amount,
    currency: "usd",
    client_secret: embedded ? `${id}_secret_made_up` : null,
    payment_intent: null,
    subscription: null,
    return_url: b.return_url ?? null,
    success_url: b.success_url ?? null,
    cancel_url: b.cancel_url ?? null,
    url: embedded ? null : `${HERE}/pay/${id}`,
    custom_text: b.custom_text ?? null,
    allow_promotion_codes: yes(b.allow_promotion_codes),
    payment_method_types: b.payment_method_types ?? ["card"],
    discount: 0,
    line_items: { object: "list", data: [{ id: newId("li"), price: shown(price), quantity: 1 }] },
    made_with: b,
  });
}

function updateSubscription(sub: Obj, b: Obj) {
  if (sub.status === "canceled")
    throw new Refused("A canceled subscription can only update its cancellation_details.");
  if (sub.schedule && ("cancel_at" in b || "cancel_at_period_end" in b)) {
    // Stripe's API refuses these while a schedule manages the plan
    if (get(sub.schedule)?.status !== "released")
      throw new Refused("The subscription is managed by the subscription schedule.");
  }
  if (b.trial_end === "now") return money.endFreeDays(sub, b.metadata ?? {});
  const set: Obj = {};
  if (b.metadata) set.metadata = meta(sub.metadata, b.metadata);
  if ("cancel_at_period_end" in b) {
    set.cancel_at_period_end = yes(b.cancel_at_period_end);
    set.cancel_at = set.cancel_at_period_end ? sub.items.data[0].current_period_end : null;
    set.canceled_at = set.cancel_at_period_end ? now() : null;
  }
  if ("cancel_at" in b) {
    set.cancel_at = seconds(b.cancel_at);
    set.cancel_at_period_end = false;
    set.canceled_at = set.cancel_at ? now() : null;
  }
  if (b.cancellation_details)
    set.cancellation_details = { ...sub.cancellation_details, ...b.cancellation_details };
  if (b.default_payment_method) set.default_payment_method = b.default_payment_method;
  if ("pause_collection" in b) set.pause_collection = b.pause_collection || null;
  if (b.items) {
    const items = structuredClone(sub.items);
    items.data[0].price = shown(need(b.items[0].price, "price"));
    set.items = items;
  }
  money.change(sub, set);
}

type Call = { m: string; p: string[]; b: Obj };

/** One API call: "/v1/a/b/c" as its parts. */
function api({ m, p, b }: Call): Obj {
  const [kind, id, act] = p;
  const write = m === "POST";
  const e = Array.isArray(b.expand) ? b.expand : [];
  switch (kind) {
    case "prices":
      return listed(
        all("price", (x) => !b.lookup_keys || b.lookup_keys.includes(x.lookup_key)),
        b
      );
    case "account":
      return {
        id: "acct_made_up",
        object: "account",
        capabilities: { us_bank_account_ach_payments: "active" },
      };
    case "payment_method_configurations":
      return listed(
        [
          {
            id: "pmc_1",
            object: "payment_method_configuration",
            is_default: true,
            active: true,
            klarna: { available: true },
            cashapp: { available: true },
          },
        ],
        b
      );
    case "customers": {
      if (id === "search") {
        const wanted = /metadata\['userId'\]:'([^']+)'/.exec(b.query ?? "")?.[1];
        const email = /^email:'(.+)'$/.exec(b.query ?? "")?.[1]?.replace(/\\(.)/g, "$1");
        return listed(
          all("customer", (c) => (email ? c.email === email : c.metadata?.userId === wanted)),
          b
        );
      }
      if (!id)
        return put({
          id: newId("cus"),
          object: "customer",
          created: now(),
          email: b.email ?? null,
          name: b.name ?? null,
          phone: b.phone ?? null,
          metadata: b.metadata ?? {},
          invoice_settings: { default_payment_method: null },
        });
      const c = need(id, "customer");
      if (write) {
        for (const k of ["email", "name", "phone"]) if (k in b) c[k] = b[k];
        if (b.metadata) c.metadata = meta(c.metadata, b.metadata);
        if (b.invoice_settings) Object.assign(c.invoice_settings, b.invoice_settings);
      }
      return shown(c, e);
    }
    case "checkout": {
      const [, , sid, sact] = p;
      if (!sid)
        return write
          ? shown(newCheckout(b), e)
          : listed(
              all(
                "checkout.session",
                (s) =>
                  (!b.customer || s.customer === b.customer) &&
                  (!b.status || s.status === b.status) &&
                  (!b.payment_intent || s.payment_intent === b.payment_intent) &&
                  (!b.subscription || s.subscription === b.subscription)
              ),
              b
            );
      const s = need(sid, "checkout.session");
      if (s.status === "open" && s.expires_at < now()) s.status = "expired";
      if (sact === "expire") {
        if (s.status !== "open")
          throw new Refused("Only Checkout Sessions with a status of open can be expired.");
        s.status = "expired";
        tell("checkout.session.expired", s);
      } else if (write) s.metadata = meta(s.metadata, b.metadata);
      return shown(s, e);
    }
    case "subscriptions": {
      if (!id)
        return listed(
          all(
            "subscription",
            (s) =>
              (!b.customer || s.customer === b.customer) &&
              (b.status === "all" || (b.status ? s.status === b.status : s.status !== "canceled"))
          ),
          b
        );
      const s = need(id, "subscription");
      if (m === "DELETE") {
        if (s.status === "canceled")
          throw new Refused(`No such subscription: '${id}'`, 404, "resource_missing");
        if (b.cancellation_details) Object.assign(s.cancellation_details, b.cancellation_details);
        money.endPlan(s);
      } else if (write) updateSubscription(s, b);
      return shown(s, e);
    }
    case "subscription_schedules": {
      if (!id && !write)
        return listed(
          all("subscription_schedule", (s) => s.customer === b.customer),
          b
        );
      if (!id) {
        const from = b.from_subscription ? need(b.from_subscription, "subscription") : null;
        const made = put({
          id: newId("sub_sched"),
          object: "subscription_schedule",
          created: now(),
          customer: from?.customer ?? b.customer,
          status: from ? "active" : "not_started",
          subscription: from?.id ?? null,
          released_subscription: null,
          from_subscription: from?.id ?? null,
          default_settings: b.default_settings ?? {},
          metadata: b.metadata ?? {},
          end_behavior: b.end_behavior ?? "release",
          start_date: b.start_date ?? now(),
          runs: 0,
          phases: from
            ? [
                {
                  start_date: from.items.data[0].current_period_start,
                  end_date: from.items.data[0].current_period_end,
                  items: [{ price: from.items.data[0].price.id, quantity: 1 }],
                },
              ]
            : b.phases,
        });
        if (from) from.schedule = made.id;
        // Stripe takes the first payment of a schedule that starts now at once
        else if (made.start_date === "now") money.runSchedule(made);
        return shown(made, e);
      }
      const s = need(id, "subscription_schedule");
      if (act === "release") {
        const sub = get(s.subscription);
        Object.assign(s, {
          status: "released",
          released_subscription: s.subscription,
          subscription: null,
        });
        if (sub) sub.schedule = null;
      } else if (act === "cancel") {
        const sub = get(s.subscription);
        s.status = "canceled";
        if (sub) money.endPlan(sub);
      } else if (write) {
        if (b.phases) s.phases = b.phases;
        if (b.end_behavior) s.end_behavior = b.end_behavior;
        if (b.default_settings) Object.assign(s.default_settings, b.default_settings);
        if (b.metadata) s.metadata = meta(s.metadata, b.metadata);
      }
      return shown(s, e);
    }
    case "invoices": {
      if (id === "create_preview")
        return {
          object: "invoice",
          amount_due: money.nextDue({
            ...need(b.subscription, "subscription"),
            ...b.subscription_details,
          }),
        };
      if (!id)
        return listed(
          all(
            "invoice",
            (i) =>
              (!b.subscription || i.subscription === b.subscription) &&
              (!b.customer || i.customer === b.customer) &&
              (!b.status || i.status === b.status)
          ),
          b
        );
      const i = need(id, "invoice");
      if (act === "void") i.status = "void";
      if (act === "pay") {
        if (i.status === "paid") throw new Refused("Invoice is already paid");
        const sub = get(i.subscription);
        const pm = need(b.payment_method ?? sub?.default_payment_method, "payment_method");
        i.attempt_count += 1;
        if (!money.settleInvoice(i, pm)) {
          tell("invoice.payment_failed", i);
          throw new Refused("Your card was declined.", 402, "card_declined");
        }
        tell("invoice.paid", i);
        if (sub && sub.status !== "canceled") money.change(sub, { status: "active" });
      }
      return shown(i, e);
    }
    case "invoice_payments":
      return listed(
        all("invoice_payment", (x) => x.payment.payment_intent === b.payment?.payment_intent),
        b
      );
    case "payment_intents": {
      if (id === "search") return listed([], b);
      if (!id) {
        const pi: Obj = put({
          id: newId("pi"),
          object: "payment_intent",
          amount: Number(b.amount),
          amount_received: 0,
          created: now(),
          currency: "usd",
          customer: b.customer ?? null,
          description: b.description ?? null,
          livemode: false,
          metadata: b.metadata ?? {},
          payment_method: null,
          latest_charge: null,
          status: "requires_payment_method",
        });
        pi.client_secret = `${pi.id}_secret_made_up`;
        return shown(pi, e);
      }
      const pi = need(id, "payment_intent");
      if (write) {
        if (b.amount) pi.amount = Number(b.amount);
        if (b.metadata) pi.metadata = meta(pi.metadata, b.metadata);
      }
      return shown(pi, e);
    }
    case "setup_intents": {
      if (!id) {
        const si: Obj = put({
          id: newId("seti"),
          object: "setup_intent",
          customer: b.customer,
          metadata: b.metadata ?? {},
          payment_method: null,
          status: "requires_payment_method",
        });
        si.client_secret = `${si.id}_secret_made_up`;
        return si;
      }
      return shown(need(id, "setup_intent"), e);
    }
    case "payment_methods":
      return id
        ? shown(need(id, "payment_method"), e)
        : listed(
            all(
              "payment_method",
              (x) => x.customer === b.customer && x.type === (b.type ?? x.type)
            ),
            b
          );
    case "charges":
      return id
        ? shown(need(id, "charge"), e)
        : listed(
            all("charge", (c) => !b.customer || c.customer === b.customer),
            b
          );
    case "refunds": {
      if (write) {
        const ch = b.charge
          ? need(b.charge, "charge")
          : need(need(b.payment_intent).latest_charge, "charge");
        if (ch.refunded)
          throw new Refused("Charge has already been refunded.", 400, "charge_already_refunded");
        return money.refund(ch, b.amount ? Number(b.amount) : null, {
          reason: b.reason ?? null,
          metadata: b.metadata ?? {},
        });
      }
      return listed(
        all("refund", (r) =>
          b.charge ? r.charge === b.charge : r.payment_intent === b.payment_intent
        ),
        b
      );
    }
    case "disputes":
      return id ? shown(need(id, "dispute"), e) : listed(all("dispute"), b);
    case "billing_portal":
      if (id === "configurations")
        return write
          ? put({
              id: newId("bpc"),
              object: "billing_portal.configuration",
              active: true,
              is_default: false,
              ...b,
              metadata: b.metadata ?? {},
            })
          : listed(all("billing_portal.configuration"), b);
      return put({
        id: newId("bps"),
        object: "billing_portal.session",
        customer: b.customer,
        return_url: b.return_url,
        canCancel: yes(get(b.configuration)?.features?.subscription_cancel?.enabled),
        url: `${HERE}/portal/`,
      });
  }
  throw new Refused(`Unrecognized request URL (${m}: /v1/${p.join("/")})`, 404);
}

/** What a test, or the made-up card fields in the browser, asks for. */
async function test(path: string, b: Obj): Promise<Obj> {
  switch (path) {
    case "state":
      return { objects: [...objects.values()], events, held: mailbox.held, busy: mailbox.busy };
    case "read":
      return shown(need(String(b.secret).split("_secret_")[0]), ["line_items"]);
    case "pay": {
      const s = need(String(b.secret ?? b.session).split("_secret_")[0], "checkout.session");
      if (s.expires_at < now()) s.status = "expired";
      return shown(money.completeSession(s, b));
    }
    case "code": {
      const s = need(String(b.secret).split("_secret_")[0], "checkout.session");
      if (!b.code) s.discount = 0;
      else if (s.allow_promotion_codes && money.CODES[String(b.code).toUpperCase()])
        s.discount = money.CODES[String(b.code).toUpperCase()];
      else throw new Refused("This code is invalid.");
      const full = s.line_items.data[0].price.unit_amount;
      if (!s.metadata.trial) s.amount_total = Math.round(full * (1 - s.discount / 100));
      return shown(s, ["line_items"]);
    }
    case "setup": {
      const si = need(String(b.secret).split("_secret_")[0], "setup_intent");
      const no = money.refusalOf(b.number ?? "");
      if (no) throw new Refused(no.message, 402, no.code);
      Object.assign(si, {
        payment_method: money.payMethod("card", b.number ?? "", si.customer).id,
        status: "succeeded",
      });
      return shown(si);
    }
    case "intent": {
      const pi = need(String(b.secret).split("_secret_")[0], "payment_intent");
      if (pi.status === "succeeded") return shown(pi);
      const no = money.refusalOf(b.number ?? "");
      if (no) throw new Refused(no.message, 402, no.code);
      const pm = b.payment_method
        ? need(b.payment_method)
        : money.payMethod("card", b.number ?? "", pi.customer);
      Object.assign(pi, { status: "succeeded", amount_received: pi.amount, payment_method: pm.id });
      pi.latest_charge = put({
        id: newId("ch"),
        object: "charge",
        amount: pi.amount,
        amount_refunded: 0,
        refunded: false,
        disputed: false,
        paid: true,
        status: "succeeded",
        created: now(),
        customer: pi.customer,
        metadata: { ...pi.metadata },
        payment_intent: pi.id,
        receipt_url: `${HERE}/receipt/${pi.id}`,
        billing_details: { name: null, email: null, phone: null },
      }).id;
      tell("payment_intent.succeeded", pi);
      return shown(pi);
    }
    // time passes
    case "renew":
      money.renew(need(b.subscription, "subscription"), b);
      return { ok: true };
    case "retry":
      money.retryInvoice(need(b.invoice, "invoice"), b);
      return { ok: true };
    case "installment":
      money.runSchedule(need(b.schedule, "subscription_schedule"), b);
      return { ok: true };
    case "expire": {
      const s = need(b.session, "checkout.session");
      s.status = "expired";
      tell("checkout.session.expired", s);
      return { ok: true };
    }
    // a bank, or a person at Stripe
    case "bank":
      money.bankAnswers(need(b.session, "checkout.session"), b.ok !== false);
      return { ok: true };
    case "refund":
      return money.refund(need(b.charge, "charge"), b.amount ?? null);
    case "dispute":
      return money.dispute(need(b.charge, "charge"), b.status);
    case "dispute-closed": {
      const d = need(b.dispute, "dispute");
      d.status = b.status;
      tell("charge.dispute.closed", d);
      return d;
    }
    case "cancel": {
      const s = need(b.subscription, "subscription");
      if (b.now) money.endPlan(s);
      else {
        // Stripe's own page lets go of a schedule before it sets the end
        const plan = get(s.schedule);
        if (plan)
          Object.assign(plan, {
            status: "released",
            released_subscription: s.id,
            subscription: null,
          });
        s.schedule = null;
        money.change(s, {
          cancel_at_period_end: !b.undo,
          cancel_at: b.undo ? null : s.items.data[0].current_period_end,
          canceled_at: b.undo ? null : now(),
        });
      }
      return { ok: true };
    }
    // the post: held back, sent again, out of order, forged
    case "hold":
      mailbox.held = b.on !== false;
      return { held: mailbox.held };
    case "send": {
      const waiting = mailbox.queue.splice(0);
      const order = b.order === "reverse" ? waiting.reverse() : waiting;
      const said = [];
      for (const ev of order)
        if (!b.drop?.includes(ev.type)) said.push([ev.type, await deliver(ev)]);
      return { sent: said };
    }
    case "resend": {
      const kept = events.filter((x) =>
        b.event ? x.event.id === b.event : x.event.type === b.type
      );
      const times = b.times ?? 1;
      const jobs = kept.flatMap((x) => Array.from({ length: times }, () => () => deliver(x.event)));
      return { status: b.together ? await Promise.all(jobs.map((j) => j())) : await one(jobs) };
    }
    case "forge":
      return { status: await deliver(b.event, b.secret ?? "whsec_wrong") };
    case "fail":
      failNext = Number(b.next ?? 1);
      return { failNext };
    case "slow":
      slow = Number(b.ms ?? 0);
      return { slow };
  }
  throw new Refused(`No such test call: ${path}`, 404);
}
async function one(jobs: (() => Promise<number>)[]) {
  const said: number[] = [];
  for (const j of jobs) said.push(await j());
  return said;
}

const page = (body: string) =>
  `<!doctype html><meta name=viewport content="width=device-width"><title>Made-up Stripe</title><body style="font:16px system-ui;max-width:30rem;margin:3rem auto;padding:0 1rem">${body}`;

/** Pages that live on Stripe's side in real life. */
function pages(url: URL): string | null {
  const [, kind, id] = url.pathname.split("/");
  if (kind === "pay") {
    const s = get(id);
    if (!s) return page("<h1>Not found</h1>");
    if (s.status !== "open")
      return page("<h1>You're all done here</h1><p>This checkout is no longer open.</p>");
    const dollars = `$${(s.amount_total / 100).toFixed(2)}`;
    return page(`<p><a href="${s.cancel_url}">Back</a></p><h1>Pay Karman ${dollars}</h1>
      <p>${s.custom_text?.submit?.message ?? ""}</p>
      <form><p><label>Email <input name=email value="${get(s.customer)?.email ?? s.customer_email ?? ""}"></label></p>
      <p><label>Card number <input name=number value="" inputmode=numeric></label></p><p role=alert id=bad></p>
      <button>Pay ${dollars}</button></form><script>
      document.querySelector("form").onsubmit=async(e)=>{e.preventDefault();const f=new FormData(e.target);
      const r=await fetch("/_test/pay",{method:"POST",body:JSON.stringify({session:"${s.id}",number:f.get("number"),email:f.get("email")})});
      const j=await r.json();if(!r.ok)return document.getElementById("bad").textContent=j.error.message;
      location.href=${JSON.stringify(s.success_url)}.replace("{CHECKOUT_SESSION_ID}","${s.id}")}</script>`);
  }
  if (kind === "portal") {
    const bp = get(id);
    if (!bp) return page("<h1>Not found</h1>");
    const rows = all("subscription", (x) => x.customer === bp.customer && x.status !== "canceled");
    return page(
      `<h1>Karman billing</h1>${rows
        .map(
          (
            s
          ) => `<p>${s.items.data[0].price.lookup_key} · ${s.status}${s.cancel_at_period_end ? " · ends at the end of the period" : ""}
        ${bp.canCancel ? `<button onclick="fetch('/_test/cancel',{method:'POST',body:JSON.stringify({subscription:'${s.id}',undo:${s.cancel_at_period_end}})}).then(()=>location.reload())">${s.cancel_at_period_end ? "Don't cancel" : "Cancel plan"}</button>` : ""}</p>`
        )
        .join("")}<p><a href="${bp.return_url}">Return to Karman</a></p>`
    );
  }
  if (kind === "receipt") return page(`<h1>Receipt</h1><p>${id}</p>`);
  if (kind === "invoice") {
    const i = get(id);
    return page(`<h1>Invoice</h1><p>$${((i?.amount_due ?? 0) / 100).toFixed(2)}, ${i?.status}</p>`);
  }
  return null;
}

const bodyOf = async (req: IncomingMessage) => {
  let text = "";
  for await (const part of req) text += part;
  return text;
};

async function answer(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", HERE);
  const send = (status: number, body: unknown, type = "application/json") => {
    res.writeHead(status, {
      "Content-Type": type,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
    });
    res.end(typeof body === "string" ? body : JSON.stringify(body));
  };
  if (req.method === "OPTIONS") return send(204, "");
  try {
    if (url.pathname === "/stripe.js")
      return send(200, readFileSync(join(dir, "browser.js"), "utf8"), "text/javascript");
    if (url.pathname.startsWith("/_test/")) {
      const text = await bodyOf(req);
      return send(200, await test(url.pathname.slice(7), text ? JSON.parse(text) : {}));
    }
    if (url.pathname.startsWith("/v1/")) {
      const text = await bodyOf(req);
      if (slow) await new Promise((r) => setTimeout(r, slow));
      if (failNext > 0) {
        failNext -= 1;
        throw new Refused("Stripe is not answering.", 500, "api_error");
      }
      const key = req.headers["idempotency-key"];
      const again = typeof key === "string" && !key.startsWith("stripe-node-retry") ? key : null;
      if (again && answered.has(again)) return send(200, answered.get(again));
      const b = { ...readForm(url.search.slice(1)), ...readForm(text) };
      const out = api({ m: req.method ?? "GET", p: url.pathname.slice(4).split("/"), b });
      if (out.object === "billing_portal.session") out.url = `${HERE}/portal/${out.id}`;
      if (again) answered.set(again, out);
      return send(200, out);
    }
    const html = pages(url);
    return html ? send(200, html, "text/html") : send(404, "Not found", "text/plain");
  } catch (error) {
    const e = error as Refused;
    if (!(error instanceof Refused) && !(e as Obj).code) console.error("[made-up stripe]", error);
    send(e.status ?? 402, {
      error: {
        type: e.status === 402 || !e.status ? "card_error" : "invalid_request_error",
        code: e.code,
        message: e.message,
      },
    });
  }
}

money.seedPrices();
createServer((req, res) => void answer(req, res)).listen(PORT, () =>
  console.log(`made-up Stripe on ${HERE}`)
);
