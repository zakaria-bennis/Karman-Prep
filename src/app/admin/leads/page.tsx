// /admin/leads: everyone who might buy, by where they stand (the CRM's stages: lead, talking, deposit,
// enrolled, churned), parent messages waiting on him, and seat reservations with where each stopped.
// A contact opens its full card (notes, tasks, tags, stage) on its own page.
import type { Metadata } from "next";
import Link from "next/link";
import { loadCrm } from "@/lib/admin/crm/load";
import { sourceLabel } from "@/lib/admin/crm/model";
import { foldName, nameWords } from "@/lib/admin/find-name";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/admin/crm/types";
import { adb } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";
import { inboxOf, waitingCount } from "@/lib/admin/portal/inbox";
import { callsWaiting } from "@/lib/admin/portal/waiting";
import { readTriage } from "@/lib/admin/portal/needs-read";
import { listFamilies } from "@/lib/parent/messages";
import { supportNotes } from "@/lib/tutor-parent/server";
import { Seg } from "../_portal/Seg";
import { First } from "../_portal/First";
import { KeptList } from "../_portal/beside";
import SearchBox from "../_portal/SearchBox";
import { shownOf } from "../_portal/shown";
import {
  Avatar,
  Chip,
  Empty,
  Figure,
  Figures,
  ListPane,
  Pane,
  Row,
  Rows,
  money,
  show,
  ui,
  when,
  type Tone,
} from "../_portal/ui";

export const metadata: Metadata = { title: "Leads" };
export const dynamic = "force-dynamic";

const TABS = [
  ["people", "Pipeline"],
  ["messages", "Messages"],
  ["seats", "Reservations"],
] as const;
type Tab = (typeof TABS)[number][0];
type Seat = {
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
};

const STAGE_TONE: Record<Stage, Tone> = {
  lead: undefined,
  talking: undefined,
  deposit: "warn",
  enrolled: "good",
  churned: undefined,
};
const SEAT: Record<string, [string, Tone]> = {
  started: ["Did not pay", "warn"],
  paid: ["Paid, to place", "warn"],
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
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const now = Date.now();
  const listed = shownOf(sp.show);

  const [crm, triage, families, notes, calls, reserved] = await Promise.all([
    loadCrm({ now: new Date(now) }).catch((e: unknown) => {
      console.error("[admin] the leads could not be read", e);
      return null;
    }),
    readTriage().catch((e: unknown) => {
      console.error("[admin] the parent conversations' notes could not be read", e);
      return [];
    }),
    listFamilies(),
    supportNotes().catch((e: unknown) => {
      console.error("[admin] payment messages to tutors could not be read", e);
      return [];
    }),
    callsWaiting(),
    tab === "seats"
      ? adb()
          .from("seat_reservations")
          .select(
            "id, student_first_name, parent_name, parent_email, parent_phone, start_score, status, payment_option, created_at, paid_at",
            { count: "exact" }
          )
          .order("created_at", { ascending: false })
          .limit(listed)
      : null,
  ]);
  const seats = (reserved?.data ?? []) as Seat[];
  // the people who run Karman are not buying it
  const contacts = (crm?.contacts ?? []).filter((c) => !c.accounts.some((a) => a.role === "admin"));
  const per = (list: typeof contacts) =>
    Object.fromEntries(
      STAGES.map((s) => [s, crm ? list.filter((c) => c.stage === s).length : null])
    ) as Record<Stage, number | null>;
  const counts = per(contacts);
  const words = nameWords(q);
  const found = contacts.filter((c) => {
    const hay = foldName(`${c.name} ${c.email ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
  // each stage's number is what pressing it shows
  const foundIn = per(found);
  const at = (stage: Stage | null) => {
    const p = new URLSearchParams();
    if (stage) p.set("stage", stage);
    if (q) p.set("q", q);
    return `/admin/leads${p.size ? `?${p}` : ""}`;
  };
  // a name is looked for at every stage, until he picks one
  const shown = found
    .filter((c) =>
      stageQ ? c.stage === stageQ : q || (c.stage !== "enrolled" && c.stage !== "churned")
    )
    .sort((a, b) => (b.lastActivity ?? "").localeCompare(a.lastActivity ?? ""));
  // every parent conversation, read by the assistant or not (src/lib/admin/portal/inbox.ts)
  const inbox = inboxOf(families, triage, notes);
  const needsYou = waitingCount(inbox);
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
            value={show(needsYou)}
            note="Waiting on you"
            href="/admin/leads?tab=messages"
            tone={needsYou ? "warn" : undefined}
          />
        </Figures>
        {/* the number beside Leads in the menu, taken apart */}
        {!!calls && (
          <p className={ui.note}>
            Waiting on you: {show(calls + needsYou)}. Calls and applications, on{" "}
            <Link className={ui.link} href="/admin">
              Today
            </Link>
            : {show(calls)}. Messages: {show(needsYou)}.
          </p>
        )}
        <Seg label="Leads">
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
        </Seg>
      </Pane>

      {tab === "people" && (
        <ListPane
          label="Pipeline"
          tools={
            <>
              <SearchBox placeholder="Search by name or email" label="Search leads" />
              <Seg label="Stage">
                <Link href={at(null)} aria-current={!stageQ ? "page" : undefined} scroll={false}>
                  {q ? "All" : "Open"}
                </Link>
                {STAGES.map((s) => (
                  <Link
                    key={s}
                    href={at(s)}
                    aria-current={stageQ === s ? "page" : undefined}
                    scroll={false}
                  >
                    {STAGE_LABEL[s]} <small>{show(foundIn[s])}</small>
                  </Link>
                ))}
              </Seg>
            </>
          }
        >
          {!crm ? (
            <Empty title="The leads didn&rsquo;t load">Open this page again in a moment.</Empty>
          ) : shown.length === 0 ? (
            <Empty title={q ? "Nobody by that name" : "Nobody here"}>
              Call requests, applications, sign-ups and payments place people here by themselves.
            </Empty>
          ) : (
            <KeptList title={stageQ ? STAGE_LABEL[stageQ] : q ? "All" : "Open"} opens="/admin/crm/">
              <Rows line label="Contacts">
                {shown.slice(0, listed).map((c) => (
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
            </KeptList>
          )}
          <First n={Math.min(shown.length, listed)} of={shown.length} path={at(stageQ)} />
        </ListPane>
      )}

      {tab === "messages" && (
        <Pane title="Messages">
          {inbox.length === 0 ? (
            <Empty title="No messages yet">
              When a parent writes from their portal, the conversation shows here with a draft
              reply.
            </Empty>
          ) : (
            <KeptList title="Messages" opens="/admin/messages/">
              <Rows line label="Parent conversations">
                {inbox.map((t) => (
                  <Row
                    key={`${t.parentUserId}-${t.studentUserId}`}
                    href={`/admin/messages/${t.parentUserId}/${t.studentUserId}`}
                    lead={<Avatar name={t.parentName} role="parent" />}
                    title={`${t.parentName}, about ${t.studentName}`}
                    detail={t.detail ?? undefined}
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
                        <span className={ui.note}>{when(t.at, now)}</span>
                      </>
                    }
                  />
                ))}
              </Rows>
            </KeptList>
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
            <Rows line label="Seat reservations">
              {seats.map((s) => {
                const [word, tone] = SEAT[s.status] ?? [s.status, undefined];
                return (
                  <Row
                    key={s.id}
                    href={s.status === "paid" ? "/admin/cohorts" : undefined}
                    title={`${s.student_first_name ?? "A student"}${s.parent_name ? `, parent ${s.parent_name}` : ""}`}
                    detail={[
                      s.start_score ? `Starts at ${s.start_score}` : null,
                      s.payment_option === "installments"
                        ? "in installments"
                        : s.payment_option === "full"
                          ? "in one payment"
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
          <First
            n={seats.length}
            of={reserved?.count ?? null}
            // the database hands over a thousand at the most
            path={seats.length < listed ? undefined : "/admin/leads?tab=seats"}
          />
        </Pane>
      )}
    </div>
  );
}
