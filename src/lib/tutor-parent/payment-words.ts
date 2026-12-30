// Whether a parent's message to the tutor is about a payment (founder, 2026-12-30): the tutor answers it as
// they like, and Karman support is shown a copy (./server.ts). Plain rules, no AI. When it is not clear the
// copy goes: one too many costs a glance, one too few leaves a parent waiting. Pure, unit-tested.

/** Everyday words that hold a payment word and are about studying. Taken out before looking. */
const STUDYING =
  /\b(pay(s|ing)?|paid) (more |close |closer |better |much )?attention\b|\b(flash|report|index|score|note) ?cards?\b|\b(extra|college|school|partial|course|ap) credits?\b|\b(study|lesson|game) plans?\b|\bplan(s|ning|ned)? (to|on|for) (stud|tak|visit|travel|practic|review|sit)\w*|\bat (any|all) costs?\b/g;

const MONEY = [
  /[$€£]\s?\d|\b\d+([.,]\d+)? ?(dollars?|bucks|usd)\b/,
  /\brefund\w*|\brefnd|\breimburs\w*|\bmoney\b|\bcash\b|\bdollars?\b/,
  /\b(over)?charg(e|es|ed|ing)\b|\bbill(s|ed|ing)?\b|\binvoic\w*|\bpay\b|\bpays\b|\bpaid\b|\bpaying\b|\bpayments?\b|\bpayed\b/,
  /\breceipts?\b|\breciepts?\b|\brecipts?\b|\bcards?\b|\bbank\b|\bcredit\b|\bdebit\b|\bstripe\b|\bvenmo\b|\bzelle\b|\bpaypal\b|\bcheck(ing)? account\b/,
  /\bcancel\w*|\bcancle\w*|\bsubscri\w*|\brenew\w*|\bauto ?pay\b|\bunsubscribe\b/,
  /\bpric(e|es|ed|ing|ey|y)\b|\bcosts?\b|\bcostly\b|\bfees?\b|\brates?\b|\bexpensive\b|\bcheap(er)?\b|\bafford\w*|\bdiscounts?\b|\bcoupons?\b|\bpromo\b|\bscholarships?\b/,
  /\bdeposit\w*|\binstall?ments?\b|\bbalance\b|\bowed?\b|\bowing\b|\btransactions?\b|\bdisput\w*|\bstatements?\b|\btax(es)?\b/,
  /\bplans?\b|\bupgrad\w*|\bdowngrad\w*|\bpurchas\w*|\b(buy|bought|add|more|extra) (\w+ )?hours?\b|\bguarantee\w*|\bmoney ?back\b|\bfree (month|trial|week)\b/,
  // the same in Spanish
  /\breembols\w*|\bcobr(o|os|aron|ar|ado|an)\b|\bfacturas?\b|\btarjetas?\b|\bprecios?\b|\bpag(o|os|ar|ado|amos|ue|ué)\b|\bcancelar\b|\bdinero\b/,
];

export function isAboutPayment(words: string): boolean {
  const said = words
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ");
  const left = said.replace(STUDYING, " ");
  return MONEY.some((m) => m.test(left));
}
