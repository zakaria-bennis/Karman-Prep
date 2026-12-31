// /admin/crm/[id]: one person he is talking to. Who they are and how to reach them, what was said and
// what to do next come first; then everything that has happened, what they paid, and their accounts.
// Students are mostly minors: this shows only what he needs to follow up.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { crmToday, formatCents } from "@/lib/admin/crm/format";
import { isContactRouteId } from "@/lib/admin/crm/filters";
import { loadContactExtras, loadCrm } from "@/lib/admin/crm/load";
import { formAnswers, sourceKey, sourceLabel } from "@/lib/admin/crm/model";
import { TYPE_LABEL } from "@/lib/admin/crm/types";
import { PLAN_LABEL } from "@/lib/admin/plans";
import { adminPage } from "@/lib/admin/portal/guard";
import { slotWords } from "@/lib/admin/portal/slot";
import { formatPhone } from "@/lib/marketing/lead-rules";
import { firstName, hoursWords, namesOf } from "@/lib/marketing/private-order-copy";
import { linkOver, linkPath, ordersOfPayer } from "@/lib/private-orders/store";
import { appUrl } from "@/lib/reserve/notify";
import { kit } from "@/components/portal-kit/kit";
import { Avatar, Chip, Empty, Facts, Pane, Row, Rows, day, ui, when } from "../../_portal/ui";
import op from "../../_portal/opens.module.css";
import { FollowUps, Notes, OwnerPicker, StagePicker, Tags } from "./Editors";
import { PaymentLink } from "./PaymentLink";
import c from "./contact.module.css";

export const metadata: Metadata = { title: "Contact | Karman admin" };
export const dynamic = "force-dynamic";

const ROLE: Record<string, string> = {
  student: "Student account",
  parent: "Parent account",
  tutor: "Tutor account",
  admin: "Admin account",
  affiliate_tutor: "Affiliate tutor account",
};

/** A picked call time inside a form's words is kept as "2026-12-23 4:30 pm": said as a day and a time. */
const sayTimes = (words: string, now: number) =>
  words.replace(/\d{4}-\d{2}-\d{2} \d{1,2}:\d{2} [ap]m/g, (m) => slotWords(m, now)?.words ?? m);

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  await adminPage();
  const { id } = await params;
  if (!isContactRouteId(id)) notFound();
  const now = new Date();
  const data = await loadCrm({ now, withNoteBodies: true });
  const p = data.contacts.find((x) => x.ids.includes(id));
  if (!p) notFound();
  if (p.id !== id) redirect(`/admin/crm/${p.id}`);
  const [extras, orders] = await Promise.all([
    loadContactExtras(p.key),
    p.email ? ordersOfPayer({ emails: [p.email] }).catch(() => []) : [],
  ]);
  const links = orders.filter((o) => o.made_for === "link").slice(0, 5);
  const authors = new Map(data.owners.map((o) => [o.id, o.name]));
  const phone = [...p.leads.map((l) => l.details?.phone), ...p.accounts.map((a) => a.phone)].find(
    (x) => typeof x === "string" && x
  );
  const said = (details: Record<string, string>, from: string) =>
    formAnswers(details).map(([label, value]) => ({
      label,
      // a picked call time is kept as "2026-12-23 4:30 pm"
      value: slotWords(value, now.getTime())?.words ?? value,
      from,
    }));
  const answers = p.leads.flatMap((l) => [
    ...said(l.details, sourceLabel(sourceKey(l.source))),
    // what the same address sent before, each with who sent it and the day
    ...(l.earlier ?? []).flatMap((e) =>
      said(e.details, [e.name, `sent ${day(e.at)}`].filter(Boolean).join(", "))
    ),
  ]);
  // the same question on two forms is two facts: each then says which form it was
  const twice = (label: string) => answers.filter((a) => a.label === label).length > 1;

  return (
    <div className={c.page}>
      <div className={ui.stack}>
        <Pane>
          <header className={c.head}>
            <Avatar name={p.name} />
            <h2>
              {p.name}
              <small>
                {[TYPE_LABEL[p.type], p.plan && PLAN_LABEL[p.plan]].filter(Boolean).join(", ")}
              </small>
            </h2>
            <span className={op.buttons}>
              {phone && (
                <a className={kit.go} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                  Call {phone.startsWith("+") ? phone : formatPhone(phone)}
                </a>
              )}
              {p.email && (
                <a className={phone ? kit.quiet : kit.go} href={`mailto:${p.email}`}>
                  Write
                </a>
              )}
            </span>
          </header>
          <StagePicker contactKey={p.key} stage={p.stage} derived={p.derivedStage} />
        </Pane>

        {p.email && p.type !== "school" && (
          <Pane title="Payment link">
            <PaymentLink
              payer={{
                name: p.name === p.email ? "" : p.name,
                email: p.email,
                phone: phone ?? null,
              }}
              links={links.map((o) => ({
                id: o.id,
                url: `${appUrl()}${linkPath(o)}`,
                what: `${hoursWords(o.hours)} for ${namesOf(o.students.map((s) => firstName(s.name)))}, ${formatCents(o.amount_cents)}`,
                state: o.paid_at
                  ? `Paid ${day(o.paid_at)}`
                  : linkOver(o, now.getTime())
                    ? "Off"
                    : `Works until ${day(o.expires_at)}`,
                open: !o.paid_checkout && !linkOver(o, now.getTime()),
              }))}
            />
          </Pane>
        )}

        <Pane title="Notes">
          <Notes
            contactKey={p.key}
            notes={extras.notes.map((n) => ({
              id: n.id,
              body: n.body,
              when: when(n.createdAt, now.getTime()),
              by: n.authorUserId ? (authors.get(n.authorUserId) ?? null) : null,
            }))}
          />
        </Pane>

        <div className={c.last}>
          <Pane title="History">
            {p.events.length === 0 ? (
              <Empty title="Nothing yet" />
            ) : (
              <ol className={c.history}>
                {p.events.map((e, i) => (
                  <li key={`${e.at}-${i}`}>
                    <time dateTime={e.at ?? undefined}>{day(e.at)}</time>
                    <span>
                      <b>{e.title}</b>
                      {e.detail && <small>{sayTimes(e.detail, now.getTime())}</small>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Pane>
        </div>
      </div>

      <div className={ui.stack}>
        <Pane title="Next">
          <FollowUps contactKey={p.key} tasks={extras.tasks} today={crmToday(now)} />
        </Pane>

        <Pane title="About">
          <Facts
            items={[
              ...(p.email ? [{ label: "Email", value: p.email }] : []),
              {
                label: "Came through",
                value: p.sources.map(sourceLabel).join(", ") || "Not known",
              },
              ...(p.foundUs ? [{ label: "Found us", value: p.foundUs }] : []),
              { label: "Last seen", value: when(p.lastActivity, now.getTime()) },
              ...answers.map((a) => ({
                label: twice(a.label) ? `${a.label}, ${a.from}` : a.label,
                value: a.value,
              })),
            ]}
          />
          {data.owners.length > 1 && (
            <OwnerPicker contactKey={p.key} owner={p.ownerUserId} owners={data.owners} />
          )}
          <Tags contactKey={p.key} tags={p.tags} />
        </Pane>

        <Pane title="Accounts">
          {p.accounts.length + p.links.length === 0 ? (
            <Empty title="No account yet">Their account shows here once they make one.</Empty>
          ) : (
            <Rows label="Accounts and people linked to them">
              {p.accounts.map((a) => (
                <Row
                  key={a.id}
                  href={`/admin/people/${a.id}`}
                  title={ROLE[a.role] ?? a.role}
                  detail={`Since ${day(a.createdAt)}`}
                />
              ))}
              {p.links.map((l, i) => (
                <Row
                  key={`${l.label}-${i}`}
                  href={l.contactId ? `/admin/crm/${l.contactId}` : (l.href ?? undefined)}
                  title={l.label}
                />
              ))}
            </Rows>
          )}
        </Pane>

        {p.payments.length > 0 && (
          <Pane title="Payments" action={<Chip>{formatCents(p.paidCents)}</Chip>}>
            <Rows label="Payments">
              {p.payments.map((x, i) => (
                <Row
                  key={i}
                  title={x.label}
                  detail={
                    <>
                      {[day(x.at), x.status].filter(Boolean).join(", ")}
                      {x.refs.map((r) => (
                        <span key={r.value} className={c.ref}>
                          {r.label} {r.value}
                        </span>
                      ))}
                    </>
                  }
                  end={
                    <b className={c.amount} data-down={(x.cents ?? 0) < 0 || undefined}>
                      {x.cents !== null && !x.exact ? "About " : ""}
                      {formatCents(x.cents)}
                    </b>
                  }
                />
              ))}
            </Rows>
          </Pane>
        )}
      </div>
    </div>
  );
}
