// Stands in for Stripe's own script on a test page: plain card fields that talk to the made-up Stripe.
// A page that already has window.Stripe never fetches the real one. Loaded only by tests.
(() => {
  if (window.Stripe) return;
  const HOME = window.__FAKE_STRIPE__ || "http://localhost:4242";
  const ask = async (path, body) => {
    try {
      const r = await fetch(`${HOME}/_test/${path}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      const said = await r.json();
      return r.ok ? { said } : { error: said.error };
    } catch {
      return {
        error: { message: "We are experiencing issues connecting to our payments provider." },
      };
    }
  };
  const NAMES = {
    card: "Card",
    us_bank_account: "US bank account",
    klarna: "Klarna",
    cashapp: "Cash App Pay",
  };
  const box =
    "width:100%;padding:10px;margin:4px 0 8px;font:16px system-ui;box-sizing:border-box;border:1px solid #888;border-radius:8px;background:#fff;color:#111";

  /** Card fields with real labels, and the other ways as radio buttons. */
  function fields(ways, heard) {
    const el = document.createElement("div");
    const typed = { kind: "card", number: "", date: "", code: "" };
    const draw = (at) => {
      el.innerHTML = ways
        .map(
          (w) =>
            `<label style="display:block;padding:8px 0"><input type="radio" name="kp-way" value="${w}" ${typed.kind === w ? "checked" : ""}> ${NAMES[w] || w}</label>` +
            (w === "card" && typed.kind === "card"
              ? `<label>Card number<input style="${box}" data-k="number" inputmode="numeric" autocomplete="cc-number"></label>
                 <label>Expiration date<input style="${box}" data-k="date" inputmode="numeric" placeholder="MM / YY"></label>
                 <label>Security code<input style="${box}" data-k="code" inputmode="numeric"></label>`
              : "")
        )
        .join("");
      el.querySelectorAll("[data-k]").forEach((i) => {
        i.value = typed[i.dataset.k];
        i.oninput = () => (typed[i.dataset.k] = i.value);
      });
      el.querySelectorAll("[type=radio]").forEach((r) => {
        r.onchange = () => {
          typed.kind = r.value;
          draw(r.value);
          heard("change", { value: { type: r.value } });
        };
      });
      if (at) el.querySelector(`[value=${at}]`)?.focus();
    };
    draw();
    const problem = () => {
      if (typed.kind !== "card") return null;
      if (typed.number.replace(/\D/g, "").length < 15) return "Your card number is incomplete.";
      if (typed.date.replace(/\D/g, "").length < 4)
        return "Your card's expiration date is incomplete.";
      if (typed.code.replace(/\D/g, "").length < 3)
        return "Your card's security code is incomplete.";
      return null;
    };
    return { el, typed, problem };
  }
  /** The bank's own extra check. */
  async function bankCheck(number) {
    if (!["4000002500003155", "4000002760003184"].includes(number.replace(/\D/g, ""))) return true;
    return new Promise((done) => {
      const d = document.createElement("dialog");
      d.innerHTML = `<h2>Your bank asks: is this you?</h2><button>Approve payment</button> <button>Refuse payment</button>`;
      document.body.append(d);
      const [ok, no] = d.querySelectorAll("button");
      ok.onclick = () => (d.remove(), done(true));
      no.onclick = () => (d.remove(), done(false));
      d.oncancel = () => done(false);
      d.showModal();
    });
  }
  const NOT_YOU = {
    message:
      "We are unable to authenticate your payment method. Please choose a different payment method and try again.",
  };
  const element = (make) => {
    const on = {};
    const heard = (name, e) => (on[name] || []).forEach((f) => f(e));
    let node = null;
    return {
      on: (name, f) => (on[name] ||= []).push(f),
      mount(where) {
        node = make(heard);
        const at = typeof where === "string" ? document.querySelector(where) : where;
        at.replaceChildren(node.el || node);
        setTimeout(() => heard("ready", { availablePaymentMethods: { link: true } }), 50);
      },
      unmount: () => (node?.el || node)?.remove(),
      destroy: () => (node?.el || node)?.remove(),
      update() {},
      get at() {
        return node;
      },
    };
  };
  const amount = (n) => ({ minorUnitsAmount: n, amount: `$${(n / 100).toFixed(2)}` });
  const session = (s) => {
    const full = s.line_items ? s.line_items.data[0].price.unit_amount : s.amount_subtotal;
    const off = Math.round((full * s.discount) / 100);
    const first = s.metadata.trial ? 0 : full;
    return {
      id: s.id,
      status: s.status,
      discountAmounts: s.discount
        ? [{ promotionCode: s.typed || null, displayName: "Code", percentOff: s.discount }]
        : null,
      total: {
        subtotal: amount(first),
        discount: amount(s.metadata.trial ? 0 : off),
        total: amount(s.metadata.trial ? 0 : full - off),
      },
      recurring:
        s.mode === "subscription"
          ? { dueNext: { total: amount(s.metadata.trial ? full - off : full) } }
          : null,
    };
  };

  function checkout({ clientSecret }) {
    let held = null;
    let typed = null;
    let list = null;
    let code = null;
    const listeners = [];
    const keep = (said) => {
      held = { ...held, ...said, line_items: said.line_items || held?.line_items, typed: code };
      listeners.forEach((f) => f(session(held)));
      return session(held);
    };
    const actions = {
      getSession: () => session(held),
      async applyPromotionCode(c) {
        const r = await ask("code", { secret: clientSecret, code: c });
        if (r.error) return { type: "error", error: r.error };
        code = c.toUpperCase();
        return { type: "success", session: keep(r.said) };
      },
      async removePromotionCode() {
        const r = await ask("code", { secret: clientSecret });
        code = null;
        return r.error
          ? { type: "error", error: r.error }
          : { type: "success", session: keep(r.said) };
      },
      async confirm(o = {}) {
        const tap = !!o.expressCheckoutConfirmEvent;
        const wrong = tap ? null : list?.at?.problem();
        if (wrong) return { type: "error", error: { message: wrong } };
        const number = tap ? "4242424242424242" : typed.number;
        if (!tap && typed.kind === "card" && !(await bankCheck(number)))
          return { type: "error", error: NOT_YOU };
        const r = await ask("pay", {
          secret: clientSecret,
          kind: tap ? "link" : typed.kind,
          number,
          phone: o.phoneNumber,
        });
        if (r.error) return { type: "error", error: r.error };
        return { type: "success", session: keep(r.said) };
      },
    };
    return {
      async loadActions() {
        const r = await ask("read", { secret: clientSecret });
        if (r.error || r.said.status !== "open")
          return { type: "error", error: r.error || { message: "This checkout is not open." } };
        held = r.said;
        return { type: "success", actions };
      },
      on: (name, f) => name === "change" && listeners.push(f),
      createPaymentElement() {
        list = element((heard) => {
          const made = fields(held.payment_method_types, heard);
          typed = made.typed;
          return made;
        });
        return list;
      },
      createExpressCheckoutElement() {
        return element((heard) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = "Pay with Link";
          b.style.cssText =
            "width:100%;height:55px;border-radius:12px;background:#00d66f;color:#011e0f;font:600 17px system-ui;border:0";
          b.onclick = () => heard("confirm", { paymentFailed() {} });
          return b;
        });
      },
    };
  }

  function elements({ clientSecret }) {
    let made = null;
    return {
      clientSecret,
      create() {
        const e = element((heard) => (made = fields(["card"], heard)));
        this.kept = e;
        return e;
      },
      getElement() {
        return this.kept || null;
      },
      update() {},
      submit: async () => ({}),
      fetchUpdates: async () => ({}),
      get typed() {
        return made?.typed;
      },
      problem: () => made?.problem(),
    };
  }
  window.Stripe = Object.assign(
    function () {
      return {
        _registerWrapper() {},
        elements,
        initCheckoutElementsSdk: checkout,
        async confirmSetup({ elements: e }) {
          const wrong = e.problem();
          if (wrong) return { error: { message: wrong } };
          if (!(await bankCheck(e.typed.number))) return { error: NOT_YOU };
          const r = await ask("setup", { secret: e.clientSecret, number: e.typed.number });
          return r.error ? { error: r.error } : { setupIntent: r.said };
        },
        async confirmPayment({ elements: e, clientSecret, confirmParams }) {
          const card = confirmParams?.payment_method;
          const wrong = card ? null : e.problem();
          if (wrong) return { error: { message: wrong } };
          if (!card && !(await bankCheck(e.typed.number))) return { error: NOT_YOU };
          const r = await ask("intent", {
            secret: clientSecret || e.clientSecret,
            number: e?.typed?.number,
            payment_method: card,
          });
          return r.error ? { error: r.error } : { paymentIntent: r.said };
        },
        async confirmCardPayment(secret, o) {
          const r = await ask("intent", { secret, payment_method: o?.payment_method });
          return r.error ? { error: r.error } : { paymentIntent: r.said };
        },
      };
    },
    { version: "made-up" }
  );
})();
