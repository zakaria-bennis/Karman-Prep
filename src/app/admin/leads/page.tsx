// /admin/leads: everyone who might buy, by where they stand (the CRM's stages: lead, talking, deposit,
// enrolled, churned), parent messages waiting on him, and seat reservations with where each stopped.
// A contact opens its full card (notes, tasks, tags, stage) on its own page.
import type { Metadata } from "next";
import Link from "next/link";
import { loadCrm } from "@/lib/admin/crm/load";
import { sourceLabel } from "@/lib/admin/crm/model";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/admin/crm/types";
import { adb, fullName, rows } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";
import SearchBox from "../_portal/SearchBox";
import {
  Avatar,
  Chip,
  Empty,
  Figure,
  Figures,
  Pane,
  Row,
  Rows,
  money,
  show,
  ui,
  when,
  type Tone,
} from "../_portal/ui";

export const metadata: Metadata = { title: "Leads | Karman admin" };
export const dynamic = "force-dynamic";

const TABS = [
  ["people", "Pipeline"],
  ["messages", "Messages"],
  ["seats", "Reservations"],
] as const;
type Tab = (typeof TABS)[number][0];

const STAGE_TONE: Record<Stage, Tone> = {
  lead: undefined,
  talking: "gold",
  deposit: "warn",
  enrolled: "good",
  churned: undefined,
};
const SEAT: Record<string, [string, Tone]> = {
  started: ["Did not pay", "warn"],
  paid: ["Paid, to place", "gold"],
  placed: ["Placed", "good"],
  cancelled: ["Canceled", undefined],
};

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await adminPage();
  const sp = await searchParams;
  const tab: Tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as Tab) : "people";
  const stageQ =
    typeof sp.stage === "string" && (STAGES as readonly string[]).includes(sp.stage)
      ? (sp.stage as Stage)
      : null;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const now = Date.now();

  const [crm, triage, seats] = await Promise.all([
    loadCrm({ now: new Date(now) }).catch(() => ({
      contacts: [],
      owners: [],
      missing: [],
      errors: [],
    })),
    rows<{
      parent_user_id: string;
      student_user_id: string;
      state: string;
      summary: string | null;
      asking: string | null;
      updated_at: string;
    }>(
      adb()
        .from("family_message_triage")
        .select("parent_user_id, student_user_id, state, summary, asking, updated_at")
        .order("updated_at", { ascending: false })
        .limit(100)
    ),
    tab === "seats"
      ? rows<{
          id: string;
          student_first_name: string | null;
          parent_name: string | null;
          parent_email: string | null;
          parent_phone: string | null;
          start_score: number | null;
          status: string;
          payment_option: string | null;
          created_at: string;
          paid_at: string | null;
        }>(
          adb()
            .from("seat_reservations")
            .select(
              "id, student_first_name, parent_name, parent_email, parent_phone, start_score, status, payment_option, created_at, paid_at"
            )
            .order("created_at", { ascending: false })
            .limit(200)
        )
      : Promise.resolve([]),
  ]);
  const contacts = crm.contacts;
  const counts = Object.fromEntries(
    STAGES.map((s) => [s, contacts.filter((c) => c.stage === s).length])
  ) as Record<Stage, number>;
  const shown = contacts
    .filter((c) => (stageQ ? c.stage === stageQ : c.stage !== "enrolled" && c.stage !== "churned"))
    .filter((c) => !q || `${c.name} ${c.email ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""));
  const needsYou = triage.filter((t) => t.state === "needs_you");
  const people = new Map<
    string,
    { first_name: string | null; last_name: string | null; email: string | null }
  >();
  const ids = [...new Set(triage.flatMap((t) => [t.parent_user_id, t.student_user_id]))];
  if (tab === "messages" && ids.length)
    for (const u of await rows<{
      id: string;
      first_name: string | null;
      last_name: string | null;
      email: string | null;
    }>(adb().from("users").select("id, first_name, last_name, email").in("id", ids)))
      people.set(u.id, u);

  return (
    <div className={ui.stack}>
      <Pane label="Leads">
        <Figures n={4}>
          <Figure label="Leads" value={show(counts.lead)} href="/admin/leads?stage=lead" />
          <Figure label="Talking" value={show(counts.talking)} href="/admin/leads?stage=talking" />
          <Figure
            label="Deposit"
            value={show(counts.deposit)}
            href="/admin/leads?stage=deposit"
            tone={counts.deposit ? "warn" : undefined}
          />
          <Figure
            label="Messages"
            value={show(needsYou.length)}
            note="Waiting on you"
            href="/admin/leads?tab=messages"
            tone={needsYou.length ? "warn" : undefined}
          />
        </Figures>
        <nav className={ui.seg} aria-label="Leads">
          {TABS.map(([k, label]) => (
            <Link
              key={k}
              href={k === "people" ? "/admin/leads" : `/admin/leads?tab=${k}`}
              aria-current={tab === k ? "page" : undefined}
              scroll={false}
            >
              {label}
            </Link>
          ))}
        </nav>
      </Pane>

      {tab === "people" && (
        <Pane label="Pipeline">
          <SearchBox placeholder="Search by name or email" label="Search leads" />
          <nav className={ui.seg} aria-label="Stage">
            <Link href="/admin/leads" aria-current={!stageQ ? "page" : undefined} scroll={false}>
              Open
            </Link>
            {STAGES.map((s) => (
              <Link
                key={s}
                href={`/admin/leads?stage=${s}`}
                aria-current={stageQ === s ? "page" : undefined}
                scroll={false}
              >
                {STAGE_LABEL[s]} <small>{counts[s]}</small>
              </Link>
            ))}
          </nav>
          {shown.length === 0 ? (
            <Empty title={q ? "Nobody by that name" : "Nobody here"}>
              Call requests, applications, sign-ups and payments place people here by themselves.
            </Empty>
          ) : (
            <Rows label="Contacts">
              {shown.slice(0, 200).map((c) => (
                <Row
                  key={c.id}
                  href={`/admin/crm/${c.id}`}
                  lead={<Avatar name={c.name} />}
                  title={c.name}
                  detail={[
                    c.sources.map(sourceLabel).slice(-1)[0],
                    c.email,
                    c.paidCents ? money(c.paidCents / 100) : null,
                    c.openTasks ? `${c.openTasks} to do` : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  end={
                    <>
                      <Chip tone={STAGE_TONE[c.stage]}>{STAGE_LABEL[c.stage]}</Chip>
                      {c.lastActivity && (
                        <span className={ui.note}>{when(c.lastActivity, now)}</span>
                      )}
                    </>
                  }
                />
              ))}
            </Rows>
          )}
        </Pane>
      )}

      {tab === "messages" && (
        <Pane title="Messages">
          {triage.length === 0 ? (
            <Empty title="No messages yet">
              When a parent writes from their portal, the conversation shows here with a draft
              reply.
            </Empty>
          ) : (
            <Rows label="Parent conversations">
              {triage.map((t) => (
                <Row
                  key={`${t.parent_user_id}-${t.student_user_id}`}
                  href={`/admin/messages/${t.parent_user_id}/${t.student_user_id}`}
                  tone={t.state === "needs_you" ? "warn" : undefined}
                  lead={<Avatar name={fullName(people.get(t.parent_user_id))} role="parent" />}
                  title={`${fullName(people.get(t.parent_user_id))}, about ${fullName(people.get(t.student_user_id))}`}
                  detail={t.asking ?? t.summary ?? undefined}
                  end={
                    <>
                      <Chip
                        tone={
                          t.state === "needs_you"
                            ? "warn"
                            : t.state === "handled"
                              ? "good"
                              : undefined
                        }
                      >
                        {t.state === "needs_you"
                          ? "Needs you"
                          : t.state === "handled"
                            ? "Handled"
                            : "For you to know"}
                      </Chip>
                      <span className={ui.note}>{when(t.updated_at, now)}</span>
                    </>
                  }
                />
              ))}
            </Rows>
          )}
        </Pane>
      )}

      {tab === "seats" && (
        <Pane title="Reservations">
          {seats.length === 0 ? (
            <Empty title="No reservations yet">
              Each Reserve a seat form shows here, including the ones that stopped before paying.
            </Empty>
          ) : (
            <Rows label="Seat reservations">
              {seats.map((s) => {
                const [word, tone] = SEAT[s.status] ?? [s.status, undefined];
                return (
                  <Row
                    key={s.id}
                    title={`${s.student_first_name ?? "A student"}${s.parent_name ? `, parent ${s.parent_name}` : ""}`}
                    detail={[
                      s.start_score ? `starts at ${s.start_score}` : null,
                      s.payment_option === "installments"
                        ? "installments"
                        : s.payment_option === "full"
                          ? "paid in full"
                          : null,
                      s.parent_email,
                      s.parent_phone,
                      when(s.paid_at ?? s.created_at, now),
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    end={<Chip tone={tone}>{word}</Chip>}
                  />
                );
              })}
            </Rows>
          )}
        </Pane>
      )}
    </div>
  );
}
