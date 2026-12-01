// /admin/settings: the switches and the tools around the edges. The generated-questions switch (the
// only thing that decides whether students see generated questions), the testing switch's state and
// the plans testers picked, seeing the app as someone else, health (failed emails and webhooks), and
// the older question and chat tools.
import type { Metadata } from "next";
import { adb, rows } from "@/lib/admin/portal/db";
import { adminPage } from "@/lib/admin/portal/guard";
import { generatedHidden } from "@/lib/generator/switch";
import { testerSwitchOn } from "@/lib/plans/tester";
import { loadWaiting } from "@/lib/admin/portal/waiting";
import { Chip, Empty, Figure, Figures, Fold, Pane, Row, Rows, show, ui, when } from "../_portal/ui";
import { HideGeneratedSwitch, ViewAs } from "./SettingsControls";

export const metadata: Metadata = { title: "Settings | Karman admin" };
export const dynamic = "force-dynamic";

const TOOLS: Array<[string, string, string]> = [
  ["/admin/moderation", "Chat moderation", "Flagged messages and paused students"],
  ["/admin/questions/preview", "Question preview", "Every question, as the quiz draws it"],
  ["/admin/questions/inspect", "Question inspector", "Audit findings, one question in depth"],
  ["/admin/questions/review", "Imported questions", "Questions waiting after an import"],
  ["/admin/questions/import", "Import", "Add questions from a file"],
  ["/admin/curriculum", "Curriculum", "Lessons, videos and questions by node"],
  ["/admin/jobs", "Jobs", "Background work and imports"],
];

export default async function SettingsPage() {
  await adminPage();
  const now = Date.now();
  const [hidden, waiting, testers, failedEmails, failedHooks, switchRow] = await Promise.all([
    generatedHidden(),
    loadWaiting(now),
    rows<{ user_id: string; plan_id: string; updated_at: string }>(
      adb()
        .from("tester_plans")
        .select("user_id, plan_id, updated_at")
        .order("updated_at", { ascending: false })
        .limit(50)
    ),
    rows<{ id: string; kind: string; last_error: string | null; given_up_at: string | null }>(
      adb()
        .from("failed_emails")
        .select("id, kind, last_error, given_up_at")
        .not("given_up_at", "is", null)
        .is("succeeded_at", null)
        .order("given_up_at", { ascending: false })
        .limit(20)
    ),
    rows<{
      id: string;
      source: string;
      event_type: string;
      error_message: string | null;
      received_at: string;
    }>(
      adb()
        .from("webhook_events")
        .select("id, source, event_type, error_message, received_at")
        .not("error_message", "is", null)
        .eq("processed", false)
        .order("received_at", { ascending: false })
        .limit(20)
    ),
    adb().from("admin_switches").select("updated_at").eq("key", "hide_generated").maybeSingle(),
  ]);
  const names = new Map<string, string>();
  if (testers.length)
    for (const u of await rows<{
      clerk_id: string;
      first_name: string | null;
      email: string | null;
    }>(
      adb()
        .from("users")
        .select("clerk_id, first_name, email")
        .in(
          "clerk_id",
          testers.map((t) => t.user_id)
        )
    ))
      names.set(u.clerk_id, u.first_name || u.email || u.clerk_id);
  const changed = (switchRow.data as { updated_at?: string } | null)?.updated_at ?? null;

  return (
    <div className={ui.stack}>
      <Pane title="Generated questions">
        <HideGeneratedSwitch hidden={hidden} />
        <p className={ui.note}>
          {hidden
            ? "Students see only real questions."
            : "Students can be served generated questions."}
          {changed ? ` Last changed ${when(changed, now)}.` : ""} Your review decisions never change
          this.
        </p>
      </Pane>

      <div className={ui.cols}>
        <Pane title="Testing switch">
          <p className={ui.note}>
            {testerSwitchOn()
              ? "On while the site has its password: staff and test accounts can move between plans from the student portal's Settings."
              : "Off: the site has no password, so plans come only from payments, schools and tutors."}
          </p>
          {testers.length === 0 ? (
            <Empty title="No tester picks">Plans picked with the testing switch show here.</Empty>
          ) : (
            <Rows label="Tester plans">
              {testers.map((t) => (
                <Row
                  key={t.user_id}
                  title={names.get(t.user_id) ?? t.user_id}
                  end={<Chip>{t.plan_id}</Chip>}
                  detail={when(t.updated_at, now)}
                />
              ))}
            </Rows>
          )}
        </Pane>
        <Pane title="View as" id="view-as">
          <p className={ui.note}>
            See a portal with made-up people. Nothing you press there changes data. To see a real
            person, open their page in People.
          </p>
          <ViewAs />
        </Pane>
      </div>

      <Pane
        title="Health"
        id="health"
        action={
          (waiting.broken ?? 0) > 0 ? (
            <Chip tone="bad">Needs you</Chip>
          ) : (
            <Chip tone="good">On track</Chip>
          )
        }
      >
        <Figures n={3}>
          <Figure
            label="Emails that failed"
            value={show(failedEmails.length)}
            tone={failedEmails.length ? "bad" : "good"}
          />
          <Figure
            label="Webhooks that failed"
            value={show(failedHooks.length)}
            tone={failedHooks.length ? "bad" : "good"}
          />
          <Figure
            label="Chat flags"
            value={show(waiting.chatFlags)}
            href="/admin/moderation"
            tone={waiting.chatFlags ? "warn" : undefined}
          />
        </Figures>
        {failedEmails.length + failedHooks.length > 0 && (
          <Rows label="What failed">
            {failedEmails.map((e) => (
              <Row
                key={e.id}
                title={`Email: ${e.kind}`}
                detail={e.last_error ?? undefined}
                end={
                  <>
                    <Chip tone="bad">Failed</Chip>
                    {when(e.given_up_at, now)}
                  </>
                }
              />
            ))}
            {failedHooks.map((h) => (
              <Row
                key={h.id}
                title={`${h.source}: ${h.event_type}`}
                detail={h.error_message ?? undefined}
                end={
                  <>
                    <Chip tone="bad">Failed</Chip>
                    {when(h.received_at, now)}
                  </>
                }
              />
            ))}
          </Rows>
        )}
      </Pane>

      <Fold title="Workshop" hint={show(TOOLS.length)}>
        <Rows label="Older tools">
          {TOOLS.map(([href, title, detail]) => (
            <Row key={href} href={href} title={title} detail={detail} />
          ))}
        </Rows>
      </Fold>
    </div>
  );
}
